import { apiFetch } from '../lib/api.js';
import { mountLottie } from '../lib/lottieManager.js';
import { setCurrentUserCache, showToast } from '../lib/shell.js';

export async function initAuth(container) {
  const stepPhone = container.querySelector('#auth-step-phone');
  const stepOtp = container.querySelector('#auth-step-otp');
  const stepDone = container.querySelector('#auth-step-done');

  const phoneInput = container.querySelector('#auth-phone');
  const nameInput = container.querySelector('#auth-fullname');
  const otpPhoneLabel = container.querySelector('#auth-otp-phone-label');
  const devOtpBanner = container.querySelector('#auth-dev-otp-banner');
  const devOtpCode = container.querySelector('#auth-dev-otp-code');
  const otpBoxes = Array.from(container.querySelectorAll('.otp-box'));

  let activePhone = '';

  const getOtpString = () => otpBoxes.map((b) => b.value.replace(/\D/g, '')).join('');

  // Auto-advance & paste support for 6-digit OTP boxes
  otpBoxes.forEach((box, idx) => {
    box.addEventListener('input', () => {
      box.value = box.value.replace(/\D/g, '').slice(-1);
      if (box.value && idx < otpBoxes.length - 1) {
        otpBoxes[idx + 1].focus();
      }
      if (getOtpString().length === 6) {
        verifyOtp();
      }
    });
    box.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !box.value && idx > 0) {
        otpBoxes[idx - 1].focus();
      }
    });
    box.addEventListener('paste', (e) => {
      const digits = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 6);
      if (digits.length > 1) {
        e.preventDefault();
        digits.split('').forEach((d, i) => {
          if (otpBoxes[i]) otpBoxes[i].value = d;
        });
        if (digits.length === 6) verifyOtp();
      }
    });
  });

  const requestOtp = async (phoneVal) => {
    const res = await apiFetch('/api/auth/otp/request', {
      method: 'POST',
      body: { phone: phoneVal },
    });
    activePhone = res.phone;
    if (otpPhoneLabel) otpPhoneLabel.textContent = activePhone;
    if (res.devCode && devOtpBanner && devOtpCode) {
      devOtpBanner.hidden = false;
      devOtpCode.textContent = res.devCode;
    }
    stepPhone.hidden = true;
    stepOtp.hidden = false;
    otpBoxes.forEach((b) => (b.value = ''));
    otpBoxes[0]?.focus();
    showToast('کد ۶ رقمی یک‌بارمصرف ارسال شد.');
  };

  container.querySelector('#auth-phone-form')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await requestOtp(phoneInput.value);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  // Convenience Demo Buttons (fill existing seeded customer or admin phone)
  container.querySelector('#demo-fill-customer')?.addEventListener('click', () => {
    if (phoneInput) phoneInput.value = '09141112233';
    if (nameInput) nameInput.value = 'نگار تبریزی';
  });
  container.querySelector('#demo-fill-admin')?.addEventListener('click', () => {
    if (phoneInput) phoneInput.value = '09149145942';
    if (nameInput) nameInput.value = 'رنجبر خطیب';
  });

  const verifyOtp = async () => {
    const code = getOtpString();
    if (code.length !== 6) {
      showToast('لطفاً هر ۶ رقم کد تأیید را وارد کنید.', 'error');
      return;
    }
    try {
      const res = await apiFetch('/api/auth/otp/verify', {
        method: 'POST',
        body: {
          phone: activePhone,
          code,
          fullName: nameInput?.value.trim() || '',
        },
      });
      setCurrentUserCache(res.user);
      stepOtp.hidden = true;
      stepDone.hidden = false;
      mountLottie(container.querySelector('#auth-lottie-verified'), '/lottie/otp-verified.json', { loop: false });
      showToast(`خوش آمدید، ${res.user.fullName}`);
      setTimeout(() => {
        window.location.href = res.user.role === 'admin' ? '/admin' : '/account';
      }, 1300);
    } catch (err) {
      showToast(err.message, 'error');
    }
  };

  container.querySelector('#auth-otp-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    verifyOtp();
  });

  container.querySelector('#auth-back-phone')?.addEventListener('click', () => {
    stepOtp.hidden = true;
    stepPhone.hidden = false;
  });

  container.querySelector('#auth-google-btn')?.addEventListener('click', async () => {
    try {
      const probe = await fetch('/api/auth/google', { redirect: 'manual' });
      if (probe.type === 'opaqueredirect' || probe.status === 302 || probe.ok) {
        window.location.href = '/api/auth/google';
        return;
      }
      const data = await probe.json().catch(() => ({}));
      if (data.devDemoAvailable) {
        window.location.href = '/api/auth/google?demo=1';
      } else {
        showToast(data.error || 'تنظیمات Google OAuth در .env کامل نیست.', 'error');
      }
    } catch {
      window.location.href = '/api/auth/google?demo=1';
    }
  });
}
