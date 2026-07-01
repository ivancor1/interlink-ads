#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PNG } from 'pngjs';

const ESC = '\x1b[';
const RESET = `${ESC}0m`;
const OUT = path.join(os.tmpdir(), 'interlink-micro-favicon-lab');
fs.mkdirSync(OUT, { recursive: true });

function set(png, x, y, r, g, b, a = 255) {
  if (x < 0 || y < 0 || x >= png.width || y >= png.height) return;
  const i = (y * png.width + x) * 4;
  png.data[i] = r;
  png.data[i + 1] = g;
  png.data[i + 2] = b;
  png.data[i + 3] = a;
}

function savePng(name, draw) {
  const png = new PNG({ width: 64, height: 64 });
  for (let i = 0; i < png.data.length; i += 4) png.data[i + 3] = 0;
  draw(png);
  const file = path.join(OUT, `${name}.png`);
  fs.writeFileSync(file, PNG.sync.write(png));
  return file;
}

function triangle() {
  return savePng('triangle', (png) => {
    for (let y = 8; y < 58; y++) {
      const half = Math.floor((y - 8) * 0.56);
      for (let x = 32 - half; x <= 32 + half; x++) set(png, x, y, 245, 245, 245);
    }
  });
}

function circleS() {
  return savePng('circle-s', (png) => {
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const dx = x - 32;
        const dy = y - 32;
        if (dx * dx + dy * dy <= 28 * 28) set(png, x, y, 62, 207, 142);
      }
    }
    for (let y = 15; y < 49; y++) {
      for (let x = 19; x < 45; x++) {
        const top = y < 25 && x > 24;
        const mid = y >= 25 && y < 38 && x > 19 && x < 40;
        const bot = y >= 38 && x < 39;
        if (top || mid || bot) set(png, x, y, 18, 35, 29);
      }
    }
  });
}

function letterR() {
  return savePng('letter-r', (png) => {
    for (let y = 6; y < 58; y++) for (let x = 8; x < 56; x++) set(png, x, y, 244, 211, 94);
    for (let y = 14; y < 52; y++) for (let x = 17; x < 25; x++) set(png, x, y, 20, 20, 20);
    for (let y = 14; y < 22; y++) for (let x = 17; x < 43; x++) set(png, x, y, 20, 20, 20);
    for (let y = 28; y < 36; y++) for (let x = 17; x < 42; x++) set(png, x, y, 20, 20, 20);
    for (let y = 14; y < 35; y++) for (let x = 39; x < 47; x++) set(png, x, y, 20, 20, 20);
    for (let y = 35; y < 52; y++) for (let d = 0; d < 9; d++) set(png, 31 + d + Math.floor((y - 35) / 2), y, 20, 20, 20);
  });
}

function load(file) {
  return PNG.sync.read(fs.readFileSync(file));
}

function isFg(data, i) {
  return data[i + 3] > 30;
}

function contentBox(img) {
  const { width, height, data } = img;
  let minx = width, miny = height, maxx = -1, maxy = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!isFg(data, (y * width + x) * 4)) continue;
      minx = Math.min(minx, x);
      miny = Math.min(miny, y);
      maxx = Math.max(maxx, x);
      maxy = Math.max(maxy, y);
    }
  }
  if (maxx < 0) return { x0: 0, y0: 0, w: width, h: height };
  return { x0: minx, y0: miny, w: maxx - minx + 1, h: maxy - miny + 1 };
}

function avg(img, box, gx, gy, gw, gh) {
  const { width, data } = img;
  const sx0 = box.x0 + Math.floor((gx / gw) * box.w);
  const sx1 = box.x0 + Math.max(Math.floor((gx / gw) * box.w) + 1, Math.floor(((gx + 1) / gw) * box.w));
  const sy0 = box.y0 + Math.floor((gy / gh) * box.h);
  const sy1 = box.y0 + Math.max(Math.floor((gy / gh) * box.h) + 1, Math.floor(((gy + 1) / gh) * box.h));
  let r = 0, g = 0, b = 0, a = 0, n = 0;
  for (let y = sy0; y < sy1; y++) {
    for (let x = sx0; x < sx1; x++) {
      const i = (y * width + x) * 4;
      const al = data[i + 3] / 255;
      r += data[i] * al;
      g += data[i + 1] * al;
      b += data[i + 2] * al;
      a += al;
      n++;
    }
  }
  if (!n || a / n < 0.08) return null;
  return [Math.round(r / a), Math.round(g / a), Math.round(b / a), a / n];
}

function fg([r, g, b]) {
  return `${ESC}38;2;${r};${g};${b}m`;
}

function bg([r, g, b]) {
  return `${ESC}48;2;${r};${g};${b}m`;
}

function halfBlockMark(file, cells) {
  const img = load(file);
  const box = contentBox(img);
  let out = '';
  for (let x = 0; x < cells; x++) {
    const top = avg(img, box, x, 0, cells, 2);
    const bot = avg(img, box, x, 1, cells, 2);
    if (top && bot) out += `${fg(top)}${bg(bot)}▀${RESET}`;
    else if (top) out += `${fg(top)}▀${RESET}`;
    else if (bot) out += `${fg(bot)}▄${RESET}`;
    else out += ' ';
  }
  return out;
}

function chip(label, color) {
  const [r, g, b] = color;
  const lum = 0.299 * r + 0.587 * g + 0.114 * b;
  const f = lum > 150 ? '30' : '97';
  return `${ESC}48;2;${r};${g};${b};${f};1m ${label} ${RESET}`;
}

const logos = [
  ['triangle', triangle(), 'V', [100, 100, 100]],
  ['circle-s', circleS(), 'S', [62, 207, 142]],
  ['letter-r', letterR(), 'R', [244, 211, 94]],
];

process.stdout.write('Interlink micro favicon lab\n');
process.stdout.write('===========================\n\n');
process.stdout.write('Rule: every mark below is exactly one terminal row.\n\n');

for (const [name, file, letter, color] of logos) {
  process.stdout.write(`${name}\n`);
  for (const cells of [1, 2, 3, 4]) {
    process.stdout.write(`  ${cells} cell image  Interlink · ${halfBlockMark(file, cells)} ${name} — claim credits · sponsored\n`);
  }
  process.stdout.write(`  chip         Interlink · ${chip(letter, color)} ${name} — claim credits · sponsored\n`);
  process.stdout.write(`  dot          Interlink · ${fg(color)}●${RESET} ${name} — claim credits · sponsored\n`);
  process.stdout.write('\n');
}
