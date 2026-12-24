import { apiFetch } from './api.js';
import {
  getCart,
  getDetailedCartBreakdown,
  getSelectedPaymentMode,
  onCartChange,
  setSelectedPaymentMode,
  updateCartQty,
} from './cart.js';
import { initConciergeAndPwa } from './concierge.js';
import { formatGrams, formatToman, GEM_PRESETS, METAL_PRESETS } from './format.js';
import { computeLocalItemPrice, getLivePriceState, subscribeLivePrices } from './livePriceStore.js';

let livePricesCache = null;
let currentUserCache = null;

export function showToast(message, type = 'success') {
  let stack = document.getElementById('sg-toast-stack');
  if (!stack) {
    stack = document.createElement('div');
    stack.id = 'sg-toast-stack';
    stack.className = 'toast-stack';
    stack.setAttribute('aria-live', 'polite');
    document.body.appendChild(stack);
  }
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `
    <span style="color:${type === 'error' ? '#fca5a5' : 'var(--sg-gold-bright)'};font-weight:700;">
      ${type === 'error' ? '!' : '✓'}
    </span>
    <span>${message}</span>
  `;
  stack.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(8px)';
    el.style.transition = 'all 220ms ease';
    setTimeout(() => el.remove(), 240);
  }, 3600);
}

export async function refreshLivePrices(force = false) {
  if (livePricesCache && !force) return livePricesCache;
  try {
    livePricesCache = await apiFetch('/api/prices/live');
  } catch {
    livePricesCache = null;
  }
  renderTicker(livePricesCache);
  return livePricesCache;
}

export async function refreshCurrentUser(force = false) {
  if (currentUserCache !== null && !force) return currentUserCache;
  try {
    const res = await apiFetch('/api/auth/me');
    currentUserCache = res.user || null;
  } catch {
    currentUserCache = null;
  }
  updateAuthUi();
  return currentUserCache;
}

export function setCurrentUserCache(user) {
  currentUserCache = user;
  updateAuthUi();
}

function updateAuthUi() {
  const pill = document.getElementById('sg-header-auth-btn');
  const mobileAuth = document.getElementById('sg-mobile-auth-link');
  const adminLink = document.getElementById('sg-header-admin-link');
  if (pill) {
    if (currentUserCache) {
      pill.href = '/account';
      pill.innerHTML = `<span>${currentUserCache.fullName?.split(' ')[0] || 'پروفایل من'}</span>`;
    } else {
      pill.href = '/auth';
      pill.innerHTML = `<span>ورود / ثبت‌نام</span>`;
    }
  }
  if (mobileAuth) {
    mobileAuth.href = currentUserCache ? '/account' : '/auth';
    mobileAuth.textContent = currentUserCache ? `پروفایل (${currentUserCache.fullName})` : 'ورود / ثبت‌نام';
  }
  if (adminLink) {
    const isAdmin = currentUserCache && (currentUserCache.role === 'admin' || currentUserCache.role === 'staff');
    adminLink.hidden = !isAdmin;
  }
}

function renderTicker(data) {
  const g18 = document.getElementById('sg-tick-18k');
  const coin = document.getElementById('sg-tick-coin');
  const dot = document.getElementById('sg-tick-dot');
  const sourceLabel = document.getElementById('sg-tick-source');
  if (!data?.prices) return;
  if (g18) g18.textContent = formatToman(data.prices['gold-gerami-18']?.price_irt || 0);
  if (coin) coin.textContent = formatToman(data.prices['emami-gold']?.price_irt || 0);
  if (dot) {
    dot.classList.toggle('fallback', data.source !== 'live_arzdigital');
  }
  if (sourceLabel) {
    sourceLabel.textContent =
      data.source === 'live_arzdigital'
        ? 'نرخ زنده ارزدیجیتال'
        : data.source === 'stale_cache'
          ? 'کش نرخ اخیر'
          : 'نرخ پایه نمایشی';
  }
}

