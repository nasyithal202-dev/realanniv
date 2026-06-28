// ============================================================
// countdown.js — premium countdown sequence
// ============================================================

import { playCountdownTick } from './audio.js';
import { sparkleBurst } from './animation.js';

export async function runCountdown(overlayEl, numberEl) {
  overlayEl.classList.remove('hidden');
  const sequence = ['3', '2', '1', '😊'];

  for (let i = 0; i < sequence.length; i++) {
    const val = sequence[i];
    numberEl.textContent = val;
    numberEl.style.animation = 'none';
    // restart animation
    void numberEl.offsetWidth;
    numberEl.style.animation = `countdownPop 0.5s var(--ease-elastic) both`;

    if (val !== '😊') playCountdownTick();

    await wait(val === '😊' ? 420 : 700);

    numberEl.style.animation = `countdownExit 0.25s ease-in both`;
    await wait(220);
  }

  overlayEl.classList.add('hidden');
  const rect = overlayEl.getBoundingClientRect();
  sparkleBurst(rect.left + rect.width / 2, rect.top + rect.height / 2, 18);
}

function wait(ms) { return new Promise(r => setTimeout(r, ms)); }
