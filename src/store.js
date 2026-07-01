import fs from 'node:fs';
import crypto from 'node:crypto';
import { HOME, CONFIG_PATH, DEFAULTS } from './paths.js';

export function ensureHome() {
  fs.mkdirSync(HOME, { recursive: true });
}

export function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return fallback;
  }
}

// Atomic write: write to a temp file then rename, so a reader never sees a
// half-written file (the hot path reads cache.json constantly).
export function writeJsonAtomic(file, data) {
  ensureHome();
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2));
  fs.renameSync(tmp, file);
}

export function loadConfig() {
  return { ...DEFAULTS, ...readJson(CONFIG_PATH, {}) };
}

export function saveConfig(cfg) {
  writeJsonAtomic(CONFIG_PATH, cfg);
}

// Anonymous, random per-install id. The only identifier ever sent to the
// backend. Not derived from anything about the user or their machine.
export function ensureInstallId(cfg) {
  if (!cfg.installId) {
    cfg.installId = crypto.randomUUID();
    saveConfig(cfg);
  }
  return cfg.installId;
}
