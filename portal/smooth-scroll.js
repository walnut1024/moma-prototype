import { motionAllowed, motionChanges } from './page-motion.js';

(() => {
  const desktop = matchMedia('(hover: hover) and (pointer: fine)');
  let scroll = null;

  function sync() {
    const enabled = desktop.matches && motionAllowed() && !document.hidden;
    if (enabled && !scroll) {
      scroll = new Lenis({
        autoRaf: true,
        smoothWheel: true,
        syncTouch: false,
        lerp: .09,
        allowNestedScroll: true,
        virtualScroll: ({deltaX, deltaY, event}) => !event.shiftKey && Math.abs(deltaY) >= Math.abs(deltaX)
      });
      scroll.on('scroll', ScrollTrigger.update);
    } else if (!enabled && scroll) {
      scroll.destroy();
      scroll = null;
    }
  }

  // Give native anchors and keyboard navigation priority over a pending wheel glide.
  function releaseWheel() {
    if (scroll && scroll.isScrolling === 'smooth') scroll.reset();
  }
  document.addEventListener('click', event => {
    if (event.target.closest('a[href^="#"]')) releaseWheel();
  }, true);
  document.addEventListener('keydown', event => {
    if (['Tab','Home','End','PageDown','PageUp','ArrowDown','ArrowUp',' '].includes(event.key)) releaseWheel();
  }, true);
  desktop.addEventListener('change', sync);
  motionChanges.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pageshow', sync);
  sync();
})();