export function openBagDrawer() {
  renderBagDrawer();
  document.getElementById('sg-bag-backdrop')?.classList.add('open');
  document.getElementById('sg-bag-drawer')?.classList.add('open');
}

export function closeBagDrawer() {
  document.getElementById('sg-bag-backdrop')?.classList.remove('open');
  document.getElementById('sg-bag-drawer')?.classList.remove('open');
}

export function renderBagDrawer() {
  const list = document.getElementById('sg-bag-items');
  const totalEl = document.getElementById('sg-bag-total');
  const gramsEl = document.getElementById('sg-bag-grams');
  const goldEl = document.getElementById('sg-bag-gold');
  const ojratEl = document.getElementById('sg-bag-ojrat');
  const profitEl = document.getElementById('sg-bag-profit');
  const vatEl = document.getElementById('sg-bag-vat');
  const savingsEl = document.getElementById('sg-bag-savings');
  const countBadge = document.getElementById('sg-bag-count');
  const checkoutBtn = document.getElementById('sg-bag-checkout-btn');
  const c2cLabelEl = document.getElementById('sg-bag-c2c-label');

  const liveState = getLivePriceState();
  const c2cTaxEnabled = Boolean(liveState.settings?.cardToCardApplyTax);
  const mode = getSelectedPaymentMode();
  const totals = getDetailedCartBreakdown(mode, Boolean(liveState.prices));

  if (countBadge) {
    countBadge.textContent = String(totals.count);
    countBadge.hidden = totals.count === 0;
  }
  if (totalEl) totalEl.textContent = formatToman(totals.totalIrt);
  if (gramsEl) gramsEl.textContent = formatGrams(totals.totalGrams);
  if (goldEl) goldEl.textContent = formatToman(totals.goldBaseIrt);
  if (ojratEl) ojratEl.textContent = formatToman(totals.ojratIrt + totals.stoneIrt);
  if (profitEl) profitEl.textContent = formatToman(totals.profitIrt);
  if (vatEl) vatEl.textContent = totals.vatIrt === 0 ? '۰ تومان (معاف)' : formatToman(totals.vatIrt);
  if (c2cLabelEl) c2cLabelEl.textContent = c2cTaxEnabled ? 'کارت‌به‌کارت' : 'کارت‌به‌کارت (بدون مالیات)';
  if (savingsEl) {
    const showSaving = mode === 'card_to_card' && !c2cTaxEnabled && totals.potentialVatIrt > 0;
    savingsEl.hidden = !showSaving;
    if (showSaving) {
      savingsEl.textContent = `صرفه‌جویی مالیات در این روش: ${formatToman(totals.potentialVatIrt)}`;
    }
  }
  document.querySelectorAll('[data-bag-pay-mode]').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.bagPayMode === mode);
  });
  if (checkoutBtn) checkoutBtn.classList.toggle('disabled', totals.count === 0);

  if (!list) return;
  const items = getCart();
  if (items.length === 0) {
    list.innerHTML = `
      <div style="text-align:center;padding:48px 16px;color:rgba(248,246,241,0.7);">
        <img src="/svg/icons/shopping-bag.svg" alt="" style="width:48px;height:48px;margin:0 auto 14px;opacity:0.7;filter:brightness(0) invert(1);">
        <p style="margin:0 0 12px;">کیف مخمل خرید شما خالی است.</p>
        <a href="/collections" class="btn btn-outline-gold" onclick="document.getElementById('sg-bag-close')?.click()">مشاهده کلکسیون‌ها</a>
      </div>
    `;
    return;
  }

  list.innerHTML = items
    .map((item) => {
      const metal = METAL_PRESETS.find((m) => m.id === item.selectedMetal)?.labelFa || item.selectedMetal;
      const gem = GEM_PRESETS.find((g) => g.id === item.selectedGem)?.labelFa || item.selectedGem;
      const calc = computeLocalItemPrice(item, mode);
      const unitLive = liveState.prices ? calc.totalIrt : item.unitTotalIrt;
      return `
      <div class="glass-card" style="padding:14px;border-radius:14px;display:grid;gap:8px;">
        <div style="display:flex;justify-content:space-between;gap:12px;align-items:flex-start;">
          <div>
            <a href="/product?slug=${encodeURIComponent(item.slug)}" style="font-weight:600;color:var(--sg-gold-bright);">${item.titleFa}</a>
            <div style="font-size:0.8rem;color:rgba(248,246,241,0.72);margin-top:4px;">
              ${formatGrams(item.netWeightGrams)} · ${item.goldKarat} عیار · ${metal} · ${gem}
              ${item.ringSize ? `· سایز ${item.ringSize}` : ''}
              ${item.engravingText ? `<br>حکاکی: «${item.engravingText}»` : ''}
            </div>
          </div>
          <span class="sg-num" style="font-weight:700;white-space:nowrap;">${formatToman(unitLive * item.qty)}</span>
        </div>
        <div style="display:flex;align-items:center;justify-content:space-between;">
          <div style="display:inline-flex;align-items:center;gap:8px;">
            <button class="icon-btn" style="min-width:40px;min-height:40px;" data-bag-qty="${item.key}" data-delta="-1" aria-label="کاهش تعداد">−</button>
            <span class="sg-num" style="min-width:20px;text-align:center;">${item.qty}</span>
            <button class="icon-btn" style="min-width:40px;min-height:40px;" data-bag-qty="${item.key}" data-delta="1" aria-label="افزایش تعداد">+</button>
          </div>
          <button style="font-size:0.82rem;color:#fca5a5;min-height:36px;padding:0 8px;" data-bag-qty="${item.key}" data-delta="-99">حذف</button>
        </div>
      </div>
    `;
    })
    .join('');

  list.querySelectorAll('[data-bag-qty]').forEach((btn) => {
    btn.addEventListener('click', () => {
      updateCartQty(btn.dataset.bagQty, Number(btn.dataset.delta));
    });
  });
}

