import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { apiFetch } from '../lib/api.js';
import { mountBoutiqueShowcase3D } from '../lib/boutiqueShowcase3D.js';
import { addToCart, getSelectedPaymentMode } from '../lib/cart.js';
import { formatGrams, formatToman, GEM_PRESETS, METAL_PRESETS } from '../lib/format.js';
import { computeLocalItemPrice, subscribeLivePrices } from '../lib/livePriceStore.js';
import { bindProductCardActions, renderProductCard } from '../lib/productCard.js';
import { openBagDrawer, showToast } from '../lib/shell.js';
import { mountShadiGold3DLogoBanner, registerThreeScene } from '../lib/threeStudio.js';

gsap.registerPlugin(ScrollTrigger);

function getRelativeMetrics(el, wrapper) {
  const er = el.getBoundingClientRect();
  const wr = wrapper.getBoundingClientRect();
  return {
    cx: er.left - wr.left + er.width / 2,
    cy: er.top - wr.top + er.height / 2,
    w: er.width,
    h: er.height,
  };
}

function initJewelryFlight(container) {
  const wrapper = container.querySelector('#hero-duo-flight');
  const layer = container.querySelector('#flight-layer');
  const duoBanner = container.querySelector('#signature-duo-banner');
  const flyRing = container.querySelector('#fly-ring');
  const flyNecklace = container.querySelector('#fly-necklace');
  const startRing = container.querySelector('#hero-slot-ring');
  const startNecklace = container.querySelector('#hero-slot-necklace');
  const endRing = container.querySelector('#duo-slot-ring');
  const endNecklace = container.querySelector('#duo-slot-necklace');

  if (!wrapper || !layer || !duoBanner || !flyRing || !flyNecklace || !startRing || !startNecklace || !endRing || !endNecklace) {
    return;
  }

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const mm = gsap.matchMedia();

  mm.add('(min-width: 960px)', () => {
    if (reduced) {
      wrapper.classList.remove('flight-active');
      return;
    }

    wrapper.classList.add('flight-active');

    const setupFlight = (flyEl, startSlot, endSlot, initRot, glowEl, arcOffsetX) => {
      const size = 216;
      const calcStart = () => {
        const s = getRelativeMetrics(startSlot, wrapper);
        return { x: s.cx - size / 2, y: s.cy - size / 2 };
      };
      const calcEnd = () => {
        const e = getRelativeMetrics(endSlot, wrapper);
        const endSize = Math.min(220, Math.max(176, Math.min(e.w, e.h) * 0.92));
        return {
          x: e.cx - size / 2,
          y: e.cy - size / 2,
          scale: endSize / size,
        };
      };

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: wrapper,
          start: 'top top',
          endTrigger: duoBanner,
          end: 'center 56%',
          scrub: 0.72,
          invalidateOnRefresh: true,
        },
      });

      tl.fromTo(
        flyEl,
        {
          x: () => calcStart().x,
          y: () => calcStart().y,
          scale: 0.94,
          rotation: initRot,
          transformOrigin: 'center center',
        },
        {
          x: () => (calcStart().x + calcEnd().x) / 2 + arcOffsetX,
          y: () => (calcStart().y + calcEnd().y) / 2 - 22,
          scale: 1.08,
          rotation: initRot * 0.28,
          duration: 0.5,
          ease: 'power1.inOut',
        },
        0
      ).to(
        flyEl,
        {
          x: () => calcEnd().x,
          y: () => calcEnd().y,
          scale: () => calcEnd().scale,
          rotation: 0,
          duration: 0.5,
          ease: 'power2.out',
        },
        0.5
      );

      if (glowEl) {
        gsap.fromTo(
          glowEl,
          { opacity: 0.16, scale: 0.72 },
          {
            opacity: 1,
            scale: 1.12,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: duoBanner,
              start: 'top 82%',
              end: 'center 56%',
              scrub: 0.65,
              invalidateOnRefresh: true,
            },
          }
        );
      }
    };

    gsap.set([flyRing, flyNecklace], { width: 216, height: 216 });
    setupFlight(flyRing, startRing, endRing, -13, endRing.querySelector('.pedestal-glow'), -38);
    setupFlight(flyNecklace, startNecklace, endNecklace, 9, endNecklace.querySelector('.pedestal-glow'), 38);

    const bgPhoto = container.querySelector('.hero-bg-photo');
    if (bgPhoto) {
      gsap.to(bgPhoto, {
        yPercent: 12,
        scale: 1.06,
        ease: 'none',
        scrollTrigger: {
          trigger: wrapper,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });
    }

    gsap.to(container.querySelectorAll('.hero-flank-copy, .hero-scroll-cue'), {
      opacity: 0,
      y: -14,
      ease: 'none',
      scrollTrigger: {
        trigger: wrapper,
        start: 'top top',
        end: '24% top',
        scrub: true,
      },
    });

    const refreshLater = () => ScrollTrigger.refresh();
    window.addEventListener('load', refreshLater, { once: true });
    if (document.fonts?.ready) document.fonts.ready.then(refreshLater);
    const ro = new ResizeObserver(() => ScrollTrigger.refresh());
    ro.observe(wrapper);

    return () => {
      wrapper.classList.remove('flight-active');
      ro.disconnect();
      window.removeEventListener('load', refreshLater);
    };
  });

  mm.add('(max-width: 959px)', () => {
    wrapper.classList.remove('flight-active');
  });
}

