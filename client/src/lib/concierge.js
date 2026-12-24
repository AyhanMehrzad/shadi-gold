import { apiFetch } from './api.js';

let initialized = false;
let deferredInstallPrompt = null;

function formatRichReply(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/\*\*(.+?)\*\*/g, '<strong style="color:var(--sg-gold-bright);">$1</strong>')
    .replace(/\n/g, '<br>');
}

export function initConciergeAndPwa() {
  if (initialized) return;
  initialized = true;

  // 1. Register PWA Manifest link & Service Worker
  if (!document.querySelector('link[rel="manifest"]')) {
    const m = document.createElement('link');
    m.rel = 'manifest';
    m.href = '/manifest.json';
    document.head.appendChild(m);
  }
  if (!document.querySelector('meta[name="theme-color"]')) {
    const tc = document.createElement('meta');
    tc.name = 'theme-color';
    tc.content = '#0E2C1C';
    document.head.appendChild(tc);
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  // 2. Mount Floating Emerald-Glass AI Concierge Widget + PWA Install Banner
  const host = document.createElement('div');
  host.className = 'no-print';
  host.innerHTML = `
    <div id="sg-pwa-banner" hidden class="glass-card" style="position:fixed;bottom:84px;right:20px;z-index:540;padding:12px 16px;border-radius:16px;max-width:300px;display:flex;align-items:center;gap:10px;border-color:var(--sg-gold);">
      <img src="/svg/logos/ring-monogram-gold-foil.svg" alt="" style="width:32px;height:32px;">
      <div style="flex:1;font-size:0.8rem;">
        <strong style="color:var(--sg-gold-bright);display:block;">نصب اپلیکیشن شادی‌گلد</strong>
        <span style="opacity:0.8;">دسترسی سریع به نرخ لحظه‌ای و فاکتورها</span>
      </div>
      <button type="button" id="sg-pwa-install-btn" class="btn btn-gold" style="min-height:36px;padding:0 12px;font-size:0.78rem;">نصب</button>
      <button type="button" id="sg-pwa-dismiss" aria-label="بستن" style="color:var(--sg-ivory);padding:4px;">✕</button>
    </div>

    <button type="button" id="sg-ai-fab" aria-label="پشتیبانی هوش مصنوعی شادی گلد"
      style="position:fixed;bottom:20px;right:20px;z-index:550;min-height:52px;padding:0 18px;border-radius:999px;background:linear-gradient(135deg,#18472E,#0E2C1C);border:1px solid rgba(242,222,155,0.48);color:var(--sg-gold-bright);box-shadow:0 16px 38px rgba(0,0,0,0.48);display:inline-flex;align-items:center;gap:10px;font-weight:600;">
      <img src="/svg/icons/sparkle.svg" alt="" style="width:20px;height:20px;filter:brightness(0) saturate(100%) invert(86%) sepia(24%) saturate(750%) hue-rotate(355deg) brightness(98%) contrast(92%);">
      <span>پشتیبانی هوشمند</span>
    </button>

    <aside id="sg-ai-panel" hidden aria-label="پشتیبانی هوش مصنوعی شادی‌گلد"
      style="position:fixed;bottom:84px;right:20px;z-index:560;width:min(calc(100vw - 32px),390px);height:min(72vh,520px);border-radius:20px;background:rgba(11,31,20,0.95);backdrop-filter:blur(24px) saturate(180%);border:1px solid rgba(242,222,155,0.34);box-shadow:0 26px 64px rgba(0,0,0,0.58);display:flex;flex-direction:column;overflow:hidden;">
      <div style="padding:14px 18px;border-bottom:1px solid rgba(207,166,84,0.2);display:flex;align-items:center;justify-content:space-between;background:rgba(24,71,46,0.55);">
        <div>
          <strong style="color:var(--sg-gold-bright);display:block;font-size:0.96rem;">دستیار هوشمند شادی‌گلد</strong>
          <small style="opacity:0.78;font-size:0.75rem;">پاسخگویی زنده نرخ طلا، بودجه هدیه و ارسال VIP تبریز</small>
        </div>
        <button type="button" id="sg-ai-close" class="icon-btn" style="min-width:36px;min-height:36px;" aria-label="بستن">✕</button>
      </div>
      <div id="sg-ai-messages" style="flex:1;overflow-y:auto;padding:14px;display:grid;gap:10px;align-content:start;"></div>
      <form id="sg-ai-form" style="padding:12px;border-top:1px solid rgba(207,166,84,0.2);display:flex;gap:8px;background:rgba(7,20,13,0.85);">
        <input id="sg-ai-input" class="input" style="min-height:42px;flex:1;" type="text" placeholder="سؤال درباره نرخ، هدیه زیر ۳۰ م، ارسال تبریز..." autocomplete="off">
        <button type="submit" class="btn btn-gold" style="min-height:42px;padding:0 14px;">ارسال</button>
      </form>
    </aside>
  `;
  document.body.appendChild(host);

  const fab = document.getElementById('sg-ai-fab');
  const panel = document.getElementById('sg-ai-panel');
  const closeBtn = document.getElementById('sg-ai-close');
  const msgBox = document.getElementById('sg-ai-messages');
  const form = document.getElementById('sg-ai-form');
  const input = document.getElementById('sg-ai-input');

  const appendMessage = (role, html, suggestions = []) => {
    const bubble = document.createElement('div');
    bubble.style.cssText =
      role === 'user'
        ? 'justify-self:start;background:rgba(207,166,84,0.18);border:1px solid rgba(242,222,155,0.34);padding:10px 14px;border-radius:14px;font-size:0.86rem;max-width:88%;'
        : 'justify-self:stretch;background:rgba(14,44,28,0.85);border:1px solid rgba(207,166,84,0.2);padding:12px 14px;border-radius:14px;font-size:0.86rem;line-height:1.7;';
    bubble.innerHTML = html;

    if (suggestions.length > 0) {
      const chipWrap = document.createElement('div');
      chipWrap.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;';
      for (const s of suggestions) {
        if (s.href) {
          const a = document.createElement('a');
          a.href = s.href;
          a.className = 'btn btn-outline-gold';
          a.style.cssText = 'min-height:34px;padding:0 10px;font-size:0.76rem;';
          a.textContent = s.label;
          a.addEventListener('click', () => (panel.hidden = true));
          chipWrap.appendChild(a);
        } else if (s.prompt) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn btn-outline-gold';
          b.style.cssText = 'min-height:34px;padding:0 10px;font-size:0.76rem;';
          b.textContent = s.label;
          b.addEventListener('click', () => sendQuery(s.prompt));
          chipWrap.appendChild(b);
        }
      }
      bubble.appendChild(chipWrap);
    }

    msgBox.appendChild(bubble);
    msgBox.scrollTop = msgBox.scrollHeight;
  };

  const sendQuery = async (text) => {
    appendMessage('user', formatRichReply(text));
    try {
      const res = await apiFetch('/api/assistant/chat', {
        method: 'POST',
        body: { message: text },
      });
      appendMessage('bot', formatRichReply(res.reply), res.suggestions || []);
    } catch {
      appendMessage('bot', 'ارتباط با دستیار موقتاً برقرار نشد. لطفاً مجدداً تلاش کنید.');
    }
  };

  let greeted = false;
  fab?.addEventListener('click', () => {
    panel.hidden = !panel.hidden;
    if (!panel.hidden && !greeted) {
      greeted = true;
      sendQuery('سلام');
    }
    if (!panel.hidden) setTimeout(() => input?.focus(), 60);
  });
  closeBtn?.addEventListener('click', () => {
    panel.hidden = true;
  });

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = input.value.trim();
    if (!val) return;
    input.value = '';
    sendQuery(val);
  });

  // 3. PWA Install Prompt (Chrome/Android + iOS hint)
  const pwaBanner = document.getElementById('sg-pwa-banner');
  const pwaInstallBtn = document.getElementById('sg-pwa-install-btn');
  const pwaDismiss = document.getElementById('sg-pwa-dismiss');

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (!sessionStorage.getItem('sg_pwa_dismissed') && pwaBanner) {
      pwaBanner.hidden = false;
    }
  });

  pwaInstallBtn?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    if (pwaBanner) pwaBanner.hidden = true;
  });

  pwaDismiss?.addEventListener('click', () => {
    sessionStorage.setItem('sg_pwa_dismissed', '1');
    if (pwaBanner) pwaBanner.hidden = true;
  });
}
