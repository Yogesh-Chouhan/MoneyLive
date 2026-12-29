import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, "ascii");
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function renderMoneyLivePng(size, maskable = false) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const cx = size / 2;
  const cy = size / 2;
  const radius = size * (maskable ? 0.5 : 0.44);
  const innerRingR = size * 0.34;
  const ringThickness = size * 0.04;
  const cornerR = maskable ? 0 : size * 0.22;

  function insideRoundedRect(x, y) {
    if (cornerR === 0) return true;
    const min = cornerR;
    const max = size - cornerR;
    if (x >= min && x <= max) return true;
    if (y >= min && y <= max) return true;
    const dx = x < min ? min - x : x - max;
    const dy = y < min ? min - y : y - max;
    return dx * dx + dy * dy <= cornerR * cornerR;
  }

  // Draw crisp ₹-inspired emblem + teal gradient background
  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const idx = rowStart + 1 + x * 4;
      if (!insideRoundedRect(x, y)) {
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
        raw[idx + 3] = 0;
        continue;
      }

      // Base teal gradient (#0f766e -> #065f46)
      const t = (x + y) / (2 * size);
      let r = Math.round(15 * (1 - t) + 6 * t);
      let g = Math.round(118 * (1 - t) + 95 * t);
      let b = Math.round(110 * (1 - t) + 70 * t);

      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= radius * 0.86) {
        r = 17;
        g = 94;
        b = 89;
      }
      if (Math.abs(dist - innerRingR) <= ringThickness / 2) {
        r = 153;
        g = 246;
        b = 228;
      }

      // Draw crisp white Rupee glyph bars + stem inside center
      const nx = (x - cx) / size;
      const ny = (y - cy) / size;
      const inTopBar = Math.abs(ny + 0.14) <= 0.025 && nx >= -0.14 && nx <= 0.14;
      const inMidBar = Math.abs(ny + 0.04) <= 0.025 && nx >= -0.14 && nx <= 0.14;
      const inTopCurve =
        ny >= -0.14 &&
        ny <= 0.06 &&
        nx >= 0.02 &&
        Math.abs(Math.sqrt(Math.pow(nx - 0.02, 2) + Math.pow(ny + 0.04, 2)) - 0.095) <= 0.024;
      const inCurveMid = Math.abs(ny - 0.055) <= 0.025 && nx >= -0.12 && nx <= 0.04;
      const diagDist = Math.abs((ny - 0.055) - (nx + 0.11) * 0.95);
      const inDiag = ny >= 0.05 && ny <= 0.22 && nx >= -0.12 && nx <= 0.12 && diagDist <= 0.032;

      if (inTopBar || inMidBar || inTopCurve || inCurveMid || inDiag) {
        r = 255;
        g = 255;
        b = 255;
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
      raw[idx + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

const publicDir = path.resolve(process.cwd(), "public");
fs.mkdirSync(publicDir, { recursive: true });
fs.writeFileSync(path.join(publicDir, "icon-192.png"), renderMoneyLivePng(192, false));
fs.writeFileSync(path.join(publicDir, "icon-512.png"), renderMoneyLivePng(512, false));
fs.writeFileSync(path.join(publicDir, "icon-maskable-512.png"), renderMoneyLivePng(512, true));
console.log("Generated PNG PWA icons in public/");
