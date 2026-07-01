#!/usr/bin/env node
const ESC = '\x1b[';
const RESET = `${ESC}0m`;

function c(rgb, s) {
  return `${ESC}38;2;${rgb.join(';')}m${s}${RESET}`;
}

// These are common Font Awesome / Devicons codepoints available in Nerd Fonts.
// If the active terminal font is not a Nerd Font, some will render as empty
// boxes. That failure mode is the point of this lab.
const rows = [
  ['GitHub', String.fromCodePoint(0xf09b), [245, 245, 245], 'sponsor your open-source workflow'],
  ['GitLab', String.fromCodePoint(0xf296), [252, 109, 38], 'CI minutes for AI builders'],
  ['Docker', String.fromCodePoint(0xf395), [36, 150, 237], 'container credits for prototypes'],
  ['AWS', String.fromCodePoint(0xf375), [255, 153, 0], 'cloud credits for startups'],
  ['npm', String.fromCodePoint(0xf3d4), [203, 56, 55], 'private packages for teams'],
  ['Node', String.fromCodePoint(0xe718), [104, 160, 99], 'ship JavaScript backends faster'],
  ['React', String.fromCodePoint(0xe7ba), [97, 218, 251], 'frontend starter credits'],
  ['Python', String.fromCodePoint(0xe73c), [255, 212, 59], 'AI scripts and automation'],
];

process.stdout.write('Interlink brand glyph lab\n');
process.stdout.write('=========================\n\n');
process.stdout.write('If these show as boxes, the terminal/font does not support the glyph.\n\n');

for (const [name, icon, color, copy] of rows) {
  process.stdout.write(`Interlink · ${c(color, icon)} ${name} — ${copy} · sponsored\n`);
}

process.stdout.write('\nNo-icon fallback:\n');
for (const [name, , , copy] of rows.slice(0, 4)) {
  process.stdout.write(`Interlink · ${name} — ${copy} · sponsored\n`);
}
