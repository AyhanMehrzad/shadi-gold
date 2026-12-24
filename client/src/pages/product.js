import { apiFetch } from '../lib/api.js';
import { addToCart } from '../lib/cart.js';
import { formatGrams, formatToman, GEM_PRESETS, METAL_PRESETS } from '../lib/format.js';
import { mountLottie } from '../lib/lottieManager.js';
import { bindProductCardActions, renderProductCard } from '../lib/productCard.js';
import { openBagDrawer, showToast } from '../lib/shell.js';
import { mountJewelryStage } from '../lib/threeStudio.js';

export async function initProduct(container) {
  const params = new URLSearchParams(window.location.search);
  const slug = params.get('slug') || 'solitaire-royal-tabriz-ring';

  try {
    const res = await apiFetch(`/api/products/${encodeURIComponent(slug)}`);
    const product = res.product;

    let selectedMetal = product.defaultMetal;
    let selectedGem = product.defaultGem;

    container.querySelector('#prod-sku').textContent = product.sku;
    container.querySelector('#prod-title-fa').textContent = product.titleFa;
    container.querySelector('#prod-title-en').textContent = product.titleEn;
    container.querySelector('#prod-desc').textContent = product.descriptionFa;
    container.querySelector('#prod-weight').textContent = formatGrams(product.netWeightGrams);
    container.querySelector('#prod-karat').textContent = `${product.goldKarat} عیار (${product.goldKarat === 24 ? '۹۹۹' : '۷۵۰'})`;
    container.querySelector('#prod-stock').textContent =
      product.stockQty > 0 ? `موجود در گالری تبریز (${product.stockQty} عدد)` : `ساخت سفارشی (${product.leadTimeDays} روز کاری)`;

    const p = product.pricing;
    container.querySelector('#prod-total-price').textContent = formatToman(p.totalIrt);
    container.querySelector('#bk-gold-rate').textContent = formatToman(p.unitGoldRateIrt);
    container.querySelector('#bk-gold-base').textContent = formatToman(p.goldBaseIrt);
    container.querySelector('#bk-ojrat').textContent = formatToman(p.ojratIrt);
    container.querySelector('#bk-profit').textContent = formatToman(p.profitIrt);
    container.querySelector('#bk-stone').textContent = p.stoneIrt > 0 ? formatToman(p.stoneIrt) : 'بدون هزینه سنگ';
    container.querySelector('#bk-vat').textContent = formatToman(p.vatIrt);

    // Mount 3D Studio
    const stageHost = container.querySelector('#product-3d-canvas');
    const stage = mountJewelryStage(stageHost, {
      mode: product.showcaseMode || 'glb',
      modelUrl: product.modelUrl || '/models/shadigold-solitaire-ring.glb',
      metal: selectedMetal,
      gem: selectedGem,
      cameraDistance: 4.8,
    });

    const metalContainer = container.querySelector('#prod-metal-swatches');
    const metalLabel = container.querySelector('#prod-metal-label');
    if (metalContainer) {
      metalContainer.innerHTML = METAL_PRESETS.map(
        (m) => `<button type="button" class="swatch-btn ${m.id === selectedMetal ? 'active' : ''}"
          style="background:${m.swatch};" data-m="${m.id}" title="${m.labelFa}" aria-label="${m.labelFa}"></button>`
      ).join('');
      const syncMetalLabel = () => {
        if (metalLabel) metalLabel.textContent = METAL_PRESETS.find((x) => x.id === selectedMetal)?.labelFa || '';
      };
      syncMetalLabel();
      metalContainer.querySelectorAll('[data-m]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedMetal = btn.dataset.m;
          metalContainer.querySelectorAll('.swatch-btn').forEach((b) => b.classList.toggle('active', b === btn));
          syncMetalLabel();
          stage?.applyMetal(selectedMetal);
        });
      });
    }

    const gemContainer = container.querySelector('#prod-gem-swatches');
    const gemLabel = container.querySelector('#prod-gem-label');
    if (gemContainer) {
      gemContainer.innerHTML = GEM_PRESETS.map(
        (g) => `<button type="button" class="swatch-btn ${g.id === selectedGem ? 'active' : ''}"
          style="background:${g.swatch};" data-g="${g.id}" title="${g.labelFa}" aria-label="${g.labelFa}"></button>`
      ).join('');
      const syncGemLabel = () => {
        if (gemLabel) gemLabel.textContent = GEM_PRESETS.find((x) => x.id === selectedGem)?.labelFa || '';
      };
      syncGemLabel();
      gemContainer.querySelectorAll('[data-g]').forEach((btn) => {
        btn.addEventListener('click', () => {
          selectedGem = btn.dataset.g;
          gemContainer.querySelectorAll('.swatch-btn').forEach((b) => b.classList.toggle('active', b === btn));
          syncGemLabel();
          stage?.applyGem(selectedGem);
        });
      });
    }

    const explodeBtn = container.querySelector('#prod-explode-btn');
    explodeBtn?.addEventListener('click', () => {
      const exp = stage?.toggleExploded();
      explodeBtn.textContent = exp ? 'بستن نمای انفجاری' : 'نمایش اجزای نگین و پایه';
    });

    // Ring Size Calibrator Modal
    const sizeModal = container.querySelector('#size-calibrator-modal');
    const sizeCircle = container.querySelector('#calibrator-circle');
    const sizeMmRange = container.querySelector('#calibrator-mm-range');
    const sizeResult = container.querySelector('#calibrator-size-result');
    const ringSizeSelect = container.querySelector('#prod-ring-size');

    container.querySelector('#open-size-calibrator')?.addEventListener('click', () => {
      sizeModal?.classList.add('open');
      sizeModal?.setAttribute('aria-hidden', 'false');
    });
    container.querySelector('#close-size-calibrator')?.addEventListener('click', () => {
      sizeModal?.classList.remove('open');
      sizeModal?.setAttribute('aria-hidden', 'true');
    });
    sizeMmRange?.addEventListener('input', () => {
      const mm = Number(sizeMmRange.value);
      const irSize = Math.round(mm * Math.PI);
      const px = mm * 3.78; // ~96dpi calibrated preview
      if (sizeCircle) {
        sizeCircle.style.width = `${px}px`;
        sizeCircle.style.height = `${px}px`;
      }
      if (sizeResult) sizeResult.textContent = `قطر ${mm.toFixed(1)} میلی‌متر ≈ سایز ${irSize}`;
      if (ringSizeSelect) {
        const option = Array.from(ringSizeSelect.options).find((o) => Number(o.value) >= irSize);
        if (option) ringSizeSelect.value = option.value;
      }
    });

    // Add to Velvet Bag
    const lottieHost = container.querySelector('#prod-bag-lottie');
    container.querySelector('#prod-add-to-bag')?.addEventListener('click', () => {
      const ringSize = ringSizeSelect?.value || '';
      const engravingText = container.querySelector('#prod-engraving')?.value.trim() || '';
      addToCart({
        productId: product.id,
        slug: product.slug,
        titleFa: product.titleFa,
        netWeightGrams: product.netWeightGrams,
        goldKarat: product.goldKarat,
        selectedMetal,
        selectedGem,
        ringSize,
        engravingText,
        unitTotalIrt: product.pricing.totalIrt,
      });
      if (lottieHost) {
        lottieHost.innerHTML = '';
        mountLottie(lottieHost, '/lottie/velvet-bag.json', { loop: false });
      }
      showToast(`«${product.titleFa}» به کیف مخمل اضافه شد.`);
      openBagDrawer();
    });

    // Related
    const relGrid = container.querySelector('#prod-related-grid');
    if (relGrid && res.related) {
      relGrid.innerHTML = res.related.map(renderProductCard).join('');
      bindProductCardActions(relGrid);
    }
  } catch (err) {
    container.innerHTML = `<div class="container" style="padding:80px 16px;text-align:center;"><h2>${err.message}</h2><a href="/collections" class="btn btn-gold">بازگشت به کلکسیون</a></div>`;
  }
}
