// ============================================================
// main.js — app orchestrator: wires screens together end-to-end
// ============================================================

import { $, state, showScreen, toast, vibrate } from './components/utils.js';
import { spawnFloatingDecor, curtainOpen, bindMagneticButtons, continuousHearts } from './components/animation.js';
import { unlockAudio, setMuted, playButton, startBgm, stopBgm } from './components/audio.js';
import { isCameraSupported } from './components/camera.js';
import { PhotoSession } from './components/photoSession.js';
import { Editor } from './components/editor.js';
import { generateFinalPhotostrip } from './components/photostrip.js';
import { downloadAs, copyImageToClipboard, shareNative } from './components/share.js';

// ---------- decorative backgrounds ----------
spawnFloatingDecor('landing-decor', 12);
spawnFloatingDecor('permission-decor', 8);
spawnFloatingDecor('timeline-decor', 8);
spawnFloatingDecor('approval-decor', 8);
spawnFloatingDecor('share-decor', 8);
spawnFloatingDecor('ending-decor', 14);

// ---------- landing hero illustration: a tilted photobooth filmstrip ----------
$('#landing-illustration').innerHTML = `
<svg width="148" height="178" viewBox="0 0 148 178" xmlns="http://www.w3.org/2000/svg" style="filter: drop-shadow(0 14px 28px rgba(255,122,184,0.28));">
  <g transform="rotate(-6 74 89)">
    <rect x="14" y="6" width="120" height="166" rx="14" fill="#ffffff" stroke="#FFD6E8" stroke-width="3"/>
    <rect x="26" y="18" width="96" height="44" rx="8" fill="#FFE3F0"/>
    <text x="74" y="46" font-size="26" text-anchor="middle">🫶</text>
    <rect x="26" y="68" width="96" height="44" rx="8" fill="#EDE0FF"/>
    <text x="74" y="96" font-size="26" text-anchor="middle">😘</text>
    <rect x="26" y="118" width="96" height="38" rx="8" fill="#DCEFFF"/>
    <text x="74" y="143" font-size="22" text-anchor="middle">❤️</text>
  </g>
  <text x="118" y="34" font-size="22">✨</text>
  <text x="14" y="160" font-size="20">🌸</text>
</svg>`;

bindMagneticButtons('.magnetic');

// ---------- module instances (created lazily where heavy) ----------
let photoSession = null;
let editor = null;

// ============================================================
// LANDING -> PERMISSION
// ============================================================
$('#btn-start').addEventListener('click', () => {
  unlockAudio();
  playButton();
  vibrate(8);
  if (!isCameraSupported()) {
    toast('Kamera tidak didukung di browser ini 😢');
    return;
  }
  showScreen('screen-permission');
});

$('#btn-back-from-permission').addEventListener('click', () => {
  playButton();
  showScreen('screen-landing');
});

// ============================================================
// PERMISSION -> CAMERA (curtain transition)
// ============================================================
$('#btn-grant-camera').addEventListener('click', async () => {
  playButton();
  const errorEl = $('#permission-error');
  errorEl.classList.add('hidden');

  try {
    const testStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    testStream.getTracks().forEach(t => t.stop());
  } catch (e) {
    errorEl.textContent = 'Izin kamera ditolak. Aktifkan izin kamera di pengaturan browser untuk melanjutkan.';
    errorEl.classList.remove('hidden');
    return;
  }

  curtainOpen(
    () => { /* mid-curtain hook, unused */ },
    async () => {
      showScreen('screen-camera', { transition: false });
      photoSession = new PhotoSession();
      photoSession.onFrameCaptured = handleFrameCaptured;
      photoSession.onAllDone = handleAllFramesDone;
      await photoSession.start();
      startBgm();
    }
  );
});

// ============================================================
// MUTE TOGGLE
// ============================================================
$('#btn-mute').addEventListener('click', () => {
  state.muted = !state.muted;
  setMuted(state.muted);
  $('#btn-mute').textContent = state.muted ? '🔇' : '🔊';
  if (state.muted) stopBgm(); else startBgm();
});

