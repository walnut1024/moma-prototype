const preference = matchMedia('(prefers-reduced-motion: reduce)');
const button = document.querySelector('.page-motion-toggle');
let playInReducedMotion = true;

export const motionChanges = new EventTarget();
export const motionAllowed = () => !preference.matches || playInReducedMotion;

function sync() {
  document.documentElement.toggleAttribute('data-motion-override', preference.matches && playInReducedMotion);
  button.hidden = !preference.matches;
  button.textContent = playInReducedMotion ? '暂停页面动效' : '播放页面动效';
  motionChanges.dispatchEvent(new Event('change'));
}

button.addEventListener('click', () => {
  playInReducedMotion = !playInReducedMotion;
  sync();
});
preference.addEventListener('change', sync);
sync();

// GSAP reverts the scroll-linked effects when the viewer switches back to still mode.
export function whenMotionAllowed(setup) {
  let context;
  function update() {
    if (motionAllowed() && !context) context = gsap.context(setup);
    if (!motionAllowed() && context) {
      context.revert();
      context = undefined;
    }
  }
  motionChanges.addEventListener('change', update);
  update();
}
