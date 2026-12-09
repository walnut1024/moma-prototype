(() => {
  'use strict';
  const section = document.querySelector('#features');
  const showcase = section.querySelector('.feature-showcase');
  const rail = section.querySelector('.feature-rail');
  const tabs = [...rail.querySelectorAll('[role="tab"]')];
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
  const play = section.querySelector('.feature-play');

  const stage = section.querySelector('.motion-stage');
  const field = stage.querySelector('canvas');

  // Rasterize the filaments once. The compositor moves the finished light field.
  function drawLightField(canvas) {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.width, h = canvas.height;
    const filaments = document.createElement('canvas');
    filaments.width = w;
    filaments.height = h;
    const pen = filaments.getContext('2d');
    if (!pen) return;
    pen.scale(w / 1200, h / 600);
    for (let row = 0; row < 67; row++) {
      const t = row / 66;
      const edge = Math.exp(-Math.pow((t - .16) / .13, 2));
      const band = pen.createLinearGradient(0, 0, 1200, 0);
      band.addColorStop(0, 'rgba(69,85,252,.06)');
      band.addColorStop(.24, 'rgba(62,112,255,.64)');
      band.addColorStop(.49, 'rgba(119,113,255,.86)');
      band.addColorStop(.63, edge > .45 ? '#efe6ff' : '#a5a3ff');
      band.addColorStop(.78, edge > .45 ? '#ffc5a7' : '#ad97ff');
      band.addColorStop(1, 'rgba(117,96,220,.18)');
      pen.strokeStyle = band;
      pen.globalAlpha = .24 + .27 * (1 - t) + .42 * edge;
      pen.lineWidth = .75 + edge * .7;
      pen.setLineDash(row % 4 === 1 ? [1.1, 2.5] : []);
      pen.beginPath();
      pen.moveTo(-80, 465 + t * 170);
      pen.bezierCurveTo(124, 509 + t * 156, 393, 316 + t * 216, 684, 369 + t * 76);
      pen.bezierCurveTo(890, 394 - t * 13, 1024, 494 + t * 46, 1290, 531 + t * 118);
      pen.stroke();
    }
    ctx.save();
    ctx.filter = 'blur(11px)';
    ctx.globalAlpha = .8;
    ctx.drawImage(filaments, 0, 0);
    ctx.restore();
    ctx.drawImage(filaments, 0, 0);
  }

  function select(index, focus = false) {
    stage.dataset.lightScene = tabs[index].id.slice(8);
    tabs.forEach((tab, i) => {
      const current = index === i;
      tab.setAttribute('aria-selected', String(current));
      tab.tabIndex = current ? 0 : -1;
      panels[i].hidden = !current;
    });
    showcase.style.setProperty('--stage-position', String(index * 2 + 1));
    if (focus) tabs[index].focus({preventScroll:true});
  }
  rail.addEventListener('click', event => {
    const tab = event.target.closest('[role="tab"]');
    if (tab) select(tabs.indexOf(tab));
  });
  rail.addEventListener('keydown', event => {
    const current = tabs.indexOf(event.target);
    const destination = {
      ArrowDown: (current + 1) % tabs.length,
      ArrowUp: (current + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1
    }[event.key];
    if (current < 0 || destination === undefined) return;
    event.preventDefault();
    select(destination, true);
    tabs[destination].scrollIntoView({block:'nearest'});
  });
  document.querySelectorAll('a[data-capability]').forEach(link => link.addEventListener('click', event => {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    const index = tabs.findIndex(tab => tab.id === 'feature-' + link.dataset.capability);
    if (index >= 0) select(index, event.detail === 0);
  }));
  function openRouteAnchor() {
    if (location.hash !== '#experience') return;
    select(tabs.indexOf(document.getElementById('feature-routing')));
    document.getElementById('experience').scrollIntoView({block:'center', behavior:'instant'});
  }
  window.addEventListener('hashchange', openRouteAnchor);
  openRouteAnchor();
  play.addEventListener('click', () => {
    const paused = section.classList.toggle('motion-paused');
    const label = paused ? '继续播放业务动效' : '暂停业务动效';
    play.dataset.paused = String(paused);
    play.setAttribute('aria-label', label);
    play.title = label;
  });
  let inView = true;
  let fieldReady = false;
  function prepareField() {
    if (fieldReady) return;
    fieldReady = true;
    drawLightField(field);
  }
  function visibility() { section.classList.toggle('motion-away', !inView || document.hidden); }
  document.addEventListener('visibilitychange', visibility);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) prepareField();
      visibility();
    }).observe(showcase);
  } else {
    prepareField();
  }
})();