export function initSharedChrome(activeRoute = 'home') {
  if (!document.getElementById('sg-shell-mounted')) {
    const marker = document.createElement('div');
    marker.id = 'sg-shell-mounted';
    marker.hidden = true;
    document.body.appendChild(marker);

    // Top Ticker + Sticky Header
    const headerHost = document.createElement('div');
    headerHost.innerHTML = `
      <div class="sg-topbar">
        <div class="container sg-topbar-inner">
          <div class="sg-ticker-pills">
            <span class="sg-ticker-pill">
              <span id="sg-tick-dot" class="sg-live-dot"></span>
              <span id="sg-tick-source">نرخ لحظه‌ای طلا</span>
            </span>
            <span class="sg-ticker-pill">
              <span>طلای ۱۸ عیار:</span>
              <strong id="sg-tick-18k" class="sg-num sg-gold-text">...</strong>
            </span>
            <span class="sg-ticker-pill">
              <span>سکه امامی:</span>
              <strong id="sg-tick-coin" class="sg-num">...</strong>
            </span>
          </div>
          <div style="display:flex;align-items:center;gap:14px;">
            <span>ارسال VIP بیمه‌شده تبریز و سراسر کشور</span>
            <a id="sg-header-admin-link" href="/admin" data-no-barba hidden style="color:var(--sg-gold-bright);font-weight:600;">پنل مدیریت</a>
          </div>
        </div>
      </div>

      <header class="sg-header" id="sg-main-header">
        <div class="container sg-nav-bar">
          <a href="/" class="sg-brand-link" aria-label="شادی گلد صفحه اصلی">
            <img src="/svg/logos/horizontal-lockup-gold-foil.svg" alt="SHADIGOLD شادی گلد">
          </a>

          <nav class="sg-nav-links" aria-label="منوی اصلی">
            <a href="/" class="sg-nav-link" data-nav="home">صفحه اصلی</a>
            <a href="/collections" class="sg-nav-link" data-nav="collections">کلکسیون‌ها</a>
            <a href="/about" class="sg-nav-link" data-nav="about">درباره ما</a>
          </nav>

          <div class="sg-nav-actions">
            <button class="icon-btn" id="sg-open-search" type="button" aria-label="جستجوی جواهرات">
              <img src="/svg/icons/loupe.svg" alt="" style="width:20px;height:20px;filter:brightness(0) invert(1);">
            </button>
            <a href="/account#wishlist" class="icon-btn" aria-label="علاقه‌مندی‌ها">
              <img src="/svg/icons/wishlist.svg" alt="" style="width:20px;height:20px;filter:brightness(0) invert(1);">
            </a>
            <button class="icon-btn" id="sg-open-bag" type="button" aria-label="کیف خرید">
              <img src="/svg/icons/shopping-bag.svg" alt="" style="width:20px;height:20px;filter:brightness(0) invert(1);">
              <span id="sg-bag-count" class="badge-count" hidden>0</span>
            </button>
            <a id="sg-header-auth-btn" href="/auth" class="btn btn-outline-gold" style="min-height:42px;padding:0 16px;font-size:0.86rem;">
              <span>ورود / ثبت‌نام</span>
            </a>
            <button class="icon-btn sg-mobile-toggle" id="sg-mobile-menu-open" type="button" aria-label="باز کردن منو">☰</button>
          </div>
        </div>
      </header>

      <div class="sg-mobile-nav" id="sg-mobile-nav" aria-hidden="true">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;">
          <img src="/svg/logos/horizontal-lockup-gold-foil.svg" alt="SHADIGOLD" style="height:38px;">
          <button class="icon-btn" id="sg-mobile-menu-close" type="button" aria-label="بستن منو">✕</button>
        </div>
        <a href="/" class="sg-nav-link" data-nav="home">صفحه اصلی</a>
        <a href="/collections" class="sg-nav-link" data-nav="collections">کلکسیون‌ها و فروشگاه</a>
        <a href="/account#orders" class="sg-nav-link" data-nav="account">سفارش‌ها و رهگیری مرسوله</a>
        <a href="/about" class="sg-nav-link" data-nav="about">درباره ما و نوبت حضوری</a>
        <a href="/auth" id="sg-mobile-auth-link" class="btn btn-gold" style="margin-top:8px;">ورود / ثبت‌نام</a>
        <a href="/admin" data-no-barba class="btn btn-outline-gold">ورود به پنل مدیریت</a>
      </div>

      <div class="drawer-backdrop" id="sg-bag-backdrop"></div>
      <aside class="bag-drawer" id="sg-bag-drawer" aria-label="سبد خرید">
        <div class="bag-drawer-head">
          <div>
            <strong style="font-size:1.1rem;color:var(--sg-gold-bright);">کیف مخمل خرید</strong>
            <div style="font-size:0.8rem;color:rgba(248,246,241,0.7);">محاسبه خودکار بر اساس نرخ لحظه‌ای ۱۸ عیار</div>
          </div>
          <button class="icon-btn" id="sg-bag-close" type="button" aria-label="بستن سبد خرید">✕</button>
        </div>
        <div class="bag-drawer-body" id="sg-bag-items"></div>
        <div class="bag-drawer-foot">
          <div class="cart-calc-toggle" role="group" aria-label="روش پرداخت و مالیات">
            <button type="button" class="calc-mode-btn" data-bag-pay-mode="zibal">درگاه رسمی (با مالیات)</button>
            <button type="button" class="calc-mode-btn" data-bag-pay-mode="card_to_card" id="sg-bag-c2c-label">کارت‌به‌کارت (بدون مالیات)</button>
          </div>
          <div class="cart-calc-rows">
            <div><span>وزن خالص طلا:</span><strong id="sg-bag-grams" class="sg-num">۰ گرم</strong></div>
            <div><span>ارزش اصل طلا:</span><span id="sg-bag-gold" class="sg-num">۰ تومان</span></div>
            <div><span>اجرت ساخت + سنگ:</span><span id="sg-bag-ojrat" class="sg-num">۰ تومان</span></div>
            <div><span>سود گالری:</span><span id="sg-bag-profit" class="sg-num">۰ تومان</span></div>
            <div><span>مالیات بر ارزش افزوده:</span><span id="sg-bag-vat" class="sg-num">۰ تومان</span></div>
          </div>
          <div id="sg-bag-savings" class="status-pill success" hidden style="width:100%;justify-content:center;margin-bottom:8px;font-size:0.76rem;"></div>
          <div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0 12px;">
            <span>مبلغ نهایی لحظه‌ای:</span>
            <strong id="sg-bag-total" class="price-toman sg-num">۰ تومان</strong>
          </div>
          <a href="/checkout" id="sg-bag-checkout-btn" class="btn btn-gold" style="width:100%;" onclick="document.getElementById('sg-bag-close')?.click()">
            ادامه و قفل نرخ در تسویه‌حساب
          </a>
        </div>
      </aside>

      <div class="sg-modal-backdrop" id="sg-search-modal" aria-hidden="true">
        <div class="sg-modal" role="dialog" aria-modal="true" aria-label="جستجوی سریع">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
            <strong style="color:var(--sg-gold-bright);">جستجوی سریع در گالری شادی‌گلد</strong>
            <button class="icon-btn" id="sg-search-close" type="button" aria-label="بستن">✕</button>
          </div>
          <form id="sg-search-form" style="display:flex;gap:10px;margin-bottom:14px;">
            <input class="input" id="sg-search-input" type="search" placeholder="نام محصول، کد کالا، زمرد، سولیتر..." autocomplete="off">
            <button class="btn btn-gold" type="submit">جستجو</button>
          </form>
          <div id="sg-search-results" style="display:grid;gap:10px;max-height:320px;overflow-y:auto;"></div>
        </div>
      </div>

      <div class="barba-curtain" id="sg-barba-curtain" aria-hidden="true">
        <div class="barba-curtain-inner">
          <img src="/svg/logos/primary-emblem-gold-foil.svg" alt="" style="width:110px;">
          <span class="sg-display sg-gold-text" style="font-size:0.9rem;letter-spacing:0.3em;">SHADIGOLD TABRIZ</span>
        </div>
      </div>
    `;
    document.body.prepend(headerHost);

    // Footer
    const footer = document.createElement('footer');
    footer.className = 'sg-footer';
    footer.innerHTML = `
      <div class="container">
        <div class="sg-footer-grid">
          <div>
            <img src="/svg/logos/horizontal-lockup-gold-foil.svg" alt="SHADIGOLD" style="height:54px;margin-bottom:14px;">
            <p style="margin:0 0 14px;color:rgba(248,246,241,0.75);font-size:0.92rem;">
              ساخت و طراحی بروزترین طلا و جواهرات، کادویی و فانتزی با تضمین عیار ۷۵۰، فاکتور رسمی اتحادیه و ارسال امن VIP در تبریز و سراسر ایران.
            </p>
            <div style="display:flex;gap:10px;">
              <a class="icon-btn" href="https://instagram.com/shadi__goldgallery" target="_blank" rel="noreferrer" aria-label="اینستاگرام شادی گلد">
                <img src="/svg/icons/instagram.svg" alt="" style="width:20px;height:20px;filter:brightness(0) invert(1);">
              </a>
              <a class="icon-btn" href="https://wa.me/989149145942" target="_blank" rel="noreferrer" aria-label="واتساپ">
                <img src="/svg/icons/whatsapp.svg" alt="" style="width:20px;height:20px;filter:brightness(0) invert(1);">
              </a>
              <a class="icon-btn" href="tel:+989149145942" aria-label="تماس تلفنی">
                <img src="/svg/icons/phone.svg" alt="" style="width:20px;height:20px;filter:brightness(0) invert(1);">
              </a>
            </div>
          </div>

          <div>
            <h3>کلکسیون‌های ویژه</h3>
            <div class="sg-footer-links">
              <a href="/collections?category=rings">انگشترهای تک‌نگین و سولیتر</a>
              <a href="/collections?category=necklaces">گردنبند و آویز زمرد</a>
              <a href="/collections?category=bracelets">دستبند و بنگل ۱۸ عیار</a>
              <a href="/collections?category=gift-fantasy">کادویی و فانتزی اقتصادی</a>
              <a href="/atelier">طراحی و ساخت اختصاصی</a>
            </div>
          </div>

          <div>
            <h3>خدمات و اعتماد</h3>
            <div class="sg-footer-links">
              <a href="/account#orders">سفارش‌ها و رهگیری پیک تبریز</a>
              <a href="/account">پورتفوی روز طلا و فاکتورها</a>
              <a href="/about">درباره ما و نوبت VIP کوه نور</a>
              <a href="/admin" data-no-barba>پنل مدیریت فروشگاه</a>
            </div>
          </div>

          <div>
            <h3>نشانی گالری تبریز</h3>
            <div class="sg-footer-links">
              <div style="display:flex;gap:8px;align-items:flex-start;">
                <img src="/svg/icons/location-pin.svg" alt="" style="width:18px;height:18px;margin-top:4px;filter:brightness(0) invert(1);">
                <span>تبریز، نصف راه، کوی اشکان، مجتمع کوه نور، طبقه منفی یک، پلاک ۴۰</span>
              </div>
              <div style="display:flex;gap:8px;align-items:center;">
                <img src="/svg/icons/phone.svg" alt="" style="width:18px;height:18px;filter:brightness(0) invert(1);">
                <span dir="ltr" class="sg-num">۰۹۱۴ ۹۱۴ ۵۹۴۲</span>
                <span>(رنجبر خطیب)</span>
              </div>
              <div style="margin-top:8px;display:flex;gap:8px;flex-wrap:wrap;">
                <span class="status-pill gold">اینماد و جواز اتحادیه</span>
                <span class="status-pill success">بیمه کامل مرسوله</span>
              </div>
            </div>
          </div>
        </div>

        <div class="sg-footer-bottom">
          <span>© ۱۴۰۵ گالری طلا و جواهرات شادی گلد (SHADIGOLD) — تمامی حقوق محفوظ است.</span>
          <span class="sg-display" style="letter-spacing:0.18em;">TABRIZ · KOUH-E NOUR · UNIT 40</span>
        </div>
      </div>
    `;
    document.body.appendChild(footer);

    // Event Bindings
    document.getElementById('sg-open-bag')?.addEventListener('click', openBagDrawer);
    document.getElementById('sg-bag-close')?.addEventListener('click', closeBagDrawer);
    document.getElementById('sg-bag-backdrop')?.addEventListener('click', closeBagDrawer);

    // Swipe-to-close gesture on bag drawer (apple-design 1:1 tracking)
    const drawer = document.getElementById('sg-bag-drawer');
    if (drawer) {
      let startX = null;
      drawer.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button, a, input')) return;
        startX = e.clientX;
      });
      drawer.addEventListener('pointermove', (e) => {
        if (startX === null) return;
        const dx = e.clientX - startX;
        if (dx < 0) drawer.style.transform = `translateX(${dx}px)`;
      });
      const endDrag = (e) => {
        if (startX === null) return;
        const dx = e.clientX - startX;
        drawer.style.transform = '';
        if (dx < -90) closeBagDrawer();
        startX = null;
      };
      drawer.addEventListener('pointerup', endDrag);
      drawer.addEventListener('pointercancel', endDrag);
    }

    const mobileNav = document.getElementById('sg-mobile-nav');
    document.getElementById('sg-mobile-menu-open')?.addEventListener('click', () => {
      mobileNav?.classList.add('open');
      mobileNav?.setAttribute('aria-hidden', 'false');
    });
    document.getElementById('sg-mobile-menu-close')?.addEventListener('click', () => {
      mobileNav?.classList.remove('open');
      mobileNav?.setAttribute('aria-hidden', 'true');
    });
    mobileNav?.querySelectorAll('a').forEach((a) =>
      a.addEventListener('click', () => mobileNav.classList.remove('open'))
    );

    const searchModal = document.getElementById('sg-search-modal');
    const searchInput = document.getElementById('sg-search-input');
    const searchResults = document.getElementById('sg-search-results');
    const openSearch = () => {
      searchModal?.classList.add('open');
      searchModal?.setAttribute('aria-hidden', 'false');
      setTimeout(() => searchInput?.focus(), 60);
    };
    const closeSearch = () => {
      searchModal?.classList.remove('open');
      searchModal?.setAttribute('aria-hidden', 'true');
    };
    document.getElementById('sg-open-search')?.addEventListener('click', openSearch);
    document.getElementById('sg-search-close')?.addEventListener('click', closeSearch);
    searchModal?.addEventListener('click', (e) => {
      if (e.target === searchModal) closeSearch();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeBagDrawer();
        closeSearch();
        mobileNav?.classList.remove('open');
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        openSearch();
      }
    });

    const runSearch = async () => {
      const q = searchInput?.value.trim() || '';
      if (!searchResults) return;
      try {
        const res = await apiFetch(`/api/products?q=${encodeURIComponent(q)}`);
        searchResults.innerHTML = res.items.slice(0, 6).map((p) => `
          <a href="/product?slug=${encodeURIComponent(p.slug)}" class="glass-card" style="padding:12px 14px;border-radius:12px;display:flex;justify-content:space-between;align-items:center;" onclick="document.getElementById('sg-search-close').click()">
            <div>
              <strong style="color:var(--sg-gold-bright);">${p.titleFa}</strong>
              <div style="font-size:0.8rem;color:rgba(248,246,241,0.7);">${formatGrams(p.netWeightGrams)} · ${p.goldKarat} عیار</div>
            </div>
            <span class="sg-num" style="font-weight:700;">${formatToman(p.pricing.totalIrt)}</span>
          </a>
        `).join('') || '<p style="opacity:0.7;text-align:center;">موردی یافت نشد.</p>';
      } catch {
        searchResults.innerHTML = '';
      }
    };
    document.getElementById('sg-search-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      runSearch();
    });
    searchInput?.addEventListener('input', runSearch);

    window.addEventListener('scroll', () => {
      document.getElementById('sg-main-header')?.classList.toggle('scrolled', window.scrollY > 24);
    });

    document.querySelectorAll('[data-bag-pay-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setSelectedPaymentMode(btn.dataset.bagPayMode);
      });
    });

    onCartChange(() => renderBagDrawer());
    renderBagDrawer();
    // Subscribe to server-pushed SSE live price updates (updates ticker + bag calculator with zero reload)
    subscribeLivePrices((snapshot) => {
      livePricesCache = snapshot;
      renderTicker(snapshot);
      if (snapshot.changed) {
        const g18El = document.getElementById('sg-tick-18k');
        g18El?.classList.remove('price-tick-flash');
        void g18El?.offsetWidth;
        g18El?.classList.add('price-tick-flash');
      }
      renderBagDrawer();
    });
    refreshCurrentUser();
    initConciergeAndPwa();
  }

  document.querySelectorAll('[data-nav]').forEach((link) => {
    link.classList.toggle('active', link.dataset.nav === activeRoute);
  });
}
