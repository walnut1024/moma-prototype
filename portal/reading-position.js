import { motionAllowed, whenMotionAllowed } from './page-motion.js';

(() => {
  const header = document.querySelector('.topbar');
  const main = document.querySelector('main');
  const directory = document.querySelector('.portal-directory');
  const links = [...directory.querySelectorAll('nav a')];
  const sections = links.map(link => document.querySelector(link.hash));
  const marks = links.map(() => document.createElement('i'));
  directory.querySelector('.directory-marks').append(...marks);
  sections.forEach(section => { section.tabIndex = -1; });
  let current = -1;

  function highlightSection() {
    const line = header.getBoundingClientRect().bottom + 24;
    const tops = sections.map(section => section.getBoundingClientRect().top);
    // A short final chapter may never reach the reading line on a tall screen.
    const remaining = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    const atEnd = remaining <= 1;
    const index = atEnd ? links.length - 1 : Math.max(0, tops.findLastIndex(top => top <= line));
    if (index !== current) {
      links[current]?.removeAttribute('aria-current');
      marks[current]?.classList.remove('current');
      links[index].setAttribute('aria-current', 'location');
      marks[index].classList.add('current');
      current = index;
    }
    if (directory.open && motionAllowed()) {
      const end = tops[index + 1] ?? line + remaining;
      const progress = atEnd ? 1 : (line - tops[index]) / Math.max(1, end - tops[index]);
      directory.style.setProperty('--read', Math.max(0, Math.min(100, progress * 100)) + '%');
    }
  }
  directory.addEventListener('toggle', highlightSection);
  window.addEventListener('scroll', highlightSection, { passive: true });
  const layout = new ResizeObserver(highlightSection);
  layout.observe(main);
  layout.observe(header);

  if (!window.gsap || !window.ScrollTrigger) return;
  gsap.registerPlugin(ScrollTrigger);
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

  new ResizeObserver(() => ScrollTrigger.refresh(true)).observe(main);
})();
