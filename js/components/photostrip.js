// ============================================================
// photostrip.js — final high-resolution photostrip generator
// ============================================================

import { state } from './utils.js';
import { generateQrDataUrl } from './qrcode.js';

// Renders the editor composite at high resolution (export-quality, ~300dpi equivalent)
export async function generateFinalPhotostrip(editor) {
  const compositeCanvas = await editor.exportComposite();

  // Upscale to export resolution while preserving the design
  const scaleFactor = 2.2; // pushes a ~320px-wide strip up to print-like density
  const out = document.createElement('canvas');
  out.width = compositeCanvas.width * scaleFactor;
  out.height = compositeCanvas.height * scaleFactor;
  const ctx = out.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(compositeCanvas, 0, 0, out.width, out.height);

  // QR code linking back to a shareable text payload (since there's no backend,
  // we encode a small data summary / message instead of a real URL)
  try {
    const qrPayload = state.coupleName
      ? `${state.coupleName} — Our Cute Photobooth memory ❤️`
      : `Our Cute Photobooth memory ❤️ ${new Date().toISOString()}`;
    const qrDataUrl = await generateQrDataUrl(qrPayload, 110);
    const qrImg = await loadImg(qrDataUrl);
    const qrSize = out.width * 0.16;
    const margin = out.width * 0.045;
    ctx.save();
    ctx.globalAlpha = 0.92;
    roundRectPath(ctx, out.width - qrSize - margin, out.height - qrSize - margin * 1.4, qrSize, qrSize, qrSize * 0.12);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.drawImage(qrImg, out.width - qrSize - margin + qrSize * 0.08, out.height - qrSize - margin * 1.4 + qrSize * 0.08, qrSize * 0.84, qrSize * 0.84);
    ctx.restore();
  } catch (e) {
    console.warn('QR generation skipped', e);
  }

  const dataUrl = out.toDataURL('image/png', 1.0);
  state.finalPhotostripDataUrl = dataUrl;
  return dataUrl;
}

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function dataUrlToBlob(dataUrl) {
  const [header, b64] = dataUrl.split(',');
  const mime = header.match(/:(.*?);/)[1];
  const bin = atob(b64);
  const arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return new Blob([arr], { type: mime });
}

export function convertDataUrlFormat(dataUrl, mime = 'image/jpeg', quality = 0.92) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = img.width; c.height = img.height;
      const ctx = c.getContext('2d');
      if (mime === 'image/jpeg') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, c.width, c.height);
      }
      ctx.drawImage(img, 0, 0);
      resolve(c.toDataURL(mime, quality));
    };
    img.src = dataUrl;
  });
}
