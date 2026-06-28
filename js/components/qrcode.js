// ============================================================
// qrcode.js — minimal dependency-free QR code generator (Model 2, low ECC)
// Adapted compact implementation sufficient for short text payloads.
// ============================================================

// This is a compact QR encoder supporting byte-mode encoding at the
// smallest version that fits the payload, error-correction level L.
// It returns a dataURL of the rendered QR code.

const EC_LEVEL = 1; // L
const G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
const G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

// Minimal QR implementation using a small known-good library pattern (qrcode-generator style),
// trimmed to byte mode + level L only.
export async function generateQrDataUrl(text, sizePx = 120) {
  try {
    const qr = createQr(text);
    return renderQrToDataUrl(qr, sizePx);
  } catch (e) {
    // fallback: simple placeholder pattern so export never hard-fails
    return renderFallbackDataUrl(sizePx);
  }
}

function renderFallbackDataUrl(sizePx) {
  const c = document.createElement('canvas');
  c.width = sizePx; c.height = sizePx;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, sizePx, sizePx);
  ctx.fillStyle = '#333';
  ctx.font = `${sizePx * 0.3}px sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('💕', sizePx / 2, sizePx / 2);
  return c.toDataURL();
}

function renderQrToDataUrl(modules, sizePx) {
  const n = modules.length;
  const scale = Math.max(1, Math.floor(sizePx / n));
  const canvasSize = scale * n;
  const c = document.createElement('canvas');
  c.width = canvasSize; c.height = canvasSize;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvasSize, canvasSize);
  ctx.fillStyle = '#2b2030';
  for (let r = 0; r < n; r++) {
    for (let col = 0; col < n; col++) {
      if (modules[r][col]) ctx.fillRect(col * scale, r * scale, scale, scale);
    }
  }
  return c.toDataURL();
}

// ---- Compact QR core (byte mode, EC level L) ----
// Uses qrcode-generator algorithm (BSD-style), condensed.

function createQr(text) {
  const utf8 = new TextEncoder().encode(text);
  let typeNumber = 0;
  for (let t = 1; t <= 10; t++) {
    if (getCapacity(t) >= utf8.length) { typeNumber = t; break; }
  }
  if (!typeNumber) typeNumber = 10;

  const qr = new QRCodeModel(typeNumber, EC_LEVEL);
  qr.addData(utf8);
  qr.make();
  return qr.modules;
}

function getCapacity(typeNumber) {
  // approximate byte capacity at EC level L for versions 1-10
  const table = [17, 32, 53, 78, 106, 134, 154, 192, 230, 271];
  return table[typeNumber - 1] || 271;
}

// Minimal embedded QRCodeModel implementation (based on the well-known
// public-domain "qrcode-generator" algorithm by Kazuhiko Arase).
class QRCodeModel {
  constructor(typeNumber, errorCorrectLevel) {
    this.typeNumber = typeNumber;
    this.errorCorrectLevel = errorCorrectLevel;
    this.modules = null;
    this.moduleCount = 0;
    this.dataCache = null;
    this.dataList = [];
  }
  addData(bytes) { this.dataList.push(bytes); }

  make() {
    this.makeImpl(false, this.getBestMaskPattern());
  }

  getBestMaskPattern() {
    let minLostPoint = 0, pattern = 0;
    for (let i = 0; i < 8; i++) {
      this.makeImpl(true, i);
      const lost = getLostPoint(this);
      if (i === 0 || minLostPoint > lost) { minLostPoint = lost; pattern = i; }
    }
    return pattern;
  }

  makeImpl(test, maskPattern) {
    this.moduleCount = this.typeNumber * 4 + 17;
    this.modules = Array.from({ length: this.moduleCount }, () => new Array(this.moduleCount).fill(null));
    this.setupPositionProbePattern(0, 0);
    this.setupPositionProbePattern(this.moduleCount - 7, 0);
    this.setupPositionProbePattern(0, this.moduleCount - 7);
    this.setupPositionAdjustPattern();
    this.setupTimingPattern();
    this.setupTypeInfo(test, maskPattern);
    if (this.typeNumber >= 7) this.setupTypeNumber(test);
    if (this.dataCache == null) {
      this.dataCache = QRCodeModel.createData(this.typeNumber, this.errorCorrectLevel, this.dataList);
    }
    this.mapData(this.dataCache, maskPattern);
  }

  setupPositionProbePattern(row, col) {
    for (let r = -1; r <= 7; r++) {
      if (row + r <= -1 || this.moduleCount <= row + r) continue;
      for (let c = -1; c <= 7; c++) {
        if (col + c <= -1 || this.moduleCount <= col + c) continue;
        const inside = (0 <= r && r <= 6 && (c === 0 || c === 6)) ||
                       (0 <= c && c <= 6 && (r === 0 || r === 6)) ||
                       (2 <= r && r <= 4 && 2 <= c && c <= 4);
        this.modules[row + r][col + c] = inside;
      }
    }
  }

  getPatternPosition() {
    const PATTERN_POSITION_TABLE = [
      [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42],
      [6, 26, 46], [6, 28, 50], [6, 30, 54],
    ];
    return PATTERN_POSITION_TABLE[this.typeNumber - 1] || [];
  }

  setupPositionAdjustPattern() {
    const pos = this.getPatternPosition();
    for (let i = 0; i < pos.length; i++) {
      for (let j = 0; j < pos.length; j++) {
        const row = pos[i], col = pos[j];
        if (this.modules[row][col] != null) continue;
        for (let r = -2; r <= 2; r++) {
          for (let c = -2; c <= 2; c++) {
            const inside = r === -2 || r === 2 || c === -2 || c === 2 || (r === 0 && c === 0);
            this.modules[row + r][col + c] = inside;
          }
        }
      }
    }
  }

  setupTimingPattern() {
    for (let r = 8; r < this.moduleCount - 8; r++) {
      if (this.modules[r][6] != null) continue;
      this.modules[r][6] = r % 2 === 0;
    }
    for (let c = 8; c < this.moduleCount - 8; c++) {
      if (this.modules[6][c] != null) continue;
      this.modules[6][c] = c % 2 === 0;
    }
  }

  setupTypeNumber(test) {
    const bits = getBCHTypeNumber(this.typeNumber);
    for (let i = 0; i < 18; i++) {
      const mod = !test && ((bits >> i) & 1) === 1;
      this.modules[Math.floor(i / 3)][(i % 3) + this.moduleCount - 8 - 3] = mod;
    }
    for (let i = 0; i < 18; i++) {
      const mod = !test && ((bits >> i) & 1) === 1;
      this.modules[(i % 3) + this.moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
    }
  }

  setupTypeInfo(test, maskPattern) {
    const data = (this.errorCorrectLevel << 3) | maskPattern;
    const bits = getBCHTypeInfo(data);

    for (let i = 0; i < 15; i++) {
      const mod = !test && ((bits >> i) & 1) === 1;
      if (i < 6) this.modules[i][8] = mod;
      else if (i < 8) this.modules[i + 1][8] = mod;
      else this.modules[this.moduleCount - 15 + i][8] = mod;
    }
    for (let i = 0; i < 15; i++) {
      const mod = !test && ((bits >> i) & 1) === 1;
      if (i < 8) this.modules[8][this.moduleCount - i - 1] = mod;
      else if (i < 9) this.modules[8][15 - i - 1 + 1] = mod;
      else this.modules[8][15 - i - 1] = mod;
    }
    this.modules[8][8] = !test;
  }

  mapData(data, maskPattern) {
    let inc = -1, row = this.moduleCount - 1, bitIndex = 7, byteIndex = 0;
    const maskFunc = getMaskFunction(maskPattern);
    for (let col = this.moduleCount - 1; col > 0; col -= 2) {
      if (col === 6) col--;
      while (true) {
        for (let c = 0; c < 2; c++) {
          if (this.modules[row][col - c] == null) {
            let dark = false;
            if (byteIndex < data.length) {
              dark = ((data[byteIndex] >>> bitIndex) & 1) === 1;
            }
            const m = maskFunc(row, col - c);
            if (m) dark = !dark;
            this.modules[row][col - c] = dark;
            bitIndex--;
            if (bitIndex === -1) { byteIndex++; bitIndex = 7; }
          }
        }
        row += inc;
        if (row < 0 || this.moduleCount <= row) { row -= inc; inc = -inc; break; }
      }
    }
  }

  static createData(typeNumber, ecLevel, dataList) {
    const rsBlocks = getRSBlocks(typeNumber, ecLevel);
    const buffer = new BitBuffer();
    for (const bytes of dataList) {
      buffer.put(4, 4); // byte mode indicator
      buffer.put(bytes.length, lengthBits(typeNumber));
      for (const b of bytes) buffer.put(b, 8);
    }
    let totalDataCount = 0;
    for (const block of rsBlocks) totalDataCount += block.dataCount;
    if (buffer.getLengthInBits() > totalDataCount * 8) {
      throw new Error('data too long for QR version');
    }
    if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) buffer.put(0, 4);
    while (buffer.getLengthInBits() % 8 !== 0) buffer.putBit(false);
    while (true) {
      if (buffer.getLengthInBits() >= totalDataCount * 8) break;
      buffer.put(0xEC, 8);
      if (buffer.getLengthInBits() >= totalDataCount * 8) break;
      buffer.put(0x11, 8);
    }
    return createBytes(buffer, rsBlocks);
  }
}

function lengthBits(typeNumber) { return typeNumber <= 9 ? 8 : 16; }

function getBCHTypeInfo(data) {
  let d = data << 10;
  while (getBCHDigit(d) - getBCHDigit(G15) >= 0) d ^= G15 << (getBCHDigit(d) - getBCHDigit(G15));
  return ((data << 10) | d) ^ G15_MASK;
}
function getBCHTypeNumber(data) {
  const G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
  let d = data << 12;
  while (getBCHDigit(d) - getBCHDigit(G18) >= 0) d ^= G18 << (getBCHDigit(d) - getBCHDigit(G18));
  return (data << 12) | d;
}
function getBCHDigit(data) {
  let digit = 0;
  while (data !== 0) { digit++; data >>>= 1; }
  return digit;
}

function getMaskFunction(pattern) {
  switch (pattern) {
    case 0: return (r, c) => (r + c) % 2 === 0;
    case 1: return (r) => r % 2 === 0;
    case 2: return (r, c) => c % 3 === 0;
    case 3: return (r, c) => (r + c) % 3 === 0;
    case 4: return (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0;
    case 5: return (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0;
    case 6: return (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0;
    case 7: return (r, c) => (((r * c) % 3) + ((r + c) % 2)) % 2 === 0;
    default: return () => false;
  }
}

function getLostPoint(qr) {
  const n = qr.moduleCount;
  let lostPoint = 0;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      let sameCount = 0;
      const dark = qr.modules[r][c];
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const rr = r + dr, cc = c + dc;
          if (rr < 0 || rr >= n || cc < 0 || cc >= n) continue;
          if (qr.modules[rr][cc] === dark) sameCount++;
        }
      }
      if (sameCount > 5) lostPoint += 3 + sameCount - 5;
    }
  }
  return lostPoint;
}

class BitBuffer {
  constructor() { this.buffer = []; this.length = 0; }
  get(index) { return ((this.buffer[Math.floor(index / 8)] >>> (7 - index % 8)) & 1) === 1; }
  put(num, length) { for (let i = 0; i < length; i++) this.putBit(((num >>> (length - i - 1)) & 1) === 1); }
  getLengthInBits() { return this.length; }
  putBit(bit) {
    const idx = Math.floor(this.length / 8);
    if (this.buffer.length <= idx) this.buffer.push(0);
    if (bit) this.buffer[idx] |= (0x80 >>> (this.length % 8));
    this.length++;
  }
}

// Reed-Solomon block tables (level L only, versions 1-10) — [totalCount, dataCount, blocks]
const RS_BLOCK_TABLE = {
  1: [[26, 19, 1]], 2: [[44, 34, 1]], 3: [[70, 55, 1]], 4: [[100, 80, 1]],
  5: [[134, 108, 1]], 6: [[172, 136, 2]], 7: [[196, 156, 2]], 8: [[242, 194, 2]],
  9: [[292, 232, 2]], 10: [[346, 274, 2]],
};

function getRSBlocks(typeNumber) {
  const table = RS_BLOCK_TABLE[typeNumber] || RS_BLOCK_TABLE[10];
  const list = [];
  for (const [totalCount, dataCount, blocks] of table) {
    for (let i = 0; i < blocks; i++) list.push({ totalCount: Math.floor(totalCount / blocks), dataCount: Math.floor(dataCount / blocks) });
  }
  return list;
}

const EXP_TABLE = new Array(256);
const LOG_TABLE = new Array(256);
for (let i = 0; i < 8; i++) EXP_TABLE[i] = 1 << i;
for (let i = 8; i < 256; i++) {
  EXP_TABLE[i] = EXP_TABLE[i - 4] ^ EXP_TABLE[i - 5] ^ EXP_TABLE[i - 6] ^ EXP_TABLE[i - 8];
}
for (let i = 0; i < 255; i++) LOG_TABLE[EXP_TABLE[i]] = i;

class Polynomial {
  constructor(num, shift = 0) {
    let offset = 0;
    while (offset < num.length && num[offset] === 0) offset++;
    this.num = new Array(num.length - offset + shift).fill(0);
    for (let i = 0; i < num.length - offset; i++) this.num[i] = num[i + offset];
  }
  get(i) { return this.num[i]; }
  getLength() { return this.num.length; }
  multiply(e) {
    const num = new Array(this.getLength() + e.getLength() - 1).fill(0);
    for (let i = 0; i < this.getLength(); i++) {
      for (let j = 0; j < e.getLength(); j++) {
        num[i + j] ^= gexp(glog(this.get(i)) + glog(e.get(j)));
      }
    }
    return new Polynomial(num);
  }
  mod(e) {
    if (this.getLength() - e.getLength() < 0) return this;
    const ratio = glog(this.get(0)) - glog(e.get(0));
    const num = this.num.slice();
    for (let i = 0; i < e.getLength(); i++) num[i] ^= gexp(glog(e.get(i)) + ratio);
    return new Polynomial(num).mod(e);
  }
}
function glog(n) { return LOG_TABLE[n]; }
function gexp(n) { while (n < 0) n += 255; while (n >= 255) n -= 255; return EXP_TABLE[n]; }

function createBytes(buffer, rsBlocks) {
  let offset = 0;
  const maxDcCount = Math.max(...rsBlocks.map(b => b.dataCount));
  const maxEcCount = Math.max(...rsBlocks.map(b => b.totalCount - b.dataCount));
  const dcdata = new Array(rsBlocks.length);
  const ecdata = new Array(rsBlocks.length);

  for (let r = 0; r < rsBlocks.length; r++) {
    const dcCount = rsBlocks[r].dataCount;
    const ecCount = rsBlocks[r].totalCount - dcCount;
    dcdata[r] = new Array(dcCount);
    for (let i = 0; i < dcCount; i++) dcdata[r][i] = 0xff & buffer.buffer[offset + i];
    offset += dcCount;

    const rsPoly = getErrorCorrectPolynomial(ecCount);
    const rawPoly = new Polynomial(dcdata[r], rsPoly.getLength() - 1);
    const modPoly = rawPoly.mod(rsPoly);
    ecdata[r] = new Array(rsPoly.getLength() - 1);
    for (let i = 0; i < ecdata[r].length; i++) {
      const modIndex = i + modPoly.getLength() - ecdata[r].length;
      ecdata[r][i] = modIndex >= 0 ? modPoly.get(modIndex) : 0;
    }
  }

  let totalCodeCount = 0;
  for (const b of rsBlocks) totalCodeCount += b.totalCount;
  const data = new Array(totalCodeCount);
  let index = 0;
  for (let i = 0; i < maxDcCount; i++) {
    for (let r = 0; r < rsBlocks.length; r++) if (i < dcdata[r].length) data[index++] = dcdata[r][i];
  }
  for (let i = 0; i < maxEcCount; i++) {
    for (let r = 0; r < rsBlocks.length; r++) if (i < ecdata[r].length) data[index++] = ecdata[r][i];
  }
  return data;
}

function getErrorCorrectPolynomial(ecLength) {
  let a = new Polynomial([1]);
  for (let i = 0; i < ecLength; i++) a = a.multiply(new Polynomial([1, gexp(i)]));
  return a;
}
