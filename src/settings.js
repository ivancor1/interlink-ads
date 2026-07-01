import fs from 'node:fs';
import path from 'node:path';
import { CLAUDE_SETTINGS } from './paths.js';

export function settingsExist() {
  return fs.existsSync(CLAUDE_SETTINGS);
}

export function readClaudeSettings() {
  try {
    const raw = fs.readFileSync(CLAUDE_SETTINGS, 'utf8').replace(/^﻿/, '');
    return JSON.parse(raw);
  } catch (err) {
    if (err.code === 'ENOENT') return {};
    throw new Error(
      `Could not parse Claude settings at ${CLAUDE_SETTINGS}: ${err.message}`,
    );
  }
}

export function writeClaudeSettings(obj) {
  fs.mkdirSync(path.dirname(CLAUDE_SETTINGS), { recursive: true });
  fs.writeFileSync(CLAUDE_SETTINGS, JSON.stringify(obj, null, 2) + '\n');
}
