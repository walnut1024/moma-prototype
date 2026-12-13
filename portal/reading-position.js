import { whenMotionAllowed } from './page-motion.js';

(() => {
  const header = document.querySelector('.topbar');
  const main = document.querySelector('main');
  const links = [...document.querySelectorAll('.portal-anchors a')];
  const sections = links.map(link => document.querySelector(link.hash));
  sections.forEach(section => { section.tabIndex = -1; });
  let current = -1;

  function highlightSection() {
    const line = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) + 24;
    const tops = sections.map(section => section.getBoundingClientRect().top);
    // A short final chapter may never reach the reading line on a tall screen.
    const remaining = document.documentElement.scrollHeight - window.innerHeight - window.scrollY;
    const atEnd = remaining <= 1;
    const index = atEnd ? links.length - 1 : Math.max(0, tops.findLastIndex(top => top <= line));
    if (index !== current) {
      links[current]?.removeAttribute('aria-current');
      links[index].setAttribute('aria-current', 'location');
      current = index;
    }
  }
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
