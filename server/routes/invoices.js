import { Router } from 'express';
import { getInvoicePayload, getPublicVerification } from '../services/invoiceService.js';

const router = Router();

router.get('/invoices/:code', async (req, res) => {
  try {
    const data = await getInvoicePayload(req.params.code.trim());
    if (!data) {
      return res.status(404).json({ error: 'فاکتور رسمی با این شناسه یافت نشد.' });
    }
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.get('/verify/:serial', (req, res) => {
  const data = getPublicVerification(req.params.serial.trim());
  if (!data) {
    return res.status(404).json({
      verified: false,
      error: 'کد اصالت واردشده در سامانه رسمی گالری شادی‌گلد ثبت نشده است.',
    });
  }
  res.json(data);
});

export default router;
