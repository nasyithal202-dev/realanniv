// ============================================================
// photoSession.js — 6-frame capture flow orchestration
// ============================================================

import { $, state, fmtClock } from './utils.js';
import { attachStreamToVideo, switchCamera, captureFrame } from './camera.js';
import { runCountdown } from './countdown.js';
import { playShutter } from './audio.js';
import { flashEffect } from './animation.js';

export const POSES = [
  { emoji: '❤️', label: 'Love' },
  { emoji: '✌️', label: 'Peace' },
  { emoji: '😊', label: 'Smile' },
  { emoji: '🤗', label: 'Hug' },
  { emoji: '😘', label: 'Kiss' },
  { emoji: '🫶', label: 'Heart Hands' },
];

const TOTAL_FRAMES = 6;

export class PhotoSession {
  constructor() {
    this.videoEl = $('#camera-video');
    this.overlayCanvas = $('#camera-overlay');
    this.countdownOverlay = $('#countdown-overlay');
    this.countdownNumber = $('#countdown-number');
    this.poseEmoji = $('#pose-guide-emoji');
    this.poseText = $('#pose-guide-text');
    this.progressDots = $('#frame-progress-dots');
    this.progressLabel = $('#frame-progress-label');
    this.lastShotThumb = $('#last-shot-thumb');
    this.flashOverlay = $('#flash-overlay');
    this.captureBtn = $('#btn-capture');
    this.switchBtn = $('#btn-switch-camera');
    this.clockEl = $('#clock-time');

    this.currentIndex = 0;
    this.busy = false;
    this.clockInterval = null;
    this.onFrameCaptured = null; // callback(index, dataUrl), awaited between frames
    this.onAllDone = null;

    this._buildDots();
    this._bindEvents();
  }

  _buildDots() {
    this.progressDots.innerHTML = '';
    for (let i = 0; i < TOTAL_FRAMES; i++) {
      const dot = document.createElement('div');
      dot.style.width = '8px';
      dot.style.height = '8px';
      dot.style.borderRadius = '50%';
      dot.style.background = 'rgba(255,255,255,0.35)';
      dot.style.transition = 'all .3s ease';
      this.progressDots.appendChild(dot);
    }
  }

  _updateDots() {
    Array.from(this.progressDots.children).forEach((dot, i) => {
      if (i < this.currentIndex) {
        dot.style.background = 'var(--pink-deep)';
        dot.style.transform = 'scale(1)';
      } else if (i === this.currentIndex) {
        dot.style.background = 'white';
        dot.style.transform = 'scale(1.3)';
      } else {
        dot.style.background = 'rgba(255,255,255,0.35)';
        dot.style.transform = 'scale(1)';
      }
    });
  }

  _bindEvents() {
    this.captureBtn.addEventListener('click', () => this.captureNext());
    this.switchBtn.addEventListener('click', () => switchCamera(this.videoEl));
  }

  async start() {
    state.photos = [];
    this.currentIndex = 0;
    await attachStreamToVideo(this.videoEl);
    this.videoEl.style.transform = state.facingMode === 'user' ? 'scaleX(-1)' : 'scaleX(1)';
    this._updatePoseGuide();
    this._updateDots();
    this._updateLabel();
    this._startClock();
  }

  _startClock() {
    clearInterval(this.clockInterval);
    this.clockInterval = setInterval(() => {
      this.clockEl.textContent = fmtClock();
    }, 1000 * 30);
    this.clockEl.textContent = fmtClock();
  }

  stopClock() {
    clearInterval(this.clockInterval);
  }

  _updatePoseGuide() {
    const pose = POSES[this.currentIndex % POSES.length];
    this.poseEmoji.textContent = pose.emoji;
    this.poseText.textContent = pose.label;
    if (window.gsap) {
      gsap.fromTo('.pose-guide-bar', { scale: 0.85, opacity: 0.6 }, { scale: 1, opacity: 1, duration: 0.35, ease: 'back.out(2)' });
    }
  }

  _updateLabel() {
    this.progressLabel.textContent = `Frame ${Math.min(this.currentIndex + 1, TOTAL_FRAMES)}/${TOTAL_FRAMES}`;
  }

  async captureNext() {
    if (this.busy || this.currentIndex >= TOTAL_FRAMES) return;
    this.busy = true;
    this.captureBtn.disabled = true;

    await runCountdown(this.countdownOverlay, this.countdownNumber);

    // shutter flash + sound
    playShutter();
    flashEffect(this.flashOverlay);
    if (window.gsap) {
      gsap.fromTo(this.videoEl, { filter: 'brightness(2)' }, { filter: 'brightness(1)', duration: 0.25, ease: 'power2.out' });
    }

    const dataUrl = captureFrame(this.videoEl, { mirror: state.facingMode === 'user' });
    const pose = POSES[this.currentIndex % POSES.length];
    state.photos.push({ dataUrl, pose: pose.label });

    this._showLastShot(dataUrl);

    this.currentIndex++;
    this._updateDots();
    this._updateLabel();

    if (this.onFrameCaptured) {
      // Brief pause/await hook between frames (used for the thumbnail flash beat)
      await this.onFrameCaptured(this.currentIndex - 1, dataUrl);
    }

    if (this.currentIndex >= TOTAL_FRAMES) {
      this.stopClock();
      if (this.onAllDone) this.onAllDone();
    } else {
      this._updatePoseGuide();
      this.busy = false;
      this.captureBtn.disabled = false;
    }
  }

  _showLastShot(dataUrl) {
    this.lastShotThumb.style.display = 'block';
    this.lastShotThumb.innerHTML = `<img src="${dataUrl}" style="width:100%;height:100%;object-fit:cover;" />`;
    if (window.gsap) {
      gsap.fromTo(this.lastShotThumb, { scale: 0, rotate: -10 }, { scale: 1, rotate: 0, duration: 0.4, ease: 'back.out(1.8)' });
    }
  }

  continueToNextPose() {
    this._updatePoseGuide();
    this.busy = false;
    this.captureBtn.disabled = false;
  }
}
