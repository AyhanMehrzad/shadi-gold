import { Router } from 'express';
import { getPricingSettings } from '../db/database.js';
import { getAssetChart, getLiveMarketPrices, priceStreamBus } from '../services/arzdigital.js';
import { requireAdmin } from '../services/auth.js';
import { calculateJewelryPrice } from '../services/pricing.js';

const router = Router();

function publicSettings(settings) {
  return {
    spreadPercent: Number(settings.spread_percent || 0),
    defaultProfitPercent: Number(settings.default_profit_percent || 7),
    defaultVatPercent: Number(settings.default_vat_percent || 10),
    priceLockMinutes: Number(settings.price_lock_minutes || 15),
    cardToCardApplyTax: Boolean(settings.card_to_card_apply_tax),
    freeShippingThresholdIrt: Number(settings.free_shipping_threshold_irt || 50000000),
    tabrizVipFeeIrt: Number(settings.tabriz_vip_fee_irt || 250000),
    nationwidePostFeeIrt: Number(settings.nationwide_post_fee_irt || 380000),
  };
}

router.get('/live', async (_req, res) => {
  try {
    const live = await getLiveMarketPrices();
    const settings = getPricingSettings();
    res.json({
      source: live.source,
      updatedAt: live.updatedAt,
      hasApiKey: live.hasApiKey,
      settings: publicSettings(settings),
      prices: live.prices,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Server-Sent Events stream pushing cached live rates to every open card, 3D inspector, and cart calculator
router.get('/stream', async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  const sendSnapshot = async (incoming) => {
    try {
      const live = incoming || (await getLiveMarketPrices());
      const settings = getPricingSettings();
      const payload = {
        source: live.source,
        updatedAt: live.updatedAt,
        hasApiKey: live.hasApiKey,
        settings: publicSettings(settings),
        prices: live.prices,
      };
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    } catch {
      // keep stream open
    }
  };

  await sendSnapshot();

  const onUpdate = (next) => {
    sendSnapshot(next);
  };
  priceStreamBus.on('prices-updated', onUpdate);
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    priceStreamBus.off('prices-updated', onUpdate);
  });
});

router.get('/chart', async (req, res) => {
  try {
    const slug = String(req.query.slug || 'gold-gerami-18');
    const range = String(req.query.range || '7d');
    const chart = await getAssetChart(slug, range);
    res.json(chart);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/calculate', async (req, res) => {
  try {
    const live = await getLiveMarketPrices();
    const settings = getPricingSettings();
    const body = req.body || {};
    const paymentMode = body.paymentMode === 'card_to_card' ? 'card_to_card' : 'zibal';
    const applyVat =
      body.applyVat !== undefined
        ? Boolean(body.applyVat)
        : paymentMode === 'zibal' || Boolean(settings.card_to_card_apply_tax);

    const calc = calculateJewelryPrice(
      {
        gold_karat: Number(body.karat || 18),
        net_weight_grams: Math.max(0.05, Number(body.grams || 1)),
        ojrat_type: body.ojratType || 'percent',
        ojrat_value: Math.max(0, Number(body.ojratValue ?? 14)),
        profit_percent: Number(body.profitPercent ?? settings.default_profit_percent),
        vat_percent: Number(body.vatPercent ?? settings.default_vat_percent),
        stone_price_irt: Math.max(0, Number(body.stonePriceIrt || 0)),
      },
      live.prices,
      settings,
      { applyVat }
    );
    res.json({ ...calc, paymentMode, source: live.source, updatedAt: live.updatedAt });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/refresh', requireAdmin, async (_req, res) => {
  try {
    const live = await getLiveMarketPrices({ forceRefresh: true });
    res.json({ ok: true, source: live.source, updatedAt: live.updatedAt, prices: live.prices });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
