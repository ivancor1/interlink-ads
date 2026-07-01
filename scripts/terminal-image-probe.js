#!/usr/bin/env node
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const mode = process.argv[2] || 'help';
const img = process.argv[3] ? path.resolve(process.argv[3]) : null;

// 8x8 transparent-ish PNG with a simple colored mark. Good enough to verify
// whether the terminal protocol survives Claude Code's statusLine renderer.
const SAMPLE_PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAWUlEQVR4AWMAgQ8fPjD8z8DAwMCABfD/////PzMzM8O/f//+A9JgYmLCuHHjBoYfP35g+PDhA8N/QGJgYGD4//8/AwPDv3//GP7+/QvTQJpApIE0gUgDAAcnH5gT4H+fAAAAAElFTkSuQmCC';

function samplePngPath() {
  const file = path.join(os.tmpdir(), 'interlink-terminal-probe.png');
  fs.writeFileSync(file, Buffer.from(SAMPLE_PNG_BASE64, 'base64'));
  return file;
}

function status(mark) {
  return `Interlink · ${mark} Ramp — spend less time on expenses · sponsored`;
}

function ansi() {
  // Pure Unicode + truecolor. Most likely to survive any TUI/statusLine.
  const coral = '\x1b[38;2;255;138;106m';
  const reset = '\x1b[0m';
  return status(`${coral}◢▲${reset}`);
}

function chafa() {
  const file = img || samplePngPath();
  try {
    const out = execFileSync(
      'chafa',
      [
        file,
        '--format=symbols',
        '--colors=full',
        '--color-space=din99d',
        '--symbols=block+half+quad+braille-narrow-wide-ambiguous-legacy-sextant',
        '--size=8x1',
        '--stretch',
        '--dither=none',
        '--fg-only',
        '--polite=on',
        '--optimize=0',
      ],
      { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
    )
      .split('\n')
      .find((line) => line.trim().length);
    return status(out || ansi());
  } catch {
    return status('\x1b[38;2;255;138;106m◢▲\x1b[0m') + '  (install chafa to test real conversion)';
  }
}

function iterm() {
  const file = img || samplePngPath();
  const data = fs.readFileSync(file).toString('base64');
  // iTerm2 inline image protocol. width=1 keeps it close to one character cell.
  const esc = `\x1b]1337;File=inline=1;width=1;height=1;preserveAspectRatio=1:${data}\x07`;
  return status(esc);
}

function kitty() {
  const file = img || samplePngPath();
  const data = fs.readFileSync(file).toString('base64');
  // Kitty graphics protocol. c=1,r=1 asks for one terminal cell.
  const esc = `\x1b_Gf=100,a=T,c=1,r=1;${data}\x1b\\`;
  return status(esc);
}

function help() {
  const self = fileURLToPath(import.meta.url);
  return [
    'Usage:',
    `  node ${self} ansi [logo.png]`,
    `  node ${self} chafa [logo.png]`,
    `  node ${self} iterm [logo.png]`,
    `  node ${self} kitty [logo.png]`,
    '',
    'Quick shell test:',
    `  node ${self} ansi`,
    `  node ${self} chafa path/to/logo.png`,
    '',
    'Claude statusLine test:',
    `  set command to: "node" "${self}" chafa /absolute/path/to/logo.png`,
  ].join('\n');
}

const out =
  mode === 'ansi'
    ? ansi()
    : mode === 'chafa'
      ? chafa()
      : mode === 'iterm'
        ? iterm()
        : mode === 'kitty'
          ? kitty()
          : help();

process.stdout.write(out + '\n');
