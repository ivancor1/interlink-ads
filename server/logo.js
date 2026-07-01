// Logo → terminal art. Decodes an uploaded logo (PNG) and recreates it as a
// colored Unicode half-block mosaic, plus a dominant brand color. Backend only
// (uses pngjs); the installed client never decodes — it renders the finished
// grid via src/mosaic.js.
//
// Quality notes: terminal mosaics only read well for simple, iconic logos.
// We (1) strip a uniform background and (2) auto-crop to the logo's bounding
// box so the mark fills the frame instead of floating in a colored rectangle.

import fs from 'node:fs';
import { PNG } from 'pngjs';
import { gridToRows } from '../src/mosaic.js';

function decodePng(buffer) {
  const png = PNG.sync.read(buffer);
  return { width: png.width, height: png.height, data: png.data }; // RGBA
}

// Detect a uniform background color from the corners (returns null if the
// corners disagree or are transparent — i.e. the logo already has alpha).
function detectBackground(img) {
  const { width, height, data } = img;
  const corner = (x, y) => {
    const i = (y * width + x) * 4;
    return [data[i], data[i + 1], data[i + 2], data[i + 3]];
  };
  const cs = [corner(0, 0), corner(width - 1, 0), corner(0, height - 1), corner(width - 1, height - 1)].filter((c) => c[3] > 200);
  if (cs.length < 3) return null;
  const avg = [0, 1, 2].map((k) => Math.round(cs.reduce((s, c) => s + c[k], 0) / cs.length));
  const uniform = cs.every((c) => Math.abs(c[0] - avg[0]) + Math.abs(c[1] - avg[1]) + Math.abs(c[2] - avg[2]) < 60);
  return uniform ? avg : null;
}

const BG_TOLERANCE = 70;
function isForeground(data, i, bg) {
  if (data[i + 3] < 40) return false; // transparent
  if (bg) {
    const d = Math.abs(data[i] - bg[0]) + Math.abs(data[i + 1] - bg[1]) + Math.abs(data[i + 2] - bg[2]);
    if (d < BG_TOLERANCE) return false; // background pixel
  }
  return true;
}

// Bounding box of foreground pixels, with a little padding.
function contentBox(img, bg) {
  const { width, height, data } = img;
  let minx = width, miny = height, maxx = -1, maxy = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isForeground(data, (y * width + x) * 4, bg)) {
        if (x < minx) minx = x;
        if (x > maxx) maxx = x;
        if (y < miny) miny = y;
        if (y > maxy) maxy = y;
      }
    }
  }
  if (maxx < 0) return { x0: 0, y0: 0, w: width, h: height }; // nothing found
  const pad = Math.round(Math.max(maxx - minx, maxy - miny) * 0.06);
  minx = Math.max(0, minx - pad);
  miny = Math.max(0, miny - pad);
  maxx = Math.min(width - 1, maxx + pad);
  maxy = Math.min(height - 1, maxy + pad);
  return { x0: minx, y0: miny, w: maxx - minx + 1, h: maxy - miny + 1 };
}

// Area-average downscale of a cropped region to a gw×gh grid (bg -> null).
function toGrid(img, gw, gh, box, bg) {
  const { width, data } = img;
  const grid = [];
  for (let gy = 0; gy < gh; gy++) {
    const row = [];
    for (let gx = 0; gx < gw; gx++) {
      const sx0 = box.x0 + Math.floor((gx / gw) * box.w);
      const sx1 = box.x0 + Math.max(Math.floor((gx / gw) * box.w) + 1, Math.floor(((gx + 1) / gw) * box.w));
      const sy0 = box.y0 + Math.floor((gy / gh) * box.h);
      const sy1 = box.y0 + Math.max(Math.floor((gy / gh) * box.h) + 1, Math.floor(((gy + 1) / gh) * box.h));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let y = sy0; y < sy1; y++) {
        for (let x = sx0; x < sx1; x++) {
          const i = (y * width + x) * 4;
          const al = isForeground(data, i, bg) ? data[i + 3] / 255 : 0;
          r += data[i] * al;
          g += data[i + 1] * al;
          b += data[i + 2] * al;
          a += al;
          n++;
        }
      }
      if (n === 0 || a / n < 0.28) row.push(null);
      else row.push([Math.round(r / a), Math.round(g / a), Math.round(b / a)]);
    }
    grid.push(row);
  }
  return grid;
}

function dominantColor(grid) {
  let r = 0, g = 0, b = 0, n = 0;
  for (const row of grid) {
    for (const px of row) {
      if (!px) continue;
      const mx = Math.max(...px), mn = Math.min(...px);
      if (mx > 235 && mn > 235) continue;
      if (mx < 24) continue;
      r += px[0]; g += px[1]; b += px[2]; n++;
    }
  }
  if (!n) return '#888888';
  const h = (v) => Math.round(v / n).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function convertBuffer(buffer, opts = {}) {
  const rows = Math.max(1, Math.min(opts.rows || 3, 10));
  const gh = rows * 2;
  const img = decodePng(buffer);
  const bg = detectBackground(img);
  const box = contentBox(img, bg);
  const aspect = box.w / box.h || 1;
  let gw = Math.round(gh * aspect);
  gw = Math.max(2, Math.min(gw, opts.maxWidth || 22));
  const grid = toGrid(img, gw, gh, box, bg);
  return { grid, art: gridToRows(grid), color: dominantColor(grid), width: gw, rows };
}

export function convertFile(path, opts) {
  return convertBuffer(fs.readFileSync(path), opts);
}

export function convertDataUrl(dataUrl, opts = {}) {
  const m = /^data:image\/(png);base64,(.+)$/s.exec(dataUrl || '');
  if (!m) throw new Error('Only PNG logos are supported right now');
  return convertBuffer(Buffer.from(m[2], 'base64'), opts);
}
