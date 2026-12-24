import lottie from 'lottie-web';

const activeAnimations = new Set();

export function mountLottie(container, path, { loop = true, autoplay = true } = {}) {
  if (!container) return null;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const anim = lottie.loadAnimation({
    container,
    renderer: 'svg',
    loop: reduced ? false : loop,
    autoplay: reduced ? false : autoplay,
    path,
  });
  if (reduced) {
    anim.addEventListener('DOMLoaded', () => {
      anim.goToAndStop(Math.floor(anim.totalFrames * 0.8), true);
    });
  }
  activeAnimations.add(anim);
  return anim;
}

export function destroyAllLotties() {
  for (const anim of activeAnimations) {
    try {
      anim.destroy();
    } catch {
      // ignore
    }
  }
  activeAnimations.clear();
}
