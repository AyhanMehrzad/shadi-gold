import { apiFetch } from '../lib/api.js';
import { CATEGORY_LABELS, formatToman } from '../lib/format.js';
import { bindProductCardActions, renderProductCard } from '../lib/productCard.js';

export async function initCollections(container) {
  const params = new URLSearchParams(window.location.search);
  let state = {
    category: params.get('category') || 'all',
    metal: params.get('metal') || 'all',
    gem: params.get('gem') || 'all',
    maxPrice: params.get('maxPrice') || '',
    inStock: params.get('inStock') || '',
    sort: params.get('sort') || 'bestseller',
    q: params.get('q') || '',
  };

  const grid = container.querySelector('#collections-grid');
  const countEl = container.querySelector('#collections-count');
  const rateBanner = container.querySelector('#collections-live-rate');
  const searchInput = container.querySelector('#filter-search');
  const metalSelect = container.querySelector('#filter-metal');
  const gemSelect = container.querySelector('#filter-gem');
  const sortSelect = container.querySelector('#filter-sort');
  const budgetRange = container.querySelector('#filter-budget');
  const budgetDisplay = container.querySelector('#filter-budget-label');
  const stockCheck = container.querySelector('#filter-instock');
  const catButtons = container.querySelectorAll('[data-cat-pill]');

  if (searchInput) searchInput.value = state.q;
  if (metalSelect) metalSelect.value = state.metal;
  if (gemSelect) gemSelect.value = state.gem;
  if (sortSelect) sortSelect.value = state.sort;
  if (stockCheck) stockCheck.checked = state.inStock === '1';

  const syncCatPills = () => {
    catButtons.forEach((btn) => {
      const active = btn.dataset.catPill === state.category;
      btn.classList.toggle('btn-gold', active);
      btn.classList.toggle('btn-outline-gold', !active);
    });
  };

  const load = async () => {
    syncCatPills();
    const qs = new URLSearchParams();
    if (state.category !== 'all') qs.set('category', state.category);
    if (state.metal !== 'all') qs.set('metal', state.metal);
    if (state.gem !== 'all') qs.set('gem', state.gem);
    if (state.maxPrice) qs.set('maxPrice', state.maxPrice);
    if (state.inStock === '1') qs.set('inStock', '1');
    if (state.sort) qs.set('sort', state.sort);
    if (state.q) qs.set('q', state.q);

    try {
      const data = await apiFetch(`/api/products?${qs.toString()}`);
      if (rateBanner) {
        rateBanner.textContent = formatToman(data.gold18kRateIrt);
      }
      if (countEl) {
        countEl.textContent = `${data.items.length} اثر در دسته‌بندی «${CATEGORY_LABELS[state.category] || 'همه'}»`;
      }
      if (!grid) return;
      if (data.items.length === 0) {
        grid.innerHTML = `<div class="glass-card" style="grid-column:1/-1;text-align:center;padding:48px;">اثری با فیلترهای انتخابی یافت نشد. فیلترها را بازنشانی کنید.</div>`;
        return;
      }
      grid.innerHTML = data.items.map(renderProductCard).join('');
      bindProductCardActions(grid);
    } catch (err) {
      if (grid) grid.innerHTML = `<p style="color:#fca5a5;">${err.message}</p>`;
    }
  };

  catButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.category = btn.dataset.catPill;
      load();
    });
  });

  searchInput?.addEventListener('input', () => {
    state.q = searchInput.value.trim();
    load();
  });
  metalSelect?.addEventListener('change', () => {
    state.metal = metalSelect.value;
    load();
  });
  gemSelect?.addEventListener('change', () => {
    state.gem = gemSelect.value;
    load();
  });
  sortSelect?.addEventListener('change', () => {
    state.sort = sortSelect.value;
    load();
  });
  stockCheck?.addEventListener('change', () => {
    state.inStock = stockCheck.checked ? '1' : '';
    load();
  });
  budgetRange?.addEventListener('input', () => {
    const val = Number(budgetRange.value);
    state.maxPrice = val >= 150000000 ? '' : String(val);
    if (budgetDisplay) {
      budgetDisplay.textContent = state.maxPrice ? `حداکثر ${formatToman(val)}` : 'همه رنج‌های قیمتی';
    }
    load();
  });

  await load();
}
