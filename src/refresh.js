#!/usr/bin/env node
// Background content fetch. Runs detached from the status line. On success it
// writes a fresh cache; on any failure it keeps the last-good content and only
// records the attempt time (for backoff). This is what makes the product
// remotely updateable without reinstalling, and gracefully offline.

import fs from 'node:fs';
import { pathToFileURL } from 'node:url';
import {
  ensureHome,
  loadConfig,
  saveConfig,
  ensureInstallId,
  readJson,
  writeJsonAtomic,
} from './store.js';
import { syncTipsToSettings } from './tips.js';
import { CACHE_PATH, REFRESH_LOCK } from './paths.js';

const FETCH_TIMEOUT_MS = 2500;

async function fetchSponsors(cfg, installId) {
  if (typeof fetch !== 'function') {
    throw new Error('global fetch unavailable (need Node >= 18)');
  }
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const url = new URL(cfg.endpoint);
    url.searchParams.set('v', '0.1.0');
    const res = await fetch(url, {
      method: 'GET',
      headers: {
        accept: 'application/json',
        // The only thing we send: an anonymous install id + client version.
        'x-interlink-install': installId,
        'x-interlink-client': 'interlink-ads/0.1.0',
      },
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

function normalize(payload) {
  const list = Array.isArray(payload?.sponsors)
    ? payload.sponsors
    : Array.isArray(payload)
      ? payload
      : [];
  return list
    .filter((s) => s && (s.name || s.tagline))
    .map((s) => ({
      id: String(s.id ?? s.name),
      name: String(s.name || '').slice(0, 60),
      tagline: String(s.tagline || '').slice(0, 120),
      // Optional authored tip-line copy (preferred over a templated fallback).
      ...(s.tip ? { tip: String(s.tip).slice(0, 120) } : {}),
      // Optional brand mark: a single glyph + its brand color, plus an
      // opt-in Nerd Font logo glyph for users who have a Nerd Font.
      ...(s.icon ? { icon: String(s.icon).slice(0, 4) } : {}),
      ...(s.nerdIcon ? { nerdIcon: String(s.nerdIcon).slice(0, 4) } : {}),
      ...(s.monogram ? { monogram: String(s.monogram).slice(0, 3) } : {}),
      ...(s.iconColor ? { iconColor: String(s.iconColor).slice(0, 16) } : {}),
      ...(s.deal ? { deal: String(s.deal).slice(0, 80) } : {}),
      // Pre-rendered logo pixel grid (capped defensively); client turns it into
      // a mosaic via mosaic.js when logoArt is on.
      ...(Array.isArray(s.grid)
        ? { grid: s.grid.slice(0, 16).map((r) => (Array.isArray(r) ? r.slice(0, 40) : [])) }
        : {}),
      ...(s.url ? { url: String(s.url) } : {}),
    }));
}

function cleanupLock() {
  try {
    fs.unlinkSync(REFRESH_LOCK);
  } catch {}
}

export async function refreshOnce() {
  ensureHome();
  const cfg = loadConfig();
  if (!cfg.enabled) {
    cleanupLock();
    return { ok: false, reason: 'disabled' };
  }
  const installId = ensureInstallId(cfg);
  const existing = readJson(CACHE_PATH, {}) || {};
  try {
    const payload = await fetchSponsors(cfg, installId);
    const sponsors = normalize(payload);
    if (sponsors.length === 0) throw new Error('no sponsors in payload');
    writeJsonAtomic(CACHE_PATH, {
      fetchedAt: Date.now(),
      lastTry: Date.now(),
      ttlMs: Number(payload.ttlMs) || cfg.ttlMs,
      rotationMs: Number(payload.rotationMs) || cfg.rotationMs,
      sponsors,
    });

    // The Tip surface is static in settings.json, so push fresh copy there
    // when we manage it. statusLine updates live and needs nothing here.
    if (cfg.tipsInstalled) {
      const r = syncTipsToSettings(sponsors, cfg.tipsExcludeDefault);
      if (r.changed && r.override) {
        cfg.installedSpinnerTips = r.override; // keep uninstall exact-match valid
        saveConfig(cfg);
      }
    }
    return { ok: true, count: sponsors.length };
  } catch (err) {
    // Graceful degrade: keep last-good content, just record the attempt.
    writeJsonAtomic(CACHE_PATH, {
      ...existing,
      lastTry: Date.now(),
      lastError: String(err?.message || err),
    });
    return { ok: false, reason: String(err?.message || err) };
  } finally {
    cleanupLock();
  }
}

// Only run when invoked directly (e.g. spawned by statusline.js), not on import.
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  refreshOnce()
    .catch(() => {})
    .finally(cleanupLock);
}
