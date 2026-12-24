import crypto from 'node:crypto';
import { Router } from 'express';
import { env } from '../config/env.js';
import { db, getPricingSettings } from '../db/database.js';
import { getLiveMarketPrices } from '../services/arzdigital.js';
import { ensureInvoiceForOrder } from '../services/invoiceService.js';
import { calculateJewelryPrice, isValidIranNationalId } from '../services/pricing.js';
import { lookupPostalCode, SHADIGOLD_HUB } from '../services/shipping.js';
import { requestZibalPayment, verifyZibalPayment } from '../services/zibal.js';

const router = Router();

function priceCartItems(rawItems, rates, settings, paymentMode = 'zibal') {
  if (!Array.isArray(rawItems) || rawItems.length === 0) {
    throw new Error('سبد خرید خالی است.');
  }
  const safeMode = paymentMode === 'card_to_card' ? 'card_to_card' : 'zibal';
  const applyVat = safeMode === 'zibal' || Boolean(settings.card_to_card_apply_tax);

  const priced = [];
  let goldBaseIrt = 0;
  let ojratIrt = 0;
  let profitIrt = 0;
  let stoneIrt = 0;
  let subtotalIrt = 0;
  let vatIrt = 0;
  let potentialVatIrt = 0;

  for (const entry of rawItems) {
    const product = db.prepare('SELECT * FROM products WHERE id = ? OR slug = ?').get(entry.productId, entry.slug);
    if (!product) throw new Error('یکی از محصولات سبد یافت نشد.');
    const qty = Math.max(1, Math.min(10, Number(entry.qty || 1)));
    const calc = calculateJewelryPrice(product, rates, settings, { applyVat });
    const lineTotal = calc.totalIrt * qty;
    goldBaseIrt += calc.goldBaseIrt * qty;
    ojratIrt += calc.ojratIrt * qty;
    profitIrt += calc.profitIrt * qty;
    stoneIrt += calc.stoneIrt * qty;
    subtotalIrt += (calc.totalIrt - calc.vatIrt) * qty;
    vatIrt += calc.vatIrt * qty;
    potentialVatIrt += calc.potentialVatIrt * qty;

    priced.push({
      productId: product.id,
      slug: product.slug,
      sku: product.sku,
      titleFa: product.title_fa,
      goldKarat: product.gold_karat,
      netWeightGrams: product.net_weight_grams,
      stoneWeightGrams: product.stone_weight_grams || 0,
      qty,
      selectedMetal: entry.selectedMetal || product.default_metal,
      selectedGem: entry.selectedGem || product.default_gem,
      ringSize: String(entry.ringSize || '').slice(0, 8),
      engravingText: String(entry.engravingText || '').slice(0, 32),
      pricing: calc,
      lineTotalIrt: lineTotal,
    });
  }

  return {
    items: priced,
    paymentMode: safeMode,
    vatApplied: applyVat,
    goldBaseIrt,
    ojratIrt,
    profitIrt,
    stoneIrt,
    subtotalIrt,
    vatIrt,
    potentialVatIrt,
    savingsWithCardToCardIrt: settings.card_to_card_apply_tax ? 0 : potentialVatIrt,
    totalIrt: subtotalIrt + vatIrt,
  };
}

router.get('/payments/config', (_req, res) => {
  const settings = getPricingSettings();
  res.json({
    zibalEnabled: true,
    zibalSandbox: env.zibalMerchant === 'zibal',
    cardToCardApplyTax: Boolean(settings.card_to_card_apply_tax),
    cardToCard: {
      cardNumber: env.shopCardNumber,
      cardHolder: env.shopCardHolder,
      iban: env.shopIban,
    },
  });
});

