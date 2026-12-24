import { apiFetch } from '../lib/api.js';
import { formatDateFa, formatToman, toPersianDigits } from '../lib/format.js';

export async function initInvoice(container) {
  const pathParts = window.location.pathname.split('/').filter(Boolean);
  const params = new URLSearchParams(window.location.search);
  const code = params.get('code') || (pathParts[0] === 'invoices' ? pathParts[1] : '') || 'INV-SG-1405-4821';

  const sheet = container.querySelector('#official-invoice-sheet');
  if (!sheet) return;

  try {
    const data = await apiFetch(`/api/invoices/${encodeURIComponent(code)}`);
    const { store, invoice, order, items, verifyUrl, qrSvg } = data;

    sheet.innerHTML = `
      <div class="invoice-paper" style="background:#F8F6F1;color:#142019;border:2px solid #CFA654;border-radius:18px;overflow:hidden;box-shadow:0 28px 70px rgba(0,0,0,0.45);">
        <!-- Emerald Velvet Header -->
        <div style="background:linear-gradient(135deg,#0E2C1C,#18472E);color:#F8F6F1;padding:28px 32px;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:20px;border-bottom:3px solid #CFA654;">
          <div style="display:flex;align-items:center;gap:16px;">
            <img src="/svg/logos/primary-emblem-gold-foil.svg" alt="SHADIGOLD" style="width:74px;">
            <div>
              <div class="sg-display sg-gold-text" style="font-size:1.25rem;letter-spacing:0.18em;">${store.brandEn}</div>
              <h1 style="margin:4px 0 4px;font-size:1.35rem;color:#F2DE9B;">فاکتور رسمی فروش طلا و جواهر — ${store.brandFa}</h1>
              <div style="font-size:0.84rem;opacity:0.88;">مدیریت: ${store.ownerFa} · جواز اتحادیه: <span class="sg-mono">${store.guildLicense}</span></div>
            </div>
          </div>
          <div style="text-align:left;font-size:0.88rem;">
            <div>شماره فاکتور: <strong class="sg-mono" style="color:#F2DE9B;">${invoice.invoice_code}</strong></div>
            <div>شماره سفارش: <strong class="sg-mono">${order.orderCode}</strong></div>
            <div>تاریخ صدور: <strong class="sg-num">${formatDateFa(invoice.issued_at)}</strong></div>
            <div>سریال اصالت: <strong class="sg-mono" style="color:#F2DE9B;">${invoice.verify_serial}</strong></div>
          </div>
        </div>

        <!-- Store & Buyer Info -->
        <div style="padding:24px 32px;display:grid;gap:22px;">
          <div class="grid-2" style="gap:16px;">
            <div style="background:#EFEAE0;border:1px solid #DED7C9;border-radius:12px;padding:14px 16px;font-size:0.86rem;">
              <strong style="color:#18472E;display:block;margin-bottom:6px;">مشخصات فروشنده (واحد صنفی)</strong>
              <div>${store.brandFa} (${store.ownerFa})</div>
              <div>نشانی: ${store.addressFa}</div>
              <div>تلفن: <span dir="ltr" class="sg-num">${store.phoneFa}</span> · اینستاگرام: <span class="sg-mono">${store.instagram}</span></div>
            </div>
            <div style="background:#EFEAE0;border:1px solid #DED7C9;border-radius:12px;padding:14px 16px;font-size:0.86rem;">
              <strong style="color:#18472E;display:block;margin-bottom:6px;">مشخصات خریدار و مبنای نرخ</strong>
              <div>نام خریدار: <strong>${invoice.buyer_name}</strong> · کد ملی: <strong class="sg-mono">${invoice.buyer_national_id || '—'}</strong></div>
              <div>تلفن: <span dir="ltr" class="sg-mono">${invoice.buyer_phone}</span> · کد پیگیری پرداخت: <span class="sg-mono">${order.paymentRef || '—'}</span></div>
              <div>نرخ مبنای طلای ۱۸ عیار در لحظه ثبت: <strong class="sg-num" style="color:#18472E;">${formatToman(invoice.gold_rate_18k_irt)}</strong></div>
            </div>
          </div>

          <!-- Itemized Tabular Breakdown (JetBrains Mono) -->
          <div style="overflow-x:auto;">
            <table style="width:100%;border-collapse:collapse;font-size:0.84rem;">
              <thead>
                <tr style="background:#18472E;color:#F2DE9B;text-align:right;">
                  <th style="padding:10px 8px;">کد کالا (SKU)</th>
                  <th style="padding:10px 8px;">شرح قطعه</th>
                  <th style="padding:10px 8px;">عیار</th>
                  <th style="padding:10px 8px;">وزن خالص</th>
                  <th style="padding:10px 8px;">کسر سنگ</th>
                  <th style="padding:10px 8px;">اجرت ساخت</th>
                  <th style="padding:10px 8px;">سود (٪۷)</th>
                  <th style="padding:10px 8px;">مالیات (اجرت+سود)</th>
                  <th style="padding:10px 8px;">جمع کل</th>
                </tr>
              </thead>
              <tbody>
                ${items
                  .map(
                    (it) => `
                  <tr style="border-bottom:1px solid #DED7C9;">
                    <td class="sg-mono" style="padding:10px 8px;font-weight:600;">${it.sku}</td>
                    <td style="padding:10px 8px;">
                      <strong>${it.title_fa}</strong>
                      ${it.engraving_text ? `<div style="font-size:0.76rem;color:#526158;">حکاکی: «${it.engraving_text}»</div>` : ''}
                    </td>
                    <td class="sg-mono" style="padding:10px 8px;">${it.gold_karat}K / ${it.gold_karat === 24 ? '999' : '750'}</td>
                    <td class="sg-mono" style="padding:10px 8px;font-weight:700;">${Number(it.net_weight_grams).toFixed(3)}g</td>
                    <td class="sg-mono" style="padding:10px 8px;">${Number(it.stone_weight_grams || 0).toFixed(3)}g</td>
                    <td class="sg-mono" style="padding:10px 8px;">${toPersianDigits(Number(it.ojrat_irt).toLocaleString('en-US'))}</td>
                    <td class="sg-mono" style="padding:10px 8px;">${toPersianDigits(Number(it.profit_irt).toLocaleString('en-US'))}</td>
                    <td class="sg-mono" style="padding:10px 8px;">${toPersianDigits(Number(it.vat_irt).toLocaleString('en-US'))}</td>
                    <td class="sg-mono" style="padding:10px 8px;font-weight:700;color:#18472E;">${formatToman(it.unit_total_irt * it.qty)}</td>
                  </tr>
                `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>

          <!-- Totals + Digital Seal SVG + Scannable QR Code -->
          <div style="display:grid;grid-template-columns:1.25fr 1fr;gap:20px;align-items:center;">
            <div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;background:#EFEAE0;border:1px solid #DED7C9;border-radius:14px;padding:16px;">
              <!-- Scannable QR linking to /verify/:serial -->
              <div style="text-align:center;">
                <a href="${verifyUrl}" style="display:inline-block;padding:6px;background:#F8F6F1;border:1px solid #CFA654;border-radius:10px;">
                  ${qrSvg}
                </a>
                <div style="font-size:0.74rem;color:#526158;margin-top:4px;">اسکن جهت استعلام اصالت</div>
              </div>

              <!-- Embedded Digital Seal SVG (مهر دیجیتال رسمی) -->
              <div style="display:grid;justify-items:center;text-align:center;gap:6px;flex:1;min-width:170px;">
                <svg viewBox="0 0 180 180" width="136" height="136" aria-label="مهر دیجیتال گالری شادی گلد">
                  <circle cx="90" cy="90" r="82" fill="none" stroke="#18472E" stroke-width="3" stroke-dasharray="6 3"/>
                  <circle cx="90" cy="90" r="72" fill="rgba(24,71,46,0.06)" stroke="#9C742B" stroke-width="2"/>
                  <text x="90" y="54" text-anchor="middle" fill="#18472E" font-size="11" font-weight="700">مهر دیجیتال رسمی</text>
                  <text x="90" y="88" text-anchor="middle" fill="#18472E" font-size="19" font-weight="700">شادی گلد</text>
                  <text x="90" y="108" text-anchor="middle" fill="#9C742B" font-size="10" font-family="Cinzel,serif" letter-spacing="2">SHADIGOLD</text>
                  <text x="90" y="130" text-anchor="middle" fill="#526158" font-size="8.5">تبریز · مجتمع کوه نور · پ ۴۰</text>
                  <text x="90" y="146" text-anchor="middle" fill="#18472E" font-size="8" font-family="monospace">${invoice.seal_hash.slice(0, 12)}</text>
                </svg>
                <a href="/verify/${encodeURIComponent(invoice.verify_serial)}" style="font-size:0.78rem;color:#18472E;font-weight:700;text-decoration:underline;">
                  صفحه استعلام عمومی اصالت (${invoice.verify_serial})
                </a>
              </div>
            </div>

            <div style="background:#ffffff;border:1px solid #CFA654;border-radius:14px;padding:18px;display:grid;gap:8px;font-size:0.88rem;">
              <div style="display:flex;justify-content:space-between;"><span>وزن کل طلای خالص:</span><strong class="sg-mono">${Number(invoice.total_weight_grams).toFixed(3)} g</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>جمع اصل طلای خام (معاف از مالیات):</span><strong class="sg-num">${formatToman(invoice.gold_base_total_irt)}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>جمع اجرت + سود فروشنده:</span><strong class="sg-num">${formatToman(invoice.ojrat_total_irt + invoice.profit_total_irt)}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>جمع ارزش سنگ و نگین:</span><strong class="sg-num">${formatToman(invoice.stone_total_irt)}</strong></div>
              <div style="display:flex;justify-content:space-between;"><span>مالیات بر ارزش افزوده (فقط روی اجرت+سود):</span><strong class="sg-num">${formatToman(invoice.vat_irt)}</strong></div>
              <hr style="border:0;border-top:1px solid #DED7C9;margin:4px 0;">
              <div style="display:flex;justify-content:space-between;font-size:1.18rem;color:#18472E;">
                <strong>مبلغ کل فاکتور:</strong>
                <strong class="sg-num">${formatToman(invoice.total_irt)}</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  } catch (err) {
    sheet.innerHTML = `<div class="glass-card" style="text-align:center;padding:48px;"><h2>${err.message}</h2><a href="/account" class="btn btn-gold">بازگشت به پروفایل</a></div>`;
  }
}
