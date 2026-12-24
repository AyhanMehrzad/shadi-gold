import crypto from 'node:crypto';
import { db } from '../db/database.js';

export const CHART_OF_ACCOUNTS = [
  { code: '1010', name_fa: 'صندوق و تسویه درگاه زیبال', type: 'asset', unit: 'irt' },
  { code: '1020', name_fa: 'حساب بانکی و کارت به کارت', type: 'asset', unit: 'irt' },
  { code: '1200', name_fa: 'موجودی انبار طلا (گرمی ۱۸ عیار)', type: 'asset', unit: 'grams_18k' },
  { code: '2100', name_fa: 'مالیات بر ارزش افزوده پرداختنی', type: 'liability', unit: 'irt' },
  { code: '4010', name_fa: 'درآمد اجرت و سود فروش طلا', type: 'revenue', unit: 'irt' },
  { code: '4020', name_fa: 'درآمد خدمات تعمیرات آنلاین', type: 'revenue', unit: 'irt' },
  { code: '5010', name_fa: 'بهای تمام‌شده طلا و سنگ مصرفی (COGS)', type: 'expense', unit: 'irt' },
  { code: '5020', name_fa: 'هزینه‌های عملیاتی، بیمه و ارسال', type: 'expense', unit: 'irt' },
];

export function ensureChartOfAccounts() {
  const ins = db.prepare(
    `INSERT OR IGNORE INTO accounts (code, name_fa, type, unit) VALUES (?, ?, ?, ?)`
  );
  for (const acc of CHART_OF_ACCOUNTS) {
    ins.run(acc.code, acc.name_fa, acc.type, acc.unit);
  }
}

