/**
 * Bağımlılıksız QR kod üretici (byte modu, ECC seviyesi M, versiyon 1-7).
 *
 * `qrcode` npm paketi kurulumu onaylanamadığı için QR algoritması
 * (ISO/IEC 18004) Node ile sıfırdan uygulanmıştır. Kapsam bilinçli olarak
 * daraltılmıştır: 2FA otpauth URL'leri (≤122 bayt, ECC-M v7) bu aralığa
 * rahat sığar. Uzun girdi hata fırlatır — çağıran fallback (manuel secret)
 * gösterir.
 *
 * Doğrulama: `tests/unit/modules/auth/QrCode.test.js`
 *  - Reed-Solomon değişmezsi: (data||ec) mod g == 0 (tarayıcıların da
 *    beklediği matematiksel özellik)
 *  - finder/timing/dark-module yapısal sabitleri
 *  - versiyon kapasite eşikleri
 */

// ── Versiyon tabloları (ECC seviyesi M) ────────────────────────────────────
// Toplam codeword sağlamaları: data*blocks + ec*blocks = TOTAL:
//   v1: 16*1+10*1=26 ✓  v2: 28+16=44 ✓  v3: 44+26=70 ✓  v4: 32*2+18*2=100 ✓
//   v5: 43*2+24*2=134 ✓ v6: 27*4+16*4=172 ✓ v7: 31*4+18*4=196 ✓
const VERSIONS = {
  1: { ec: 10, data: 16, blocks: 1, align: [] },
  2: { ec: 16, data: 28, blocks: 1, align: [6, 18] },
  3: { ec: 26, data: 44, blocks: 1, align: [6, 22] },
  4: { ec: 18, data: 32, blocks: 2, align: [6, 26] },
  5: { ec: 24, data: 43, blocks: 2, align: [6, 30] },
  6: { ec: 16, data: 27, blocks: 4, align: [6, 34] },
  7: { ec: 18, data: 31, blocks: 4, align: [6, 22, 38] },
};

// Byte modu kapasitesi: data codeword sayısı − 2 (mod+uzunluk baytları)
export const byteCapacity = (version) => {
  const spec = VERSIONS[version];
  return spec.data * spec.blocks - 2;
};

// Rotasyondan sonra artık bitler (v2-6: 7 bit)
const REMAINDER_BITS = { 1: 0, 2: 7, 3: 7, 4: 7, 5: 7, 6: 7, 7: 0 };

// ── GF(256) aritmetiği (primitive polinom 0x11D, α = 2) ───────────────────
const EXP = new Uint8Array(512);
const LOG = new Uint8Array(256);
export { EXP as GF_EXP, LOG as GF_LOG };
(() => {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
})();

const gfMul = (a, b) =>
  a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]];

/** RS üreteç polinomu: g(x) = Π_{i=0..deg-1} (x + α^i) — düşükten yükseğe. */
export const rsGeneratorPoly = (deg) => {
  let poly = [1];
  for (let i = 0; i < deg; i++) {
    const shifted = [0, ...poly];
    const alpha = EXP[i % 255];
    const scaled = poly.map((c) => gfMul(c, alpha));
    poly = shifted.map((c, idx) => c ^ (scaled[idx] ?? 0));
  }
  return poly; // uzunluk deg+1, polinom düşükten yükseğe
};

/** Veri + üreteç → kalan (EC codeword'leri). QR verisi yüksek dereceden başlar. */
export const rsEncode = (data, deg) => {
  const gen = rsGeneratorPoly(deg); // gen[0] sabit terim, gen[deg] baş katsayı
  const rem = new Array(deg).fill(0);
  for (const byte of data) {
    const factor = byte ^ rem[0];
    rem.shift();
    rem.push(0);
    if (factor !== 0) {
      for (let i = 0; i < deg; i++) {
        // x^(deg-i) terimlerinin katsayıları: gen[deg - i]
        rem[i] ^= gfMul(gen[deg - i], factor);
      }
    }
  }
  return rem;
};

// ── Matris üretimi ─────────────────────────────────────────────────────────
class QrMatrix {
  constructor(size) {
    this.size = size;
    this.modules = Array.from({ length: size }, () =>
      Array.from({ length: size }, () => ({ dark: false, fn: false }))
    );
  }

  setFunction(x, y, dark) {
    if (x < 0 || y < 0 || x >= this.size || y >= this.size) return;
    this.modules[y][x] = { dark, fn: true };
  }

  isFunction(x, y) {
    return this.modules[y][x].fn;
  }

  setModule(x, y, dark) {
    this.modules[y][x].dark = dark;
  }

  clone() {
    const copy = new QrMatrix(this.size);
    for (let y = 0; y < this.size; y++) {
      for (let x = 0; x < this.size; x++) {
        copy.modules[y][x] = { ...this.modules[y][x] };
      }
    }
    return copy;
  }
}

