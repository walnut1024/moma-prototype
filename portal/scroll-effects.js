import { whenMotionAllowed } from './page-motion.js';

(() => {
  const stats = document.querySelector('.fc-stats');
  const stage = document.querySelector('#features .motion-stage');
  const metrics = Array.from(stats.querySelectorAll('dd'), el => {
    const label = el.textContent.trim();
    const [, number, suffix] = /^(\d+)(\D*)$/.exec(label);
    return {el, label, value: Number(number), suffix};
  });

  let counted = false;
  whenMotionAllowed(() => {
    let tween;
    function restore() {
      metrics.forEach(({el, label}) => { el.textContent = label; });
    }
    const entry = new IntersectionObserver(([item]) => {
      if (!item.isIntersecting || item.intersectionRatio < .25 || counted) return;
      counted = true;
      entry.disconnect();
      const numbers = metrics.map(({el, label, suffix}) => {
        const accessible = document.createElement('span');
        accessible.className = 'metric-accessible';
        accessible.textContent = label;
        const visual = document.createElement('span');
        visual.setAttribute('aria-hidden', 'true');
        visual.textContent = '0' + suffix;
        el.replaceChildren(accessible, visual);
        return visual;
      });
      const frame = {progress: 0};
      tween = gsap.to(frame, {
        progress: 1, duration: 1.05, ease: 'power1.out',
        onUpdate() {
          metrics.forEach(({value, suffix}, i) => {
            numbers[i].textContent = Math.round(value * frame.progress) + suffix;
          });
        },
        onComplete: restore
      });
    }, {threshold: .25});
    if (!counted) entry.observe(stats);

    // Restart the existing flow at its first input when the illustration comes into view.
    stage.classList.add('flow-waiting');
    const flow = new IntersectionObserver(([item]) => {
      stage.classList.toggle('flow-waiting', item.intersectionRatio < .18);
    }, {threshold: .18});
    flow.observe(stage);
    return () => {
      entry.disconnect();
      flow.disconnect();
      tween?.kill();
      restore();
      stage.classList.remove('flow-waiting');
    };
  });
})();
