/* One active chapter, with a native video player when JavaScript is unavailable. */
(() => {
  'use strict';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const demos = [];
  const clock = t => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2,'0');
  let requested = 0;
  const reevaluate = () => {
    if (!requested) requested = requestAnimationFrame(update);
  };
  const otherPause = owner => {
    for (const item of demos) if (item !== owner) item.video.pause();
  };
  function play(item, manual) {
    if (manual) {
      item.hold = false;
      item.chosen = true;
    }
    otherPause(item);
    const p = item.video.play();
    if (p) p.catch(e => {
      if (e.name !== 'AbortError') item.hold = true;
      item.state();
    });
  }
  function update() {
    requested = 0;
    const band = document.querySelector('.jump-band');
    const head = document.querySelector('header');
    const nav = band && band.getBoundingClientRect();
    const h = head ? Math.max(0,head.getBoundingClientRect().bottom) : 0;
    const top = nav && nav.top <= h + 2 ? Math.max(h,nav.bottom) : h;
    let active = null, best = 0;
    for (const item of demos) {
      const v = item.video, rect = v.getBoundingClientRect();
      const full = item.frame.classList.contains('is-full');
      const visible = Math.max(0,Math.min(innerHeight,rect.bottom) - Math.max(top,rect.top));
      const fraction = full ? 1 : visible / Math.max(1,Math.min(rect.height,innerHeight-top));
      if (!fraction || document.hidden) {
        if (!fraction) item.chosen = false;
        continue;
      }
      if (item.hold || v.error) continue;
      const wants = item.chosen || full;
      if (!wants && (motion.matches || navigator.connection?.saveData || fraction < .55)) continue;
      const rank = fraction + (wants ? 2 : 0) + (full ? 4 : 0);
      if (rank > best) {best = rank; active = item;}
    }
    otherPause(active);
    if (active && active.video.paused && !active.seeking) play(active,false);
  }
  for (const frame of document.querySelectorAll('.track-demo .demo-player')) {
    const video = frame.querySelector('video');
    if (!video || typeof video.play !== 'function') continue;
    const title = frame.dataset.track;
    const tools = document.createElement('div');
    tools.className = 'demo-tools';
    tools.innerHTML = `
      <button type="button" class="demo-play" aria-label="Play ${title} demo" title="Play">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path class="play-icon" d="M5 3.5Q5 1.7 6.6 2.6L21 11.1Q22.4 12 21 12.9L6.6 21.4Q5 22.3 5 20.5Z"/><path class="pause-icon" d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg>
      </button>
      <button type="button" class="demo-replay" aria-label="Replay ${title} demo" title="Replay">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.8 4.8v5h5M4 9.5a8.4 8.4 0 1 1 .5 6"/></svg>
      </button>
      <input type="range" min="0" step="0.1" value="0" aria-label="Seek in ${title} demo">
      <span class="demo-time" aria-hidden="true"><span></span><span></span></span>
      <button type="button" class="demo-expand" aria-label="View ${title} demo fullscreen" title="Fullscreen">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path class="full-icon" d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/><path class="exit-icon" d="M9 4v5H4m16 0h-5V4m0 16v-5h5M4 15h5v5"/></svg>
      </button>`;
    const toggle = tools.querySelector('.demo-play'), expand = tools.querySelector('.demo-expand');
    const bar = tools.querySelector('input');
    const [now,total] = tools.querySelectorAll('.demo-time span');
    const item = {frame, video, chosen:false, hold:false, seeking:false, state};
    demos.push(item);
    frame.appendChild(tools);
    function state() {
      const playing = !(video.paused || video.ended);
      frame.classList.toggle('is-playing',playing);
      toggle.title = playing ? 'Pause' : 'Play';
      toggle.setAttribute('aria-label',toggle.title+' '+title+' demo');
    }
    function showTime() {
      const len = Number.isFinite(video.duration) ? video.duration : Number(frame.dataset.seconds);
      const t = item.seeking ? +bar.value : video.currentTime;
      bar.max = len;
      if (!item.seeking) bar.value = t;
      bar.style.setProperty('--played',Math.min(100,100*t/len)+'%');
      now.textContent = clock(t);
      total.textContent = clock(len);
      bar.setAttribute('aria-valuetext',clock(t)+' of '+clock(len));
    }
    function switchPlay() {
      if (video.paused) play(item,true);
      else {item.hold = true; item.chosen = false; video.pause();}
    }
    toggle.addEventListener('click',switchPlay);
    video.addEventListener('click',switchPlay);
    tools.querySelector('.demo-replay').addEventListener('click',() => {
      video.currentTime = 0;
      play(item,true);
    });
    bar.addEventListener('pointerdown',() => {item.seeking = true;});
    function endSeek(){item.seeking = false;showTime();}
    for (const e of ['pointerup','pointercancel','change','blur','lostpointercapture']) bar.addEventListener(e,endSeek);
    bar.addEventListener('input',() => {
      if (video.readyState === 0) video.preload = 'auto';
      video.currentTime = +bar.value;
      showTime();
    });
    // Fill the page immediately, including in embedded browsers without native fullscreen.
    function enlarge(on) {
      if (on === frame.classList.contains('is-full')) return;
      const figure = frame.parentElement;
      if (on) {
        figure.style.minHeight = figure.offsetHeight+'px';
        frame.setAttribute('role','dialog');
        frame.setAttribute('aria-label',title+' demo');
        frame.setAttribute('aria-modal','true');
      } else {
        figure.style.removeProperty('min-height');
        for (const k of ['role','aria-label','aria-modal']) frame.removeAttribute(k);
      }
      document.documentElement.classList.toggle('demo-expanded',on);
      frame.classList.toggle('is-full',on);
      expand.title = on ? 'Exit fullscreen' : 'Fullscreen';
      expand.setAttribute('aria-label',on ? 'Exit fullscreen' : 'View '+title+' demo fullscreen');
      expand.focus({preventScroll:true});
      reevaluate();
    }
    function shrink() {
      if (document.fullscreenElement === frame) document.exitFullscreen().catch(()=>{});
      enlarge(false);
    }
    expand.addEventListener('click',() => {
      if (frame.classList.contains('is-full')) return shrink();
      enlarge(true);
      if (document.fullscreenEnabled && frame.requestFullscreen) {
        frame.requestFullscreen().catch(()=>{ /* The in-page view remains available. */ });
      }
    });
    document.addEventListener('fullscreenchange',() => {
      if (document.fullscreenElement === frame) item.native = true;
      else if (item.native) {item.native = false; enlarge(false);}
    });
    document.addEventListener('keydown',e => {
      if (!frame.classList.contains('is-full')) return;
      if (e.key==='Escape') {e.preventDefault(); shrink();}
      if (e.key==='Tab' && e.shiftKey && document.activeElement===toggle) {
        e.preventDefault(); expand.focus();
      } else if (e.key==='Tab' && !e.shiftKey && document.activeElement===expand) {
        e.preventDefault(); toggle.focus();
      }
    });
    video.addEventListener('play',() => {otherPause(item);state();});
    video.addEventListener('pause',state);
    video.addEventListener('ended',() => {item.hold = true; state();});
    for (const e of ['timeupdate','loadedmetadata','seeked']) video.addEventListener(e,showTime);
    function fallback() {
      tools.hidden = true;
      frame.classList.remove('has-tools');
      frame.querySelector('.demo-error').hidden = false;
      video.controls = true;
    }
    video.addEventListener('error',fallback);
    video.muted = true;
    video.controls = false;
    video.loop = !motion.matches;
    frame.classList.add('has-tools');
    if (video.error) fallback();
    state(); showTime();
  }
  if (!demos.length) return;
  function preference() {
    for (const item of demos) item.video.loop = !motion.matches;
    reevaluate();
  }
  motion.addEventListener?.('change',preference);
  for (const e of ['load','resize','scroll','pageshow','hashchange']) window.addEventListener(e,reevaluate,{passive:true});
  window.addEventListener('pagehide',() => otherPause(null));
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) otherPause(null);
    else reevaluate();
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(reevaluate,{threshold:[0,.25,.55,.9]});
    demos.forEach(({video}) => observer.observe(video));
  }
  reevaluate();
})();
