// Gera os ícones PNG e o áudio quase silencioso: node scripts/make-assets.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const GREEN = [57, 255, 20];

// ---------- PNG ----------
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc32 = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, rgb) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc(size * (size * 3 + 1));
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    rgb.copy(raw, y * (size * 3 + 1) + 1, y * size * 3, (y + 1) * size * 3);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

// trilha sinuosa em coordenadas 0..1
const TRAIL = [[0.22, 0.80], [0.30, 0.62], [0.46, 0.60], [0.52, 0.47], [0.40, 0.36], [0.48, 0.24], [0.66, 0.24], [0.78, 0.20]];
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l2)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
function icon(size) {
  const rgb = Buffer.alloc(size * size * 3);
  const pts = TRAIL.map(([x, y]) => [x * size, y * size]);
  const w = size * 0.045, dotR = size * 0.075, ringR = size * 0.07, ringW = size * 0.03;
  const [sx, sy] = pts[0], [ex, ey] = pts[pts.length - 1];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const px = x + 0.5, py = y + 0.5;
    let d = Infinity;
    for (let i = 1; i < pts.length; i++) d = Math.min(d, segDist(px, py, ...pts[i - 1], ...pts[i]));
    let a = Math.max(0, Math.min(1, w - d + 0.5));
    // ponto final cheio
    a = Math.max(a, Math.max(0, Math.min(1, dotR - Math.hypot(px - ex, py - ey) + 0.5)));
    // anel no início (com miolo preto)
    const rd = Math.abs(Math.hypot(px - sx, py - sy) - ringR);
    const inner = Math.hypot(px - sx, py - sy) < ringR - ringW / 2;
    if (inner) a = 0;
    a = Math.max(a, Math.max(0, Math.min(1, ringW / 2 - rd + 0.5)));
    const o = (y * size + x) * 3;
    rgb[o] = GREEN[0] * a; rgb[o + 1] = GREEN[1] * a; rgb[o + 2] = GREEN[2] * a;
  }
  return png(size, rgb);
}

// ---------- WAV quase silencioso (ruído a cerca de -66 dB) ----------
function quietWav(seconds = 2, rate = 22050) {
  const n = seconds * rate, data = Buffer.alloc(n * 2);
  let seed = 1;
  for (let i = 0; i < n; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    data.writeInt16LE((seed % 33) - 16, i * 2);
  }
  const h = Buffer.alloc(44);
  h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8);
  h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22);
  h.writeUInt32LE(rate, 24); h.writeUInt32LE(rate * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34);
  h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

mkdirSync('icons', { recursive: true });
mkdirSync('assets', { recursive: true });
writeFileSync('icons/icon-180.png', icon(180));
writeFileSync('icons/icon-192.png', icon(192));
writeFileSync('icons/icon-512.png', icon(512));
writeFileSync('assets/quiet.wav', quietWav());
console.log('ok');
