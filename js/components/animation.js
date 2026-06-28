// ============================================================
// animation.js — floating decor, particle FX (confetti/sparkle/bubble), curtain
// ============================================================

import { randRange } from './utils.js';

const DECOR_EMOJI = ['☁️','❤️','🌸','🐻','🎀','⭐','😊','🍓','✨','🫧','🌼'];

export function spawnFloatingDecor(containerId, count = 10) {
  const root = document.getElementById(containerId);
  if (!root) return;
  root.innerHTML = '';
  for (let i = 0; i < count; i++) {
    const span = document.createElement('span');
    span.className = 'deco' + (Math.random() > 0.6 ? ' slow' : Math.random() > 0.8 ? ' fast' : '');
    span.textContent = DECOR_EMOJI[Math.floor(Math.random() * DECOR_EMOJI.length)];
    const size = randRange(18, 34);
    span.style.fontSize = size + 'px';
    span.style.left = randRange(2, 92) + '%';
    span.style.top = randRange(4, 90) + '%';
    span.style.setProperty('--rot', randRange(-10, 10) + 'deg');
    span.style.animationDelay = randRange(0, 4) + 's';
    span.style.opacity = randRange(0.35, 0.7);
    root.appendChild(span);
  }
}

export function clearDecor(containerId) {
  const root = document.getElementById(containerId);
  if (root) root.innerHTML = '';
}

// ---- FX canvas: confetti + sparkle particle system ----
const fxCanvas = document.getElementById('fx-canvas');
let fxCtx = null;
let particles = [];
let fxRunning = false;

function ensureFxCanvas() {
  if (!fxCanvas) return null;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  fxCanvas.width = window.innerWidth * dpr;
  fxCanvas.height = window.innerHeight * dpr;
  fxCanvas.style.width = window.innerWidth + 'px';
  fxCanvas.style.height = window.innerHeight + 'px';
  fxCtx = fxCanvas.getContext('2d');
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return fxCtx;
}
window.addEventListener('resize', () => { if (fxCtx) ensureFxCanvas(); });

class Particle {
  constructor(x, y, type) {
    this.x = x; this.y = y; this.type = type;
    this.vx = randRange(-3, 3);
    this.vy = type === 'confetti' ? randRange(-7, -3) : randRange(-2, -0.5);
    this.gravity = type === 'confetti' ? 0.18 : 0.01;
    this.size = type === 'confetti' ? randRange(6, 11) : randRange(8, 16);
    this.rotation = randRange(0, Math.PI * 2);
    this.vrot = randRange(-0.2, 0.2);
    this.life = 1;
    this.decay = type === 'confetti' ? randRange(0.006, 0.012) : randRange(0.012, 0.022);
    this.color = ['#FF9FCB', '#E9D7FF', '#D7F1FF', '#FFD6E8', '#FFE08A'][Math.floor(Math.random() * 5)];
    this.emoji = type === 'sparkle' ? '✨' : (type === 'heart' ? '❤️' : null);
  }
  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.vy += this.gravity;
    this.rotation += this.vrot;
    this.life -= this.decay;
  }
  draw(ctx) {
    ctx.save();
    ctx.globalAlpha = Math.max(0, this.life);
    ctx.translate(this.x, this.y);
    ctx.rotate(this.rotation);
    if (this.emoji) {
      ctx.font = `${this.size * 1.4}px sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.emoji, 0, 0);
    } else {
      ctx.fillStyle = this.color;
      ctx.fillRect(-this.size / 2, -this.size / 2, this.size, this.size * 0.6);
    }
    ctx.restore();
  }
}

function fxLoop() {
  if (!fxCtx) return;
  fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
  particles = particles.filter(p => p.life > 0 && p.y < window.innerHeight + 50);
  particles.forEach(p => { p.update(); p.draw(fxCtx); });
  if (particles.length > 0) {
    requestAnimationFrame(fxLoop);
  } else {
    fxRunning = false;
  }
}

function kickFxLoop() {
  if (!fxRunning) {
    fxRunning = true;
    requestAnimationFrame(fxLoop);
  }
}

export function confettiBurst(x = window.innerWidth / 2, y = window.innerHeight / 2, count = 40) {
  if (!fxCtx) ensureFxCanvas();
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y, 'confetti'));
  kickFxLoop();
}

export function sparkleBurst(x = window.innerWidth / 2, y = window.innerHeight / 2, count = 14) {
  if (!fxCtx) ensureFxCanvas();
  for (let i = 0; i < count; i++) particles.push(new Particle(x, y, 'sparkle'));
  kickFxLoop();
}

export function heartsFloat(count = 18) {
  if (!fxCtx) ensureFxCanvas();
  for (let i = 0; i < count; i++) {
    const p = new Particle(randRange(0, window.innerWidth), window.innerHeight + randRange(0, 100), 'heart');
    p.vy = randRange(-2.2, -1);
    p.decay = randRange(0.004, 0.008);
    particles.push(p);
  }
  kickFxLoop();
}

export function continuousHearts(durationMs = 4000) {
  const start = Date.now();
  function tick() {
    if (Date.now() - start > durationMs) return;
    heartsFloat(2);
    setTimeout(tick, 220);
  }
  tick();
}

// ---- Curtain open transition ----
export function curtainOpen(onMid, onDone) {
  const curtain = document.createElement('div');
  curtain.className = 'curtain';
  curtain.innerHTML = `<div class="curtain-panel left"></div><div class="curtain-panel right"></div>`;
  document.body.appendChild(curtain);
  const left = curtain.querySelector('.left');
  const right = curtain.querySelector('.right');

  if (window.gsap) {
    gsap.timeline()
      .to({}, { duration: 0.05 })
      .call(() => { if (onMid) onMid(); })
      .to(left, { x: '-100%', duration: 0.6, ease: 'expo.inOut' }, '+=0.05')
      .to(right, { x: '100%', duration: 0.6, ease: 'expo.inOut' }, '<')
      .call(() => {
        curtain.remove();
        if (onDone) onDone();
      });
  } else {
    if (onMid) onMid();
    setTimeout(() => { curtain.remove(); if (onDone) onDone(); }, 650);
  }
}

export function flashEffect(el) {
  if (!el) return;
  if (window.gsap) {
    gsap.fromTo(el, { opacity: 0.95 }, { opacity: 0, duration: 0.35, ease: 'power2.out' });
  } else {
    el.style.opacity = 0.95;
    setTimeout(() => { el.style.opacity = 0; }, 350);
  }
}

export function bindMagneticButtons(selector = '.magnetic') {
  document.querySelectorAll(selector).forEach(el => {
    if (el.dataset.magneticBound) return;
    el.dataset.magneticBound = '1';
    el.addEventListener('mousemove', (e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left - r.width / 2) * 0.3;
      const y = (e.clientY - r.top - r.height / 2) * 0.3;
      el.style.transform = `translate(${x}px, ${y}px)`;
    });
    el.addEventListener('mouseleave', () => { el.style.transform = 'translate(0,0)'; });
  });
}
