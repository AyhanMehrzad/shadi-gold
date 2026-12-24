import { Router } from 'express';
import { db, getPricingSettings } from '../db/database.js';
import { getLiveMarketPrices } from '../services/arzdigital.js';
import { requireAuth } from '../services/auth.js';
import { calculateJewelryPrice, getGoldRateForKarat, isValidIranNationalId } from '../services/pricing.js';
import { lookupPostalCode } from '../services/shipping.js';

const router = Router();
router.use(requireAuth);

function computeTier(totalGrams, paidOrderCount) {
  if (totalGrams >= 20 || paidOrderCount >= 4) {
    return { id: 'diamond', labelFa: 'خزانه الماس VIP' };
  }
  if (totalGrams >= 5 || paidOrderCount >= 1) {
    return { id: 'gold', labelFa: 'عضو طلایی' };
  }
  return { id: 'member', labelFa: 'عضو جدید گالری' };
}

function computeProfileCompletion(user, addresses, nationalIdVerified) {
  const checks = [
    {
      key: 'fullName',
      ok: Boolean(user.full_name && user.full_name.trim() && !user.full_name.includes('مشتری گرامی')),
      labelFa: 'نام کامل',
      tab: 'settings',
    },
    { key: 'phone', ok: Boolean(user.phone && user.phone.trim()), labelFa: 'شماره موبایل', tab: 'settings' },
    { key: 'email', ok: Boolean(user.email && user.email.trim()), labelFa: 'ایمیل', tab: 'settings' },
    { key: 'nationalId', ok: nationalIdVerified, labelFa: 'کد ملی معتبر', tab: 'settings' },
    { key: 'ringSize', ok: Boolean(user.ring_size && String(user.ring_size).trim()), labelFa: 'سایز انگشتر', tab: 'settings' },
    { key: 'address', ok: addresses.length > 0, labelFa: 'حداقل یک آدرس', tab: 'addresses' },
  ];
  const completedCount = checks.filter((c) => c.ok).length;
  const percent = Math.round((completedCount / checks.length) * 100);
  const missing = checks.filter((c) => !c.ok).map(({ key, labelFa, tab }) => ({ key, labelFa, tab }));
  return { percent, completedCount, totalCount: checks.length, missing };
}

