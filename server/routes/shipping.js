import { EventEmitter } from 'node:events';
import { Router } from 'express';
import { db, getPricingSettings } from '../db/database.js';
import { fetchExternalPostEvents, lookupPostalCode, ORDER_STAGE_FLOW, SHADIGOLD_HUB } from '../services/shipping.js';

export const trackingEventsBus = new EventEmitter();
const router = Router();

router.post('/shipping/lookup-postal', async (req, res) => {
  try {
    const settings = getPricingSettings();
    const result = await lookupPostalCode(req.body?.postalCode, settings);
    res.json({ ok: true, ...result });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

async function buildTrackingPayload(orderCode, viewerUser) {
  const order = db.prepare('SELECT * FROM orders WHERE order_code = ? OR tracking_barcode = ?').get(orderCode, orderCode);
  if (!order) return null;

  const events = db
    .prepare('SELECT * FROM shipment_events WHERE order_id = ? ORDER BY id ASC')
    .all(order.id);
  const items = db.prepare('SELECT title_fa, sku, net_weight_grams, gold_karat, qty, selected_metal, selected_gem FROM order_items WHERE order_id = ?').all(order.id);
  const externalEvents = order.shipping_method === 'iran_post' ? await fetchExternalPostEvents(order.tracking_barcode) : null;

  const isOwnerOrAdmin =
    Boolean(viewerUser) && (viewerUser.id === order.user_id || viewerUser.role === 'admin' || viewerUser.role === 'staff');

  return {
    orderCode: order.order_code,
    orderStatus: order.order_status,
    paymentStatus: order.payment_status,
    shippingMethod: order.shipping_method,
    province: order.province,
    city: order.city,
    district: order.district,
    postalCode: order.postal_code,
    shippingAddress: isOwnerOrAdmin ? order.shipping_address : `${order.city}، ${order.district}`,
    hub: SHADIGOLD_HUB,
    destination: { lat: order.dest_lat || 38.0642, lng: order.dest_lng || 46.3575 },
    trackingBarcode: order.tracking_barcode,
    courierName: order.courier_name,
    courierPhone: isOwnerOrAdmin ? order.courier_phone : '',
    estimatedArrivalText: order.estimated_arrival_text,
    deliveryOtp: isOwnerOrAdmin ? order.delivery_otp : null,
    totalIrt: order.total_irt,
    createdAt: order.created_at,
    updatedAt: order.updated_at,
    stageFlow: ORDER_STAGE_FLOW,
    events,
    externalEvents,
    items,
  };
}

router.get('/tracking/:code', async (req, res) => {
  try {
    const payload = await buildTrackingPayload(req.params.code.trim(), req.user);
    if (!payload) return res.status(404).json({ error: 'کد سفارش یا بارکد پستی یافت نشد.' });
    res.json(payload);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/tracking/:code/stream', async (req, res) => {
  const code = req.params.code.trim();
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  const sendUpdate = async () => {
    const payload = await buildTrackingPayload(code, req.user);
    if (payload) {
      res.write(`data: ${JSON.stringify(payload)}\n\n`);
    }
  };

  await sendUpdate();

  const onUpdate = (updatedOrderCode) => {
    if (updatedOrderCode === code) {
      sendUpdate();
    }
  };
  trackingEventsBus.on('order-updated', onUpdate);
  const heartbeat = setInterval(() => res.write(': ping\n\n'), 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    trackingEventsBus.off('order-updated', onUpdate);
  });
});

export default router;
