#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PNG } from 'pngjs';

const OUT = path.join(os.tmpdir(), 'interlink-chafa-lab');
fs.mkdirSync(OUT, { recursive: true });

function rgba(png, x, y, r, g, b, a = 255) {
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
  return savePng('vercel-ish-triangle', (png) => {
    for (let y = 8; y < 58; y++) {
      const half = Math.floor((y - 8) * 0.56);
      for (let x = 32 - half; x <= 32 + half; x++) rgba(png, x, y, 245, 245, 245);
    }
  });
}

function circleS() {
  return savePng('supabase-ish-circle', (png) => {
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const dx = x - 32;
        const dy = y - 32;
        if (dx * dx + dy * dy <= 28 * 28) rgba(png, x, y, 62, 207, 142);
      }
    }
    // carve a chunky S-ish transparent shape
    for (let y = 15; y < 49; y++) {
      for (let x = 19; x < 45; x++) {
        const top = y < 25 && x > 24;
        const mid = y >= 25 && y < 38 && x > 19 && x < 40;
        const bot = y >= 38 && x < 39;
        if (top || mid || bot) rgba(png, x, y, 20, 35, 29);
      }
    }
  });
}

function letterR() {
  return savePng('ramp-ish-r', (png) => {
    for (let y = 6; y < 58; y++) for (let x = 8; x < 56; x++) rgba(png, x, y, 244, 211, 94);
    for (let y = 14; y < 52; y++) for (let x = 17; x < 25; x++) rgba(png, x, y, 20, 20, 20);
    for (let y = 14; y < 22; y++) for (let x = 17; x < 43; x++) rgba(png, x, y, 20, 20, 20);
    for (let y = 28; y < 36; y++) for (let x = 17; x < 42; x++) rgba(png, x, y, 20, 20, 20);
    for (let y = 14; y < 35; y++) for (let x = 39; x < 47; x++) rgba(png, x, y, 20, 20, 20);
    for (let y = 35; y < 52; y++) for (let d = 0; d < 9; d++) rgba(png, 31 + d + Math.floor((y - 35) / 2), y, 20, 20, 20);
  });
}

const logos = [
  ['triangle', triangle()],
  ['circle-s', circleS()],
  ['letter-r', letterR()],
];

const modes = [
  ['block 4x1', ['--symbols=block', '--size=4x1']],
  ['block 6x1', ['--symbols=block', '--size=6x1']],
  ['block 8x1', ['--symbols=block', '--size=8x1']],
  ['vhalf 6x1', ['--symbols=vhalf', '--size=6x1']],
  ['vhalf 8x1', ['--symbols=vhalf', '--size=8x1']],
  ['quad 6x1', ['--symbols=quad', '--size=6x1']],
  ['quad 8x1', ['--symbols=quad', '--size=8x1']],
  ['braille 6x1', ['--symbols=braille', '--size=6x1']],
  ['safe mix 8x1', ['--symbols=block+half+quad+braille-narrow-wide-ambiguous-legacy-sextant', '--size=8x1']],
];

function chafa(file, args) {
  try {
    return execFileSync(
      'chafa',
      [
        file,
        '--format=symbols',
        '--colors=full',
        '--color-space=din99d',
        '--stretch',
        '--dither=none',
        '--animate=off',
        '--fg-only',
        '--polite=on',
        '--optimize=0',
        ...args,
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] },
    )
      .replace(/\x1b\[\?25[lh]/g, '')
      .split('\n')
      .find((line) => line.trim().length) || '(blank)';
  } catch (err) {
    return `(failed: ${String(err?.message || err).split('\n')[0]})`;
  }
}

process.stdout.write('Interlink Chafa one-line logo lab\n');
process.stdout.write('=================================\n\n');
process.stdout.write(`generated PNGs: ${OUT}\n\n`);

for (const [name, file] of logos) {
  process.stdout.write(`${name}\n`);
  for (const [label, args] of modes) {
    process.stdout.write(`  ${label.padEnd(12)} Interlink · ${chafa(file, args)} ${name} — claim credits · sponsored\n`);
  }
  process.stdout.write('\n');
}
