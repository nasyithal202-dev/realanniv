# Our Cute Photobooth ❤️

Premium couple photobooth web app — Korean/Japanese photobooth style (Life4Cuts / Photoism inspired), built fully with vanilla HTML/CSS/JS (ES modules) and GSAP. No backend, no build step — everything runs in the browser.

## How to run

Because the app uses ES modules (`<script type="module">`) and camera APIs, it must be served over `http://` or `https://` (not opened directly as a `file://` path — browsers block camera access and module imports on `file://`).

From this folder, run any static server, for example:

```bash
npx serve .
# or
python3 -m http.server 8080
```

Then open the printed `localhost` URL on a device with a camera. Camera access requires a secure context (`https://` or `localhost`).

**In VS Code:** install the "Live Server" extension, right-click `index.html`, choose "Open with Live Server". Make sure `index.html` sits at the same folder level as the `css/` and `js/` folders — if Live Server opens a 404/HTML-mismatch error for the CSS/JS files, the folder structure got nested or split during extraction; re-open the folder that directly contains `index.html`.

## Flow

Landing → Camera Permission → Photo Session (6 frames, each with a rotating pose guide: Love, Peace, Smile, Hug, Kiss, Heart Hands) → Timeline recap → Approval → Cute Editor (stickers, frames, backgrounds, filters, adjustments) → Photostrip generation (with QR code + date/time) → Share/Download → Ending screen.

## Architecture

```
index.html              — all screens as sections inside #app, toggled by showScreen()
css/style.css            — design tokens, glassmorphism, buttons, layout primitives
css/animation.css        — keyframes: floating decor, curtain, countdown, confetti
css/responsive.css       — breakpoints for phone/tablet/desktop, landscape handling
js/main.js                — orchestrator: wires every screen's buttons to the flow
js/components/
  utils.js               — DOM helpers, shared `state` object, formatting, math helpers
  audio.js                — all sound effects + ambient BGM synthesized live via WebAudio
                            (no binary audio assets needed — everything genuinely plays)
  animation.js            — floating emoji decor, confetti/sparkle/heart particle system,
                            curtain transition, magnetic button binding
  camera.js               — getUserMedia, mirror mode, switch camera, frame capture
  countdown.js            — 3-2-1-😊 countdown sequence with elastic pop animation
  photoSession.js         — drives the 6-frame capture loop, pose guide rotation, progress dots
  editor.js                — sticker placement/rotate/resize/duplicate/delete, frame themes,
                            background themes, filters, brightness/contrast/etc. sliders
  photostrip.js            — composites the edited strip + stickers into a high-resolution
                            export canvas and embeds a QR code
  qrcode.js                — dependency-free QR encoder (byte mode, EC level L) — no CDN needed
  share.js                  — download (PNG/JPG/WEBP), clipboard copy, Web Share API
```

## Browser support notes

- Camera requires a secure context (`https://` or `localhost`).
- Web Share API / Clipboard image copy gracefully degrade with a toast message on unsupported browsers (falls back to download).
- `prefers-reduced-motion` is respected — animations collapse to instant for users who request it.