const drawFinder = (m, x, y) => {
  for (let dy = -4; dy <= 4; dy++) {
    for (let dx = -4; dx <= 4; dx++) {
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      m.setFunction(x + dx, y + dy, dist !== 2 && dist !== 4);
    }
  }
};

const drawAlignment = (m, x, y) => {
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const dist = Math.max(Math.abs(dx), Math.abs(dy));
      m.setFunction(x + dx, y + dy, dist !== 1);
    }
  }
};

const getBit = (value, index) => ((value >>> index) & 1) !== 0;

/** Format bilgisi (15 bit BCH) — ECC-M = 0b00. */
const drawFormatBits = (m, mask) => {
  const data = (0b00 << 3) | mask; // ECC seviyesi M
  let rem = data;
  for (let i = 0; i < 10; i++) {
    rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  }
  const bits = ((data << 10) | rem) ^ 0x5412;
  const { size } = m;

  for (let i = 0; i <= 5; i++) m.setFunction(8, i, getBit(bits, i));
  m.setFunction(8, 7, getBit(bits, 6));
  m.setFunction(8, 8, getBit(bits, 7));
  m.setFunction(7, 8, getBit(bits, 8));
  for (let i = 9; i < 15; i++) m.setFunction(14 - i, 8, getBit(bits, i));

  for (let i = 0; i < 8; i++) m.setFunction(size - 1 - i, 8, getBit(bits, i));
  for (let i = 8; i < 15; i++) m.setFunction(8, size - 15 + i, getBit(bits, i));

  m.setFunction(8, size - 8, true); // karanlık modül (4v+9, 8)
};

const drawVersionInfo = (m, version) => {
  let rem = version;
  for (let i = 0; i < 12; i++) {
    rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  }
  const bits = (version << 12) | rem;
  const { size } = m;

  for (let i = 0; i < 18; i++) {
    const bit = getBit(bits, i);
    const a = size - 11 + (i % 3);
    const b = Math.floor(i / 3);
    m.setFunction(a, b, bit);
    m.setFunction(b, a, bit);
  }
};

const MASKS = [
  (x, y) => (x + y) % 2 === 0,
  (_x, y) => y % 2 === 0,
  (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

const applyMask = (m, maskIndex) => {
  const fn = MASKS[maskIndex];
  for (let y = 0; y < m.size; y++) {
    for (let x = 0; x < m.size; x++) {
      if (!m.isFunction(x, y) && fn(x, y)) {
        m.setModule(x, y, !m.modules[y][x].dark);
      }
    }
  }
};

const penaltyScore = (m) => {
  const { size, modules } = m;
  let penalty = 0;

  // Kural 1: satır/sütunda 5+ aynı renk koşuları
  const scanRuns = (get) => {
    let run = 1;
    let prev = get(0);
    for (let i = 1; i < size; i++) {
      const current = get(i);
      if (current === prev) {
        run += 1;
        if (run === 5) penalty += 3;
        else if (run > 5) penalty += 1;
      } else {
        run = 1;
        prev = current;
      }
    }
  };
  for (let y = 0; y < size; y++) {
    scanRuns((i) => modules[y][i].dark);
    scanRuns((i) => modules[i][y].dark);
  }

  // Kural 2: aynı renkli 2×2 bloklar
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const color = modules[y][x].dark;
      if (
        modules[y][x + 1].dark === color &&
        modules[y + 1][x].dark === color &&
        modules[y + 1][x + 1].dark === color
      ) {
        penalty += 3;
      }
    }
  }

  // Kural 3: finder-benzeri desenler (1:1:3:1:1 + kenarda 4 açık)
  const FINDER = [true, false, true, true, true, false, true, false, false, false, false];
  const FINDER_MIRROR = [...FINDER].reverse();
  const scanPatterns = (get) => {
    for (let i = 0; i + 11 <= size; i++) {
      let matchA = true;
      let matchB = true;
      for (let j = 0; j < 11; j++) {
        const cell = get(i + j);
        if (cell !== FINDER[j]) matchA = false;
        if (cell !== FINDER_MIRROR[j]) matchB = false;
      }
      if (matchA) penalty += 40;
      if (matchB) penalty += 40;
    }
  };
  for (let y = 0; y < size; y++) {
    scanPatterns((i) => modules[y][i].dark);
    scanPatterns((i) => modules[i][y].dark);
  }

  // Kural 4: karanlık/açık oran sapması
  let dark = 0;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (modules[y][x].dark) dark += 1;
    }
  }
  const total = size * size;
  const k = Math.ceil(Math.abs(dark * 20 - total * 10) / total) - 1;
  penalty += k * 10;

  return penalty;
};

