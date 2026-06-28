// ============================================================
// utils.js — shared helpers
// ============================================================

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

export function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }

export function lerp(a, b, t) { return a + (b - a) * t; }

export function dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); }

export function randRange(min, max) { return min + Math.random() * (max - min); }

export function debounce(fn, wait = 150) {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), wait);
  };
}

export function throttle(fn, wait = 100) {
  let last = 0;
  let pendingArgs = null;
  let timer = null;
  return (...args) => {
    const now = Date.now();
    if (now - last >= wait) {
      last = now;
      fn(...args);
    } else {
      pendingArgs = args;
      if (!timer) {
        timer = setTimeout(() => {
          timer = null;
          last = Date.now();
          if (pendingArgs) fn(...pendingArgs);
          pendingArgs = null;
        }, wait - (now - last));
      }
    }
  };
}

export function showScreen(id, { transition = true } = {}) {
  const all = $$('.screen');
  const target = document.getElementById(id);
  if (!target) return;
  const current = all.find(s => s.classList.contains('active') && s.id !== id);

  if (current && transition) {
    current.classList.add('screen-exit');
    setTimeout(() => {
      current.classList.remove('active', 'screen-exit');
    }, 380);
  } else if (current) {
    current.classList.remove('active');
  }

  target.classList.add('active');
  if (transition) {
    target.classList.remove('screen-enter');
    requestAnimationFrame(() => target.classList.add('screen-enter'));
  }
}

let toastSeq = 0;
export function toast(msg, { duration = 2200 } = {}) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = msg;
  el.dataset.id = String(++toastSeq);
  root.appendChild(el);

  if (window.gsap) {
    gsap.to(el, { opacity: 1, y: 0, scale: 1, duration: 0.35, ease: 'back.out(1.7)' });
    gsap.to(el, {
      opacity: 0, y: -8, duration: 0.3, delay: duration / 1000,
      onComplete: () => el.remove()
    });
  } else {
    el.style.opacity = 1;
    setTimeout(() => el.remove(), duration);
  }
}

export function fmtTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
  const s = Math.floor(totalSeconds % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
}

export function fmtClock(date = new Date()) {
  let h = date.getHours();
  const m = date.getMinutes().toString().padStart(2, '0');
  return `${h.toString().padStart(2, '0')}:${m}`;
}

export function fmtDate(date = new Date()) {
  const months = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Ags','Sep','Okt','Nov','Des'];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

// Simple seeded shuffle (Fisher-Yates)
export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function magneticButton(el, strength = 0.35) {
  if (!el) return;
  const onMove = (e) => {
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const px = (e.clientX ?? (e.touches && e.touches[0]?.clientX)) - cx;
    const py = (e.clientY ?? (e.touches && e.touches[0]?.clientY)) - cy;
    el.style.transform = `translate(${px * strength}px, ${py * strength}px)`;
  };
  const onLeave = () => { el.style.transform = 'translate(0,0)'; };
  el.addEventListener('mousemove', onMove);
  el.addEventListener('mouseleave', onLeave);
  el.addEventListener('touchend', onLeave);
}

export function vibrate(pattern = 10) {
  if (navigator.vibrate) {
    try { navigator.vibrate(pattern); } catch (e) {}
  }
}

// Resize a canvas element to match its CSS box at devicePixelRatio, returns ctx
export function fitCanvasToBox(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export async function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export function downloadDataUrl(dataUrl, filename) {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export const state = {
  facingMode: 'user',
  photos: [],          // {dataUrl, pose} for each of the 6 frames
  stickers: [],         // editor sticker instances
  frameTheme: 'pink',
  bgTheme: 'cloud',
  filter: 'natural',
  adjust: { brightness: 100, contrast: 100, saturation: 100, blur: 0, grain: 0, vignette: 0 },
  coupleName: '',
  muted: false,
  finalPhotostripDataUrl: null,
};
