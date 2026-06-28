// ============================================================
// editor.js — cute photo editor: stickers, frames, backgrounds, filters, adjust
// ============================================================

import { $, $$, state, clamp } from './utils.js';
import { playButton } from './audio.js';

const STICKERS = ['❤️','🐻','🌸','🎀','⭐','🐰','🍓','☁️','😊','💕','🧸','🌈'];

const FRAME_THEMES = {
  pink:     { bg: '#FFD6E8', border: '#fff', label: 'Pink' },
  cream:    { bg: '#FFF7E8', border: '#fff', label: 'Cream' },
  lavender: { bg: '#E9D7FF', border: '#fff', label: 'Lavender' },
  blue:     { bg: '#D7F1FF', border: '#fff', label: 'Blue' },
  white:    { bg: '#FFFFFF', border: '#f0e6ee', label: 'White' },
  notebook: { bg: '#FBF6EC', border: '#e3d5b8', label: 'Notebook', lines: true },
  polaroid: { bg: '#FFFFFF', border: '#fff', label: 'Polaroid', thickBottom: true },
  filmstrip:{ bg: '#1c1c1c', border: '#000', label: 'Film Strip', sprockets: true, dark: true },
  korean:   { bg: '#FFFFFF', border: '#FFD6E8', label: 'Korean Grid', grid: true },
};

const BG_THEMES = {
  cloud: '☁️', flower: '🌼', heart: '❤️', notebook: '📓',
  stars: '⭐', sky: '🌤️', sakura: '🌸', pattern: '🔳',
};

const FILTERS = {
  natural: 'none',
  soft: 'brightness(1.06) saturate(1.05) contrast(0.97)',
  vintage: 'sepia(0.25) contrast(1.05) brightness(1.02) saturate(0.9)',
  dreamy: 'brightness(1.1) saturate(0.9) contrast(0.92) blur(0.3px)',
  pastel: 'saturate(0.75) brightness(1.08) contrast(0.95)',
  warm: 'sepia(0.12) saturate(1.2) brightness(1.04) hue-rotate(-5deg)',
  cold: 'saturate(1.05) brightness(1.02) hue-rotate(8deg)',
  creamy: 'brightness(1.08) saturate(0.85) contrast(0.93) sepia(0.08)',
  cottonCandy: 'saturate(1.3) brightness(1.08) hue-rotate(-4deg)',
  bloom: 'brightness(1.15) contrast(0.95) saturate(1.1)',
};