// ============================================================
// FRAME CAPTURED -> continue straight to next pose (no puzzle step)
// ============================================================
async function handleFrameCaptured(index, dataUrl) {
  // Brief pause so the captured-photo thumbnail and flash are visible
  // before moving on to the next pose guide.
  await new Promise(r => setTimeout(r, 500));
  if (photoSession) photoSession.continueToNextPose();
}

function handleAllFramesDone() {
  showTimelinePreview();
}

// ============================================================
// TIMELINE PREVIEW -> APPROVAL
// ============================================================
function showTimelinePreview() {
  showScreen('screen-timeline');
  const strip = $('#timeline-strip');
  strip.innerHTML = '';
  state.photos.forEach((p, i) => {
    const img = document.createElement('img');
    img.src = p.dataUrl;
    img.style.width = '64px';
    img.style.height = '85px';
    img.style.objectFit = 'cover';
    img.style.borderRadius = '10px';
    img.style.border = '2px solid white';
    img.style.boxShadow = 'var(--shadow-soft)';
    img.className = 'pop-in';
    img.style.animationDelay = `${i * 80}ms`;
    strip.appendChild(img);
  });

  setTimeout(() => showApprovalScreen(), 2400);
}

function showApprovalScreen() {
  showScreen('screen-approval');
  const wrap = $('#approval-strip-wrap');
  wrap.innerHTML = '';
  const stripInner = document.createElement('div');
  stripInner.style.display = 'flex';
  stripInner.style.flexDirection = 'column';
  stripInner.style.gap = '8px';
  state.photos.forEach((p) => {
    const img = document.createElement('img');
    img.src = p.dataUrl;
    img.style.width = '220px';
    img.style.height = '293px';
    img.style.objectFit = 'cover';
    img.style.borderRadius = '12px';
    stripInner.appendChild(img);
  });
  wrap.appendChild(stripInner);
}

$('#btn-retake').addEventListener('click', async () => {
  playButton();
  state.photos = [];
  showScreen('screen-camera');
  if (photoSession) {
    await photoSession.start();
  }
});

$('#btn-save-memory').addEventListener('click', async () => {
  playButton();
  showScreen('screen-editor');
  if (!editor) editor = new Editor();
  await editor.load(state.photos);
});

// ============================================================
// EDITOR
// ============================================================
$('#btn-editor-back').addEventListener('click', () => {
  playButton();
  if (editor) editor.deselectSticker();
  showScreen('screen-approval');
});

$('#btn-editor-done').addEventListener('click', async () => {
  playButton();
  if (editor) editor.deselectSticker();
  showScreen('screen-generating');
  await new Promise(r => setTimeout(r, 900));
  const dataUrl = await generateFinalPhotostrip(editor);
  $('#final-photostrip-img').src = dataUrl;
  showScreen('screen-share');
});

// ============================================================
// SHARE SCREEN
// ============================================================
$('#btn-download-png').addEventListener('click', () => downloadAs('png'));
$('#btn-download-jpg').addEventListener('click', () => downloadAs('jpg'));
$('#btn-copy-image').addEventListener('click', () => copyImageToClipboard());
$('#btn-share-native').addEventListener('click', () => shareNative());

$('#btn-go-ending').addEventListener('click', () => {
  playButton();
  showScreen('screen-ending');
  continuousHearts(5000);
});

// ============================================================
// ENDING SCREEN
// ============================================================
$('#btn-start-again').addEventListener('click', () => {
  playButton();
  resetApp();
  showScreen('screen-landing');
});

$('#btn-download-again').addEventListener('click', () => downloadAs('png'));
$('#btn-share-again').addEventListener('click', () => shareNative());

function resetApp() {
  state.photos = [];
  state.finalPhotostripDataUrl = null;
}

// ============================================================
// Initial load: nothing else required — screens, audio, and
// camera modules initialize lazily as the user progresses.
// ============================================================
