// ============================================================
// share.js — download / copy / Web Share API integration
// ============================================================

import { state, toast, downloadDataUrl, fmtDate } from './utils.js';
import { dataUrlToBlob, convertDataUrlFormat } from './photostrip.js';
import { playButton } from './audio.js';

export async function downloadAs(format = 'png') {
  playButton();
  if (!state.finalPhotostripDataUrl) { toast('Photostrip belum dibuat'); return; }
  let dataUrl = state.finalPhotostripDataUrl;
  let mime = 'image/png';
  if (format === 'jpg') { mime = 'image/jpeg'; dataUrl = await convertDataUrlFormat(dataUrl, mime, 0.92); }
  if (format === 'webp') { mime = 'image/webp'; dataUrl = await convertDataUrlFormat(dataUrl, mime, 0.92); }

  const filename = `our-cute-photobooth-${fmtDate().replace(/\s/g, '-')}.${format}`;
  downloadDataUrl(dataUrl, filename);
  toast('Tersimpan! 💾');
}

export async function copyImageToClipboard() {
  playButton();
  if (!state.finalPhotostripDataUrl) { toast('Photostrip belum dibuat'); return; }
  try {
    const blob = dataUrlToBlob(state.finalPhotostripDataUrl);
    await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
    toast('Disalin ke clipboard 📋');
  } catch (e) {
    toast('Browser ini tidak mendukung copy gambar');
  }
}

export async function shareNative() {
  playButton();
  if (!state.finalPhotostripDataUrl) { toast('Photostrip belum dibuat'); return; }
  try {
    const blob = dataUrlToBlob(state.finalPhotostripDataUrl);
    const file = new File([blob], 'our-cute-photobooth.png', { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: 'Our Cute Photobooth',
        text: 'Lihat photostrip kami! ❤️',
      });
    } else if (navigator.share) {
      await navigator.share({ title: 'Our Cute Photobooth', text: 'Lihat photostrip kami! ❤️' });
    } else {
      toast('Share tidak didukung di browser ini — coba download saja ya');
    }
  } catch (e) {
    if (e.name !== 'AbortError') toast('Share dibatalkan atau gagal');
  }
}

export async function copyShareLink() {
  playButton();
  try {
    await navigator.clipboard.writeText(window.location.href);
    toast('Link disalin 🔗');
  } catch (e) {
    toast('Tidak bisa menyalin link');
  }
}
