/* Workshop film and accessible chapter controls. */
(()=>{
 'use strict';
 const $=q=>document.querySelector(q), all=q=>Array.from(document.querySelectorAll(q));
 const video=$('#journey'),still=$('#film-still'),hero=$('.premiere'),play=$('#play-film');
 if(!video)return;
 const chapters=[[0, 1.5, "ARKitScenes · 47330990", "The camera records color and depth in the same room.", "A recorded view of a wooden coffee table in front of a green sofa."], [10.3, 11.0, "Physical simulation", "Collision shapes give the reconstructed objects physical boundaries.", "A cutaway of the simulated home shows Sharpa North in the kitchen."], [28.7, 29.23, "Robot learning", "The cup lands on one edge and tips over.", "An orange cup meets the table at an angle beside a vertical reference line."]];
 const cues=[[0, "ARKitScenes · 47330990", "The camera records color and depth in the same room."], [1.91, "Depth to points", "Depth places each image sample in 3D."], [4.6, "Camera tracking", "Camera poses align the views in a common coordinate system."], [7.72, "A connected home", "The combined views connect the lounge and kitchen."], [10.3, "Physical simulation", "Collision shapes give the reconstructed objects physical boundaries."], [11.15, "Sharpa North", "North approaches a sealed cup on the dining table."], [12.8, "Contact and friction", "The fingers grip the cup and lift it clear of the table."], [15.75, "Mobile manipulation", "North looks toward the passage before turning."], [19.55, "Gaze and motion", "The robot looks ahead as it rounds the armchair."], [22.1, "Approach", "North slows near the coffee table."], [23.25, "Two hands, one object", "One hand steadies the cup. The other grips the lid."], [25.1, "Contact and rotation", "The lid rises as the hands turn in opposite directions."], [26.8, "Lid release", "A quarter turn frees the lid."], [28.7, "Trial 1  ·  34°", "The cup lands on one edge and tips over."], [31.8, "Rewind", "Same grasp."], [32.2, "Adjust the wrist", "Less tilt."], [32.8, "Trial 2  ·  18°", "The cup rocks back upright."], [35.3, "Rewind", "Same grasp."], [35.7, "Adjust the wrist", "Level the base."], [36.3, "Trial 3  ·  0.7°", "The cup lands almost flat and stays upright on release."], [38.7, "Stable release", "The cup and lid rest side by side."]];
 const stillPath=i=>'assets/home/scene'+i+'.webp';
 const stages=all('[data-scene]'),agent=matchMedia('(prefers-reduced-motion: reduce)');
 const conserve=navigator.connection?.saveData||matchMedia('(prefers-reduced-data: reduce)').matches;
 let index=-1,playing=!agent.matches&&!conserve,stuck=false,active=!window.IntersectionObserver,queued=0,manual=false,bad=false;
 video.muted=true;video.defaultMuted=true;
 const clip=(a)=>Math.min(1,Math.max(a,0));
 const updateButton=()=>{
  play.classList.toggle('rest',!playing||stuck);
  play.title=bad?'Next still':playing&&!stuck?'Pause animation':'Play animation';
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
  const shift=11.7*ease(clip((t-1.91)/3.44))*(1-ease(clip((t-11.5)/1.3)))+6*ease(clip((t-15.1)/.7))*(1-ease(clip((t-23.25)/.65)));
  hero.style.setProperty('--nudge',shift.toFixed(2)+'%');
  const keys=[[4.7,0],[5.3,9],[6.86,34],[9.44,69.5],[10.04,90]];
  let views=0;
  if(t>=4.7&&t<10.30){
   let stamp=90;
   for(let i=1;i<keys.length;i++){const [u,a]=keys[i-1],[v,b]=keys[i];if(t<v){stamp=a+(b-a)*(t-u)/(v-u);break}}
   views=Math.min(449,1+Math.floor(stamp*5))
  }
  if(views!==nViews){
   nViews=views;coverage.hidden=!views;
   if(views){viewLabel.textContent=String(views).padStart(3,'0')+' / 449 frames';coverage.style.setProperty('--seen',views/449*100+'%')}
  }
  if(index!==n||$('#scene-source').textContent!==place){
   index=n;$('#scene-source').textContent=place;$('#scene-caption').textContent=phrase;
   for(let i=0;i<stages.length;i++)stages[i].setAttribute('aria-pressed',String(i===n));
   if(!still.hidden){still.src=stillPath(n);still.alt=chapters[n][4]}
  }
  const frac=clip((t-chapters[n][0])/((chapters[n+1]?.[0]??40)-chapters[n][0]));
  stages.forEach((b,i)=>b.style.setProperty('--done',String(i<n?1:i===n?frac:0)));
  if(Math.floor(t)!==lastSecond){lastSecond=Math.floor(t);$('#loop-time').textContent=String(lastSecond).padStart(2,'0')+' / 40'}
 }
 function image(n){
  still.alt=chapters[n][4];still.src=stillPath(n);still.hidden=false;
  video.style.visibility='hidden';refresh(chapters[n][1],n)
 }
 function run(){
  if(!active||document.hidden||!playing||bad)return;
  video.play().catch(e=>{if(e.name!=='AbortError'){stuck=true;playing=false;updateButton();image(Math.max(0,index))}})
 }
 function draw(){
  queued=0;
  if(!video.paused&&active&&!document.hidden&&!video.seeking){
   if(video.readyState>=2&&video.currentTime>.04){still.hidden=true;video.style.visibility='visible'}
   if(video.readyState>=2)refresh(Math.floor(video.currentTime*20)/20);
  }
  if(!video.paused&&active&&!document.hidden)queued=requestAnimationFrame(draw)
 }
 function resume(){
  playing=true;stuck=false;manual=true;
  if(!still.hidden){video.style.visibility='visible';video.currentTime=chapters[Math.max(0,index)][1]}
  updateButton();run()
 }
 function stop(){manual=true;playing=false;video.pause();updateButton()}
 function choose(j){
  const n=(j+chapters.length)%chapters.length;
  manual=true;
  if(!playing||bad){
   image(n)
  }else{
   refresh(chapters[n][0]+.035,n);
   video.currentTime=chapters[n][0]+.035;run()
  }
 }
 function visible(){
  if(!active||document.hidden){video.pause();return}
  if(playing)run()
 }
 play.addEventListener('click',()=>{if(bad)choose(index+1);else if(playing&&!stuck)stop();else resume()});
 stages.forEach((b,i)=>b.addEventListener('click',()=>choose(i)));
 $('#film-next').addEventListener('click',()=>choose(index+1));
 $('#steps-film').addEventListener('keydown',e=>{
  if(!['ArrowRight','ArrowLeft','Home','End'].includes(e.key))return;
  e.preventDefault();const n=e.key==='Home'?0:e.key==='End'?2:(index+(e.key==='ArrowRight'?1:2))%3;
  choose(n);stages[n].focus()
 });
 video.addEventListener('playing',()=>{stuck=false;updateButton();if(!queued)queued=requestAnimationFrame(draw)});
 video.addEventListener('seeked',()=>{if(playing&&active){still.hidden=true;video.style.visibility='visible';refresh(video.currentTime)}});
 const fallback=()=>{bad=true;playing=false;image(Math.max(index,0));play.textContent='→';updateButton()};
 video.addEventListener('error',fallback);video.querySelector('source:last-child').addEventListener('error',fallback);
 document.addEventListener('visibilitychange',visible);
 if(window.IntersectionObserver){
  const observer=new IntersectionObserver(entries=>{
   active=entries[entries.length-1].isIntersecting;visible()
  },{threshold:0.04});
  const target=document.getElementById(location.hash.slice(1));
  if(target && hero.compareDocumentPosition(target)&Node.DOCUMENT_POSITION_FOLLOWING && !hero.contains(target) && document.readyState!=='complete'){
   window.addEventListener('pageshow',()=>requestAnimationFrame(()=>observer.observe(hero)),{once:true})
  }else observer.observe(hero);
 }
 agent.addEventListener?.('change',e=>{if(e.matches){stop();image(Math.max(0,index))}else if(!manual&&!conserve)resume()});
 refresh(0);updateButton();
 if(video.error||!video.canPlayType('video/mp4'))fallback();else if(!playing)image(0);else if(active)run();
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

