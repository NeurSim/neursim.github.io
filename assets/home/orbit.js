(()=>{
const el=s=>document.getElementById(s),canvas=el('scan'),status=el('status'),viewer=el('viewer');
const surface=el('still-surface'),depth=el('still-depth'),route=el('still-path');
const poster=surface.querySelector('img');
// Allow the PNG to load if a browser selected WebP but couldn't fetch or decode it.
poster.onerror=()=>surface.querySelector('source')?.remove();
if(poster.complete&&!poster.naturalWidth)poster.onerror();

function pressed(solid,track){
 el('surface').setAttribute('aria-pressed',solid);el('pts').setAttribute('aria-pressed',!solid);el('travel').setAttribute('aria-pressed',track);
}

// Keep the fused scan on screen while either optional layer loads.
function showStills(){
 viewer.className='stills';
 let points=false,travel=false;
 function update(){
   if(viewer.className!=='stills')return;
   const hasDepth=points&&depth.naturalWidth>0;
   surface.hidden=hasDepth;depth.hidden=!hasDepth;
   route.hidden=!(travel&&route.naturalWidth);
   pressed(!points,travel);
   status.textContent=(points&&!hasDepth)||(travel&&route.hidden)?'Loading preview…':'Static preview';
 }
 depth.onload=route.onload=update;
 depth.onerror=()=>{points=false;if(viewer.className==='stills')el('pts').hidden=true;update()};
 route.onerror=()=>{travel=false;if(viewer.className==='stills')el('travel').hidden=true;update()};
 el('surface').onclick=()=>{points=false;update()};
 el('pts').onclick=()=>{points=true;if(!depth.src)depth.src=depth.dataset.src;update()};
 el('travel').onclick=()=>{travel=!travel;if(!route.src)route.src=route.dataset.src;update()};
 update();
}

function loadScript(src){
 return new Promise((resolve,reject)=>{
   const script=document.createElement('script');
   script.src=src;script.onload=resolve;script.onerror=reject;
   document.head.appendChild(script);
 });
}

async function loadViewer(){
 // Probe the actual canvas before downloading Three.js and the scan data.
 const options={alpha:true,antialias:true};
 const gl2=canvas.getContext('webgl2',options);
 const gl=gl2||canvas.getContext('webgl',options);
 if(!gl||(!gl2&&!gl.getExtension('OES_element_index_uint')))return showStills();
 status.textContent='Loading 3D view…';
 await Promise.all([loadScript('assets/three-r160.min.js'),loadScript('assets/home/scan.js?v=rs2')]);
 if(!window.THREE||!window.RealSeeScan||gl.isContextLost())return showStills();
 const renderer=new THREE.WebGLRenderer({canvas,context:gl,...options});
 await initViewer(window.RealSeeScan,renderer,gl);
}

async function initViewer(source,renderer,gl){
const T=THREE,scene=new T.Scene,camera=new T.PerspectiveCamera(34,1,.055,110);
camera.up.set(0,0,1); renderer.setPixelRatio(Math.min(2,devicePixelRatio||1));
function decode(data){
 if (Uint8Array.fromBase64) return Uint8Array.fromBase64(data);
 const raw=atob(data),bytes=new Uint8Array(raw.length);
 for(let i=0;i<raw.length;i++) bytes[i]=raw.charCodeAt(i);
 return bytes;
}
function vtx(data){
 const raw=new Int16Array(decode(data).buffer),out=new Float32Array(raw.length);
 for(let i=0;i<raw.length;i++) out[i]=raw[i]*.001;
 return out;
}
const linear=Float32Array.from({length:256},(_,i)=>Math.pow(i/255,2.15));
function geometry(v,c){
 const m=new T.BufferGeometry();
 m.setAttribute('position',new T.BufferAttribute(vtx(v),3));
 if(c){
   const raw=decode(c),colors=new Float32Array(raw.length);
   for(let i=0;i<raw.length;i++) colors[i]=linear[raw[i]];
   m.setAttribute('color',new T.BufferAttribute(colors,3));
 }
 return m;
}
// The UVs refer to the four tiles in the original capture, packed into one atlas.
const g=geometry(source.v);
g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(decode(source.uv).buffer),2,true));
const atlas=await new T.TextureLoader().loadAsync(source.albedo);
atlas.colorSpace=T.SRGBColorSpace;
atlas.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
const mesh=new T.Mesh(g,new T.MeshBasicMaterial({map:atlas,side:T.DoubleSide})),pg=geometry(source.p,source.rgb);
const cloud=new T.Points(pg,new T.PointsMaterial({vertexColors:true,size:.09,sizeAttenuation:true}));
// Project the measured stations at the same camera transform as the scan.
// Screen-space strokes remain legible against bright floors and dark point clouds.
const pathColor=getComputedStyle(canvas).getPropertyValue('--accent-light').trim()||'#92c9ff';
const path=vtx(source.path),dir=vtx(source.view);
const overlay=document.createElement('canvas');
overlay.style.pointerEvents='none';overlay.setAttribute('aria-hidden','true');overlay.hidden=true;
canvas.after(overlay);
const pen=overlay.getContext('2d'),point=new T.Vector3();
function drawPath(){
 overlay.hidden=!track;
 if(!track)return;
 const w=canvas.clientWidth,h=canvas.clientHeight,ratio=renderer.getPixelRatio();
 if(overlay.width!==canvas.width||overlay.height!==canvas.height){
  overlay.width=canvas.width;overlay.height=canvas.height;
 }
 pen.setTransform(ratio,0,0,ratio,0,0);pen.clearRect(0,0,w,h);
 function project(buf,j){
  point.fromArray(buf,3*j).project(camera);
  return [(point.x+1)*w/2,(1-point.y)*h/2];
 }
 const pts=Array.from({length:seen},(_,i)=>project(path,i));
 const ink='#0a2543',gold='#ffb456';
 pen.lineCap='round';pen.lineJoin='round';
 pen.beginPath();pen.moveTo(...pts[0]);
 for(const p of pts.slice(1))pen.lineTo(...p);
 pen.setLineDash([5,5]);pen.strokeStyle='rgba(6,25,45,.82)';pen.lineWidth=3.4;pen.stroke();
 pen.strokeStyle=pathColor;pen.lineWidth=1.65;pen.stroke();pen.setLineDash([]);
 const [x,y]=pts[seen-1],[dx,dy]=project(dir,seen-1);
 const a=Math.atan2(dy-y,dx-x);
 pen.fillStyle=gold;pen.strokeStyle=ink;pen.lineWidth=1.45;
 pen.beginPath();pen.moveTo(x+15*Math.cos(a),y+15*Math.sin(a));
 for(const s of [-1,1])pen.lineTo(x+7*Math.cos(a+s*.55),y+7*Math.sin(a+s*.55));
 pen.closePath();pen.fill();pen.stroke();
 pts.forEach(([x,y],j)=>{
  const active=j===seen-1;
  pen.fillStyle=active?gold:j===0?pathColor:'#f1f8ff';
  pen.beginPath();pen.arc(x,y,active?5.3:j===0?4:2.8,0,Math.PI*2);pen.fill();pen.stroke();
 });
}
scene.add(mesh,cloud);

for(const key of ["v","p","uv","rgb","albedo","view","path"])delete source[key];
let az=-76*Math.PI/180,tilt=57*Math.PI/180,zoom=1,seen=source.offsets.length,solid=true,track=false;
const center=new T.Vector3(-2.41,-.85,.67);
function draw(){
 if(gl.isContextLost())return;
 const aspect=camera.aspect;
 
 const distance=Math.max(27.8/aspect,19.6)/zoom;
 camera.position.set(Math.cos(az)*Math.cos(tilt),Math.sin(az)*Math.cos(tilt),Math.sin(tilt)).multiplyScalar(distance).add(center);camera.lookAt(center);renderer.render(scene,camera);drawPath()
}
function refresh(){
 mesh.visible=solid;cloud.visible=!solid;
 pg.setDrawRange(0,source.offsets[seen-1]);
 pressed(solid,track);
 el('count').textContent=seen+' / '+source.offsets.length+' RGB-D views';el('pos').value=seen;
 el('stamp').textContent=solid?'Fused surface':source.offsets[seen-1].toLocaleString('en-US')+' points';draw()
}
function sizeCanvas(){
 const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
 camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false);
}
function resize(){
 if(viewer.className!=='live'||gl.isContextLost())return;
 sizeCanvas();draw()
}
let start=null;
function orbit(x,y){az+=x;tilt=Math.max(.08,Math.min(1.53,tilt+y));draw()}
function magnify(q){zoom=Math.max(.61,Math.min(4.8,zoom*q));draw()}
function reset(){az=-76*Math.PI/180;tilt=57*Math.PI/180;zoom=1;seen=source.offsets.length;solid=true;track=false;refresh()}
canvas.addEventListener('pointerdown',e=>{start=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener('pointermove',e=>{if(!start)return;orbit(-(e.clientX-start[0])*.007,(e.clientY-start[1])*.006);start=[e.clientX,e.clientY]});
for(const event of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(event,()=>start=null);
canvas.addEventListener('wheel',e=>{e.preventDefault();magnify(Math.exp(-.001*e.deltaY))},{passive:false});
canvas.addEventListener('keydown',e=>{if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home'].includes(e.key))e.preventDefault();const q={ArrowUp:[0,.09],ArrowDown:[0,-.09],ArrowLeft:[.11,0],ArrowRight:[-.11,0]}[e.key];if(q){e.preventDefault();orbit(...q)}if(e.key==='Home'){e.preventDefault();reset()}});
el('minus').onclick=()=>magnify(1/1.24);el('plus').onclick=()=>magnify(1.24);el('reset').onclick=reset;
el('pos').oninput=e=>{solid=false;seen=Number(e.target.value);track=true;refresh()};
function showLive(){
 try{
   sizeCanvas();refresh();
   const frame=renderer.info.render;
   if(gl.isContextLost()||(!frame.triangles&&!frame.points))return showStills();
   el('pts').hidden=el('travel').hidden=false;
   el('surface').onclick=()=>{solid=true;seen=source.offsets.length;refresh()};el('pts').onclick=()=>{solid=false;refresh()};el('travel').onclick=()=>{track=!track;refresh()};
   viewer.className='live';resize();
 }catch{showStills()}
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();start=null;overlay.hidden=true;showStills()});
canvas.addEventListener('webglcontextrestored',showLive);
if(window.ResizeObserver)new ResizeObserver(resize).observe(canvas.parentNode);
else window.addEventListener('resize',resize);
showLive();
}
loadViewer().catch(showStills);
})();
