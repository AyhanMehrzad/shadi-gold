import { apiFetch } from '../lib/api.js';
import { formatDateFa, formatGrams, formatToman } from '../lib/format.js';
import { mountLottie } from '../lib/lottieManager.js';
import { showToast } from '../lib/shell.js';

function projectTabrizCoords(lat, lng) {
  // Tabriz bounding box mapping onto clean SVG vector canvas (600x260)
  const minLng = 46.22;
  const maxLng = 46.40;
  const minLat = 38.01;
  const maxLat = 38.11;
  const x = Math.max(48, Math.min(552, 48 + ((lng - minLng) / (maxLng - minLng)) * 504));
  const y = Math.max(36, Math.min(224, 224 - ((lat - minLat) / (maxLat - minLat)) * 188));
  return { x, y };
}

export async function initTrack(container) {
  const params = new URLSearchParams(window.location.search);
  const codeInput = container.querySelector('#track-code-input');
  const initialCode = params.get('code') || 'SG-1405-4821';
  if (codeInput) codeInput.value = initialCode;

  mountLottie(container.querySelector('#track-courier-lottie'), '/lottie/courier-pulse.json');

  let eventSource = null;

  const renderData = (data) => {
    container.querySelector('#track-result').hidden = false;
    container.querySelector('#track-order-code').textContent = data.orderCode;
    container.querySelector('#track-barcode').textContent = data.trackingBarcode || '—';
    container.querySelector('#track-eta').textContent = data.estimatedArrivalText || 'در حال پردازش';
    container.querySelector('#track-courier').textContent = data.courierName || 'تخصیص خودکار';
    container.querySelector('#track-dest-text').textContent = data.shippingAddress;

    const otpCard = container.querySelector('#track-otp-card');
    const otpVal = container.querySelector('#track-otp-val');
    if (otpCard && otpVal) {
      if (data.deliveryOtp) {
        otpCard.hidden = false;
        otpVal.textContent = data.deliveryOtp;
      } else {
        otpCard.hidden = true;
      }
    }

    // Pipeline Stages
    const currentIdx = Math.max(
      0,
      data.stageFlow.findIndex((s) => s.code === data.orderStatus)
    );
    const stagesBox = container.querySelector('#track-stages');
    if (stagesBox) {
      stagesBox.innerHTML = data.stageFlow
        .map((st, idx) => {
          const done = idx <= currentIdx;
          const active = idx === currentIdx;
          return `
          <div class="glass-card" style="padding:14px;border-color:${active ? 'var(--sg-gold)' : done ? 'rgba(52,211,153,0.35)' : 'rgba(207,166,84,0.12)'};opacity:${done ? 1 : 0.45};">
            <div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;">
              <span class="status-pill ${active ? 'gold' : done ? 'success' : ''}">${idx + 1}</span>
              <strong style="font-size:0.9rem;">${st.titleFa}</strong>
            </div>
            <div style="font-size:0.8rem;opacity:0.78;">${st.descriptionFa}</div>
          </div>
        `;
        })
        .join('');
    }

    // Interactive Tabriz Corridor Map
    const mapHost = container.querySelector('#track-map-svg');
    if (mapHost) {
      const hubPt = projectTabrizCoords(data.hub.lat, data.hub.lng);
      const destPt =
        data.city === 'تبریز'
          ? projectTabrizCoords(data.destination.lat, data.destination.lng)
          : { x: 520, y: 74 };

      const progressFrac = Math.min(1, Math.max(0.15, (currentIdx + 1) / data.stageFlow.length));
      const courierX = hubPt.x + (destPt.x - hubPt.x) * progressFrac;
      const courierY = hubPt.y + (destPt.y - hubPt.y) * progressFrac;

      mapHost.innerHTML = `
        <svg viewBox="0 0 600 260" style="width:100%;height:auto;border-radius:16px;background:radial-gradient(circle at 30% 40%, #153925, #07140d);border:1px solid rgba(207,166,84,0.24);">
          <g stroke="rgba(207,166,84,0.09)" stroke-width="1">
            <line x1="0" y1="65" x2="600" y2="65"/><line x1="0" y1="130" x2="600" y2="130"/><line x1="0" y1="195" x2="600" y2="195"/>
            <line x1="150" y1="0" x2="150" y2="260"/><line x1="300" y1="0" x2="300" y2="260"/><line x1="450" y1="0" x2="450" y2="260"/>
          </g>
          <path d="M ${hubPt.x} ${hubPt.y} Q ${(hubPt.x + destPt.x) / 2} ${Math.min(hubPt.y, destPt.y) - 42} ${destPt.x} ${destPt.y}"
            fill="none" stroke="rgba(242,222,155,0.4)" stroke-width="2.5" stroke-dasharray="7 6"/>
          <circle cx="${hubPt.x}" cy="${hubPt.y}" r="8" fill="#CFA654"/>
          <text x="${hubPt.x}" y="${hubPt.y + 22}" fill="#F2DE9B" font-size="11" text-anchor="middle">گالری شادی‌گلد (نصف‌راه)</text>
          <circle cx="${destPt.x}" cy="${destPt.y}" r="8" fill="#34d399"/>
          <text x="${destPt.x}" y="${destPt.y + 22}" fill="#A7F3D0" font-size="11" text-anchor="middle">${data.city} · ${data.district || 'مقصد'}</text>
          <circle cx="${courierX}" cy="${courierY}" r="12" fill="rgba(242,222,155,0.24)"/>
          <circle cx="${courierX}" cy="${courierY}" r="6" fill="#F2DE9B" stroke="#0E2C1C" stroke-width="2"/>
        </svg>
      `;
    }

    // Event Log
    const eventsList = container.querySelector('#track-events-list');
    if (eventsList) {
      eventsList.innerHTML = data.events
        .slice()
        .reverse()
        .map(
          (ev) => `
        <div class="glass-card" style="padding:14px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;">
          <div>
            <strong style="color:var(--sg-gold-bright);">${ev.title_fa}</strong>
            <div style="font-size:0.84rem;opacity:0.84;">${ev.description_fa}</div>
            <small style="opacity:0.68;">مکان: ${ev.location_fa}</small>
          </div>
          <span class="sg-num" style="font-size:0.8rem;opacity:0.75;">${formatDateFa(ev.created_at)}</span>
        </div>
      `
        )
        .join('');
    }

    // Order Items Summary
    const itemsBox = container.querySelector('#track-items-list');
    if (itemsBox) {
      itemsBox.innerHTML = data.items
        .map((i) => `<span>${i.title_fa} (${formatGrams(i.net_weight_grams)} · ${i.gold_karat} عیار)</span>`)
        .join(' ، ');
    }
  };

  const loadOrder = async (code) => {
    if (eventSource) {
      eventSource.close();
      eventSource = null;
    }
    try {
      const data = await apiFetch(`/api/tracking/${encodeURIComponent(code)}`);
      renderData(data);

      // Live SSE stream for real-time updates when admin advances courier status
      eventSource = new EventSource(`/api/tracking/${encodeURIComponent(code)}/stream`);
      eventSource.onmessage = (ev) => {
        try {
          const updated = JSON.parse(ev.data);
          renderData(updated);
        } catch {
          // ignore
        }
      };
    } catch (err) {
      container.querySelector('#track-result').hidden = true;
      showToast(err.message, 'error');
    }
  };

  container.querySelector('#track-search-form')?.addEventListener('submit', (e) => {
    e.preventDefault();
    loadOrder(codeInput.value.trim());
  });

  container.querySelectorAll('[data-sample-track]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (codeInput) codeInput.value = btn.dataset.sampleTrack;
      loadOrder(btn.dataset.sampleTrack);
    });
  });

  await loadOrder(initialCode);
}