router.post('/checkout/lock-price', async (req, res) => {
  try {
    const live = await getLiveMarketPrices();
    const settings = getPricingSettings();
    const paymentMode = req.body?.paymentMode === 'card_to_card' ? 'card_to_card' : 'zibal';
    const summary = priceCartItems(req.body?.items, live.prices, settings, paymentMode);
    const token = crypto.randomBytes(16).toString('hex');
    const lockMinutes = Number(settings.price_lock_minutes || 15);
    const expiresAt = new Date(Date.now() + lockMinutes * 60 * 1000).toISOString();

    db.prepare(
      `INSERT INTO price_locks (token, user_id, payment_mode, rates_json, items_json, subtotal_irt, vat_irt, total_irt, expires_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      token,
      req.user?.id || null,
      paymentMode,
      JSON.stringify(live.prices),
      JSON.stringify(summary.items),
      summary.subtotalIrt,
      summary.vatIrt,
      summary.totalIrt,
      expiresAt
    );

    res.json({
      ok: true,
      lockToken: token,
      expiresAt,
      lockMinutes,
      goldRate18kIrt: live.prices['gold-gerami-18']?.price_irt || 6480000,
      cardToCardApplyTax: Boolean(settings.card_to_card_apply_tax),
      taxRuleFa: summary.vatApplied
        ? `مالیات ${settings.default_vat_percent}٪ صرفاً بر مجموع اجرت و سود فروشنده محاسبه شده است.`
        : 'پرداخت کارت‌به‌کارت انتخاب شده است — مالیات بر ارزش افزوده در این حالت ۰ تومان است.',
      source: live.source,
      ...summary,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/orders', async (req, res) => {
  try {
    const b = req.body || {};
    const settings = getPricingSettings();
    const customerName = String(b.customerName || req.user?.full_name || '').trim();
    const customerPhone = String(b.customerPhone || req.user?.phone || '').trim();
    const customerNationalId = String(b.customerNationalId || req.user?.national_id || '').replace(/\D/g, '');
    const shippingMethod = ['tabriz_vip', 'gallery_pickup', 'iran_post'].includes(b.shippingMethod)
      ? b.shippingMethod
      : 'tabriz_vip';
    const paymentGateway = ['zibal', 'card_to_card'].includes(b.paymentGateway) ? b.paymentGateway : 'zibal';
    const pickupSlot = shippingMethod === 'gallery_pickup' ? String(b.pickupSlot || 'فردا · ۱۷:۰۰ تا ۱۹:۰۰') : '';

    if (!customerName || !customerPhone) {
      return res.status(400).json({ error: 'نام و شماره تماس تحویل‌گیرنده الزامی است.' });
    }

    let summary;
    let goldRate18k = 6480000;
    if (b.lockToken) {
      const lock = db
        .prepare('SELECT * FROM price_locks WHERE token = ? AND used_at IS NULL')
        .get(String(b.lockToken));
      if (lock && new Date(lock.expires_at).getTime() > Date.now() && (lock.payment_mode || 'zibal') === paymentGateway) {
        const rates = JSON.parse(lock.rates_json);
        goldRate18k = rates['gold-gerami-18']?.price_irt || 6480000;
        summary = {
          items: JSON.parse(lock.items_json),
          subtotalIrt: lock.subtotal_irt,
          vatIrt: lock.vat_irt,
          totalIrt: lock.total_irt,
        };
        db.prepare("UPDATE price_locks SET used_at = datetime('now') WHERE token = ?").run(lock.token);
      }
    }

    if (!summary) {
      const live = await getLiveMarketPrices();
      goldRate18k = live.prices['gold-gerami-18']?.price_irt || 6480000;
      summary = priceCartItems(b.items, live.prices, settings, paymentGateway);
    }

    let province = 'آذربایجان شرقی';
    let city = 'تبریز';
    let district = 'نصف‌راه و کوی اشکان';
    let shippingAddress = SHADIGOLD_HUB.addressFa;
    let postalCode = String(b.postalCode || '').replace(/\D/g, '');
    let destLat = SHADIGOLD_HUB.lat;
    let destLng = SHADIGOLD_HUB.lng;
    let etaText = `تحویل حضوری در گالری · ${pickupSlot}`;

    if (shippingMethod !== 'gallery_pickup') {
      if (!b.shippingAddress || String(b.shippingAddress).trim().length < 6) {
        return res.status(400).json({ error: 'لطفاً آدرس دقیق پستی را وارد کنید.' });
      }
      shippingAddress = String(b.shippingAddress).trim();
      if (postalCode.length === 10) {
        const resolved = await lookupPostalCode(postalCode, settings);
        province = resolved.province;
        city = resolved.city;
        district = resolved.district;
        destLat = resolved.lat;
        destLng = resolved.lng;
        etaText = resolved.isTabrizZone
          ? 'ارسال همان روز · ۱ تا ۲ ساعت پس از تأیید'
          : '۲ تا ۴ روز کاری با پست پیشتاز بیمه‌شده';
      } else {
        etaText = shippingMethod === 'tabriz_vip' ? 'ارسال همان روز تبریز' : '۲ تا ۴ روز کاری';
      }
    }

    let shippingFeeIrt = 0;
    if (shippingMethod === 'tabriz_vip') {
      shippingFeeIrt = summary.totalIrt >= settings.free_shipping_threshold_irt ? 0 : settings.tabriz_vip_fee_irt;
    } else if (shippingMethod === 'iran_post') {
      shippingFeeIrt = summary.totalIrt >= settings.free_shipping_threshold_irt ? 0 : settings.nationwide_post_fee_irt;
    }

    const grandTotalIrt = summary.totalIrt + shippingFeeIrt;

    // KYC Anti-Fraud Check: High-value online orders require a valid Iranian National ID checksum
    if (grandTotalIrt >= 50_000_000) {
      if (!isValidIranNationalId(customerNationalId)) {
        return res.status(400).json({
          error:
            'مطابق ضوابط پلیس فتا و درگاه زیبال، برای سفارش‌های بالای ۵۰ میلیون تومان ثبت کد ملی ۱۰ رقمی معتبر (دارای رقم کنترلی صحیح) الزامی است.',
        });
      }
    }

    const orderCode = `SG-1405-${crypto.randomInt(5000, 9999)}`;
    const deliveryOtp = String(crypto.randomInt(1000, 9999));
    const trackingBarcode =
      shippingMethod === 'tabriz_vip'
        ? `TBZ-VIP-${orderCode.slice(-4)}`
        : shippingMethod === 'gallery_pickup'
          ? `GAL-KNR-${orderCode.slice(-4)}`
          : `18429005${crypto.randomInt(10000000, 99999999)}0114`;

    const ordRes = db
      .prepare(
        `INSERT INTO orders (
          order_code, user_id, customer_name, customer_phone, customer_national_id,
          shipping_method, pickup_slot, postal_code, province, city, district, shipping_address,
          dest_lat, dest_lng, shipping_fee_irt, gold_rate_18k_irt, subtotal_irt, vat_irt, total_irt,
          payment_status, payment_gateway, order_status, tracking_barcode, delivery_otp,
          courier_name, courier_phone, estimated_arrival_text
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, 'pending_review', ?, ?, ?, ?, ?)`
      )
      .run(
        orderCode,
        req.user?.id || null,
        customerName,
        customerPhone,
        customerNationalId,
        shippingMethod,
        pickupSlot,
        postalCode,
        province,
        city,
        district,
        shippingAddress,
        destLat,
        destLng,
        shippingFeeIrt,
        goldRate18k,
        summary.subtotalIrt,
        summary.vatIrt,
        grandTotalIrt,
        paymentGateway,
        trackingBarcode,
        deliveryOtp,
        shippingMethod === 'tabriz_vip'
          ? 'سفیر VIP شادی‌گلد (در صف تخصیص)'
          : shippingMethod === 'gallery_pickup'
            ? `تحویل حضوری مجتمع کوه نور (${pickupSlot})`
            : 'پست پیشتاز بیمه‌شده',
        shippingMethod === 'tabriz_vip' ? '09149145942' : '193',
        etaText
      );

    const orderId = Number(ordRes.lastInsertRowid);
    const insItem = db.prepare(
      `INSERT INTO order_items (
        order_id, product_id, title_fa, sku, gold_karat, net_weight_grams, stone_weight_grams,
        unit_gold_rate_irt, ojrat_irt, profit_irt, stone_irt, vat_irt, unit_total_irt,
        qty, selected_metal, selected_gem, ring_size, engraving_text
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    for (const item of summary.items) {
      insItem.run(
        orderId,
        item.productId,
        item.titleFa,
        item.sku,
        item.goldKarat,
        item.netWeightGrams,
        item.stoneWeightGrams || 0,
        item.pricing.unitGoldRateIrt,
        item.pricing.ojratIrt,
        item.pricing.profitIrt,
        item.pricing.stoneIrt,
        item.pricing.vatIrt,
        item.pricing.totalIrt,
        item.qty,
        item.selectedMetal,
        item.selectedGem,
        item.ringSize,
        item.engravingText
      );
      db.prepare('UPDATE products SET stock_qty = MAX(0, stock_qty - ?), sales_count = sales_count + ? WHERE id = ?').run(
        item.qty,
        item.qty,
        item.productId
      );
    }

    db.prepare(
      `INSERT INTO shipment_events (order_id, status_code, title_fa, description_fa, location_fa, eta_text)
       VALUES (?, 'pending_review', 'ثبت سفارش و قفل نرخ لحظه‌ای طلا', 'سفارش ثبت و در انتظار تأیید پرداخت است.', 'گالری شادی گلد — تبریز', ?)`
    ).run(orderId, etaText);

    res.json({
      ok: true,
      orderCode,
      totalIrt: grandTotalIrt,
      paymentGateway,
      trackingUrl: `/track?code=${encodeURIComponent(orderCode)}`,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Zibal Payment Request
router.post('/payments/zibal/request', async (req, res) => {
  try {
    const orderCode = String(req.body?.orderCode || '').trim();
    const order = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(orderCode);
    if (!order) return res.status(404).json({ error: 'سفارش یافت نشد.' });
    if (order.payment_status === 'paid') {
      const inv = ensureInvoiceForOrder(order.id);
      return res.json({ ok: true, alreadyPaid: true, invoiceUrl: `/invoices/${inv.invoice_code}` });
    }

    const session = await requestZibalPayment({
      amountIrt: order.total_irt,
      orderCode: order.order_code,
      mobile: order.customer_phone,
      nationalCode: order.customer_national_id,
    });

    db.prepare('UPDATE orders SET payment_ref = ?, payment_gateway = ? WHERE id = ?').run(
      session.trackId,
      'zibal',
      order.id
    );

    res.json({ ok: true, ...session });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Zibal Payment Verification Callback
router.get('/payments/zibal/callback', async (req, res) => {
  try {
    const { success, trackId, orderId } = req.query;
    const order = db
      .prepare('SELECT * FROM orders WHERE order_code = ? OR payment_ref = ?')
      .get(String(orderId || ''), String(trackId || ''));
    if (!order) return res.redirect('/checkout?error=order_not_found');

    if (String(success) !== '1') {
      db.prepare("UPDATE orders SET payment_status = 'failed', updated_at = datetime('now') WHERE id = ?").run(order.id);
      return res.redirect(`/track?code=${encodeURIComponent(order.order_code)}&payment=failed`);
    }

    const verify = await verifyZibalPayment(String(trackId || order.payment_ref));
    if (!verify.ok) {
      db.prepare("UPDATE orders SET payment_status = 'failed', updated_at = datetime('now') WHERE id = ?").run(order.id);
      return res.redirect(`/track?code=${encodeURIComponent(order.order_code)}&payment=failed`);
    }

    db.prepare(
      `UPDATE orders
       SET payment_status = 'paid', payment_ref = ?, order_status = 'confirmed', updated_at = datetime('now')
       WHERE id = ?`
    ).run(verify.refNumber, order.id);

    const inv = ensureInvoiceForOrder(order.id);
    db.prepare(
      `INSERT INTO shipment_events (order_id, status_code, title_fa, description_fa, location_fa, eta_text)
       VALUES (?, 'confirmed', 'پرداخت زیبال تأیید و فاکتور رسمی صادر شد', ?, 'نصف‌راه، مجتمع کوه نور، پلاک ۴۰', ?)`
    ).run(
      order.id,
      `کد پیگیری زیبال: ${verify.refNumber} · فاکتور رسمی: ${inv.invoice_code}`,
      order.estimated_arrival_text
    );

    res.redirect(`/invoices/${encodeURIComponent(inv.invoice_code)}`);
  } catch {
    res.redirect('/checkout?error=zibal_callback_failed');
  }
});

// Card-to-Card Receipt Submission (+ optional OCR extraction hook)
router.post('/payments/card-to-card', async (req, res) => {
  try {
    const b = req.body || {};
    const order = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(String(b.orderCode || '').trim());
    if (!order) return res.status(404).json({ error: 'سفارش یافت نشد.' });

    const trackingCode = String(b.trackingCode || '').trim();
    if (trackingCode.length < 4) {
      return res.status(400).json({ error: 'لطفاً کد پیگیری یا شماره ارجاع واریز را وارد کنید.' });
    }

    const receiptDataUrl =
      typeof b.receiptDataUrl === 'string' && b.receiptDataUrl.startsWith('data:image/')
        ? b.receiptDataUrl.slice(0, 4_000_000)
        : '';

    let ocrExtracted = b.ocrExtracted || {};
    if (env.ocrApiUrl && receiptDataUrl) {
      try {
        const ocrRes = await fetch(env.ocrApiUrl, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(env.ocrApiKey ? { Authorization: `Bearer ${env.ocrApiKey}` } : {}),
          },
          body: JSON.stringify({ image: receiptDataUrl }),
          signal: AbortSignal.timeout(8000),
        });
        if (ocrRes.ok) ocrExtracted = await ocrRes.json();
      } catch {
        // non-blocking OCR fallback
      }
    }

    db.prepare(
      `INSERT INTO card_transfers (
        order_id, order_code, sender_card_last4, tracking_code, transfer_date,
        amount_irt, receipt_data_url, ocr_extracted_json, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
    ).run(
      order.id,
      order.order_code,
      String(b.senderCardLast4 || '').replace(/\D/g, '').slice(-4),
      trackingCode,
      String(b.transferDate || new Date().toLocaleDateString('fa-IR')),
      order.total_irt,
      receiptDataUrl,
      JSON.stringify(ocrExtracted)
    );

    db.prepare(
      `UPDATE orders SET payment_gateway = 'card_to_card', payment_status = 'under_review', payment_ref = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(trackingCode, order.id);

    db.prepare(
      `INSERT INTO shipment_events (order_id, status_code, title_fa, description_fa, location_fa, eta_text)
       VALUES (?, 'pending_review', 'رسید کارت به کارت ثبت شد', ?, 'واحد مالی گالری شادی گلد', ?)`
    ).run(order.id, `شماره پیگیری واریز: ${trackingCode} — در صف تأیید واحد مالی`, order.estimated_arrival_text);

    res.json({
      ok: true,
      orderCode: order.order_code,
      trackingUrl: `/track?code=${encodeURIComponent(order.order_code)}`,
      message: 'رسید کارت به کارت ثبت شد. پس از تأیید سریع واحد مالی، فاکتور رسمی و ارسال فعال می‌شود.',
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Direct legacy/mock payment completion (kept for compatibility)
router.post('/orders/:code/pay', (req, res) => {
  const order = db.prepare('SELECT * FROM orders WHERE order_code = ?').get(req.params.code);
  if (!order) return res.status(404).json({ error: 'سفارش یافت نشد.' });
  if (order.payment_status === 'paid') {
    const inv = ensureInvoiceForOrder(order.id);
    return res.json({ ok: true, orderCode: order.order_code, paymentRef: order.payment_ref, invoiceCode: inv.invoice_code });
  }

  const ref = `ZB-${crypto.randomInt(10000000, 99999999)}`;
  db.prepare(
    `UPDATE orders SET payment_status = 'paid', payment_ref = ?, order_status = 'confirmed', updated_at = datetime('now') WHERE id = ?`
  ).run(ref, order.id);

  const inv = ensureInvoiceForOrder(order.id);
  db.prepare(
    `INSERT INTO shipment_events (order_id, status_code, title_fa, description_fa, location_fa, eta_text)
     VALUES (?, 'confirmed', 'پرداخت موفق و صدور فاکتور رسمی اتحادیه', 'پرداخت تأیید و فاکتور رسمی دارای مهر دیجیتال صادر شد.', 'نصف‌راه، مجتمع کوه نور، پلاک ۴۰', ?)`
  ).run(order.id, order.estimated_arrival_text);

  res.json({ ok: true, orderCode: order.order_code, paymentRef: ref, invoiceCode: inv.invoice_code });
});

export default router;
