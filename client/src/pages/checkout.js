import { apiFetch } from '../lib/api.js';
import { clearCart, getCart, getSelectedPaymentMode, setSelectedPaymentMode } from '../lib/cart.js';
import { formatGrams, formatToman, toPersianDigits } from '../lib/format.js';
import { showToast } from '../lib/shell.js';

export async function initCheckout(container) {
  const items = getCart();
  const emptyView = container.querySelector('#chk-empty');
  const mainView = container.querySelector('#chk-main');
  if (items.length === 0) {
    if (emptyView) emptyView.hidden = false;
    if (mainView) mainView.hidden = true;
    return;
  }
  if (emptyView) emptyView.hidden = true;
  if (mainView) mainView.hidden = false;

  // Load Zibal + Card-to-Card destination info
  let paymentConfig = null;
  try {
    paymentConfig = await apiFetch('/api/payments/config');
    const cardNumEl = container.querySelector('#c2c-dest-card');
    const cardHolderEl = container.querySelector('#c2c-dest-holder');
    const cardIbanEl = container.querySelector('#c2c-dest-iban');
    if (cardNumEl) cardNumEl.textContent = paymentConfig.cardToCard.cardNumber;
    if (cardHolderEl) cardHolderEl.textContent = paymentConfig.cardToCard.cardHolder;
    if (cardIbanEl) cardIbanEl.textContent = paymentConfig.cardToCard.iban;
  } catch {
    // ignore
  }

  // Prefill user profile if logged in
  try {
    const me = await apiFetch('/api/auth/me');
    if (me.user) {
      container.querySelector('#chk-name').value = me.user.fullName || '';
      container.querySelector('#chk-phone').value = me.user.phone || '';
      container.querySelector('#chk-nid').value = me.user.nationalId || '';
    }
  } catch {
    // guest checkout allowed
  }

  let selectedPaymentMode = getSelectedPaymentMode();
  let lockData = null;
  let timerInterval = null;
  const countdownEl = container.querySelector('#chk-lock-timer');
  const summaryList = container.querySelector('#chk-items-list');
  const subtotalEl = container.querySelector('#chk-subtotal');
  const vatEl = container.querySelector('#chk-vat');
  const shippingFeeEl = container.querySelector('#chk-shipping-fee');
  const totalEl = container.querySelector('#chk-total');
  const nidBadge = container.querySelector('#chk-nid-required-badge');
  const taxRuleEl = container.querySelector('#chk-tax-rule');
  const pickupSlotWrap = container.querySelector('#chk-pickup-slot-wrap');

  let selectedShippingMethod = 'tabriz_vip';
  let currentShippingFee = 250000;

  const updateTotalsUI = () => {
    if (!lockData) return;
    const freeShipping = lockData.totalIrt >= 50000000;
    let fee = selectedShippingMethod === 'gallery_pickup' ? 0 : currentShippingFee;
    if (freeShipping) fee = 0;

    const grand = lockData.totalIrt + fee;
    if (subtotalEl) subtotalEl.textContent = formatToman(lockData.subtotalIrt);
    if (vatEl) vatEl.textContent = lockData.vatIrt === 0 ? '۰ تومان (معاف)' : formatToman(lockData.vatIrt);
    if (shippingFeeEl) shippingFeeEl.textContent = fee === 0 ? 'رایگان (بیمه‌شده)' : formatToman(fee);
    if (totalEl) totalEl.textContent = formatToman(grand);
    if (nidBadge) nidBadge.hidden = grand < 50000000;
    if (pickupSlotWrap) pickupSlotWrap.hidden = selectedShippingMethod !== 'gallery_pickup';
    if (taxRuleEl && lockData.taxRuleFa) taxRuleEl.textContent = lockData.taxRuleFa;
  };

  const requestPriceLock = async (mode) => {
    try {
      lockData = await apiFetch('/api/checkout/lock-price', {
        method: 'POST',
        body: { items, paymentMode: mode },
      });
      if (summaryList) {
        summaryList.innerHTML = lockData.items
          .map(
            (i) => `
          <div style="display:flex;justify-content:space-between;gap:12px;padding-bottom:10px;border-bottom:1px solid rgba(207,166,84,0.16);">
            <div>
              <strong>${i.titleFa}</strong>
              <div style="font-size:0.8rem;opacity:0.72;">${i.qty} عدد · ${formatGrams(i.netWeightGrams)}</div>
            </div>
            <strong class="sg-num">${formatToman(i.lineTotalIrt)}</strong>
          </div>
        `
          )
          .join('');
      }
      updateTotalsUI();
      if (timerInterval) clearInterval(timerInterval);
      const expMs = new Date(lockData.expiresAt).getTime();
      timerInterval = setInterval(() => {
        if (!document.body.contains(countdownEl)) {
          clearInterval(timerInterval);
          return;
        }
        const rem = Math.max(0, Math.floor((expMs - Date.now()) / 1000));
        const m = String(Math.floor(rem / 60)).padStart(2, '0');
        const s = String(rem % 60).padStart(2, '0');
        if (countdownEl) countdownEl.textContent = toPersianDigits(`${m}:${s}`);
        if (rem === 0) clearInterval(timerInterval);
      }, 1000);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  await requestPriceLock(selectedPaymentMode);

  // Toggle Card-to-Card panel
  const c2cPanel = container.querySelector('#chk-c2c-panel');
  const receiptInput = container.querySelector('#c2c-receipt-file');
  const receiptPreview = container.querySelector('#c2c-receipt-preview');
  const c2cTrackInput = container.querySelector('#c2c-tracking-code');
  const c2cDateInput = container.querySelector('#c2c-date');
  let receiptDataUrl = '';

  container.querySelectorAll('input[name="paymentGateway"]').forEach((rad) => {
    if (rad.value === selectedPaymentMode) {
      rad.checked = true;
      if (c2cPanel) c2cPanel.hidden = rad.value !== 'card_to_card';
    }
    rad.addEventListener('change', async () => {
      selectedPaymentMode = rad.value;
      setSelectedPaymentMode(selectedPaymentMode);
      if (c2cPanel) c2cPanel.hidden = rad.value !== 'card_to_card';
      await requestPriceLock(selectedPaymentMode);
    });
  });

  // Receipt upload + smart OCR filename/metadata pre-fill
  receiptInput?.addEventListener('change', () => {
    const file = receiptInput.files?.[0];
    if (!file) return;
    const digitsInName = file.name.match(/\d{6,16}/);
    if (digitsInName && c2cTrackInput && !c2cTrackInput.value) {
      c2cTrackInput.value = digitsInName[0];
      showToast('شماره پیگیری از روی نام رسید پیش‌پر شد.');
    }
    if (c2cDateInput && !c2cDateInput.value) {
      c2cDateInput.value = new Date().toLocaleDateString('fa-IR');
    }
    const reader = new FileReader();
    reader.onload = () => {
      receiptDataUrl = String(reader.result || '');
      if (receiptPreview) {
        receiptPreview.src = receiptDataUrl;
        receiptPreview.hidden = false;
      }
    };
    reader.readAsDataURL(file);
  });

  // Postal Code Recognition
  const postalInput = container.querySelector('#chk-postal');
  const addressInput = container.querySelector('#chk-address');
  const optionsBox = container.querySelector('#chk-shipping-options');
  const geoBanner = container.querySelector('#chk-geo-banner');

  const renderShippingOptions = (options) => {
    if (!optionsBox) return;
    optionsBox.innerHTML = options
      .map(
        (opt, idx) => `
      <label class="glass-card" style="padding:14px;display:flex;align-items:flex-start;gap:12px;cursor:pointer;">
        <input type="radio" name="shippingMethod" value="${opt.method}" ${idx === 0 ? 'checked' : ''} style="margin-top:4px;accent-color:var(--sg-gold);">
        <div style="flex:1;">
          <div style="display:flex;justify-content:space-between;gap:8px;flex-wrap:wrap;">
            <strong style="color:var(--sg-gold-bright);">${opt.labelFa}</strong>
            <span class="sg-num">${opt.feeIrt === 0 ? 'رایگان' : formatToman(opt.feeIrt)}</span>
          </div>
          <div style="font-size:0.82rem;opacity:0.78;margin-top:4px;">${opt.descriptionFa}</div>
          <div style="font-size:0.78rem;color:#6ee7b7;margin-top:4px;">زمان تحویل تخمینی: ${opt.etaFa}</div>
        </div>
      </label>
    `
      )
      .join('');

    selectedShippingMethod = options[0]?.method || 'tabriz_vip';
    currentShippingFee = options[0]?.feeIrt ?? 250000;
    updateTotalsUI();

    optionsBox.querySelectorAll('input[name="shippingMethod"]').forEach((rad) => {
      rad.addEventListener('change', () => {
        selectedShippingMethod = rad.value;
        const found = options.find((o) => o.method === selectedShippingMethod);
        currentShippingFee = found?.feeIrt ?? 0;
        updateTotalsUI();
      });
    });
  };

  container.querySelector('#chk-lookup-btn')?.addEventListener('click', async () => {
    try {
      const res = await apiFetch('/api/shipping/lookup-postal', {
        method: 'POST',
        body: { postalCode: postalInput.value },
      });
      if (geoBanner) {
        geoBanner.hidden = false;
        geoBanner.innerHTML = res.isTabrizZone
          ? `موقعیت شناسایی شد: <strong>تبریز — ${res.district}</strong> (فاصله از مجتمع کوه نور: ${toPersianDigits(res.distanceKm)} کیلومتر · ارسال VIP همان‌روز فعال است)`
          : `موقعیت شناسایی شد: <strong>${res.province}، ${res.city}</strong> — ارسال بیمه‌شده با پست پیشتاز`;
      }
      if (addressInput && !addressInput.value.trim()) {
        addressInput.value = res.suggestedAddress;
      }
      renderShippingOptions(res.shippingOptions);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  renderShippingOptions([
    {
      method: 'tabriz_vip',
      labelFa: 'پیک امن VIP اختصاصی شادی‌گلد (داخل تبریز)',
      descriptionFa: 'ارسال مستقیم از مجتمع کوه نور با کد تحویل ۴ رقمی و بیمه کامل',
      etaFa: 'تحویل همان‌روز (۱ تا ۲ ساعت کاری)',
      feeIrt: 250000,
    },
    {
      method: 'gallery_pickup',
      labelFa: 'تحویل حضوری در گالری (نصف‌راه · مجتمع کوه نور)',
      descriptionFa: 'انتخاب بازه زمانی مراجعه به پلاک ۴۰ طبقه منفی یک مجتمع کوه نور',
      etaFa: 'آماده تحویل در بازه انتخابی شما',
      feeIrt: 0,
    },
    {
      method: 'iran_post',
      labelFa: 'پست پیشتاز بیمه‌شده (سراسر ایران)',
      descriptionFa: 'بسته‌بندی پلمپ‌شده با بیمه کامل و کد رهگیری ۲۴ رقمی',
      etaFa: '۲ تا ۴ روز کاری',
      feeIrt: 380000,
    },
  ]);

  container.querySelector('#chk-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const paymentGateway = container.querySelector('input[name="paymentGateway"]:checked')?.value || 'zibal';
    try {
      const order = await apiFetch('/api/orders', {
        method: 'POST',
        body: {
          lockToken: lockData?.lockToken,
          items,
          customerName: container.querySelector('#chk-name').value.trim(),
          customerPhone: container.querySelector('#chk-phone').value.trim(),
          customerNationalId: container.querySelector('#chk-nid').value.trim(),
          postalCode: postalInput.value.trim(),
          shippingAddress: addressInput.value.trim(),
          shippingMethod: selectedShippingMethod,
          pickupSlot: container.querySelector('#chk-pickup-slot')?.value || '',
          paymentGateway,
        },
      });

      if (paymentGateway === 'card_to_card') {
        const c2c = await apiFetch('/api/payments/card-to-card', {
          method: 'POST',
          body: {
            orderCode: order.orderCode,
            trackingCode: c2cTrackInput?.value.trim() || '',
            senderCardLast4: container.querySelector('#c2c-last4')?.value.trim() || '',
            transferDate: c2cDateInput?.value.trim() || '',
            receiptDataUrl,
          },
        });
        clearCart();
        showToast(c2c.message);
        window.location.href = c2c.trackingUrl;
        return;
      }

      // Zibal online payment request
      const zb = await apiFetch('/api/payments/zibal/request', {
        method: 'POST',
        body: { orderCode: order.orderCode },
      });
      clearCart();
      showToast('در حال انتقال به درگاه امن زیبال...');
      window.location.href = zb.paymentUrl || zb.invoiceUrl;
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}
