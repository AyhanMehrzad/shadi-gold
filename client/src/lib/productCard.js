import { addToCart } from './cart.js';
import { formatGrams, formatToman, GEM_PRESETS, METAL_PRESETS } from './format.js';
import { openBagDrawer, showToast } from './shell.js';

const CATEGORY_ICON_MAP = {
  rings: '/svg/icons/solitaire-ring.svg',
  necklaces: '/svg/icons/necklace.svg',
  bracelets: '/svg/icons/bracelet.svg',
  earrings: '/svg/icons/earrings.svg',
  'gift-fantasy': '/svg/icons/gift-box.svg',
  'coins-bars': '/svg/icons/gold-bar.svg',
};

export function renderProductCard(product) {
  const metal = METAL_PRESETS.find((m) => m.id === product.defaultMetal) || METAL_PRESETS[0];
  const gem = GEM_PRESETS.find((g) => g.id === product.defaultGem) || GEM_PRESETS[0];
  const iconSrc = CATEGORY_ICON_MAP[product.categorySlug] || '/svg/icons/brilliant-diamond.svg';

  return `
    <article class="product-card" data-product-card="${product.id}">
      <a href="/product?slug=${encodeURIComponent(product.slug)}" class="product-visual" aria-label="${product.titleFa}">
        <span class="product-visual-badge sg-num">${formatGrams(product.netWeightGrams)} · ${product.goldKarat}K</span>
        <div class="product-visual-art" style="--gem-glow:${gem.swatch};--metal-dot:${metal.swatch};">
          <img src="${iconSrc}" alt="" class="product-visual-icon">
          <span class="product-visual-metal">
            <span class="metal-dot"></span>
            <span>${metal.labelFa}</span>
          </span>
        </div>
      </a>
      <button class="product-wish-btn" type="button" data-wish-id="${product.id}" aria-label="افزودن به علاقه‌مندی">♡</button>
      <div class="product-body">
        <div class="product-meta">
          <span class="sg-mono" style="font-size:0.76rem;">${product.sku}</span>
          <span>${product.stockQty > 0 ? 'موجود و آماده ارسال' : `ساخت سفارشی (${product.leadTimeDays} روز)`}</span>
        </div>
        <h3 class="product-title">
          <a href="/product?slug=${encodeURIComponent(product.slug)}">${product.titleFa}</a>
        </h3>
        <div class="product-price-row">
          <div>
            <div style="font-size:0.74rem;opacity:0.72;">قیمت لحظه‌ای با اجرت و مالیات</div>
            <div class="price-toman sg-num" data-live-price-for="${product.id}">${formatToman(product.pricing.totalIrt)}</div>
          </div>
          <button class="btn btn-gold" style="min-height:40px;padding:0 14px;font-size:0.84rem;" data-quick-add='${JSON.stringify({
            productId: product.id,
            slug: product.slug,
            titleFa: product.titleFa,
            netWeightGrams: product.netWeightGrams,
            goldKarat: product.goldKarat,
            ojratType: product.ojratType,
            ojratValue: product.ojratValue,
            profitPercent: product.profitPercent,
            vatPercent: product.vatPercent,
            stonePriceIrt: product.stonePriceIrt,
            selectedMetal: product.defaultMetal,
            selectedGem: product.defaultGem,
            unitTotalIrt: product.pricing.totalIrt,
          }).replace(/'/g, '&#39;')}'>
            + کیف خرید
          </button>
        </div>
      </div>
    </article>
  `;
}

export function bindProductCardActions(root = document) {
  root.querySelectorAll('[data-quick-add]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      const payload = JSON.parse(btn.dataset.quickAdd);
      addToCart(payload);
      showToast(`«${payload.titleFa}» به کیف مخمل اضافه شد.`);
      openBagDrawer();
    });
  });

  root.querySelectorAll('[data-wish-id]').forEach((btn) => {
    btn.addEventListener('click', async (e) => {
      e.preventDefault();
      try {
        const res = await fetch('/api/account/wishlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ productId: Number(btn.dataset.wishId) }),
        });
        if (res.status === 401) {
          showToast('برای ذخیره در علاقه‌مندی‌ها ابتدا وارد حساب کاربری شوید.');
          return;
        }
        btn.classList.toggle('active');
        btn.textContent = btn.classList.contains('active') ? '♥' : '♡';
        showToast('در فهرست علاقه‌مندی‌های شما ذخیره شد.');
      } catch {
        showToast('خطا در ذخیره علاقه‌مندی.', 'error');
      }
    });
  });
}
