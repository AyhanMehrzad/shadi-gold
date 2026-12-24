import { apiFetch } from '../lib/api.js';
import { mountLottie } from '../lib/lottieManager.js';
import { showToast } from '../lib/shell.js';

export async function initAbout(container) {
  // Interactive 3D tilt on the Digital Business Card
  const card = container.querySelector('#about-3d-card');
  if (card && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      card.style.transform = `perspective(1100px) rotateY(${x * 8}deg) rotateX(${-y * 6}deg)`;
    });
    card.addEventListener('pointerleave', () => {
      card.style.transform = 'perspective(1100px) rotateY(0deg) rotateX(0deg)';
    });
  }

  // VIP Private Appointment Booking
  const form = container.querySelector('#about-appointment-form');
  const confirmBox = container.querySelector('#about-appt-ok');
  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/appointments', {
        method: 'POST',
        body: {
          fullName: container.querySelector('#appt-name').value.trim(),
          phone: container.querySelector('#appt-phone').value.trim(),
          preferredDate: container.querySelector('#appt-date').value,
          preferredSlot: container.querySelector('#appt-slot').value,
          interestNote: container.querySelector('#appt-note').value.trim(),
        },
      });
      if (confirmBox) {
        confirmBox.hidden = false;
        mountLottie(container.querySelector('#appt-lottie-ok'), '/lottie/otp-verified.json', { loop: false });
      }
      showToast(res.message);
      form.reset();
    } catch (err) {
      showToast(err.message, 'error');
    }
  });
}
