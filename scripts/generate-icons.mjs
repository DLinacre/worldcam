#!/usr/bin/env node
/**
 * Generates crisp PNG & SVG PWA icons for WorldCam using pure Node.js (zlib + CRC32).
 * Produces:
 *  - public/icons/favicon.svg
 *  - public/icons/icon-192.png
 *  - public/icons/icon-512.png
 *  - public/icons/icon-maskable-512.png
 *  - public/icons/apple-touch-icon.png
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const outDir = path.resolve(process.cwd(), 'public/icons');
fs.mkdirSync(outDir, { recursive: true });

const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" fill="none">
  <defs>
    <radialGradient id="bg" cx="50%" cy="35%" r="70%">
      <stop offset="0%" stop-color="#0f172a"/>
      <stop offset="100%" stop-color="#030712"/>
    </radialGradient>
    <linearGradient id="ring" x1="64" y1="64" x2="448" y2="448" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#38bdf8"/>
      <stop offset="50%" stop-color="#22d3ee"/>
      <stop offset="100%" stop-color="#10b981"/>
    </linearGradient>
  </defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/>
  <circle cx="256" cy="256" r="168" stroke="url(#ring)" stroke-width="20"/>
  <ellipse cx="256" cy="256" rx="92" ry="168" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="12"/>
  <line x1="88" y1="256" x2="424" y2="256" stroke="#38bdf8" stroke-opacity="0.55" stroke-width="12"/>
  <path d="M118 182 Q256 214 394 182" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="10" fill="none"/>
  <path d="M118 330 Q256 298 394 330" stroke="#38bdf8" stroke-opacity="0.45" stroke-width="10" fill="none"/>
  <circle cx="332" cy="184" r="32" fill="#030712"/>
  <circle cx="332" cy="184" r="22" fill="#10b981"/>
  <circle cx="332" cy="184" r="9" fill="#ecfdf5"/>
</svg>
`;

fs.writeFileSync(path.join(outDir, 'favicon.svg'), svgContent, 'utf8');

// Pure-Node PNG encoder with anti-aliased procedural rendering of the WorldCam globe + live beacon
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function renderIconPng(size, { maskable = false } = {}) {
  const stride = size * 4 + 1;
  const raw = Buffer.alloc(stride * size);
  const cx = size / 2;
  const cy = size / 2;
  const scale = maskable ? 0.78 : 0.92;
  const globeR = size * 0.33 * scale;
  const ringW = Math.max(2, size * 0.038 * scale);
  const gridW = Math.max(1.5, size * 0.02 * scale);

  const beaconX = cx + globeR * 0.46;
  const beaconY = cy - globeR * 0.44;
  const beaconOuter = globeR * 0.21;
  const beaconInner = globeR * 0.14;
  const beaconDot = globeR * 0.055;
  const cornerRadius = maskable ? 0 : size * 0.21;

  function roundedRectDist(px, py) {
    if (maskable) return -100;
    const dx = Math.max(Math.abs(px - cx) - (size / 2 - cornerRadius), 0);
    const dy = Math.max(Math.abs(py - cy) - (size / 2 - cornerRadius), 0);
    return Math.hypot(dx, dy) - cornerRadius;
  }

  function blend(base, over, alpha) {
    const a = Math.max(0, Math.min(1, alpha));
    return [
      base[0] * (1 - a) + over[0] * a,
      base[1] * (1 - a) + over[1] * a,
      base[2] * (1 - a) + over[2] * a,
    ];
  }

  for (let y = 0; y < size; y++) {
    const rowOffset = y * stride;
    raw[rowOffset] = 0; // filter None
    for (let x = 0; x < size; x++) {
      const px = x + 0.5;
      const py = y + 0.5;

      const boxDist = roundedRectDist(px, py);
      if (boxDist > 1.0) {
        const idx = rowOffset + 1 + x * 4;
        raw[idx] = 0;
        raw[idx + 1] = 0;
        raw[idx + 2] = 0;
        raw[idx + 3] = 0;
        continue;
      }
      const boxAlpha = maskable ? 1 : Math.max(0, Math.min(1, 0.5 - boxDist));

      // Radial dark space gradient
      const bgDist = Math.hypot(px - cx, py - cy * 0.72) / (size * 0.8);
      const tBg = Math.min(1, bgDist);
      let rgb = blend([17, 29, 56], [4, 8, 18], tBg);

      // Subtle atmospheric glow around globe
      const distCenter = Math.hypot(px - cx, py - cy);
      const glow = Math.max(0, 1 - Math.abs(distCenter - globeR) / (globeR * 0.35));
      rgb = blend(rgb, [24, 98, 148], glow * 0.28);

      // Inside globe ocean tint
      if (distCenter < globeR) {
        const innerT = distCenter / globeR;
        rgb = blend(rgb, [14, 42, 74], (1 - innerT * 0.5) * 0.65);

        // Equator
        const eqDist = Math.abs(py - cy);
        if (eqDist < gridW * 1.2) {
          rgb = blend(rgb, [56, 189, 248], (1 - eqDist / (gridW * 1.2)) * 0.65);
        }

        // Prime meridian ellipse
        const rx = globeR * 0.54;
        const ry = globeR;
        const nx = (px - cx) / rx;
        const ny = (py - cy) / ry;
        const ellVal = Math.hypot(nx, ny);
        const ellDist = Math.abs(ellVal - 1) * rx;
        if (ellDist < gridW * 1.2) {
          rgb = blend(rgb, [56, 189, 248], (1 - ellDist / (gridW * 1.2)) * 0.65);
        }

        // Parallels
        for (const sign of [-1, 1]) {
          const curveY = cy + sign * globeR * 0.46 - sign * Math.pow((px - cx) / globeR, 2) * globeR * 0.14;
          const pDist = Math.abs(py - curveY);
          if (pDist < gridW) {
            rgb = blend(rgb, [34, 211, 238], (1 - pDist / gridW) * 0.5);
          }
        }
      }

      // Main outer globe ring
      const ringDist = Math.abs(distCenter - globeR);
      if (ringDist < ringW / 2 + 1.2) {
        const aRing = Math.max(0, Math.min(1, ringW / 2 + 0.5 - ringDist));
        const gradT = Math.max(0, Math.min(1, ((px - (cx - globeR)) + (py - (cy - globeR))) / (globeR * 4)));
        const ringColor = blend([56, 189, 248], [16, 185, 129], gradT);
        rgb = blend(rgb, ringColor, aRing);
      }

      // Live emerald camera beacon
      const bDist = Math.hypot(px - beaconX, py - beaconY);
      if (bDist < beaconOuter + 1.2) {
        const aOut = Math.max(0, Math.min(1, beaconOuter + 0.5 - bDist));
        rgb = blend(rgb, [4, 8, 18], aOut);
      }
      if (bDist < beaconInner + 1.2) {
        const aIn = Math.max(0, Math.min(1, beaconInner + 0.5 - bDist));
        rgb = blend(rgb, [16, 185, 129], aIn);
      }
      if (bDist < beaconDot + 1.0) {
        const aDot = Math.max(0, Math.min(1, beaconDot + 0.5 - bDist));
        rgb = blend(rgb, [236, 253, 245], aDot);
      }

      const idx = rowOffset + 1 + x * 4;
      raw[idx] = Math.round(rgb[0]);
      raw[idx + 1] = Math.round(rgb[1]);
      raw[idx + 2] = Math.round(rgb[2]);
      raw[idx + 3] = Math.round(boxAlpha * 255);
    }
  }

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const idatData = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', idatData),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

fs.writeFileSync(path.join(outDir, 'icon-192.png'), renderIconPng(192));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), renderIconPng(512));
fs.writeFileSync(path.join(outDir, 'icon-maskable-512.png'), renderIconPng(512, { maskable: true }));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderIconPng(180, { maskable: true }));

console.log('Generated PWA icons in public/icons/:', fs.readdirSync(outDir));
