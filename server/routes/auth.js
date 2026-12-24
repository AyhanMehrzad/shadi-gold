import crypto from 'node:crypto';
import { Router } from 'express';
import { env } from '../config/env.js';
import { db } from '../db/database.js';
import {
  clearSession,
  createSession,
  isValidIranPhone,
  issueOtpCode,
  normalizeIranPhone,
  requireAuth,
  verifyOtpCode,
} from '../services/auth.js';
import { isValidIranNationalId } from '../services/pricing.js';

const router = Router();

function sanitizeUser(u) {
  if (!u) return null;
  return {
    id: u.id,
    phone: u.phone,
    email: u.email,
    fullName: u.full_name,
    nationalId: u.national_id || '',
    ringSize: u.ring_size || '54',
    role: u.role,
    status: u.status,
    avatarUrl: u.avatar_url || '',
    hasGoogle: Boolean(u.google_id),
    createdAt: u.created_at,
  };
}

router.get('/me', (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

router.post('/otp/request', async (req, res) => {
  try {
    const { phone } = req.body || {};
    const result = await issueOtpCode(phone, 'login');
    res.json({
      ok: true,
      message: 'کد تأیید ۶ رقمی ارسال شد.',
      ...result,
    });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/otp/verify', (req, res) => {
  try {
    const { phone: rawPhone, code, fullName } = req.body || {};
    const phone = verifyOtpCode(rawPhone, code, 'login');

    let user = db.prepare('SELECT * FROM users WHERE phone = ?').get(phone);
    if (!user) {
      const name = String(fullName || '').trim() || 'مشتری گرامی شادی‌گلد';
      const ins = db
        .prepare("INSERT INTO users (phone, full_name, role, status) VALUES (?, ?, 'customer', 'active')")
        .run(phone, name);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(ins.lastInsertRowid));
    } else if (fullName && (!user.full_name || user.full_name.includes('مهمان'))) {
      db.prepare('UPDATE users SET full_name = ? WHERE id = ?').run(String(fullName).trim(), user.id);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
    }

    if (user.status === 'blocked') {
      return res.status(403).json({ error: 'این حساب کاربری مسدود شده است.' });
    }

    createSession(res, user.id);
    res.json({ ok: true, user: sanitizeUser(user) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/google', (req, res) => {
  if (env.googleClientId && env.googleClientSecret) {
    const state = crypto.randomBytes(16).toString('hex');
    res.cookie('sg_oauth_state', state, { httpOnly: true, sameSite: 'lax', maxAge: 600000 });
    const params = new URLSearchParams({
      client_id: env.googleClientId,
      redirect_uri: env.googleRedirectUri,
      response_type: 'code',
      scope: 'openid email profile',
      state,
      prompt: 'select_account',
    });
    return res.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  }

  // Dev fallback so Google Sign-In flow can be previewed cleanly before Google Console credentials are added
  if (req.query.demo === '1' && !env.isProd) {
    const demoEmail = 'google.guest@shadigold.ir';
    let user = db.prepare('SELECT * FROM users WHERE email = ? OR google_id = ?').get(demoEmail, 'demo-google-sub');
    if (!user) {
      const ins = db
        .prepare(
          "INSERT INTO users (email, google_id, full_name, role, status) VALUES (?, 'demo-google-sub', 'مهسا راد (کاربر گوگل)', 'customer', 'active')"
        )
        .run(demoEmail);
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(ins.lastInsertRowid));
    }
    createSession(res, user.id);
    return res.redirect('/account');
  }

  res.status(501).json({
    error: 'اطلاعات GOOGLE_CLIENT_ID و GOOGLE_CLIENT_SECRET در فایل .env تنظیم نشده است.',
    devDemoAvailable: !env.isProd,
  });
});

router.get('/google/callback', async (req, res) => {
  try {
    const { code } = req.query;
    if (!code || !env.googleClientId || !env.googleClientSecret) {
      return res.redirect('/auth?error=google_not_configured');
    }

    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code: String(code),
        client_id: env.googleClientId,
        client_secret: env.googleClientSecret,
        redirect_uri: env.googleRedirectUri,
        grant_type: 'authorization_code',
      }),
    });
    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return res.redirect('/auth?error=google_token_failed');
    }

    const profileRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${tokenData.access_token}` },
    });
    const profile = await profileRes.json();
    if (!profile?.sub || !profile?.email) {
      return res.redirect('/auth?error=google_profile_failed');
    }

    let user = db
      .prepare('SELECT * FROM users WHERE google_id = ? OR email = ?')
      .get(profile.sub, profile.email);
    if (!user) {
      const ins = db
        .prepare(
          "INSERT INTO users (email, google_id, full_name, avatar_url, role, status) VALUES (?, ?, ?, ?, 'customer', 'active')"
        )
        .run(profile.email, profile.sub, profile.name || profile.email, profile.picture || '');
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(Number(ins.lastInsertRowid));
    } else if (!user.google_id) {
      db.prepare('UPDATE users SET google_id = ?, avatar_url = ? WHERE id = ?').run(
        profile.sub,
        profile.picture || user.avatar_url,
        user.id
      );
    }

    createSession(res, user.id);
    res.redirect('/account');
  } catch {
    res.redirect('/auth?error=google_exception');
  }
});

router.patch('/profile', requireAuth, (req, res) => {
  try {
    const { fullName, email, nationalId, ringSize, phone } = req.body || {};
    let nextPhone = req.user.phone;
    if (phone && phone !== req.user.phone) {
      const norm = normalizeIranPhone(phone);
      if (!isValidIranPhone(norm)) {
        return res.status(400).json({ error: 'شماره موبایل معتبر نیست.' });
      }
      const existing = db.prepare('SELECT id FROM users WHERE phone = ? AND id != ?').get(norm, req.user.id);
      if (existing) {
        return res.status(409).json({ error: 'این شماره موبایل قبلاً ثبت شده است.' });
      }
      nextPhone = norm;
    }

    const rawNationalId =
      nationalId !== undefined
        ? String(nationalId)
            .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
            .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
            .replace(/\D/g, '')
            .slice(0, 10)
        : String(req.user.national_id || '').replace(/\D/g, '').slice(0, 10);

    if (rawNationalId && !isValidIranNationalId(rawNationalId)) {
      return res.status(400).json({ error: 'کد ملی واردشده نامعتبر است. لطفاً کد ملی ۱۰ رقمی صحیح را وارد کنید.' });
    }

    db.prepare(
      `UPDATE users SET full_name = ?, email = ?, national_id = ?, ring_size = ?, phone = ? WHERE id = ?`
    ).run(
      String(fullName || req.user.full_name).trim(),
      email ? String(email).trim() : req.user.email,
      rawNationalId,
      String(ringSize ?? req.user.ring_size ?? '54').slice(0, 6),
      nextPhone,
      req.user.id
    );

    const updated = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
    res.json({ ok: true, user: sanitizeUser(updated) });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post('/logout', (req, res) => {
  clearSession(req, res);
  res.json({ ok: true });
});

export default router;
