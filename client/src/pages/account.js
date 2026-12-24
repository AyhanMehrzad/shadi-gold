import { apiFetch } from '../lib/api.js';
import { formatDateFa, formatGrams, formatToman, GEM_PRESETS, METAL_PRESETS } from '../lib/format.js';
import { bindProductCardActions, renderProductCard } from '../lib/productCard.js';
import { setCurrentUserCache, showToast } from '../lib/shell.js';

const VALID_TABS = new Set(['overview', 'orders', 'portfolio', 'bespoke', 'addresses', 'wishlist', 'settings']);

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeDigits(raw) {
  return String(raw || '')
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/\D/g, '');
}

function isValidIranNationalIdClient(raw) {
  const digits = normalizeDigits(raw);
  if (!/^\d{10}$/.test(digits)) return false;
  if (/^(\d)\1{9}$/.test(digits)) return false;
  const check = Number(digits[9]);
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(digits[i]) * (10 - i);
  const rem = sum % 11;
  return rem < 2 ? check === rem : check === 11 - rem;
}

function orderProgressStep(order) {
  if (order.order_status === 'delivered') return 4;
  if (order.order_status === 'in_transit' || order.order_status === 'shipped') return 3;
  if (order.payment_status === 'paid' || order.order_status === 'preparing') return 2;
  return 1;
}

function orderStatusLabelFa(order) {
  if (order.order_status === 'delivered') return 'تحویل‌شده';
  if (order.order_status === 'in_transit' || order.order_status === 'shipped') return 'در حال ارسال';
  if (order.payment_status === 'paid') return 'پرداخت‌شده / آماده‌سازی';
  return 'در انتظار پرداخت';
}

const BESPOKE_STATUS_MAP = {
  new: { label: 'ثبت‌شده', tone: 'gold' },
  reviewing: { label: 'در حال بررسی', tone: 'gold' },
  quoted: { label: 'قیمت‌گذاری‌شده', tone: 'gold' },
  in_progress: { label: 'در حال ساخت', tone: 'success' },
  completed: { label: 'تکمیل‌شده', tone: 'success' },
};

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(String(text));
    showToast(`${label} کپی شد.`);
  } catch {
    showToast(label, 'success');
  }
}

