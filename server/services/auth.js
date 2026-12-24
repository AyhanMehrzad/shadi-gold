import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { db } from '../db/database.js';

export const SESSION_COOKIE_NAME = 'sg_session';
const SESSION_DAYS = 14;

export function normalizeIranPhone(raw) {
  const persian = '۰۱۲۳۴۵۶۷۸۹';
  const arabic = '٠١٢٣٤٥٦٧٨٩';
  let s = String(raw || '')
    .replace(/[۰-۹]/g, (d) => String(persian.indexOf(d)))
    .replace(/[٠-٩]/g, (d) => String(arabic.indexOf(d)))
    .replace(/\D/g, '');
  if (s.startsWith('0098')) s = '0' + s.slice(4);
  else if (s.startsWith('98') && s.length === 12) s = '0' + s.slice(2);
  else if (s.startsWith('9') && s.length === 10) s = '0' + s;
  return s;
}

export function isValidIranPhone(phone) {
  return /^09\d{9}$/.test(phone);
}

function hashValue(val) {
  return crypto.createHmac('sha256', env.sessionSecret).update(String(val)).digest('hex');
}

export function parseCookies(req) {
  const header = req.headers.cookie || '';
  const result = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    result[k] = decodeURIComponent(v);
  }
  return result;
}

export function createSession(res, userId) {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashValue(rawToken);
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400 * 1000).toISOString();

  db.prepare('INSERT INTO sessions (user_id, token_hash, expires_at) VALUES (?, ?, ?)').run(
    userId,
    tokenHash,
    expiresAt
  );
  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(userId);

  res.cookie(SESSION_COOKIE_NAME, rawToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProd,
    maxAge: SESSION_DAYS * 86400 * 1000,
    path: '/',
  });
  return rawToken;
}

export function clearSession(req, res) {
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  if (token) {
    db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashValue(token));
  }
  res.clearCookie(SESSION_COOKIE_NAME, { path: '/' });
}

export function attachUserMiddleware(req, _res, next) {
  req.user = null;
  const cookies = parseCookies(req);
  const token = cookies[SESSION_COOKIE_NAME];
  if (!token) return next();

  const row = db
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > datetime('now')`
    )
    .get(hashValue(token));

  if (row && row.status !== 'blocked') {
    req.user = row;
  }
  next();
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'لطفاً ابتدا وارد حساب کاربری خود شوید.' });
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user) {
    return res.status(401).json({ error: 'احراز هویت مدیر الزامی است.' });
  }
  if (req.user.role !== 'admin' && req.user.role !== 'staff') {
    return res.status(403).json({ error: 'دسترسی غیرمجاز — این بخش ویژه مدیران است.' });
  }
  next();
}

export async function issueOtpCode(rawPhone, purpose = 'login') {
  const phone = normalizeIranPhone(rawPhone);
  if (!isValidIranPhone(phone)) {
    throw new Error('شماره موبایل معتبر ایرانی (مانند 09149145942) وارد کنید.');
  }

  // Cooldown check (30s)
  const recent = db
    .prepare(
      `SELECT * FROM otp_codes
       WHERE phone = ? AND purpose = ? AND used_at IS NULL
       ORDER BY id DESC LIMIT 1`
    )
    .get(phone, purpose);
  if (recent) {
    const ageMs = Date.now() - new Date(recent.created_at + 'Z').getTime();
    if (ageMs < 25000) {
      throw new Error('لطفاً ۲۵ ثانیه تا درخواست مجدد کد تأیید صبر کنید.');
    }
  }

  const code = String(crypto.randomInt(100000, 999999));
  const codeHash = hashValue(`${phone}:${code}`);
  const expiresAt = new Date(Date.now() + 180 * 1000).toISOString();

  db.prepare(
    'INSERT INTO otp_codes (phone, code_hash, purpose, expires_at) VALUES (?, ?, ?, ?)'
  ).run(phone, codeHash, purpose, expiresAt);

  if (env.smsProvider === 'mellipayamak') {
    if (env.melliPayamakToken && env.melliPayamakBodyId) {
      const smsRes = await fetch(
        `https://console.melipayamak.com/api/send/shared/${encodeURIComponent(env.melliPayamakToken)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            bodyId: Number(env.melliPayamakBodyId),
            to: phone,
            args: [code],
          }),
          signal: AbortSignal.timeout(8000),
        }
      );
      if (!smsRes.ok) {
        throw new Error('خطا در ارسال پیامک از طریق ملی پیامک.');
      }
      return { phone, ttlSeconds: 180, provider: 'mellipayamak' };
    }
    if (env.melliPayamakUsername && env.melliPayamakPassword && env.melliPayamakBodyId) {
      const smsRes = await fetch('https://rest.payamak-panel.com/api/SendSMS/BaseServiceNumber', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: env.melliPayamakUsername,
          password: env.melliPayamakPassword,
          text: code,
          to: phone,
          bodyId: Number(env.melliPayamakBodyId),
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!smsRes.ok) {
        throw new Error('خطا در ارسال پیامک وب‌سرویس ملی پیامک.');
      }
      return { phone, ttlSeconds: 180, provider: 'mellipayamak' };
    }
  }

  console.log(`[OTP MOCK] ${phone} -> ${code}`);
  return {
    phone,
    ttlSeconds: 180,
    provider: 'mock',
    devCode: env.isProd ? undefined : code,
  };
}

export function verifyOtpCode(rawPhone, codeInput, purpose = 'login') {
  const phone = normalizeIranPhone(rawPhone);
  const code = String(codeInput || '').replace(/\D/g, '');
  if (!isValidIranPhone(phone) || code.length !== 6) {
    throw new Error('شماره موبایل یا کد ۶ رقمی نامعتبر است.');
  }

  const record = db
    .prepare(
      `SELECT * FROM otp_codes
       WHERE phone = ? AND purpose = ? AND used_at IS NULL
       ORDER BY id DESC LIMIT 1`
    )
    .get(phone, purpose);

  if (!record) {
    throw new Error('کد تأیید فعالی برای این شماره یافت نشد. مجدداً درخواست کنید.');
  }
  if (new Date(record.expires_at).getTime() < Date.now()) {
    throw new Error('کد تأیید منقضی شده است. کد جدید دریافت کنید.');
  }
  if (record.attempts >= 5) {
    throw new Error('تعداد تلاش‌های ناموفق بیش از حد مجاز است.');
  }

  const expectedHash = hashValue(`${phone}:${code}`);
  if (expectedHash !== record.code_hash) {
    db.prepare('UPDATE otp_codes SET attempts = attempts + 1 WHERE id = ?').run(record.id);
    throw new Error('کد واردشده صحیح نیست.');
  }

  db.prepare("UPDATE otp_codes SET used_at = datetime('now') WHERE id = ?").run(record.id);
  return phone;
}
