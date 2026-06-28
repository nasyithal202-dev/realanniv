// ============================================================
// camera.js — MediaDevices camera handling
// ============================================================

import { state } from './utils.js';

let currentStream = null;

export async function requestCameraPermission() {
  const constraints = {
    video: { facingMode: state.facingMode, width: { ideal: 1280 }, height: { ideal: 1280 } },
    audio: false,
  };
  const stream = await navigator.mediaDevices.getUserMedia(constraints);
  return stream;
}

export async function attachStreamToVideo(videoEl) {
  if (currentStream) {
    currentStream.getTracks().forEach(t => t.stop());
  }
  currentStream = await requestCameraPermission();
  videoEl.srcObject = currentStream;
  await videoEl.play().catch(() => {});
  return currentStream;
}

export function getCurrentStream() {
  return currentStream;
}

export async function switchCamera(videoEl) {
  state.facingMode = state.facingMode === 'user' ? 'environment' : 'user';
  await attachStreamToVideo(videoEl);
  // mirror only for front camera
  videoEl.style.transform = state.facingMode === 'user' ? 'scaleX(-1)' : 'scaleX(1)';
}

export function stopCamera() {
  if (currentStream) {
    currentStream.getTracks().forEach(t => t.stop());
    currentStream = null;
  }
}

// Capture current video frame to a square-ish portrait dataURL, with optional light beauty smoothing
export function captureFrame(videoEl, { mirror = true, beauty = true } = {}) {
  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;
  if (!vw || !vh) return null;

  // crop to 3:4 portrait centered
  const targetRatio = 3 / 4;
  let cropW = vw, cropH = vw / targetRatio;
  if (cropH > vh) { cropH = vh; cropW = vh * targetRatio; }
  const sx = (vw - cropW) / 2;
  const sy = (vh - cropH) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 960;
  const ctx = canvas.getContext('2d');

  if (beauty) {
    ctx.filter = 'saturate(108%) brightness(105%) contrast(98%) blur(0.4px)';
  }

  ctx.save();
  if (mirror) {
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(videoEl, sx, sy, cropW, cropH, 0, 0, canvas.width, canvas.height);
  ctx.restore();
  ctx.filter = 'none';

  return canvas.toDataURL('image/jpeg', 0.92);
}

export function isCameraSupported() {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
}
