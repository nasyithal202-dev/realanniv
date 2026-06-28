// ============================================================
// audio.js — sound effects synthesized live via WebAudio (no files needed),
// plus background music played from a plain <audio id="bgm-audio"> element
// in index.html (assets/audio/bgm.mp3). Using a real <audio> tag directly
// is simpler and more reliable than routing through WebAudio, and is fully
// independent from the WebAudio context used for sound effects below.
// ============================================================

import { state } from './utils.js';

let ctx = null;
let masterGain = null;

function ensureCtx() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = ctx.createGain();
    masterGain.gain.value = state.muted ? 0 : 1;
    masterGain.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

export function unlockAudio() {
  ensureCtx();
  // Browsers require a user gesture before any audio (including <audio>
  // elements) can play. This function runs on the first button tap, so we
  // use that same gesture to "prime" the BGM element too.
  const el = getBgmEl();
  if (el) {
    el.play().then(() => el.pause()).catch(() => {});
  }
}

export function setMuted(muted) {
  state.muted = muted;
  if (masterGain) {
    masterGain.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.08);
  }
  const el = getBgmEl();
  if (el) el.muted = muted;
}

function envelope(node, gain, attack, release, peak = 0.3) {
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(peak, t + attack);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + attack + release);
}

export function playShutter() {
  const c = ensureCtx();
  const noise = c.createBufferSource();
  const bufferSize = c.sampleRate * 0.12;
  const buffer = c.createBuffer(1, bufferSize, c.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
  }
  noise.buffer = buffer;
  const filt = c.createBiquadFilter();
  filt.type = 'highpass';
  filt.frequency.value = 1800;
  const g = c.createGain();
  envelope(null, g, 0.005, 0.08, 0.5);
  noise.connect(filt).connect(g).connect(masterGain);
  noise.start();
  noise.stop(c.currentTime + 0.15);
}

export function playButton() {
  const c = ensureCtx();
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(720, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(920, c.currentTime + 0.08);
  envelope(null, g, 0.005, 0.1, 0.18);
  osc.connect(g).connect(masterGain);
  osc.start();
  osc.stop(c.currentTime + 0.15);
}

export function playDing() {
  const c = ensureCtx();
  [880, 1320].forEach((freq, i) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const t0 = c.currentTime + i * 0.09;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.22, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.4);
    osc.connect(g).connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + 0.45);
  });
}

export function playSuccess() {
  const c = ensureCtx();
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C E G C
  notes.forEach((freq, i) => {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const t0 = c.currentTime + i * 0.085;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.2, t0 + 0.03);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.5);
    osc.connect(g).connect(masterGain);
    osc.start(t0);
    osc.stop(t0 + 0.55);
  });
}

export function playCountdownTick() {
  const c = ensureCtx();
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.value = 600;
  envelope(null, g, 0.005, 0.12, 0.2);
  osc.connect(g).connect(masterGain);
  osc.start();
  osc.stop(c.currentTime + 0.15);
}

export function playSnap() {
  const c = ensureCtx();
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(440, c.currentTime);
  osc.frequency.exponentialRampToValueAtTime(660, c.currentTime + 0.06);
  envelope(null, g, 0.004, 0.08, 0.16);
  osc.connect(g).connect(masterGain);
  osc.start();
  osc.stop(c.currentTime + 0.12);
}

// ---- BGM: plain <audio> element (see #bgm-audio in index.html) ----

function getBgmEl() {
  return document.getElementById('bgm-audio');
}

let bgmFadeTimer = null;

export async function startBgm() {
  const el = getBgmEl();
  if (!el) return;
  if (bgmFadeTimer) { clearInterval(bgmFadeTimer); bgmFadeTimer = null; }

  el.muted = state.muted;
  el.volume = 0;
  try {
    await el.play();
  } catch (e) {
    console.warn('BGM could not play (likely needs a user interaction first):', e.message);
    return;
  }
  // simple fade-in
  const target = 0.7;
  const steps = 20;
  let i = 0;
  bgmFadeTimer = setInterval(() => {
    i++;
    el.volume = Math.min(target, (target * i) / steps);
    if (i >= steps) { clearInterval(bgmFadeTimer); bgmFadeTimer = null; }
  }, 1200 / steps);
}

export function stopBgm() {
  const el = getBgmEl();
  if (!el) return;
  if (bgmFadeTimer) { clearInterval(bgmFadeTimer); bgmFadeTimer = null; }
  // simple fade-out
  const steps = 16;
  let i = 0;
  const startVol = el.volume;
  bgmFadeTimer = setInterval(() => {
    i++;
    el.volume = Math.max(0, startVol * (1 - i / steps));
    if (i >= steps) {
      clearInterval(bgmFadeTimer);
      bgmFadeTimer = null;
      el.pause();
    }
  }, 800 / steps);
}

export function setBgmVolume(v) {
  const el = getBgmEl();
  if (el) el.volume = clampVol(v);
}
function clampVol(v) { return Math.max(0, Math.min(1, v)); }
