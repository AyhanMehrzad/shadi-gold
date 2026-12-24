import { apiFetch } from '../lib/api.js';
import { formatDateFa, formatToman } from '../lib/format.js';
import { mountLottie } from '../lib/lottieManager.js';

export async function initVerify(container) {
  const parts = window.location.pathname.split('/').filter(Boolean);
  const serial = parts[0] === 'verify' ? parts[1] : new URLSearchParams(window.location.search).get('serial') || '';
  const host = container.querySelector('#verify-card-host');
  if (!host) return;

  try {
    const data = await apiFetch(`/api/verify/${encodeURIComponent(serial)}`);
    host.innerHTML = `
      <div class="glass-card" style="border-color:#34d399;background:linear-gradient(155deg,rgba(24,71,46,0.92),rgba(7,20,13,0.96));display:grid;gap:20px;text-align:center;">
        <div id="verify-lottie" style="width:88px;height:88px;margin:0 auto;"></div>
        <div>
          <span class="status-pill success">اصالت کالا و مهر دیجیتال تأیید شد</span>
          <h1 style="margin:12px 0 6px;color:var(--sg-gold-bright);">گواهی رسمی اصالت طلا و جواهر شادی‌گلد</h1>
          <p class="muted-dark" style="margin:0;">سریال استعلام: <strong class="sg-mono">${data.verifySerial}</strong> · فاکتور: <strong class="sg-mono">${data.invoiceCode}</strong></p>
        </div>

        <div class="grid-3" style="text-align:right;">
          <div class="glass-card" style="padding:14px;">
            <small style="opacity:0.7;">حروف اول نام خریدار</small>
            <div style="font-weight:700;color:var(--sg-gold-bright);">${data.buyerInitials}</div>
          </div>
          <div class="glass-card" style="padding:14px;">
            <small style="opacity:0.7;">وزن کل ثبت‌شده در فاکتور</small>
            <div class="sg-mono" style="font-weight:700;color:var(--sg-gold-bright);">${Number(data.totalWeightGrams).toFixed(3)} g</div>
          </div>
          <div class="glass-card" style="padding:14px;">
            <small style="opacity:0.7;">تاریخ صدور و امضای دیجیتال</small>
            <div class="sg-num" style="font-weight:600;">${formatDateFa(data.issuedAt)}</div>
          </div>
        </div>

        <div style="display:grid;gap:10px;text-align:right;">
          ${data.items
            .map(
              (it) => `
            <div class="glass-card" style="padding:14px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:10px;">
              <div>
                <strong style="color:var(--sg-gold-bright);">${it.title_fa}</strong>
                <div class="sg-mono" style="font-size:0.8rem;opacity:0.78;">SKU: ${it.sku} · عیار ${it.gold_karat}K (${it.gold_karat === 24 ? '999' : '750'})</div>
              </div>
              <div class="sg-mono" style="font-weight:700;">${Number(it.net_weight_grams).toFixed(3)}g</div>
            </div>
          `
            )
            .join('')}
        </div>

        <div style="font-size:0.84rem;opacity:0.8;">
          نرخ ۱۸ عیار در لحظه صدور: <strong class="sg-num">${formatToman(data.goldRate18kAtPurchaseIrt)}</strong> ·
          امضای رمزنگاری: <span class="sg-mono">${data.sealHash}</span><br>
          ${data.store.brandFa} — ${data.store.addressFa}
        </div>
      </div>
    `;
    mountLottie(host.querySelector('#verify-lottie'), '/lottie/otp-verified.json', { loop: false });
  } catch (err) {
    host.innerHTML = `
      <div class="glass-card" style="border-color:#f87171;text-align:center;padding:48px;">
        <span class="status-pill danger">عدم تأیید سریال</span>
        <h2 style="margin:14px 0 8px;">${err.message}</h2>
        <p class="muted-dark">در صورت اطمینان از خرید از گالری شادی‌گلد، با شماره ۰۹۱۴۹۱۴۵۹۴۲ تماس بگیرید.</p>
      </div>
    `;
  }
}
