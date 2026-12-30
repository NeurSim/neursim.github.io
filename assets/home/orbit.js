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
 await Promise.all([loadScript('assets/three-r160.min.js'),loadScript('assets/home/scan.js?v=43')]);
 if(!window.THREE||!window.Scene17||gl.isContextLost())return showStills();
 const renderer=new THREE.WebGLRenderer({canvas,context:gl,...options});
 initViewer(window.Scene17,renderer,gl);
}

function initViewer(source,renderer,gl){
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
// The mesh is unchanged. Its indices use signed deltas and unsigned LEB128.
function indices(data,count){
 const bytes=decode(data),out=new Uint32Array(count);
 let n=0,last=0;
 for(let i=0;i<count;i++){
   let x=0,shift=0,b;
   do{ b=bytes[n++];x|=(b&127)<<shift;shift+=7 }while(b&128);
   last+=(x>>>1)^-(x&1);
   out[i]=last;
 }
 return out;
}
const g=geometry(source.v,source.c),idx=indices(source.faces,source.indexCount);
g.setIndex(new T.BufferAttribute(idx,1));
const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})),pg=geometry(source.p,source.rgb);
const cloud=new T.Points(pg,new T.PointsMaterial({vertexColors:true,size:.074,sizeAttenuation:true}));
const pathColor=getComputedStyle(canvas).getPropertyValue('--accent-light').trim()||0x92c9ff;
const path=geometry(source.path),dir=vtx(source.view),guide=new T.Line(path,new T.LineBasicMaterial({color:pathColor,transparent:true,opacity:.84,depthTest:false}));
guide.renderOrder=3;
const mark=new T.Mesh(new T.SphereGeometry(.085,14,8),new T.MeshBasicMaterial({color:0xffb456,depthTest:false,transparent:true}));mark.renderOrder=6;
const arrow=new T.ArrowHelper(new T.Vector3(0,0,1),new T.Vector3(),.49,0xffb456,.16,.12);
scene.add(mesh,cloud,guide,mark,arrow);
for(const key of ["v","p","c","rgb","faces","view","path"])delete source[key];
let az=-.505,tilt=.83,zoom=1,seen=449,solid=true,track=false;
const center=new T.Vector3(-.68,1.62,.55);
function draw(){
 if(gl.isContextLost())return;
 const aspect=camera.aspect;
 
 const distance=Math.max(10.7/aspect/.60,16.36)/zoom;
 camera.position.set(Math.cos(az)*Math.cos(tilt),Math.sin(az)*Math.cos(tilt),Math.sin(tilt)).multiplyScalar(distance).add(center);camera.lookAt(center);renderer.render(scene,camera)
}
function refresh(){
 mesh.visible=solid;cloud.visible=!solid;guide.visible=mark.visible=arrow.visible=track;
 pg.setDrawRange(0,source.offsets[seen-1]);path.setDrawRange(0,seen);
 mark.position.fromArray(path.getAttribute('position').array,(seen-1)*3);
 arrow.position.copy(mark.position);arrow.setDirection(new T.Vector3().fromArray(dir,(seen-1)*3).sub(mark.position).normalize());
 pressed(solid,track);
 el('count').textContent=seen+' / 449 RGB-D frames';el('pos').value=seen;
 el('stamp').textContent=source.time[seen-1].toFixed(1)+' s · '+(solid?'Fused surface':source.offsets[seen-1].toLocaleString('en-US')+' points');draw()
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
function reset(){az=-.505;tilt=.83;zoom=1;seen=449;solid=true;track=false;refresh()}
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
   el('surface').onclick=()=>{solid=true;seen=449;refresh()};el('pts').onclick=()=>{solid=false;refresh()};el('travel').onclick=()=>{track=!track;refresh()};
   viewer.className='live';resize();
 }catch{showStills()}
}
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();start=null;showStills()});
canvas.addEventListener('webglcontextrestored',showLive);
if(window.ResizeObserver)new ResizeObserver(resize).observe(canvas.parentNode);
else window.addEventListener('resize',resize);
showLive();
}
loadViewer().catch(showStills);
})();