/** Veri bitlerini zigzag sütun çiftleriyle yerleştir (col 6 atlanır). */
const drawCodewords = (m, codewords) => {
  const { size } = m;
  let index = 0;

  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;

    for (let vert = 0; vert < size; vert++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const upward = ((right + 1) & 2) === 0;
        const y = upward ? size - 1 - vert : vert;

        if (!m.isFunction(x, y) && index < codewords.length * 8) {
          m.setModule(x, y, getBit(codewords[index >>> 3], 7 - (index & 7)));
          index += 1;
        }
      }
    }
  }
};

/** Metni QR matrisine kodla. Hata: kapasite aşımı (v7/M üzerinde). */
export const encodeQrMatrix = (text) => {
  const bytes = Buffer.from(String(text), "utf8");

  let version = null;
  for (let v = 1; v <= 7; v++) {
    if (bytes.length <= byteCapacity(v)) {
      version = v;
      break;
    }
  }
  if (!version) {
    throw new Error(`QR kapasite aşımı: ${bytes.length} bayt (azami 122, ECC-M v7)`);
  }

  const spec = VERSIONS[version];
  const size = 17 + 4 * version;
  const totalData = spec.data * spec.blocks;

  // Bit akışı: mod (0100) + uzunluk (8 bit) + veri + terminator + pad
  const bits = [];
  const pushBits = (value, count) => {
    for (let i = count - 1; i >= 0; i--) bits.push((value >>> i) & 1);
  };
  pushBits(0b0100, 4);
  pushBits(bytes.length, 8);
  for (const byte of bytes) pushBits(byte, 8);

  const capacityBits = totalData * 8;
  const terminator = Math.min(4, capacityBits - bits.length);
  pushBits(0, terminator);
  while (bits.length % 8 !== 0) bits.push(0);

  const dataCodewords = [];
  for (let i = 0; i < bits.length; i += 8) {
    dataCodewords.push(
      bits.slice(i, i + 8).reduce((acc, bit) => (acc << 1) | bit, 0)
    );
  }
  let pad = 0xec;
  while (dataCodewords.length < totalData) {
    dataCodewords.push(pad);
    pad = pad === 0xec ? 0x11 : 0xec;
  }

  // Bloklara böl + her blok için EC hesapla + interleave
  const blocks = [];
  for (let b = 0; b < spec.blocks; b++) {
    blocks.push(dataCodewords.slice(b * spec.data, (b + 1) * spec.data));
  }
  const ecBlocks = blocks.map((block) => rsEncode(block, spec.ec));

  const codewords = [];
  for (let i = 0; i < spec.data; i++) {
    for (const block of blocks) codewords.push(block[i]);
  }
  for (let i = 0; i < spec.ec; i++) {
    for (const block of ecBlocks) codewords.push(block[i]);
  }

  // Fonksiyon desenleri
  const m = new QrMatrix(size);
  for (let i = 8; i < size - 8; i++) {
    m.setFunction(i, 6, i % 2 === 0);
    m.setFunction(6, i, i % 2 === 0);
  }
  drawFinder(m, 3, 3);
  drawFinder(m, size - 4, 3);
  drawFinder(m, 3, size - 4);

  const align = spec.align;
  if (align.length >= 2) {
    const last = align[align.length - 1];
    for (const cy of align) {
      for (const cx of align) {
        const isCorner =
          (cx === 6 && cy === 6) || (cx === 6 && cy === last) || (cx === last && cy === 6);
        if (!isCorner) drawAlignment(m, cx, cy);
      }
    }
  }

  drawFormatBits(m, 0); // placeholder — mask seçiminden sonra gerçeği yazılır
  if (version >= 7) drawVersionInfo(m, version);

  drawCodewords(m, codewords);

  // En düşük cezalı maskeyi seç
  let best = null;
  let bestPenalty = Infinity;
  let bestMask = 0;
  for (let mask = 0; mask < 8; mask++) {
    const candidate = m.clone();
    applyMask(candidate, mask);
    const score = penaltyScore(candidate);
    if (score < bestPenalty) {
      bestPenalty = score;
      best = candidate;
      bestMask = mask;
    }
  }
  drawFormatBits(best, bestMask);

  return best;
};

/** QR matrisini SVG data URL'ine çevir (4 modül sessiz bölge ile). */
export const qrSvgDataUrl = (text) => {
  const matrix = encodeQrMatrix(text);
  const size = matrix.size;
  const quiet = 4;
  const total = size + quiet * 2;

  let rects = "";
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      if (matrix.modules[y][x].dark) {
        rects += `<rect x="${x + quiet}" y="${y + quiet}" width="1" height="1"/>`;
      }
    }
  }

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" ` +
    `viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">` +
    `<rect width="${total}" height="${total}" fill="#ffffff"/>` +
    `<g fill="#000000">${rects}</g>` +
    `</svg>`;

  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
};

export default { encodeQrMatrix, qrSvgDataUrl, rsEncode, rsGeneratorPoly, byteCapacity };
