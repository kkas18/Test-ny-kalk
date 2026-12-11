/* ============================================================
   Cifra icon rasterizer — zero dependencies (Node 18+).
   Renders the icon design to crisp supersampled PNGs.
   Run:  node tools/generate-icons.mjs
   ============================================================ */
'use strict';

import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'icons');
mkdirSync(OUT, { recursive: true });

/* ---------- PNG encoding ---------- */
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePNG(w, h, rgba) {
  const sig = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  return Buffer.concat([sig, chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

/* ---------- Drawing helpers (signed distance fields) ---------- */
const clamp01 = (v) => Math.min(1, Math.max(0, v));
const hex = (s) => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const lerp = (a, b, t) => a + (b - a) * t;
const mixC = (c1, c2, t) => [lerp(c1[0], c2[0], t), lerp(c1[1], c2[1], t), lerp(c1[2], c2[2], t)];

function sdRoundRect(px, py, x, y, w, h, r) {
  const cx = x + w / 2, cy = y + h / 2;
  const qx = Math.abs(px - cx) - (w / 2 - r);
  const qy = Math.abs(py - cy) - (h / 2 - r);
  const ax = Math.max(qx, 0), ay = Math.max(qy, 0);
  return Math.min(Math.max(qx, qy), 0) + Math.hypot(ax, ay) - r;
}
function sdRotBar(px, py, cx, cy, w, h, r, deg) {
  const a = deg * Math.PI / 180;
  const dx = px - cx, dy = py - cy;
  const lx = dx * Math.cos(a) + dy * Math.sin(a);
  const ly = -dx * Math.sin(a) + dy * Math.cos(a);
  return sdRoundRect(lx, ly, -w / 2, -h / 2, w, h, r);
}

const C = {
  bgA: hex('#141B2E'), bgB: hex('#0A0F1B'),
  keyA: hex('#1F2842'), keyB: hex('#151C30'),
  accA: hex('#3E7BFF'), accB: hex('#7C5CFF'),
  slot: hex('#0B1120'), glyph: hex('#93A7CC'),
  white: [255, 255, 255], glow: hex('#4E7DFF')
};

function render(size, { maskable = false, rounded = true } = {}) {
  const SS = 3;
  const W = size * SS;
  const u = size / 512;
  const contentScale = maskable ? 0.72 : 1;
  const T = (v) => (256 + (v - 256) * contentScale) * u;   /* design coord -> px */
  const L = (v) => v * contentScale * u;                    /* design length -> px */
  const buf = Buffer.alloc(size * size * 4);

  const shapes = [];
  const rr = (x, y, w, h, r, fill, alpha = 1) =>
    shapes.push({ d: (px, py) => sdRoundRect(px, py, T(x), T(y), L(w), L(h), L(r)), fill, alpha });
  const bar = (cx, cy, w, h, r, deg, fill, alpha = 1) =>
    shapes.push({ d: (px, py) => sdRotBar(px, py, T(cx), T(cy), L(w), L(h), L(r), deg), fill, alpha });

  /* Display slot + readout */
  rr(96, 104, 320, 56, 28, () => C.slot);
  rr(204, 125, 36, 14, 7, (px, py) => mixC(C.accA, C.accB, clamp01((px - T(204)) / L(188))), 0.55);
  rr(252, 125, 140, 14, 7, (px, py) => mixC(C.accA, C.accB, clamp01((px - T(204)) / L(188))));

  /* Keys */
  const keyFill = (px, py) => mixC(C.keyA, C.keyB, clamp01((py - T(200)) / L(216)));
  rr(96, 200, 148, 96, 26, keyFill);
  rr(268, 200, 148, 96, 26, keyFill);
  rr(96, 320, 148, 96, 26, keyFill);

  /* Glyphs */
  bar(170, 248, 36, 8, 4, 0, () => C.glyph);
  bar(170, 248, 8, 36, 4, 0, () => C.glyph);
  bar(342, 248, 36, 8, 4, 0, () => C.glyph);
  bar(170, 368, 36, 8, 4, 45, () => C.glyph);
  bar(170, 368, 36, 8, 4, -45, () => C.glyph);

  /* Equals key */
  const accFill = (px, py) => mixC(C.accA, C.accB, clamp01(((px - T(268)) + (py - T(320))) / (L(148) + L(96))));
  rr(268, 320, 148, 96, 26, accFill);
  bar(342, 358.5, 52, 9, 4.5, 0, () => C.white);
  bar(342, 377.5, 52, 9, 4.5, 0, () => C.white);

  const cornerR = rounded && !maskable ? 116 * u : 0;
  const glowCx = T(342), glowCy = T(368), glowR = L(170);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const px = x + (sx + 0.5) / SS;
          const py = y + (sy + 0.5) / SS;

          /* Background coverage (rounded corners) */
          let cov = 1;
          if (cornerR > 0) cov = clamp01(0.5 - sdRoundRect(px, py, 0, 0, size, size, cornerR));
          if (cov <= 0) { n++; continue; }

          /* Diagonal background gradient */
          const t = clamp01((px + py) / (2 * size));
          let col = mixC(C.bgA, C.bgB, t);

          /* Soft accent halo behind equals key */
          const gd = Math.hypot(px - glowCx, py - glowCy);
          if (gd < glowR) {
            const ga = 0.30 * Math.pow(1 - gd / glowR, 2);
            col = mixC(col, C.glow, ga);
          }

          /* Shapes, painter's order */
          for (const s of shapes) {
            const sc = clamp01(0.5 - s.d(px, py)) * s.alpha;
            if (sc > 0) col = mixC(col, s.fill(px, py), sc);
          }

          r += col[0] * cov; g += col[1] * cov; b += col[2] * cov; a += cov; n++;
        }
      }
      const i = (y * size + x) * 4;
      const alpha = a / n;
      buf[i]     = alpha > 0 ? Math.round(r / a) : 0;
      buf[i + 1] = alpha > 0 ? Math.round(g / a) : 0;
      buf[i + 2] = alpha > 0 ? Math.round(b / a) : 0;
      buf[i + 3] = Math.round(alpha * 255);
    }
  }
  return encodePNG(size, size, buf);
}

/* ---------- Output ---------- */
const jobs = [
  ['icon-192.png',        192, { rounded: true }],
  ['icon-512.png',        512, { rounded: true }],
  ['maskable-192.png',    192, { maskable: true }],
  ['maskable-512.png',    512, { maskable: true }],
  ['apple-touch-icon.png', 180, { rounded: false }],
  ['favicon-32.png',       32, { rounded: true }]
];

for (const [name, size, opts] of jobs) {
  const png = render(size, opts);
  writeFileSync(join(OUT, name), png);
  console.log('Generated icons/' + name + ' (' + size + 'x' + size + ', ' + png.length + ' bytes)');
}
console.log('Done.');