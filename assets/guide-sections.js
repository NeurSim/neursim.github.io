/* The guide is one scrollable document. Native fragments handle navigation,
   keyboard focus, reloads and history. Only the reading position needs JS. */
(() => {
  const bar = document.querySelector('.jump-band');
  const sections = [...bar.querySelectorAll('a[href^="#"]')]
    .map(link => [link, document.getElementById(link.hash.slice(1))])
    .filter(([, section]) => section);
  const example = document.getElementById('resources');
  let pending = false;
  function highlight() {
    pending = false;
    const edge = Math.max(document.querySelector('header').getBoundingClientRect().bottom,
      bar.getBoundingClientRect().bottom) + 24;
    const bottom = Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 1;
    let current = sections[0];
    for (const item of sections) {
      if (bottom || item[1].getBoundingClientRect().top <= edge) current = item;
    }
    for (const item of sections) {
      if (item === current) {
        if (!item[0].hasAttribute('aria-current')) item[0].setAttribute('aria-current','location');
      } else item[0].removeAttribute('aria-current');
    }
  }
  function schedule() {
    if (pending) return;
    pending = true;
    requestAnimationFrame(highlight);
  }
  function fragment() {
    if (example && location.hash === '#resources') example.open = true;
    schedule();
  }
  window.addEventListener('hashchange', fragment);
  window.addEventListener('pageshow', fragment);
  window.addEventListener('scroll', schedule, {passive:true});
  window.addEventListener('resize', schedule);
  document.addEventListener('toggle', schedule, true);
  fragment();
})();
