import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC_TABLE[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function roundedRectContains(px, py, x, y, w, h, r) {
  const cx = Math.min(Math.max(px, x + r), x + w - r);
  const cy = Math.min(Math.max(py, y + r), y + h - r);
  const dx = px - cx;
  const dy = py - cy;
  return dx * dx + dy * dy <= r * r;
}

function renderIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  const s = size / 512;

  const setPixel = (x, y, [r, g, b, a = 255]) => {
    const idx = (y * size + x) * 4;
    buf[idx] = r;
    buf[idx + 1] = g;
    buf[idx + 2] = b;
    buf[idx + 3] = a;
  };

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5) / s;
      const py = (y + 0.5) / s;

      // Базовый тёмный фон #09090B
      let color = [9, 9, 11, 255];

      // Тонкая рамка #24242A
      const outer = roundedRectContains(px, py, 16, 16, 480, 480, 100);
      const inner = roundedRectContains(px, py, 24, 24, 464, 464, 92);
      if (outer && !inner) {
        color = [36, 36, 42, 255];
      }

      // Гриф
      if (roundedRectContains(px, py, 128, 242, 256, 28, 8)) {
        color = [244, 244, 245, 255];
      }
      // Внутренние блины
      if (
        roundedRectContains(px, py, 150, 164, 40, 184, 10) ||
        roundedRectContains(px, py, 322, 164, 40, 184, 10)
      ) {
        color = [244, 244, 245, 255];
      }
      // Внешние красные блины #EF4444
      if (
        roundedRectContains(px, py, 102, 196, 32, 120, 8) ||
        roundedRectContains(px, py, 378, 196, 32, 120, 8)
      ) {
        color = [239, 68, 68, 255];
      }
      // Полоска статуса снизу
      if (roundedRectContains(px, py, 188, 378, 136, 14, 7)) {
        color = [36, 36, 42, 255];
      }
      if (roundedRectContains(px, py, 188, 378, 84, 14, 7)) {
        color = [220, 38, 38, 255];
      }

      setPixel(x, y, color);
    }
  }

  return encodePng(size, size, buf);
}

const publicDir = path.resolve(process.cwd(), 'public');
fs.mkdirSync(publicDir, { recursive: true });

for (const [filename, size] of [
  ['icon-192.png', 192],
  ['icon-512.png', 512],
  ['apple-touch-icon.png', 180],
]) {
  fs.writeFileSync(path.join(publicDir, filename), renderIcon(size));
  console.log(`[icons] Создан public/${filename} (${size}x${size})`);
}