export async function initAccount(container) {
  const gate = container.querySelector('#account-auth-gate');
  const app = container.querySelector('#account-dashboard');

  let overview;
  try {
    overview = await apiFetch('/api/account/overview');
  } catch {
    if (gate) gate.hidden = false;
    if (app) app.hidden = true;
    return;
  }

  if (gate) gate.hidden = true;
  if (app) app.hidden = false;

  const activateTab = (tabName, updateHash = true) => {
    const safeTab = VALID_TABS.has(tabName) ? tabName : 'overview';
    container.querySelectorAll('[data-tab]').forEach((btn) => {
      const active = btn.dataset.tab === safeTab;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    container.querySelectorAll('[data-tab-panel]').forEach((panel) => {
      panel.hidden = panel.dataset.tabPanel !== safeTab;
    });
    if (updateHash && location.hash !== `#${safeTab}`) {
      history.replaceState(null, '', `#${safeTab}`);
    }
  };

  container.querySelectorAll('[data-tab]').forEach((btn) => {
    btn.addEventListener('click', () => activateTab(btn.dataset.tab));
  });
  container.querySelectorAll('[data-jump-tab]').forEach((btn) => {
    btn.addEventListener('click', () => activateTab(btn.dataset.jumpTab));
  });

  const renderHeroAndCounts = () => {
    const u = overview.user;
    const port = overview.portfolio;
    const avatar = container.querySelector('#acc-avatar');
    if (avatar) {
      if (u.avatarUrl) {
        avatar.innerHTML = `<img src="${esc(u.avatarUrl)}" alt="${esc(u.fullName)}">`;
      } else {
        avatar.textContent = (u.fullName || 'ش').trim().charAt(0);
      }
    }
    container.querySelector('#acc-welcome-name').textContent = u.fullName || 'کاربر شادی‌گلد';
    container.querySelector('#acc-welcome-contact').textContent = u.phone || u.email || '';
    const memberSince = container.querySelector('#acc-member-since');
    if (memberSince && u.createdAt) memberSince.textContent = `عضویت از ${formatDateFa(u.createdAt)}`;

    const tierBadge = container.querySelector('#acc-tier-badge');
    if (tierBadge) {
      tierBadge.textContent = overview.tier?.labelFa || 'عضو گالری';
      tierBadge.className = `status-pill ${overview.tier?.id === 'diamond' ? 'success' : 'gold'}`;
    }

    const nidBadge = container.querySelector('#acc-nid-badge');
    if (nidBadge) {
      nidBadge.textContent = u.nationalIdVerified ? 'کد ملی تأییدشده' : 'کد ملی نیازمند تکمیل';
      nidBadge.className = `status-pill ${u.nationalIdVerified ? 'success' : 'danger'}`;
    }

    const adminBtn = container.querySelector('#acc-admin-btn');
    if (adminBtn) adminBtn.hidden = !(u.role === 'admin' || u.role === 'staff');

    const comp = overview.profileCompletion || { percent: 0, missing: [] };
    container.querySelector('#acc-completion-pct').textContent = `${comp.percent.toLocaleString('fa-IR')}٪`;
    container.querySelector('#acc-completion-bar').style.width = `${comp.percent}%`;
    const missingBox = container.querySelector('#acc-completion-missing');
    if (missingBox) {
      missingBox.innerHTML = comp.missing.length
        ? comp.missing
            .map(
              (m) =>
                `<button type="button" class="filter-pill" style="min-height:30px;padding:0 10px;font-size:0.76rem;" data-missing-tab="${esc(m.tab)}">+ تکمیل ${esc(m.labelFa)}</button>`
            )
            .join('')
        : '<span class="status-pill success" style="font-size:0.76rem;">پروفایل شما کامل است</span>';
      missingBox.querySelectorAll('[data-missing-tab]').forEach((b) => {
        b.addEventListener('click', () => activateTab(b.dataset.missingTab));
      });
    }

    container.querySelector('#kpi-total-grams').textContent = formatGrams(port.totalGrams);
    container.querySelector('#kpi-live-value').textContent = formatToman(port.liveGoldValueIrt);
    container.querySelector('#kpi-orders-count').textContent = overview.orders.length.toLocaleString('fa-IR');
    container.querySelector('#kpi-wishlist-count').textContent = overview.wishlist.length.toLocaleString('fa-IR');

    container.querySelector('#tab-count-orders').textContent = overview.orders.length.toLocaleString('fa-IR');
    container.querySelector('#tab-count-bespoke').textContent = (
      overview.bespokeRequests?.length || 0
    ).toLocaleString('fa-IR');
    container.querySelector('#tab-count-addresses').textContent = overview.addresses.length.toLocaleString('fa-IR');
    container.querySelector('#tab-count-wishlist').textContent = overview.wishlist.length.toLocaleString('fa-IR');
  };

  // Portfolio rendering
  const renderPortfolio = () => {
    const port = overview.portfolio;
    const sign = port.deltaIrt >= 0 ? '+' : '';
    const pct =
      port.purchaseGoldValueIrt > 0
        ? ((port.deltaIrt / port.purchaseGoldValueIrt) * 100).toFixed(1)
        : '0.0';
    const deltaLabel = `${sign}${formatToman(port.deltaIrt)} (${sign}${pct}٪)`;

    const ovDelta = container.querySelector('#ov-port-delta');
    if (ovDelta) {
      ovDelta.textContent = deltaLabel;
      ovDelta.className = `status-pill ${port.deltaIrt >= 0 ? 'success' : 'danger'} sg-num`;
    }

    container.querySelector('#port-total-grams').textContent = formatGrams(port.totalGrams);
    container.querySelector('#port-bought-value').textContent = formatToman(port.purchaseGoldValueIrt);
    container.querySelector('#port-live-value').textContent = formatToman(port.liveGoldValueIrt);
    const updatedEl = container.querySelector('#port-updated-at');
    if (updatedEl && port.updatedAt) updatedEl.textContent = `آخرین بروزرسانی نرخ: ${formatDateFa(port.updatedAt)}`;
    const portDelta = container.querySelector('#port-delta-value');
    if (portDelta) {
      portDelta.textContent = deltaLabel;
      portDelta.className = `status-pill ${port.deltaIrt >= 0 ? 'success' : 'danger'} sg-num`;
    }

    const portList = container.querySelector('#port-items-list');
    if (portList) {
      portList.innerHTML =
        port.items.length === 0
          ? '<p class="muted-dark">پس از اولین خرید قطعی، ارزش روز طلای خام قطعات شما به صورت لحظه‌ای در این بخش نمایش داده می‌شود.</p>'
          : port.items
              .map(
                (item) => `
            <div style="padding:14px;border-radius:12px;background:rgba(7,20,13,0.45);border:1px solid rgba(207,166,84,0.14);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
              <div>
                <strong style="color:var(--sg-gold-bright);">${esc(item.titleFa)}</strong>
                <div class="muted-dark" style="font-size:0.82rem;">سفارش ${esc(item.orderCode)} · ${formatGrams(item.grams)} (${item.karat} عیار)</div>
              </div>
              <div style="text-align:left;">
                <div class="sg-num" style="font-weight:700;">ارزش روز: ${formatToman(item.todayValueIrt)}</div>
                <div class="sg-num" style="font-size:0.8rem;color:${item.deltaIrt >= 0 ? '#6ee7b7' : '#fca5a5'};">تفاوت از خرید: ${item.deltaIrt >= 0 ? '+' : ''}${formatToman(item.deltaIrt)}</div>
              </div>
            </div>
          `
              )
              .join('');
    }
  };

  // Invoice Print Modal (legacy orders without invoice_code)
  const invoiceModal = container.querySelector('#acc-invoice-modal');
  const invoiceBody = container.querySelector('#acc-invoice-body');
  const openInvoice = (ord) => {
    if (!invoiceModal || !invoiceBody) return;
    invoiceBody.innerHTML = `
      <div style="border:2px solid var(--sg-gold);padding:20px;border-radius:14px;background:#fff;color:#142019;">
        <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:1px solid #ded7c9;padding-bottom:12px;margin-bottom:14px;">
          <div>
            <h3 style="margin:0;color:#18472E;">فاکتور رسمی گالری طلا و جواهرات شادی‌گلد</h3>
            <small>تبریز، نصف راه، کوی اشکان، مجتمع کوه نور، طبقه منفی یک، پلاک ۴۰ · ۰۹۱۴۹۱۴۵۹۴۲</small>
          </div>
          <div style="text-align:left;">
            <strong class="sg-mono">${esc(ord.order_code)}</strong><br>
            <small>${formatDateFa(ord.created_at)}</small>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:0.88rem;margin-bottom:14px;">
          <div>خریدار: <strong>${esc(ord.customer_name)}</strong></div>
          <div>تلفن: <strong dir="ltr">${esc(ord.customer_phone)}</strong></div>
          <div>کد ملی: <strong class="sg-mono">${esc(ord.customer_national_id || '—')}</strong></div>
          <div>نرخ ۱۸ عیار زمان ثبت: <strong class="sg-num">${formatToman(ord.gold_rate_18k_irt)}</strong></div>
        </div>
        <table style="width:100%;border-collapse:collapse;font-size:0.85rem;margin-bottom:14px;">
          <thead>
            <tr style="border-bottom:1px solid #ded7c9;text-align:right;">
              <th style="padding:6px;">شرح کالا</th><th>وزن</th><th>اجرت + سود</th><th>سنگ</th><th>مالیات</th><th>جمع</th>
            </tr>
          </thead>
          <tbody>
            ${ord.items
              .map(
                (i) => `
              <tr style="border-bottom:1px solid #efeae0;">
                <td style="padding:8px 6px;">${esc(i.title_fa)} (${i.gold_karat}K)</td>
                <td>${formatGrams(i.net_weight_grams)}</td>
                <td>${formatToman(i.ojrat_irt + i.profit_irt)}</td>
                <td>${formatToman(i.stone_irt)}</td>
                <td>${formatToman(i.vat_irt)}</td>
                <td><strong>${formatToman(i.unit_total_irt * i.qty)}</strong></td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span>کد پیگیری بانکی: <strong class="sg-mono">${esc(ord.payment_ref || 'در انتظار')}</strong></span>
          <strong style="font-size:1.1rem;color:#18472E;">جمع کل پرداختی: ${formatToman(ord.total_irt)}</strong>
        </div>
      </div>
    `;
    invoiceModal.classList.add('open');
    invoiceModal.setAttribute('aria-hidden', 'false');
  };
  container.querySelector('#acc-invoice-close')?.addEventListener('click', () => {
    invoiceModal?.classList.remove('open');
    invoiceModal?.setAttribute('aria-hidden', 'true');
  });

  // Orders renderer + status filter
  let orderFilter = 'all';
  const buildOrderCard = (ord) => {
    const step = orderProgressStep(ord);
    return `
      <article class="glass-card" style="padding:18px;display:grid;gap:12px;">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <strong class="sg-mono" style="color:var(--sg-gold-bright);">${esc(ord.order_code)}</strong>
            <button type="button" class="filter-pill" style="min-height:28px;padding:0 10px;font-size:0.74rem;" data-copy-val="${esc(ord.order_code)}" data-copy-label="کد سفارش">کپی</button>
            <span class="muted-dark" style="font-size:0.8rem;">${formatDateFa(ord.created_at)}</span>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;">
            <span class="status-pill ${ord.payment_status === 'paid' ? 'success' : 'gold'}">${orderStatusLabelFa(ord)}</span>
            ${
              ord.delivery_otp
                ? `<button type="button" class="status-pill gold" style="cursor:pointer;" data-copy-val="${esc(ord.delivery_otp)}" data-copy-label="کد تحویل ۴ رقمی">کد تحویل: <strong class="sg-mono">${esc(ord.delivery_otp)}</strong></button>`
                : ''
            }
          </div>
        </div>
        <div class="order-progress" aria-label="وضعیت سفارش">
          <div class="order-step ${step >= 1 ? 'done' : ''}"></div>
          <div class="order-step ${step >= 2 ? 'done' : ''}"></div>
          <div class="order-step ${step >= 3 ? 'done' : ''}"></div>
          <div class="order-step ${step >= 4 ? 'done' : ''}"></div>
        </div>
        <div style="font-size:0.88rem;opacity:0.86;">
          ${ord.items.map((i) => `${esc(i.title_fa)} (${formatGrams(i.net_weight_grams)})`).join(' ، ')}
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">
          <strong class="price-toman sg-num">${formatToman(ord.total_irt)}</strong>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            ${
              ord.invoice_code
                ? `<a href="/invoices/${encodeURIComponent(ord.invoice_code)}" class="btn btn-outline-gold" style="min-height:38px;padding:0 14px;font-size:0.82rem;">فاکتور رسمی + QR</a>`
                : `<button type="button" class="btn btn-outline-gold" style="min-height:38px;padding:0 14px;font-size:0.82rem;" data-invoice-order="${esc(ord.order_code)}">فاکتور رسمی</button>`
            }
            <a href="/track?code=${encodeURIComponent(ord.order_code)}" class="btn btn-gold" style="min-height:38px;padding:0 14px;font-size:0.82rem;">رهگیری زنده</a>
          </div>
        </div>
      </article>
    `;
  };

  const bindOrderActions = (root) => {
    root.querySelectorAll('[data-copy-val]').forEach((btn) => {
      btn.addEventListener('click', () => copyText(btn.dataset.copyVal, btn.dataset.copyLabel));
    });
    root.querySelectorAll('[data-invoice-order]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const found = overview.orders.find((o) => o.order_code === btn.dataset.invoiceOrder);
        if (found) openInvoice(found);
      });
    });
  };

  const renderOrders = () => {
    const ovBox = container.querySelector('#ov-recent-orders');
    if (ovBox) {
      ovBox.innerHTML =
        overview.orders.length === 0
          ? '<p class="muted-dark">هنوز سفارشی ثبت نکرده‌اید.</p>'
          : overview.orders.slice(0, 2).map(buildOrderCard).join('');
      bindOrderActions(ovBox);
    }

    const box = container.querySelector('#acc-orders-list');
    if (!box) return;
    const filtered = overview.orders.filter((ord) => {
      if (orderFilter === 'paid') return ord.payment_status === 'paid';
      if (orderFilter === 'pending') return ord.payment_status !== 'paid';
      return true;
    });
    box.innerHTML =
      filtered.length === 0
        ? '<p class="muted-dark">سفارشی در این فیلتر یافت نشد.</p>'
        : filtered.map(buildOrderCard).join('');
    bindOrderActions(box);
  };

  container.querySelectorAll('[data-order-filter]').forEach((btn) => {
    btn.addEventListener('click', () => {
      orderFilter = btn.dataset.orderFilter;
      container.querySelectorAll('[data-order-filter]').forEach((b) => b.classList.toggle('active', b === btn));
      renderOrders();
    });
  });

  container.querySelector('#acc-track-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const code = container.querySelector('#acc-track-code')?.value.trim();
    if (!code) {
      showToast('کد سفارش یا بارکد پستی را وارد کنید.', 'error');
      return;
    }
    window.location.href = `/track?code=${encodeURIComponent(code)}`;
  });

  // Bespoke Requests
  const renderRepairsAndBespoke = () => {
    const bespokeBox = container.querySelector('#acc-bespoke-list');
    if (bespokeBox) {
      const list = overview.bespokeRequests || [];
      bespokeBox.innerHTML =
        list.length === 0
          ? '<p class="muted-dark">سفارش ساخت اختصاصی‌ای ثبت نشده است.</p>'
          : list
              .map((b) => {
                const metal = METAL_PRESETS.find((m) => m.id === b.metal)?.labelFa || b.metal;
                const gem = GEM_PRESETS.find((g) => g.id === b.gem)?.labelFa || b.gem;
                const st = BESPOKE_STATUS_MAP[b.status] || { label: b.status, tone: 'gold' };
                return `
                  <article class="glass-card" style="padding:18px;display:grid;gap:8px;">
                    <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
                      <strong class="sg-mono" style="color:var(--sg-gold-bright);">${esc(b.request_code)}</strong>
                      <span class="status-pill ${st.tone}">${esc(st.label)}</span>
                    </div>
                    <div style="font-size:0.88rem;">
                      ${esc(b.silhouette)} · ${esc(metal)} · ${esc(gem)} · ${formatGrams(b.target_weight_grams)} · سایز ${esc(b.ring_size)}
                    </div>
                    ${b.engraving_text ? `<div class="muted-dark" style="font-size:0.82rem;">حکاکی: «${esc(b.engraving_text)}»</div>` : ''}
                    <div style="display:flex;justify-content:space-between;font-size:0.82rem;" class="muted-dark">
                      <span>${formatDateFa(b.created_at)}</span>
                      <span class="sg-num">بودجه تقریبی: ${formatToman(b.budget_irt)}</span>
                    </div>
                  </article>
                `;
              })
              .join('');
    }
  };

  // Addresses with default switch & live postal lookup preview
  const renderAddresses = () => {
    const addrBox = container.querySelector('#acc-addresses-list');
    if (!addrBox) return;
    addrBox.innerHTML =
      overview.addresses.length === 0
        ? '<p class="muted-dark">هنوز آدرسی ثبت نکرده‌اید.</p>'
        : overview.addresses
            .map(
              (a) => `
          <div style="padding:14px;border-radius:14px;background:rgba(7,20,13,0.45);border:1px solid ${a.is_default ? 'rgba(242,222,155,0.45)' : 'rgba(207,166,84,0.16)'};display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:12px;">
            <div style="min-width:0;display:grid;gap:4px;">
              <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                <strong style="color:var(--sg-gold-bright);">${esc(a.label)}</strong>
                ${a.is_default ? '<span class="status-pill gold" style="font-size:0.74rem;">پیش‌فرض</span>' : ''}
                ${a.is_tabriz_zone ? '<span class="status-pill success" style="font-size:0.74rem;">محدوده پیک VIP تبریز</span>' : ''}
              </div>
              <div class="muted-dark" style="font-size:0.84rem;">${esc(a.full_address)} · کد پستی: <span class="sg-mono">${esc(a.postal_code)}</span></div>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${
                !a.is_default
                  ? `<button type="button" class="filter-pill" style="min-height:36px;" data-default-addr="${a.id}">انتخاب پیش‌فرض</button>`
                  : ''
              }
              <button type="button" class="btn btn-outline-gold" style="min-height:36px;padding:0 12px;font-size:0.8rem;" data-del-addr="${a.id}">حذف</button>
            </div>
          </div>
        `
            )
            .join('');

    addrBox.querySelectorAll('[data-default-addr]').forEach((b) => {
      b.addEventListener('click', async () => {
        try {
          await apiFetch(`/api/account/addresses/${b.dataset.defaultAddr}/default`, { method: 'PATCH' });
          overview = await apiFetch('/api/account/overview');
          renderAddresses();
          renderHeroAndCounts();
          showToast('آدرس پیش‌فرض تغییر کرد.');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });

    addrBox.querySelectorAll('[data-del-addr]').forEach((b) => {
      b.addEventListener('click', async () => {
        await apiFetch(`/api/account/addresses/${b.dataset.delAddr}`, { method: 'DELETE' });
        overview = await apiFetch('/api/account/overview');
        renderAddresses();
        renderHeroAndCounts();
        showToast('آدرس حذف شد.');
      });
    });
  };

  // Live postal lookup preview
  const postalInput = container.querySelector('#addr-postal');
  const postalPreview = container.querySelector('#addr-postal-preview');
  let postalTimer = null;
  postalInput?.addEventListener('input', () => {
    clearTimeout(postalTimer);
    const digits = normalizeDigits(postalInput.value).slice(0, 10);
    if (digits.length < 10) {
      if (postalPreview) postalPreview.hidden = true;
      return;
    }
    postalTimer = setTimeout(async () => {
      try {
        const res = await apiFetch('/api/shipping/lookup-postal', {
          method: 'POST',
          body: { postalCode: digits },
        });
        if (postalPreview) {
          postalPreview.hidden = false;
          postalPreview.innerHTML = `
            <strong style="color:var(--sg-gold-bright);">${esc(res.province)}، ${esc(res.city)} — ${esc(res.district)}</strong>
            ${res.isTabrizZone ? '<span class="status-pill success" style="margin-right:8px;">پیک VIP تبریز فعال</span>' : ''}
            <div class="muted-dark" style="margin-top:4px;">${esc(res.suggestedAddress || '')}</div>
          `;
        }
      } catch {
        if (postalPreview) postalPreview.hidden = true;
      }
    }, 260);
  });

  container.querySelector('#acc-address-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/api/account/addresses', {
        method: 'POST',
        body: {
          label: container.querySelector('#addr-label').value.trim(),
          postalCode: normalizeDigits(postalInput.value),
          fullAddress: container.querySelector('#addr-full').value.trim(),
          isDefault: overview.addresses.length === 0,
        },
      });
      overview = await apiFetch('/api/account/overview');
      renderAddresses();
      renderHeroAndCounts();
      e.target.reset();
      if (postalPreview) postalPreview.hidden = true;
      showToast('آدرس با استعلام کد پستی ثبت شد.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Wishlist with explicit remove buttons
  const renderWishlist = () => {
    const wishGrid = container.querySelector('#acc-wishlist-grid');
    if (!wishGrid) return;
    if (overview.wishlist.length === 0) {
      wishGrid.innerHTML = '<p class="muted-dark" style="grid-column:1/-1;">علاقه‌مندی‌ای ذخیره نکرده‌اید.</p>';
      return;
    }
    wishGrid.innerHTML = overview.wishlist
      .map(
        (w) => `
      <div class="wish-card-wrap">
        ${renderProductCard(w.product)}
        <button type="button" class="btn btn-outline-gold" style="min-height:38px;font-size:0.82rem;color:#fca5a5;border-color:rgba(248,113,113,0.35);" data-remove-wish="${w.product.id}">
          حذف از علاقه‌مندی‌ها
        </button>
      </div>
    `
      )
      .join('');
    bindProductCardActions(wishGrid);

    wishGrid.querySelectorAll('[data-remove-wish]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        try {
          await apiFetch(`/api/account/wishlist/${btn.dataset.removeWish}`, { method: 'DELETE' });
          overview = await apiFetch('/api/account/overview');
          renderWishlist();
          renderHeroAndCounts();
          showToast('از فهرست علاقه‌مندی‌ها حذف شد.');
        } catch (err) {
          showToast(err.message, 'error');
        }
      });
    });
  };

  // Settings Form + Live Mod-11 Hint
  const profName = container.querySelector('#prof-fullname');
  const profPhone = container.querySelector('#prof-phone');
  const profEmail = container.querySelector('#prof-email');
  const profNid = container.querySelector('#prof-national-id');
  const profNidHint = container.querySelector('#prof-nid-hint');
  const profRing = container.querySelector('#prof-ring-size');
  const googleStatus = container.querySelector('#prof-google-status');

  const fillProfileForm = () => {
    const u = overview.user;
    if (profName) profName.value = u.fullName || '';
    if (profPhone) profPhone.value = u.phone || '';
    if (profEmail) profEmail.value = u.email || '';
    if (profNid) profNid.value = u.nationalId || '';
    if (profRing) profRing.value = u.ringSize || '54';
    if (googleStatus) {
      googleStatus.textContent = u.hasGoogle ? 'حساب گوگل متصل است' : 'ورود با OTP موبایل';
      googleStatus.className = `status-pill ${u.hasGoogle ? 'success' : 'gold'}`;
    }
    updateNidHint();
  };

  const updateNidHint = () => {
    if (!profNidHint || !profNid) return;
    const val = normalizeDigits(profNid.value);
    if (!val) {
      profNidHint.textContent = 'برای صدور فاکتور رسمی و سفارش‌های بالای ۵۰ میلیون تومان لازم است.';
      profNidHint.style.color = '';
    } else if (val.length < 10) {
      profNidHint.textContent = `${val.length} از ۱۰ رقم وارد شده`;
      profNidHint.style.color = 'var(--sg-gold-bright)';
    } else if (isValidIranNationalIdClient(val)) {
      profNidHint.textContent = '✓ ساختار کد ملی معتبر است';
      profNidHint.style.color = '#6ee7b7';
    } else {
      profNidHint.textContent = '✗ کد ملی نامعتبر است (رقم کنترل همخوانی ندارد)';
      profNidHint.style.color = '#fca5a5';
    }
  };
  profNid?.addEventListener('input', updateNidHint);

  container.querySelector('#acc-profile-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const cleanedNid = normalizeDigits(profNid.value);
    if (cleanedNid && !isValidIranNationalIdClient(cleanedNid)) {
      showToast('کد ملی واردشده نامعتبر است.', 'error');
      return;
    }
    try {
      const res = await apiFetch('/api/auth/profile', {
        method: 'PATCH',
        body: {
          fullName: profName.value.trim(),
          phone: profPhone.value.trim(),
          email: profEmail.value.trim(),
          nationalId: cleanedNid,
          ringSize: profRing.value,
        },
      });
      setCurrentUserCache(res.user);
      overview = await apiFetch('/api/account/overview');
      renderHeroAndCounts();
      fillProfileForm();
      showToast('اطلاعات پروفایل با موفقیت ذخیره شد.');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Logout
  container.querySelector('#acc-logout-btn')?.addEventListener('click', async () => {
    await apiFetch('/api/auth/logout', { method: 'POST' });
    setCurrentUserCache(null);
    window.location.href = '/';
  });

  // Initial Render + Hash Activation
  renderHeroAndCounts();
  renderPortfolio();
  renderOrders();
  renderRepairsAndBespoke();
  renderAddresses();
  renderWishlist();
  fillProfileForm();

  const initialTab = location.hash.replace('#', '');
  activateTab(VALID_TABS.has(initialTab) ? initialTab : 'overview', false);
}