export class Editor {
  constructor() {
    this.canvas = $('#editor-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.wrap = $('#editor-canvas-wrap');
    this.stickerLayer = $('#sticker-layer');
    this.panel = $('#editor-panel');
    this.tabs = $$('.editor-tab');

    this.photos = [];
    this.activeTab = 'sticker';
    this.stickerSeq = 0;

    this._bindTabs();
  }

  _bindTabs() {
    this.tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        playButton();
        this.tabs.forEach(t => t.classList.remove('active'));
        tab.classList.add('active');
        this.activeTab = tab.dataset.tab;
        this.renderPanel();
      });
    });
  }

  async load(photosArr) {
    this.photos = await Promise.all(photosArr.map(p => this._loadImage(p.dataUrl)));
    this._layoutCanvas();
    this.draw();
    this.renderPanel();
  }

  _loadImage(src) {
    return new Promise(resolve => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.src = src;
    });
  }

  _layoutCanvas() {
    const maxW = Math.min(window.innerWidth * 0.78, 320);
    const cellAspect = 3 / 4;
    const gap = 8;
    const frameOuter = 18;
    const w = maxW;
    const cellW = w - frameOuter * 2;
    const cellH = cellW / cellAspect;
    const h = frameOuter * 2 + cellH * this.photos.length + gap * (this.photos.length - 1) + 70;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.canvas.width = w * dpr;
    this.canvas.height = h * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.layout = { w, h, cellW, cellH, gap, frameOuter };
    this.wrap.style.width = w + 'px';
    this.wrap.style.height = h + 'px';
  }

  draw() {
    const ctx = this.ctx;
    const { w, h, cellW, cellH, gap, frameOuter } = this.layout;
    const theme = FRAME_THEMES[state.frameTheme];

    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = theme.dark ? '#000' : theme.bg;
    roundRect(ctx, 0, 0, w, h, 14);
    ctx.fill();

    if (theme.lines) {
      ctx.strokeStyle = 'rgba(200,180,140,0.35)';
      ctx.lineWidth = 1;
      for (let y = 30; y < h - 20; y += 22) {
        ctx.beginPath(); ctx.moveTo(8, y); ctx.lineTo(w - 8, y); ctx.stroke();
      }
    }

    this.photos.forEach((img, i) => {
      const cy = frameOuter + i * (cellH + gap);
      const cx = frameOuter;
      ctx.save();

      ctx.filter = buildFilterString();
      roundRect(ctx, cx, cy, cellW, cellH, 10);
      ctx.clip();
      drawImageCover(ctx, img, cx, cy, cellW, cellH);
      ctx.restore();
      ctx.filter = 'none';

      if (state.adjust.vignette > 0) {
        const grad = ctx.createRadialGradient(cx + cellW/2, cy + cellH/2, cellH*0.2, cx+cellW/2, cy+cellH/2, cellH*0.75);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(0,0,0,${state.adjust.vignette/150})`);
        ctx.save();
        roundRect(ctx, cx, cy, cellW, cellH, 10);
        ctx.clip();
        ctx.fillStyle = grad;
        ctx.fillRect(cx, cy, cellW, cellH);
        ctx.restore();
      }

      if (state.adjust.grain > 0) {
        ctx.save();
        roundRect(ctx, cx, cy, cellW, cellH, 10);
        ctx.clip();
        ctx.globalAlpha = state.adjust.grain / 400;
        for (let g = 0; g < 60; g++) {
          ctx.fillStyle = Math.random() > 0.5 ? '#fff' : '#000';
          ctx.fillRect(cx + Math.random() * cellW, cy + Math.random() * cellH, 1.4, 1.4);
        }
        ctx.restore();
      }

      if (theme.sprockets) {
        ctx.fillStyle = '#000';
        for (let sy = cy + 6; sy < cy + cellH - 6; sy += 16) {
          ctx.fillRect(2, sy, 6, 8);
          ctx.fillRect(w - 8, sy, 6, 8);
        }
      }

      ctx.strokeStyle = theme.dark ? '#444' : 'rgba(255,255,255,0.9)';
      ctx.lineWidth = 3;
      roundRect(ctx, cx, cy, cellW, cellH, 10);
      ctx.stroke();
    });

    ctx.fillStyle = theme.dark ? '#eee' : '#7a5c6e';
    ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    const captionY = h - 38;
    const now = new Date();
    const caption = state.coupleName ? `${state.coupleName} 💕` : 'Our Cute Photobooth 💕';
    ctx.fillText(caption, w / 2, captionY);
    ctx.font = '400 10.5px "Plus Jakarta Sans", sans-serif';
    ctx.fillStyle = theme.dark ? '#aaa' : '#a98fa3';
    ctx.fillText(formatDateTime(now), w / 2, captionY + 16);
  }

  renderPanel() {
    const panel = this.panel;
    panel.innerHTML = '';
    if (this.activeTab === 'sticker') this._renderStickerPanel(panel);
    else if (this.activeTab === 'frame') this._renderChoicePanel(panel, FRAME_THEMES, 'frameTheme', true);
    else if (this.activeTab === 'bg') this._renderBgPanel(panel);
    else if (this.activeTab === 'filter') this._renderFilterPanel(panel);
    else if (this.activeTab === 'adjust') this._renderAdjustPanel(panel);
  }

  _renderStickerPanel(panel) {
    const grid = document.createElement('div');
    grid.className = 'sticker-grid';
    grid.style.display = 'grid';
    grid.style.gridTemplateColumns = 'repeat(6, 1fr)';
    grid.style.gap = '8px';
    STICKERS.forEach(s => {
      const btn = document.createElement('button');
      btn.textContent = s;
      btn.style.fontSize = '22px';
      btn.style.background = 'var(--glass-bg)';
      btn.style.border = 'none';
      btn.style.borderRadius = '12px';
      btn.style.padding = '8px 0';
      btn.addEventListener('click', () => { playButton(); this.addSticker(s); });
      grid.appendChild(btn);
    });
    panel.appendChild(grid);
  }

  addSticker(emoji) {
    const id = 'stk' + (this.stickerSeq++);
    const el = document.createElement('div');
    el.className = 'sticker-instance';
    el.dataset.id = id;
    el.textContent = emoji;

    // Place the sticker at the center of whatever part of the strip the
    // user is currently scrolled to, not the center of the whole (tall) strip.
    const scrollContainer = this.wrap.parentElement;
    const wrapRect = this.wrap.getBoundingClientRect();
    const containerRect = scrollContainer.getBoundingClientRect();
    const visibleCenterY = containerRect.top + containerRect.height / 2;
    let topPct = ((visibleCenterY - wrapRect.top) / wrapRect.height) * 100;
    topPct = clamp(topPct, 8, 92);
    // small random jitter so repeated taps don't stack exactly on top of each other
    const leftPct = clamp(50 + (Math.random() * 16 - 8), 15, 85);

    Object.assign(el.style, {
      position: 'absolute', left: leftPct + '%', top: topPct + '%', fontSize: '36px',
      cursor: 'grab', touchAction: 'none', userSelect: 'none',
      pointerEvents: 'auto',
      transform: 'translate(-50%,-50%) rotate(0deg) scale(1)',
      filter: 'drop-shadow(0 4px 8px rgba(0,0,0,0.18))',
    });
    this.stickerLayer.appendChild(el);
    el.dataset.scale = 1;
    el.dataset.rot = 0;
    this._makeStickerInteractive(el);
    if (window.gsap) gsap.from(el, { scale: 0, duration: 0.4, ease: 'back.out(2)' });
  }

  _makeStickerInteractive(el) {
    let mode = null;
    let startX, startY;
    let posX = parseFloat(el.style.left) / 100 || 0.5;
    let posY = parseFloat(el.style.top) / 100 || 0.5;

    const wrapRect = () => this.wrap.getBoundingClientRect();

    const onDown = (e) => {
      e.stopPropagation();
      this._selectSticker(el);
      mode = 'move';
      const pt = getPoint(e);
      startX = pt.x; startY = pt.y;
      el.style.cursor = 'grabbing';
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
    };

    const onMove = (e) => {
      if (mode !== 'move') return;
      const pt = getPoint(e);
      const rect = wrapRect();
      const dx = pt.x - startX;
      const dy = pt.y - startY;
      startX = pt.x; startY = pt.y;
      posX = clamp(posX + dx / rect.width, -0.1, 1.1);
      posY = clamp(posY + dy / rect.height, -0.1, 1.1);
      el.style.left = (posX * 100) + '%';
      el.style.top = (posY * 100) + '%';
    };

    const onUp = () => {
      mode = null;
      el.style.cursor = 'grab';
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };

    el.addEventListener('pointerdown', onDown);

    let lastTap = 0;
    el.addEventListener('pointerup', () => {
      const now = Date.now();
      if (now - lastTap < 320) this._removeSticker(el);
      lastTap = now;
    });

    el._setScale = (s) => { el.dataset.scale = s; this._applyStickerTransform(el); };
    el._setRot = (r) => { el.dataset.rot = r; this._applyStickerTransform(el); };
  }

  _applyStickerTransform(el) {
    const scale = el.dataset.scale || 1;
    const rot = el.dataset.rot || 0;
    el.style.transform = `translate(-50%,-50%) rotate(${rot}deg) scale(${scale})`;
  }

  _selectSticker(el) {
    $$('.sticker-instance', this.stickerLayer).forEach(s => s.style.outline = 'none');
    el.style.outline = '2px dashed rgba(255,122,184,0.7)';
    el.style.outlineOffset = '6px';
    this._activeSticker = el;
    this._showStickerControls(el);
    this._bindDeselectOnce();
  }

  deselectSticker() {
    $$('.sticker-instance', this.stickerLayer).forEach(s => s.style.outline = 'none');
    this._activeSticker = null;
    const controls = document.getElementById('sticker-controls');
    if (controls) controls.style.display = 'none';
  }

  // Lazily attach a single document-level listener that closes the sticker
  // controls whenever the user taps/clicks anywhere outside a sticker or
  // the controls panel itself (canvas background, tabs, other screens, etc).
  _bindDeselectOnce() {
    if (this._deselectBound) return;
    this._deselectBound = true;
    document.addEventListener('pointerdown', (e) => {
      if (!this._activeSticker) return;
      const controls = document.getElementById('sticker-controls');
      const clickedSticker = e.target.closest('.sticker-instance');
      const clickedControls = controls && controls.contains(e.target);
      if (!clickedSticker && !clickedControls) {
        this.deselectSticker();
      }
    });
  }

  _showStickerControls(el) {
    let controls = document.getElementById('sticker-controls');
    if (!controls) {
      controls = document.createElement('div');
      controls.id = 'sticker-controls';
      controls.className = 'glass';
      controls.style.position = 'fixed';
      controls.style.zIndex = '50';
      controls.style.padding = '8px 12px';
      controls.style.display = 'flex';
      controls.style.gap = '8px';
      controls.style.alignItems = 'center';
      document.body.appendChild(controls);
    }
    controls.innerHTML = '';
    const mkBtn = (label, fn) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.style.fontSize = '15px';
      b.style.background = 'var(--glass-bg-strong)';
      b.style.border = 'none';
      b.style.borderRadius = '50%';
      b.style.width = '34px';
      b.style.height = '34px';
      b.addEventListener('click', (ev) => { ev.stopPropagation(); fn(); });
      return b;
    };
    controls.appendChild(mkBtn('↺', () => el._setRot((parseFloat(el.dataset.rot) || 0) - 15)));
    controls.appendChild(mkBtn('↻', () => el._setRot((parseFloat(el.dataset.rot) || 0) + 15)));
    controls.appendChild(mkBtn('－', () => el._setScale(clamp((parseFloat(el.dataset.scale) || 1) - 0.15, 0.4, 3))));
    controls.appendChild(mkBtn('＋', () => el._setScale(clamp((parseFloat(el.dataset.scale) || 1) + 0.15, 0.4, 3))));
    controls.appendChild(mkBtn('⧉', () => this._duplicateSticker(el)));
    controls.appendChild(mkBtn('🗑️', () => this._removeSticker(el)));

    const r = el.getBoundingClientRect();
    controls.style.left = clamp(r.left, 8, window.innerWidth - 220) + 'px';
    controls.style.top = Math.max(8, r.top - 50) + 'px';
    controls.style.display = 'flex';
  }

  _duplicateSticker(el) { this.addSticker(el.textContent); }

  _removeSticker(el) {
    el.remove();
    if (this._activeSticker === el) this._activeSticker = null;
    const controls = document.getElementById('sticker-controls');
    if (controls) controls.style.display = 'none';
  }

  _renderChoicePanel(panel, dict, stateKey, isFrame) {
    const grid = document.createElement('div');
    grid.style.display = 'grid';
    grid.style.gridTemplateColumns = 'repeat(3, 1fr)';
    grid.style.gap = '8px';
    Object.entries(dict).forEach(([key, val]) => {
      const btn = document.createElement('button');
      btn.style.padding = '12px 6px';
      btn.style.borderRadius = '14px';
      btn.style.border = state[stateKey] === key ? '2px solid var(--pink-strong)' : '1px solid rgba(0,0,0,0.06)';
      btn.style.background = isFrame ? val.bg : 'var(--glass-bg)';
      btn.style.fontSize = '12px';
      btn.style.fontWeight = '600';
      btn.style.color = isFrame && val.dark ? '#fff' : 'var(--text)';
      btn.textContent = isFrame ? val.label : key;
      btn.addEventListener('click', () => {
        playButton();
        state[stateKey] = key;
        this.draw();
        this.renderPanel();
      });
      grid.appendChild(btn);
    });
    panel.appendChild(grid);
  }

  _renderBgPanel(panel) {
    const note = document.createElement('p');
    note.className = 'text-faint';
    note.style.fontSize = '12px';
    note.style.marginBottom = '8px';
    note.textContent = 'Tema dekorasi latar belakang untuk halaman akhir:';
    panel.appendChild(note);
    const grid = document.createElement('div');
    grid.style.display = 'grid';
    grid.style.gridTemplateColumns = 'repeat(4, 1fr)';
    grid.style.gap = '8px';
    Object.entries(BG_THEMES).forEach(([key, emoji]) => {
      const btn = document.createElement('button');
      btn.innerHTML = `${emoji}<br/><span style="font-size:10px;">${key}</span>`;
      btn.style.padding = '10px 4px';
      btn.style.borderRadius = '14px';
      btn.style.border = state.bgTheme === key ? '2px solid var(--pink-strong)' : '1px solid rgba(0,0,0,0.06)';
      btn.style.background = 'var(--glass-bg)';
      btn.addEventListener('click', () => {
        playButton();
        state.bgTheme = key;
        this.renderPanel();
      });
      grid.appendChild(btn);
    });
    panel.appendChild(grid);
  }

  _renderFilterPanel(panel) {
    const grid = document.createElement('div');
    grid.style.display = 'grid';
    grid.style.gridTemplateColumns = 'repeat(3, 1fr)';
    grid.style.gap = '8px';
    Object.keys(FILTERS).forEach(key => {
      const btn = document.createElement('button');
      btn.textContent = labelize(key);
      btn.style.padding = '10px 4px';
      btn.style.borderRadius = '14px';
      btn.style.fontSize = '12px';
      btn.style.border = state.filter === key ? '2px solid var(--pink-strong)' : '1px solid rgba(0,0,0,0.06)';
      btn.style.background = 'var(--glass-bg)';
      btn.addEventListener('click', () => {
        playButton();
        state.filter = key;
        this.draw();
        this.renderPanel();
      });
      grid.appendChild(btn);
    });
    panel.appendChild(grid);
  }

  _renderAdjustPanel(panel) {
    const sliders = [
      ['brightness', 50, 150], ['contrast', 50, 150], ['saturation', 0, 200],
      ['blur', 0, 8], ['grain', 0, 100], ['vignette', 0, 100],
    ];
    sliders.forEach(([key, min, max]) => {
      const row = document.createElement('div');
      row.style.marginBottom = '10px';
      const label = document.createElement('div');
      label.style.fontSize = '12px';
      label.style.marginBottom = '4px';
      label.style.fontWeight = '600';
      label.textContent = labelize(key);
      const input = document.createElement('input');
      input.type = 'range';
      input.min = min; input.max = max;
      input.value = state.adjust[key];
      input.style.width = '100%';
      input.addEventListener('input', () => {
        state.adjust[key] = parseFloat(input.value);
        this.draw();
      });
      row.appendChild(label);
      row.appendChild(input);
      panel.appendChild(row);
    });
  }

  async exportComposite() {
    const base = document.createElement('canvas');
    base.width = this.canvas.width;
    base.height = this.canvas.height;
    const bctx = base.getContext('2d');
    bctx.drawImage(this.canvas, 0, 0);

    const dpr = base.width / this.layout.w;

    $$('.sticker-instance', this.stickerLayer).forEach(el => {
      const left = parseFloat(el.style.left) / 100 * this.layout.w;
      const top = parseFloat(el.style.top) / 100 * this.layout.h;
      const scale = parseFloat(el.dataset.scale) || 1;
      const rot = (parseFloat(el.dataset.rot) || 0) * Math.PI / 180;
      const fontSize = 36 * scale;

      bctx.save();
      bctx.scale(dpr, dpr);
      bctx.translate(left, top);
      bctx.rotate(rot);
      bctx.font = `${fontSize}px sans-serif`;
      bctx.textAlign = 'center';
      bctx.textBaseline = 'middle';
      bctx.fillText(el.textContent, 0, 0);
      bctx.restore();
    });

    return base;
  }
}

function getPoint(e) {
  if (e.touches && e.touches[0]) return { x: e.touches[0].clientX, y: e.touches[0].clientY };
  return { x: e.clientX, y: e.clientY };
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawImageCover(ctx, img, x, y, w, h) {
  const ir = img.width / img.height;
  const tr = w / h;
  let sx, sy, sw, sh;
  if (ir > tr) {
    sh = img.height; sw = sh * tr;
    sx = (img.width - sw) / 2; sy = 0;
  } else {
    sw = img.width; sh = sw / tr;
    sx = 0; sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
}

function buildFilterString() {
  const a = state.adjust;
  const base = FILTERS[state.filter] === 'none' ? '' : FILTERS[state.filter];
  return `${base} brightness(${a.brightness}%) contrast(${a.contrast}%) saturate(${a.saturation}%) blur(${a.blur}px)`.trim();
}

function labelize(key) {
  return key.charAt(0).toUpperCase() + key.slice(1).replace(/([A-Z])/g, ' $1');
}

function formatDateTime(date) {
  const months = ['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Ags','Sep','Okt','Nov','Des'];
  const h = date.getHours().toString().padStart(2, '0');
  const m = date.getMinutes().toString().padStart(2, '0');
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()} · ${h}:${m}`;
}

export { FRAME_THEMES, BG_THEMES, FILTERS };
