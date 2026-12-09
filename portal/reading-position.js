import { motionAllowed, whenMotionAllowed } from './page-motion.js';

(() => {
  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);

  const header = document.querySelector('.topbar');
  const main = document.querySelector('main');
  const links = [...header.querySelectorAll('nav a:not(.nav-action)')];
  const sections = links.map(link => document.querySelector(link.hash));
  const readingLine = () => 'top top+=' + (header.offsetHeight + 24);
  const syncInset = () => document.documentElement.style.setProperty('--reading-inset', header.offsetHeight + 'px');
  syncInset();

  links.forEach((link, i) => {
    ScrollTrigger.create({
      trigger: sections[i],
      start: readingLine,
      endTrigger: sections[i + 1] || main.querySelector('.closing'),
      end: readingLine,
      onToggle(self) {
        if (self.isActive) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      },
      onUpdate(self) {
        if (motionAllowed()) link.style.setProperty('--read', self.progress.toFixed(3));
      }
    });
  });

  whenMotionAllowed(() => {
    document.querySelectorAll('.fc-adv-art').forEach(frame => {
      const travel = () => Math.min(10, parseFloat(getComputedStyle(frame).paddingTop) - 1);
      gsap.fromTo(frame.querySelector('img'), {y: () => travel()}, {
        y: () => -travel(),
        ease: 'none',
        scrollTrigger: {trigger: frame, start: 'top bottom', end: 'bottom top', scrub: true, invalidateOnRefresh: true}
      });
    });
  });

  new ResizeObserver(() => {
    syncInset();
    ScrollTrigger.refresh(true);
  }).observe(header);
  new ResizeObserver(() => ScrollTrigger.refresh(true)).observe(main);
})();