router.get('/overview', async (req, res) => {
  try {
    const live = await getLiveMarketPrices();
    const settings = getPricingSettings();
    const userId = req.user.id;

    const addresses = db
      .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
      .all(userId);

    const wishlistRows = db
      .prepare(
        `SELECT w.id AS wishlist_id, w.custom_metal, w.custom_gem, p.*
         FROM wishlist_items w JOIN products p ON p.id = w.product_id
         WHERE w.user_id = ? ORDER BY w.id DESC`
      )
      .all(userId);

    const wishlist = wishlistRows.map((row) => ({
      wishlistId: row.wishlist_id,
      customMetal: row.custom_metal,
      customGem: row.custom_gem,
      product: {
        id: row.id,
        slug: row.slug,
        titleFa: row.title_fa,
        netWeightGrams: row.net_weight_grams,
        goldKarat: row.gold_karat,
        defaultMetal: row.default_metal,
        defaultGem: row.default_gem,
        sku: row.sku,
        categorySlug: row.category_slug,
        stockQty: row.stock_qty,
        leadTimeDays: row.lead_time_days,
        pricing: calculateJewelryPrice(row, live.prices, settings),
      },
    }));

    const orders = db
      .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC')
      .all(userId)
      .map((ord) => {
        const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(ord.id);
        return { ...ord, items };
      });

    // Live Personal Gold Portfolio ("ارزش روز طلاهای من")
    let totalGrams = 0;
    let purchaseGoldValueIrt = 0;
    let liveGoldValueIrt = 0;
    let paidOrderCount = 0;
    const portfolioItems = [];
    for (const ord of orders) {
      if (ord.payment_status !== 'paid') continue;
      paidOrderCount += 1;
      for (const item of ord.items) {
        const grams = Number(item.net_weight_grams) * Number(item.qty || 1);
        const todayRate = getGoldRateForKarat(live.prices, item.gold_karat, 0);
        const boughtVal = Math.round(grams * Number(item.unit_gold_rate_irt));
        const todayVal = Math.round(grams * todayRate);
        totalGrams += grams;
        purchaseGoldValueIrt += boughtVal;
        liveGoldValueIrt += todayVal;
        portfolioItems.push({
          orderCode: ord.order_code,
          titleFa: item.title_fa,
          karat: item.gold_karat,
          grams: Number(grams.toFixed(3)),
          boughtRateIrt: item.unit_gold_rate_irt,
          todayRateIrt: todayRate,
          boughtValueIrt: boughtVal,
          todayValueIrt: todayVal,
          deltaIrt: todayVal - boughtVal,
        });
      }
    }

    const bespokeRequests = db
      .prepare('SELECT * FROM bespoke_requests WHERE user_id = ? ORDER BY id DESC')
      .all(userId);

    const nationalIdVerified = isValidIranNationalId(req.user.national_id);
    const tier = computeTier(totalGrams, paidOrderCount);
    const profileCompletion = computeProfileCompletion(req.user, addresses, nationalIdVerified);

    res.json({
      user: {
        id: req.user.id,
        phone: req.user.phone,
        email: req.user.email,
        fullName: req.user.full_name,
        nationalId: req.user.national_id || '',
        nationalIdVerified,
        ringSize: req.user.ring_size || '54',
        role: req.user.role,
        avatarUrl: req.user.avatar_url || '',
        hasGoogle: Boolean(req.user.google_id),
        createdAt: req.user.created_at,
      },
      tier,
      profileCompletion,
      addresses,
      wishlist,
      orders,
      bespokeRequests,
      portfolio: {
        totalGrams: Number(totalGrams.toFixed(3)),
        purchaseGoldValueIrt,
        liveGoldValueIrt,
        deltaIrt: liveGoldValueIrt - purchaseGoldValueIrt,
        items: portfolioItems,
        updatedAt: live.updatedAt,
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/addresses', async (req, res) => {
  try {
    const { label, postalCode, fullAddress, isDefault } = req.body || {};
    const settings = getPricingSettings();
    const resolved = await lookupPostalCode(postalCode, settings);

    if (isDefault) {
      db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user.id);
    }

    const ins = db
      .prepare(
        `INSERT INTO addresses (user_id, label, postal_code, province, city, district, full_address, lat, lng, is_tabriz_zone, is_default)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        req.user.id,
        String(label || 'منزل').trim(),
        resolved.postalCode,
        resolved.province,
        resolved.city,
        resolved.district,
        String(fullAddress || resolved.suggestedAddress).trim(),
        resolved.lat,
        resolved.lng,
        resolved.isTabrizZone ? 1 : 0,
        isDefault ? 1 : 0
      );

    const addr = db.prepare('SELECT * FROM addresses WHERE id = ?').get(Number(ins.lastInsertRowid));
    res.json({ ok: true, address: addr });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.patch('/addresses/:id/default', (req, res) => {
  const target = db
    .prepare('SELECT id FROM addresses WHERE id = ? AND user_id = ?')
    .get(Number(req.params.id), req.user.id);
  if (!target) {
    return res.status(404).json({ error: 'آدرس مورد نظر یافت نشد.' });
  }
  db.prepare('UPDATE addresses SET is_default = 0 WHERE user_id = ?').run(req.user.id);
  db.prepare('UPDATE addresses SET is_default = 1 WHERE id = ? AND user_id = ?').run(
    target.id,
    req.user.id
  );
  const addresses = db
    .prepare('SELECT * FROM addresses WHERE user_id = ? ORDER BY is_default DESC, id DESC')
    .all(req.user.id);
  res.json({ ok: true, addresses });
});

router.delete('/addresses/:id', (req, res) => {
  const target = db
    .prepare('SELECT id, is_default FROM addresses WHERE id = ? AND user_id = ?')
    .get(Number(req.params.id), req.user.id);
  if (target) {
    db.prepare('DELETE FROM addresses WHERE id = ? AND user_id = ?').run(target.id, req.user.id);
    if (target.is_default) {
      const next = db
        .prepare('SELECT id FROM addresses WHERE user_id = ? ORDER BY id DESC LIMIT 1')
        .get(req.user.id);
      if (next) {
        db.prepare('UPDATE addresses SET is_default = 1 WHERE id = ?').run(next.id);
      }
    }
  }
  res.json({ ok: true });
});

router.post('/wishlist', (req, res) => {
  const { productId, customMetal, customGem } = req.body || {};
  if (!productId) return res.status(400).json({ error: 'شناسه محصول لازم است.' });
  db.prepare(
    `INSERT INTO wishlist_items (user_id, product_id, custom_metal, custom_gem)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(user_id, product_id) DO UPDATE SET custom_metal = excluded.custom_metal, custom_gem = excluded.custom_gem`
  ).run(req.user.id, Number(productId), customMetal || 'yellow-gold', customGem || 'diamond');
  res.json({ ok: true });
});

router.delete('/wishlist/:productId', (req, res) => {
  db.prepare('DELETE FROM wishlist_items WHERE user_id = ? AND product_id = ?').run(
    req.user.id,
    Number(req.params.productId)
  );
  res.json({ ok: true });
});

export default router;