function addProductToBag(prod, metalOverride, gemOverride) {
  const mode = getSelectedPaymentMode();
  const calc = computeLocalItemPrice(prod, mode);
  addToCart({
    productId: prod.id,
    slug: prod.slug,
    titleFa: prod.titleFa,
    netWeightGrams: prod.netWeightGrams,
    goldKarat: prod.goldKarat,
    ojratType: prod.ojratType,
    ojratValue: prod.ojratValue,
    profitPercent: prod.profitPercent,
    vatPercent: prod.vatPercent,
    stonePriceIrt: prod.stonePriceIrt,
    selectedMetal: metalOverride || prod.defaultMetal,
    selectedGem: gemOverride || prod.defaultGem,
    unitTotalIrt: calc.totalIrt || prod.pricing.totalIrt,
  });
  showToast(`«${prod.titleFa}» به کیف مخمل اضافه شد.`);
  openBagDrawer();
}

export async function initHome(container) {
  // 1. Mount museum-grade frameless 3D SHADIGOLD Logo Banner dead center
  const logoHost = container.querySelector('#hero-3d-logo');
  if (logoHost) {
    mountShadiGold3DLogoBanner(logoHost);
  }

  // 2. Calm Hero Entrance (respects prefers-reduced-motion)
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gsap.from(container.querySelectorAll('[data-hero-anim]'), {
      y: 22,
      opacity: 0,
      duration: 0.82,
      stagger: 0.08,
      ease: 'power3.out',
      clearProps: 'transform,opacity',
    });
  }

  // 3. Activate GSAP ScrollTrigger Ring & Necklace Flight into Signature Duo Product Banner
  initJewelryFlight(container);

  // 4. Load Live-Priced Catalog for Duo Banner, 3D Boutique Showcase & Bestsellers Grid
  const grid = container.querySelector('#home-bestsellers-grid');
  let items = [];
  try {
    const data = await apiFetch('/api/products?sort=bestseller');
    items = data.items || [];
  } catch {
    if (grid) grid.innerHTML = '<p class="muted-dark" style="grid-column:1/-1;text-align:center;">در حال بارگذاری محصولات...</p>';
    return;
  }

  // Hydrate Signature Duo live prices & Quick-Add buttons
  const duoSlugs = ['solitaire-royal-tabriz-ring', 'minimal-gift-teardrop-necklace'];
  for (const slug of duoSlugs) {
    const prod = items.find((p) => p.slug === slug);
    if (!prod) continue;
    const priceEl = container.querySelector(`[data-duo-price="${slug}"]`);
    if (priceEl) priceEl.textContent = formatToman(prod.pricing.totalIrt);
    container.querySelector(`[data-duo-add="${slug}"]`)?.addEventListener('click', () => addProductToBag(prod));
  }

  // Hydrate Bestsellers 4-card grid
  if (grid) {
    const picks = items.slice(0, 4);
    grid.innerHTML = picks.length
      ? picks.map(renderProductCard).join('')
      : '<p class="muted-dark" style="grid-column:1/-1;text-align:center;">محصولی برای نمایش یافت نشد.</p>';
    bindProductCardActions(grid);
  }

  // 5. Mount Asymmetrical Two-Column 3D Boutique Showcase + Game-like Inspector Banner
  const boutiqueHost = container.querySelector('#boutique-3d-host');
  const inspector = container.querySelector('#boutique-inspector');
  const hoverTip = container.querySelector('#boutique-hover-tip');
  const chipRail = container.querySelector('#boutique-chip-rail');
  const orbitToggle = container.querySelector('#boutique-orbit-toggle');
  const showcaseProducts = items.filter((p) => p.showcaseSlot);

  let activeProduct = null;
  let activeSlotId = null;
  let activeMetal = 'yellow-gold';
  let activeGem = 'diamond';
  let showcase = null;

  const updateInspectorPricing = () => {
    if (!activeProduct || !inspector || inspector.hidden) return;
    const mode = getSelectedPaymentMode();
    const calc = computeLocalItemPrice(activeProduct, mode);
    const set = (id, txt) => {
      const el = container.querySelector(id);
      if (el) el.textContent = txt;
    };
    set('#insp-gold-base', formatToman(calc.goldBaseIrt));
    set('#insp-ojrat', formatToman(calc.ojratIrt + calc.stoneIrt));
    set('#insp-profit', formatToman(calc.profitIrt));
    set('#insp-vat', calc.vatIrt === 0 ? '۰ تومان (معاف)' : formatToman(calc.vatIrt));
    set('#insp-total', formatToman(calc.totalIrt));
  };

  const openInspector = (prod, slotId) => {
    if (!inspector || !prod) return;
    activeProduct = prod;
    activeSlotId = slotId;
    activeMetal = prod.defaultMetal || 'yellow-gold';
    activeGem = prod.defaultGem || 'diamond';

    container.querySelector('#insp-sku').textContent = prod.sku;
    container.querySelector('#insp-title').textContent = prod.titleFa;
    container.querySelector('#insp-meta').textContent = `${formatGrams(prod.netWeightGrams)} · ${prod.goldKarat} عیار · ${prod.stockQty > 0 ? 'موجود در گالری' : 'ساخت سفارشی'}`;
    container.querySelector('#insp-detail-link').href = `/product?slug=${encodeURIComponent(prod.slug)}`;

    const mRow = container.querySelector('#insp-metal-swatches');
    if (mRow) {
      mRow.innerHTML = METAL_PRESETS.map(
        (m) => `<button type="button" class="swatch-btn ${m.id === activeMetal ? 'active' : ''}" style="background:${m.swatch};" title="${m.labelFa}" aria-label="${m.labelFa}" data-insp-metal="${m.id}"></button>`
      ).join('');
      mRow.querySelectorAll('[data-insp-metal]').forEach((b) => {
        b.addEventListener('click', () => {
          activeMetal = b.dataset.inspMetal;
          mRow.querySelectorAll('.swatch-btn').forEach((x) => x.classList.toggle('active', x === b));
          showcase?.applyPreviewSwatch(activeSlotId, { metal: activeMetal });
        });
      });
    }

    const gRow = container.querySelector('#insp-gem-swatches');
    if (gRow) {
      gRow.innerHTML = GEM_PRESETS.map(
        (g) => `<button type="button" class="swatch-btn ${g.id === activeGem ? 'active' : ''}" style="background:${g.swatch};" title="${g.labelFa}" aria-label="${g.labelFa}" data-insp-gem="${g.id}"></button>`
      ).join('');
      gRow.querySelectorAll('[data-insp-gem]').forEach((b) => {
        b.addEventListener('click', () => {
          activeGem = b.dataset.inspGem;
          gRow.querySelectorAll('.swatch-btn').forEach((x) => x.classList.toggle('active', x === b));
          showcase?.applyPreviewSwatch(activeSlotId, { gem: activeGem });
        });
      });
    }

    inspector.hidden = false;
    inspector.classList.add('open');
    updateInspectorPricing();
    chipRail?.querySelectorAll('[data-chip-slot]').forEach((c) => c.classList.toggle('active', c.dataset.chipSlot === slotId));
    container.querySelectorAll('[data-cam-preset]').forEach((b) => b.classList.remove('active'));
  };

  const closeInspector = () => {
    activeProduct = null;
    activeSlotId = null;
    if (inspector) {
      inspector.classList.remove('open');
      inspector.hidden = true;
    }
    chipRail?.querySelectorAll('[data-chip-slot]').forEach((c) => c.classList.remove('active'));
    showcase?.focusSlot('all');
    container.querySelector('[data-cam-preset="all"]')?.classList.add('active');
  };

  container.querySelector('#insp-close-btn')?.addEventListener('click', closeInspector);
  container.querySelector('#insp-add-btn')?.addEventListener('click', () => {
    if (activeProduct) addProductToBag(activeProduct, activeMetal, activeGem);
  });

  // Swipe-down to dismiss bottom sheet on mobile (apple-design 1:1 tracking)
  if (inspector) {
    let startY = null;
    inspector.addEventListener('pointerdown', (e) => {
      if (window.innerWidth >= 900 || e.target.closest('button, a')) return;
      startY = e.clientY;
    });
    inspector.addEventListener('pointermove', (e) => {
      if (startY === null) return;
      const dy = e.clientY - startY;
      if (dy > 0) inspector.style.transform = `translateY(${dy}px)`;
    });
    const finishSwipe = (e) => {
      if (startY === null) return;
      const dy = e.clientY - startY;
      inspector.style.transform = '';
      if (dy > 85) closeInspector();
      startY = null;
    };
    inspector.addEventListener('pointerup', finishSwipe);
    inspector.addEventListener('pointercancel', finishSwipe);
  }

  if (boutiqueHost && showcaseProducts.length > 0) {
    showcase = registerThreeScene(
      mountBoutiqueShowcase3D(boutiqueHost, {
        products: showcaseProducts,
        onSelect: (prod, slotId) => openInspector(prod, slotId),
        onHover: (prod) => {
          if (!hoverTip) return;
          if (!prod) {
            hoverTip.hidden = true;
            return;
          }
          const c = computeLocalItemPrice(prod, getSelectedPaymentMode());
          hoverTip.hidden = false;
          hoverTip.textContent = `${prod.titleFa} · ${formatToman(c.totalIrt)}`;
        },
      })
    );

    // Camera preset buttons
    container.querySelectorAll('[data-cam-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        container.querySelectorAll('[data-cam-preset]').forEach((b) => b.classList.toggle('active', b === btn));
        if (inspector) {
          inspector.classList.remove('open');
          inspector.hidden = true;
        }
        activeProduct = null;
        chipRail?.querySelectorAll('[data-chip-slot]').forEach((c) => c.classList.remove('active'));
        showcase?.focusSlot(btn.dataset.camPreset);
      });
    });

    // Mobile scroll vs orbit lock toggle
    let orbitOn = window.innerWidth >= 900;
    const syncOrbitLabel = () => {
      if (!orbitToggle) return;
      orbitToggle.setAttribute('aria-pressed', orbitOn ? 'true' : 'false');
      orbitToggle.classList.toggle('active', orbitOn);
      orbitToggle.textContent = orbitOn ? 'قفل برای اسکرول' : 'چرخش آزاد 3D';
    };
    syncOrbitLabel();
    orbitToggle?.addEventListener('click', () => {
      orbitOn = !orbitOn;
      showcase?.setOrbitEnabled(orbitOn);
      syncOrbitLabel();
    });

    // Quick-select chip rail (synced with 3D scene for effortless one-thumb mobile UX)
    if (chipRail) {
      chipRail.innerHTML = showcaseProducts
        .map((p) => {
          const isGreen = p.showcaseSlot.startsWith('green');
          return `<button type="button" class="boutique-chip ${isGreen ? 'chip-green' : 'chip-white'}" data-chip-slot="${p.showcaseSlot}">
            <span class="chip-dot"></span>
            <span>${p.titleFa}</span>
          </button>`;
        })
        .join('');
      chipRail.querySelectorAll('[data-chip-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const prod = showcaseProducts.find((p) => p.showcaseSlot === btn.dataset.chipSlot);
          if (!prod) return;
          showcase?.focusSlot(btn.dataset.chipSlot);
          openInspector(prod, btn.dataset.chipSlot);
        });
      });
    }
  }

  // 6. Subscribe to live SSE price pushes (recalculates cards, duo banner & open 3D inspector with ZERO reload)
  subscribeLivePrices((snapshot) => {
    for (const slug of duoSlugs) {
      const prod = items.find((p) => p.slug === slug);
      if (!prod) continue;
      const el = container.querySelector(`[data-duo-price="${slug}"]`);
      if (el) {
        el.textContent = formatToman(computeLocalItemPrice(prod, getSelectedPaymentMode()).totalIrt);
        if (snapshot.changed) {
          el.classList.remove('price-tick-flash');
          void el.offsetWidth;
          el.classList.add('price-tick-flash');
        }
      }
    }
    container.querySelectorAll('[data-live-price-for]').forEach((el) => {
      const id = Number(el.dataset.livePriceFor);
      const prod = items.find((p) => p.id === id);
      if (!prod) return;
      el.textContent = formatToman(computeLocalItemPrice(prod, 'zibal').totalIrt);
      if (snapshot.changed) {
        el.classList.remove('price-tick-flash');
        void el.offsetWidth;
        el.classList.add('price-tick-flash');
      }
    });
    updateInspectorPricing();
  });
}
