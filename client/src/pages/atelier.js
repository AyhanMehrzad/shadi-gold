import { apiFetch } from '../lib/api.js';
import { formatGrams, formatToman, GEM_PRESETS, METAL_PRESETS } from '../lib/format.js';
import { mountLottie } from '../lib/lottieManager.js';
import { showToast } from '../lib/shell.js';
import { mountJewelryStage } from '../lib/threeStudio.js';

export async function initAtelier(container) {
  let state = {
    silhouette: 'solitaire-ring',
    metal: 'yellow-gold',
    gem: 'emerald',
    weightGrams: 4.5,
    ringSize: '54',
    engravingText: '',
  };

  const stageHost = container.querySelector('#atelier-3d-canvas');
  let stage = mountJewelryStage(stageHost, {
    mode: 'glb',
    modelUrl: '/models/shadigold-solitaire-ring.glb',
    metal: state.metal,
    gem: state.gem,
    cameraDistance: 4.9,
  });

  const estPriceEl = container.querySelector('#atelier-est-price');
  const estWeightEl = container.querySelector('#atelier-weight-label');
  const updateEstimate = async () => {
    if (estWeightEl) estWeightEl.textContent = formatGrams(state.weightGrams);
    try {
      const stoneFee = state.gem === 'diamond' ? 12000000 : state.gem === 'emerald' ? 16500000 : 9500000;
      const calc = await apiFetch('/api/prices/calculate', {
        method: 'POST',
        body: {
          karat: 18,
          grams: state.weightGrams,
          ojratType: 'percent',
          ojratValue: 18,
          stonePriceIrt: stoneFee,
        },
      });
      if (estPriceEl) estPriceEl.textContent = formatToman(calc.totalIrt);
      return calc.totalIrt;
    } catch {
      return 0;
    }
  };

  const silhouetteSel = container.querySelector('#atelier-silhouette');
  silhouetteSel?.addEventListener('change', () => {
    state.silhouette = silhouetteSel.value;
    const mode = state.silhouette === 'solitaire-ring' ? 'glb' : 'diamond';
    stage?.dispose();
    stage = mountJewelryStage(stageHost, {
      mode,
      modelUrl: '/models/shadigold-solitaire-ring.glb',
      metal: state.metal,
      gem: state.gem,
      cameraDistance: 4.9,
    });
  });

  const metalBox = container.querySelector('#atelier-metals');
  if (metalBox) {
    metalBox.innerHTML = METAL_PRESETS.map(
      (m) => `
      <button type="button" class="btn ${m.id === state.metal ? 'btn-gold' : 'btn-outline-gold'}" data-am="${m.id}" style="min-height:42px;padding:0 12px;font-size:0.84rem;">
        <span style="width:12px;height:12px;border-radius:50%;background:${m.swatch};border:1px solid rgba(0,0,0,0.3);"></span>
        <span>${m.labelFa}</span>
      </button>
    `
    ).join('');
    metalBox.querySelectorAll('[data-am]').forEach((b) => {
      b.addEventListener('click', () => {
        state.metal = b.dataset.am;
        metalBox.querySelectorAll('[data-am]').forEach((x) => {
          x.classList.toggle('btn-gold', x === b);
          x.classList.toggle('btn-outline-gold', x !== b);
        });
        stage?.applyMetal(state.metal);
      });
    });
  }

  const gemBox = container.querySelector('#atelier-gems');
  if (gemBox) {
    gemBox.innerHTML = GEM_PRESETS.map(
      (g) => `
      <button type="button" class="btn ${g.id === state.gem ? 'btn-gold' : 'btn-outline-gold'}" data-ag="${g.id}" style="min-height:42px;padding:0 12px;font-size:0.84rem;">
        <span style="width:12px;height:12px;border-radius:50%;background:${g.swatch};"></span>
        <span>${g.labelFa}</span>
      </button>
    `
    ).join('');
    gemBox.querySelectorAll('[data-ag]').forEach((b) => {
      b.addEventListener('click', () => {
        state.gem = b.dataset.ag;
        gemBox.querySelectorAll('[data-ag]').forEach((x) => {
          x.classList.toggle('btn-gold', x === b);
          x.classList.toggle('btn-outline-gold', x !== b);
        });
        stage?.applyGem(state.gem);
        updateEstimate();
      });
    });
  }

  const weightSlider = container.querySelector('#atelier-weight');
  weightSlider?.addEventListener('input', () => {
    state.weightGrams = Number(weightSlider.value);
    updateEstimate();
  });

  container.querySelector('#atelier-explode')?.addEventListener('click', () => {
    stage?.toggleExploded();
  });

  const form = container.querySelector('#atelier-form');
  const successBox = container.querySelector('#atelier-success-box');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const budgetIrt = await updateEstimate();
      const res = await apiFetch('/api/atelier', {
        method: 'POST',
        body: {
          customerName: container.querySelector('#atelier-name').value.trim(),
          customerPhone: container.querySelector('#atelier-phone').value.trim(),
          silhouette: state.silhouette,
          metal: state.metal,
          gem: state.gem,
          targetWeightGrams: state.weightGrams,
          ringSize: container.querySelector('#atelier-size').value,
          engravingText: container.querySelector('#atelier-engraving').value.trim(),
          budgetIrt,
          notes: container.querySelector('#atelier-notes').value.trim(),
        },
      });
      if (successBox) {
        successBox.hidden = false;
        container.querySelector('#atelier-req-code').textContent = res.requestCode;
        mountLottie(container.querySelector('#atelier-lottie-ok'), '/lottie/otp-verified.json', { loop: false });
      }
      showToast(res.message);
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  await updateEstimate();
}
