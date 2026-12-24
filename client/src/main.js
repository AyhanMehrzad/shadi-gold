import './styles/main.css';
import barba from '@barba/core';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { destroyAllLotties } from './lib/lottieManager.js';
import { initSharedChrome } from './lib/shell.js';
import { disposeAllThreeScenes } from './lib/threeStudio.js';
import { initAccount } from './pages/account.js';
import { initAtelier } from './pages/atelier.js';
import { initAuth } from './pages/auth.js';
import { initCollections } from './pages/collections.js';
import { initCheckout } from './pages/checkout.js';
import { initAbout } from './pages/about.js';
import { initHome } from './pages/home.js';
import { initInvoice } from './pages/invoice.js';
import { initProduct } from './pages/product.js';
import { initTrack } from './pages/track.js';
import { initVerify } from './pages/verify.js';

gsap.registerPlugin(ScrollTrigger);

const PAGE_CONTROLLERS = {
  home: initHome,
  collections: initCollections,
  product: initProduct,
  atelier: initAtelier,
  invoice: initInvoice,
  verify: initVerify,
  auth: initAuth,
  account: initAccount,
  checkout: initCheckout,
  track: initTrack,
  about: initAbout,
};

let lenis = null;

function initLenis() {
  if (lenis) {
    lenis.destroy();
    lenis = null;
  }
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;

  lenis = new Lenis({
    lerp: 0.085,
    smoothWheel: true,
  });
  lenis.on('scroll', ScrollTrigger.update);

  gsap.ticker.add((time) => {
    lenis?.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);
}

async function mountPage(container) {
  const ns = container?.dataset.barbaNamespace || 'home';
  initSharedChrome(ns);
  initLenis();
  const controller = PAGE_CONTROLLERS[ns];
  if (controller) {
    await controller(container);
  }
  ScrollTrigger.refresh();
}

const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

barba.init({
  preventRunning: true,
  prevent: ({ el }) => {
    const href = el?.getAttribute?.('href') || '';
    return el?.hasAttribute('data-no-barba') || href.startsWith('/admin') || href.startsWith('/api');
  },
  transitions: [
    {
      name: 'shadigold-emerald-curtain',
      async leave(data) {
        ScrollTrigger.getAll().forEach((st) => st.kill());
        disposeAllThreeScenes();
        destroyAllLotties();

        if (reducedMotion) return;
        const curtain = document.getElementById('sg-barba-curtain');
        if (curtain) {
          await gsap.fromTo(
            curtain,
            { opacity: 1, clipPath: 'inset(100% 0 0 0)' },
            { clipPath: 'inset(0% 0 0 0)', duration: 0.42, ease: 'power3.inOut' }
          );
        } else {
          await gsap.to(data.current.container, { opacity: 0, duration: 0.25 });
        }
      },
      async enter(data) {
        window.scrollTo(0, 0);
        await mountPage(data.next.container);

        if (reducedMotion) return;
        const curtain = document.getElementById('sg-barba-curtain');
        if (curtain) {
          await gsap.to(curtain, {
            clipPath: 'inset(0 0 100% 0)',
            duration: 0.46,
            ease: 'power3.inOut',
            onComplete: () => gsap.set(curtain, { opacity: 0 }),
          });
        } else {
          await gsap.from(data.next.container, { opacity: 0, duration: 0.3 });
        }
      },
    },
  ],
});

// Initial page boot
const initialContainer = document.querySelector('[data-barba="container"]');
mountPage(initialContainer);
