/* Workshop film and accessible chapter controls. */
(()=>{
 'use strict';
 const $=q=>document.querySelector(q), all=q=>Array.from(document.querySelectorAll(q));
 const video=$('#journey'),still=$('#film-still'),hero=$('.premiere'),play=$('#play-film');
 if(!video)return;
 const chapters=[[0, 0, "RGB-D capture", "The camera records color and depth in the same room.", "A panorama of a sunlit living room with a stone coffee table and a dark green sofa."], [10.3, 10.8, "Physical simulation", "Collision shapes give the reconstructed objects physical boundaries.", "A cutaway shows the simulated apartment and Sharpa North beside the dining area."], [28.7, 29.2, "Robot learning", "The cup lands on one edge and tips over.", "An orange cup meets the table at an angle beside a vertical reference line."]];
 const cues=[[0, "RGB-D capture", "The camera records color and depth in the same room."], [1.91, "Depth to points", "Argus fills gaps in the captured depth before projection into 3D."], [4.6, "Camera poses", "Camera poses align the views in a common coordinate system."], [7.72, "A connected home", "The aligned panoramas reveal the apartment layout."], [10.3, "Physical simulation", "Collision shapes give the reconstructed objects physical boundaries."], [11.3, "Sharpa North", "North approaches a sealed cup on the dining table."], [13.25, "Contact and friction", "The fingers grip the cup and lift it clear of the table."], [15.75, "Mobile manipulation", "North looks toward the passage before turning."], [19.55, "Gaze and motion", "The robot looks ahead as it rounds the armchair."], [22.1, "Approach", "North slows near the coffee table."], [23.25, "Two hands, one object", "One hand steadies the cup. The other grips the lid."], [25.1, "Contact and rotation", "The lid rises as the hands turn in opposite directions."], [26.8, "Lid release", "A quarter turn frees the lid."], [28.7, "Trial 1  ·  34°", "The cup lands on one edge and tips over."], [31.8, "Rewind", "Same grasp."], [32.225, "Adjust the wrist", "Less tilt."], [32.8, "Trial 2  ·  18°", "The cup rocks back upright."], [35.3, "Rewind", "Same grasp."], [35.725, "Adjust the wrist", "Level the base."], [36.3, "Trial 3  ·  0.7°", "The cup lands almost flat and stays upright on release."], [38.7, "Stable release", "The cup and lid rest side by side."]];
 const stillPath=i=>i?'assets/home/scene'+i+'.webp':video.poster;
 const stages=all('[data-scene]'),agent=matchMedia('(prefers-reduced-motion: reduce)');
 const steps=$('#steps-film'),seek=$('#film-seek'),bubble=seek.querySelector('span');
 const duration=Number(seek.getAttribute('aria-valuemax')),fps=40;
 const chapterEnd=i=>chapters[i+1]?.[0]??duration;
 let pointer=null,requestedFrame=false,hidePreview=0;
 const conserve=navigator.connection?.saveData||matchMedia('(prefers-reduced-data: reduce)').matches;
 let index=-1,playing=!agent.matches&&!conserve,active=!window.IntersectionObserver,queued=0,manual=false,bad=false;
 video.muted=true;video.defaultMuted=true;
 const target=document.getElementById(location.hash.slice(1));
 const belowFold=target&&!hero.contains(target)&&(hero.compareDocumentPosition(target)&Node.DOCUMENT_POSITION_FOLLOWING);
 let priming=0,firstBytes=0;
 function clearPriming(){
  if(!priming)return;
  clearTimeout(priming);priming=0;
  video.removeEventListener('progress',checkBuffer);
  video.removeEventListener('loadeddata',checkBuffer)
 }
 function startWhenReady(){
  clearPriming();updateButton();run()
 }
 function checkBuffer(){
  if(!firstBytes||!video.buffered.length)return;
  const end=video.buffered.end(0);
  const elapsed=(performance.now()-firstBytes)/1000;
  // The first 10.3 s use 53% of the desktop MP4. Allow a small margin
  // when estimating the download from Chromium's byte-based buffer ranges.
  const projected=end+end/(elapsed+.1)*chapters[1][0];
  if(end>=2.5&&projected>=duration*.54)startWhenReady()
 }
 function prepare(){
  const small=matchMedia(video.querySelector('source').media).matches;
  const speed=navigator.connection?.downlink;
  if(!small&&speed>0&&speed<10){
   video.addEventListener('loadedmetadata',()=>{firstBytes=performance.now()},{once:true});
   video.addEventListener('loadeddata',checkBuffer);
   video.addEventListener('progress',checkBuffer);
   priming=setTimeout(startWhenReady,5000)
  }
  video.preload='auto';
  video.autoplay=!priming;
 }
 const clip=(a)=>Math.min(1,Math.max(a,0));
 const updateButton=()=>{
  const canStart=!playing||!!priming;
  video.parentElement.style.cursor=canStart&&!bad?'pointer':'';
  play.classList.toggle('rest',canStart);
  play.title=bad?'Next still':priming?'Play now':playing?'Pause animation':'Play animation';
  play.setAttribute('aria-label',play.title);
 };
 const coverage=$('.acquire15'),viewLabel=$('#views15');
 let nViews=0, lastTime=-1, lastSecond=-1;
 function refresh(t,forced=-1){
  if (t===lastTime && forced<0)return;
  lastTime=t;
  const n=forced>=0?forced:chapters.reduce((v,s,i)=>t>=s[0]?i:v,0);
  const [,place,phrase]=cues.reduce((pick,c)=>t>=c[0]?c:pick,cues[0]);
  const ease=x=>x*x*(3-2*x);
  const ramp=(start,end)=>ease(clip((t-start)/(end-start)));
  const shift=10.5*ramp(1.91,5.35)-4.5*ramp(10.85,12.7)+5.5*ramp(18.35,19.55)-5.5*ramp(22.1,23.25);
  hero.style.setProperty('--nudge',shift.toFixed(2)+'%');
  const views=t>=3.12&&t<10.30?1+Math.floor(2*clip((t-3.12)/1.38)+24*clip((t-4.5)/4.85)):0;
  if(views!==nViews){
   nViews=views;coverage.hidden=!views;
   if(views){viewLabel.textContent=String(views).padStart(2,'0')+' / 27 views';coverage.style.setProperty('--seen',views/27*100+'%')}
  }
  if(index!==n||$('#scene-source').textContent!==place){
   index=n;$('#scene-source').textContent=place;$('#scene-caption').textContent=phrase;
   for(let i=0;i<stages.length;i++)stages[i].setAttribute('aria-pressed',String(i===n));
   if(!still.hidden){still.src=stillPath(n);still.alt=chapters[n][4]}
  }
  const frac=clip((t-chapters[n][0])/(chapterEnd(n)-chapters[n][0]));
  stages.forEach((b,i)=>b.style.setProperty('--done',String(i<n?1:i===n?frac:0)));
  seek.setAttribute('aria-valuenow',String(t));
  seek.setAttribute('aria-valuetext',clock(t)+' of 0:40, '+stages[n].getAttribute('aria-label'));
  if(Math.floor(t)!==lastSecond){lastSecond=Math.floor(t);$('#loop-time').textContent=String(lastSecond).padStart(2,'0')+' / 40'}
 }
 function image(n){
  requestedFrame=false;
  still.alt=chapters[n][4];still.src=stillPath(n);still.hidden=false;
  video.style.visibility='hidden';refresh(chapters[n][1],n)
 }
 function run(){
  if(priming||!active||document.hidden||!playing||bad||pointer!==null||!video.paused)return;
  video.muted=true;
  video.play()?.catch(error=>{
   if(!active||document.hidden||!playing||bad||pointer!==null||!video.paused)return;
   if(error.name==='AbortError'&&video.autoplay&&video.readyState<2){
    video.autoplay=false;
    video.addEventListener('canplay',run,{once:true});
    return
   }
   video.autoplay=false;playing=false;updateButton()
  })
 }
 function draw(){
  queued=0;
  if(!video.paused&&active&&!document.hidden&&!video.seeking){
   if(video.readyState>=2&&video.currentTime>.04){still.hidden=true;video.style.visibility='visible'}
   if(video.readyState>=2)refresh(Math.floor(video.currentTime*fps)/fps);
  }
  if(!video.paused&&active&&!document.hidden)queued=requestAnimationFrame(draw)
 }
 function resume(){
  clearPriming();playing=true;manual=true;
  if(!still.hidden&&!requestedFrame){video.style.visibility='visible';video.currentTime=chapters[Math.max(0,index)][1]}
  updateButton();run()
 }
 function stop(){clearPriming();manual=true;playing=false;video.autoplay=false;video.pause();updateButton()}
 function choose(j){
  const n=(j+chapters.length)%chapters.length;
  if(priming){clearPriming();updateButton()}
  manual=true;
  if(!playing||bad){
   image(n)
  }else{
   refresh(chapters[n][0]+.035,n);
   video.currentTime=chapters[n][0]+.035;run()
  }
 }
 function visible(){
  if(!active||document.hidden){video.autoplay=false;video.pause();return}
  if(playing){
   run();
   if(!video.paused&&video.readyState>=2&&!queued)queued=requestAnimationFrame(draw)
  }
 }
 // The rails have equal visual widths but different running times.
 function clock(t){return '0:'+t.toFixed(1).padStart(4,'0')}
 function locate(x){
  for(let i=0;i<stages.length;i++){
   const rect=stages[i].getBoundingClientRect();
   if(x<=rect.right){
    const start=chapters[i][0];
    return start+clip((x-rect.left)/rect.width)*(chapterEnd(i)-start)
   }
  }
  return duration
 }
 function preview(t,x){
  clearTimeout(hidePreview);
  const rect=seek.getBoundingClientRect();
  seek.style.setProperty('--cursor',clip((x-rect.left)/rect.width)*100+'%');
  bubble.textContent=clock(t);seek.classList.add('preview');
 }
 function dismiss(){if(pointer===null)seek.classList.remove('preview')}
 function seekTo(t){
  // Stay on the final frame when paused instead of wrapping the loop to zero.
  t=Math.max(0,Math.min(duration-1/fps,Math.round(t*fps)/fps));
  if(priming){clearPriming();updateButton();run()}
  manual=true;requestedFrame=true;
  if(video.readyState===0&&video.preload==='none')video.preload='auto';
  refresh(t);
  if(video.currentTime!==t||!still.hidden)video.currentTime=t;
  showFrame();
 }
 function showFrame(){
  if(bad||video.seeking||video.readyState<2||(!requestedFrame&&!(playing&&active)))return;
  requestedFrame=false;still.hidden=true;video.style.visibility='visible';refresh(video.currentTime)
 }
 function scrub(e){
  if(pointer!==null&&pointer!==e.pointerId)return;
  const t=locate(e.clientX);
  preview(t,e.clientX);
  if(pointer!==null)seekTo(t)
 }
 seek.addEventListener('pointerdown',e=>{
  if(bad||!e.isPrimary||e.button!==0||pointer!==null)return;
  e.preventDefault();pointer=e.pointerId;
  seek.focus({preventScroll:true});seek.setPointerCapture(pointer);
  seek.classList.add('dragging');
  video.pause();scrub(e)
 });
 seek.addEventListener('pointermove',scrub);
 function finish(e){
  if(pointer!==e.pointerId)return;
  if(e.type==='pointerup')scrub(e);
  pointer=null;seek.classList.remove('dragging');dismiss();
  if(playing)run()
 }
 for(const event of ['pointerup','pointercancel','lostpointercapture'])seek.addEventListener(event,finish);
 seek.addEventListener('pointerleave',dismiss);
 seek.addEventListener('blur',dismiss);
 seek.addEventListener('keydown',e=>{
  if(bad||pointer!==null)return;
  const delta=e.shiftKey?1/fps:1;
  const skip={ArrowLeft:-delta,ArrowRight:delta,ArrowDown:-delta,ArrowUp:delta,PageDown:-5,PageUp:5,Home:-duration,End:duration};
  if(e.key===' '){e.preventDefault();if(!e.repeat)play.click();return}
  if(!(e.key in skip))return;
  e.preventDefault();seekTo(lastTime+skip[e.key]);
  const rect=stages[index].getBoundingClientRect(),start=chapters[index][0];
  preview(lastTime,rect.left+rect.width*(lastTime-start)/(chapterEnd(index)-start));
  hidePreview=setTimeout(dismiss,1000)
 });
 seek.hidden=false;steps.classList.add('seekable');
 video.parentElement.addEventListener('click',()=>{if(!bad&&(!playing||priming))resume()});
 play.addEventListener('click',()=>{if(bad)choose(index+1);else if(playing&&!priming)stop();else resume()});
 stages.forEach((b,i)=>b.addEventListener('click',()=>choose(i)));
 $('#film-next').addEventListener('click',()=>choose(index+1));
 steps.addEventListener('keydown',e=>{
  if(e.target===seek)return;
  if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;
  e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?2:(index+(e.key==='ArrowRight'?1:2))%3;
  choose(n);stages[n].focus()
 });
 video.addEventListener('playing',()=>{
  video.autoplay=false;updateButton();
  if(!queued)queued=requestAnimationFrame(draw)
 });
 video.addEventListener('seeked',showFrame);
 video.addEventListener('loadeddata',showFrame);
 const fallback=()=>{
  clearPriming();video.autoplay=false;video.pause();
  bad=true;playing=false;pointer=null;seek.hidden=true;steps.classList.remove('seekable');
  image(Math.max(index,0));play.textContent='→';updateButton()
 };
 video.addEventListener('error',fallback);video.querySelector('source:last-child').addEventListener('error',fallback);
 document.addEventListener('visibilitychange',visible);
 if(window.IntersectionObserver){
  const observer=new IntersectionObserver(entries=>{
   active=entries[entries.length-1].isIntersecting;visible()
  },{threshold:0.04});
  if(belowFold&&document.readyState!=='complete'){
   window.addEventListener('pageshow',()=>requestAnimationFrame(()=>observer.observe(hero)),{once:true})
  }else observer.observe(hero);
 }
 agent.addEventListener?.('change',e=>{if(e.matches){stop();image(Math.max(0,index))}else if(!manual&&!conserve)resume()});
 refresh(0);
 if(video.error||(video.networkState===video.NETWORK_NO_SOURCE&&video.currentSrc)||!video.canPlayType('video/mp4')){
  fallback()
 }else if(!playing){
  image(0)
 }else if(!document.hidden&&!belowFold){
  prepare();
  if(active)run()
 }
 updateButton();
 // Keep the same video and controls when expanding, including the current chapter.
 const box=$('#cinema'),stage=$('.stage-home'),toggle=$('#enlarge');
 function moveStage(parent){
  const time=video.currentTime;
  if(parent.moveBefore){parent.moveBefore(stage,null);return}
  parent.append(stage);
  if(!bad){video.currentTime=time;if(playing)run()}
 }
 let filmScroll=0;
 function expand(on){
  if(on===box.open)return;
  if(on){
   filmScroll=window.scrollY;
   hero.style.height=hero.offsetHeight+'px';
   moveStage(box);box.showModal();
   document.documentElement.classList.add('theater-on');
  }else{
   moveStage(hero);box.close();hero.style.removeProperty('height');
   window.scrollTo({top:filmScroll,behavior:'instant'});
   document.documentElement.classList.remove('theater-on');
  }
  toggle.title=on?'Close expanded film':'Expand film with captions';toggle.setAttribute('aria-label',toggle.title);
  toggle.focus({preventScroll:true});
  if(playing)run()
 }
 toggle.addEventListener('click',()=>expand(!box.open));
 box.addEventListener('cancel',e=>{e.preventDefault();expand(false)});
 box.addEventListener('keydown',e=>{
  if(e.code==='KeyK'&&!e.repeat){e.preventDefault();play.click()}
 });
 $('#method-link').addEventListener('click',()=>{if(box.open)expand(false)});
})();