export function postSaleJournalEntry(order, items, actorUserId = null) {
  ensureChartOfAccounts();
  const refCode = order.order_code;
  const existing = db
    .prepare("SELECT id FROM journal_entries WHERE reference_type = 'order' AND reference_code = ?")
    .get(refCode);
  if (existing) return existing.id;

  const cashAccount = order.payment_gateway === 'card_to_card' ? '1020' : '1010';
  let goldBase = 0;
  let ojratAndProfit = 0;
  let stoneTotal = 0;
  let totalGrams = 0;

  for (const it of items) {
    const qty = Number(it.qty || 1);
    const grams18Equiv = Number(it.net_weight_grams) * (Number(it.gold_karat || 18) / 18) * qty;
    totalGrams += grams18Equiv;
    goldBase += Math.round(Number(it.net_weight_grams) * Number(it.unit_gold_rate_irt) * qty);
    ojratAndProfit += Math.round((Number(it.ojrat_irt) + Number(it.profit_irt)) * qty);
    stoneTotal += Math.round(Number(it.stone_irt || 0) * qty);
  }

  const entryCode = `JRN-${Date.now().toString().slice(-6)}-${crypto.randomInt(10, 99)}`;
  const res = db
    .prepare(
      `INSERT INTO journal_entries (entry_code, reference_type, reference_code, description_fa, gold_rate_18k_irt, created_by)
       VALUES (?, 'order', ?, ?, ?, ?)`
    )
    .run(
      entryCode,
      refCode,
      `ثبت فروش سفارش ${refCode} (${order.customer_name}) — ${totalGrams.toFixed(3)} گرم معادل ۱۸ عیار`,
      order.gold_rate_18k_irt || 6480000,
      actorUserId
    );
  const entryId = Number(res.lastInsertRowid);
  const addLine = db.prepare(
    `INSERT INTO journal_lines (entry_id, account_code, debit_irt, credit_irt, debit_grams, credit_grams)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  // Debit Cash/Bank for full customer payment
  addLine.run(entryId, cashAccount, order.total_irt, 0, 0, 0);
  // Credit VAT Payable
  if (order.vat_irt > 0) {
    addLine.run(entryId, '2100', 0, order.vat_irt, 0, 0);
  }
  // Credit Ojrat & Profit Revenue (plus any shipping fee collected)
  const netRevenue = Math.max(0, order.total_irt - order.vat_irt - goldBase - stoneTotal);
  addLine.run(entryId, '4010', 0, Math.max(ojratAndProfit, netRevenue), 0, 0);
  // Credit Gold Inventory (weight in grams + raw gold/stone cost released)
  addLine.run(entryId, '1200', 0, goldBase + stoneTotal, 0, Number(totalGrams.toFixed(3)));
  // Debit COGS for gold + stone cost
  addLine.run(entryId, '5010', goldBase + stoneTotal, 0, 0, 0);
  // Balancing credit to Inventory / Gold Cost
  addLine.run(entryId, '1200', goldBase + stoneTotal, 0, 0, 0);

  return entryId;
}

export function postRepairJournalEntry(repair, current18kRate, actorUserId = null) {
  ensureChartOfAccounts();
  const amount = Number(repair.admin_quote_irt || repair.estimated_total_irt || 0);
  if (amount <= 0) return null;
  const existing = db
    .prepare("SELECT id FROM journal_entries WHERE reference_type = 'repair' AND reference_code = ?")
    .get(repair.repair_code);
  if (existing) return existing.id;

  const entryCode = `JRN-R-${crypto.randomInt(1000, 9999)}`;
  const res = db
    .prepare(
      `INSERT INTO journal_entries (entry_code, reference_type, reference_code, description_fa, gold_rate_18k_irt, created_by)
       VALUES (?, 'repair', ?, ?, ?, ?)`
    )
    .run(
      entryCode,
      repair.repair_code,
      `درآمد تعمیر آنلاین ${repair.repair_code} (${repair.customer_name})`,
      current18kRate,
      actorUserId
    );
  const entryId = Number(res.lastInsertRowid);
  const addLine = db.prepare(
    `INSERT INTO journal_lines (entry_id, account_code, debit_irt, credit_irt, debit_grams, credit_grams)
     VALUES (?, ?, ?, ?, ?, ?)`
  );
  const goldUsed = Number(repair.estimated_gold_grams || 0);
  addLine.run(entryId, '1020', amount, 0, 0, 0);
  addLine.run(entryId, '4020', 0, amount, 0, 0);
  if (goldUsed > 0) {
    addLine.run(entryId, '1200', 0, 0, 0, goldUsed);
  }
  return entryId;
}

export function postManualJournalEntry({ descriptionFa, accountCode, direction, amountIrt, gramsDelta = 0, goldRate18kIrt, actorUserId }) {
  ensureChartOfAccounts();
  const entryCode = `JRN-M-${crypto.randomInt(10000, 99999)}`;
  const res = db
    .prepare(
      `INSERT INTO journal_entries (entry_code, reference_type, reference_code, description_fa, gold_rate_18k_irt, created_by)
       VALUES (?, 'manual', ?, ?, ?, ?)`
    )
    .run(entryCode, entryCode, descriptionFa, goldRate18kIrt || 6480000, actorUserId || null);
  const entryId = Number(res.lastInsertRowid);
  const addLine = db.prepare(
    `INSERT INTO journal_lines (entry_id, account_code, debit_irt, credit_irt, debit_grams, credit_grams)
     VALUES (?, ?, ?, ?, ?, ?)`
  );

  const amt = Math.round(Number(amountIrt || 0));
  const g = Number(gramsDelta || 0);
  if (direction === 'expense') {
    addLine.run(entryId, accountCode || '5020', amt, 0, 0, 0);
    addLine.run(entryId, '1020', 0, amt, 0, 0);
  } else {
    addLine.run(entryId, '1020', amt, 0, g > 0 ? g : 0, 0);
    addLine.run(entryId, accountCode || '4010', 0, amt, 0, g < 0 ? Math.abs(g) : 0);
  }
  return entryCode;
}

export function getAccountingSummary(current18kRate = 6480000) {
  ensureChartOfAccounts();

  const accounts = db
    .prepare(
      `SELECT a.code, a.name_fa, a.type, a.unit,
        COALESCE(SUM(l.debit_irt), 0) AS total_debit_irt,
        COALESCE(SUM(l.credit_irt), 0) AS total_credit_irt,
        COALESCE(SUM(l.debit_grams), 0) AS total_debit_grams,
        COALESCE(SUM(l.credit_grams), 0) AS total_credit_grams
       FROM accounts a
       LEFT JOIN journal_lines l ON l.account_code = a.code
       GROUP BY a.code
       ORDER BY a.code ASC`
    )
    .all()
    .map((row) => {
      const isDebitNormal = row.type === 'asset' || row.type === 'expense';
      const balanceIrt = isDebitNormal
        ? row.total_debit_irt - row.total_credit_irt
        : row.total_credit_irt - row.total_debit_irt;
      const balanceGrams = Number((row.total_debit_grams - row.total_credit_grams).toFixed(3));
      return { ...row, balance_irt: balanceIrt, balance_grams: balanceGrams };
    });

  const byCode = Object.fromEntries(accounts.map((a) => [a.code, a]));
  const zibalCashIrt = byCode['1010']?.balance_irt || 0;
  const bankCardCashIrt = byCode['1020']?.balance_irt || 0;
  const vatPayableIrt = byCode['2100']?.balance_irt || 0;
  const salesRevenueIrt = byCode['4010']?.balance_irt || 0;
  const repairRevenueIrt = byCode['4020']?.balance_irt || 0;
  const operatingExpensesIrt = byCode['5020']?.balance_irt || 0;

  const netProfitIrt = salesRevenueIrt + repairRevenueIrt - operatingExpensesIrt;
  const netProfitGoldGrams = Number((netProfitIrt / Math.max(1, current18kRate)).toFixed(3));

  const inventoryGramsRow = db
    .prepare('SELECT COALESCE(SUM(net_weight_grams * stock_qty * (gold_karat / 18.0)), 0) AS g FROM products')
    .get();
  const inventoryGrams18k = Number((inventoryGramsRow?.g || 0).toFixed(3));
  const inventoryValueIrt = Math.round(inventoryGrams18k * current18kRate);

  const ledger = db
    .prepare(
      `SELECT e.entry_code, e.entry_date, e.reference_type, e.reference_code, e.description_fa, e.gold_rate_18k_irt,
        (SELECT COALESCE(SUM(debit_irt), 0) FROM journal_lines l WHERE l.entry_id = e.id AND l.account_code IN ('1010','1020','5020')) AS flow_irt
       FROM journal_entries e
       ORDER BY e.id DESC LIMIT 50`
    )
    .all();

  return {
    current18kRate,
    reconciliation: {
      zibalCashIrt,
      bankCardCashIrt,
      totalCashIrt: zibalCashIrt + bankCardCashIrt,
      vatPayableIrt,
      salesRevenueIrt,
      repairRevenueIrt,
      operatingExpensesIrt,
      netProfitIrt,
      netProfitGoldGrams,
      inventoryGrams18k,
      inventoryValueIrt,
    },
    accounts,
    ledger,
  };
}
