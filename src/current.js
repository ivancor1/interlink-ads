import { loadConfig, readJson } from './store.js';
import { CACHE_PATH } from './paths.js';
import { renderLine, resolveAccent } from './render.js';
import { gridToRows } from './mosaic.js';

// Deterministic rotation: stable within a render, advances over time so the
// line gently animates between sponsors even between network refreshes.
export function pickSponsor(cache, rotationMs) {
  const list = cache?.sponsors;
  if (!Array.isArray(list) || list.length === 0) return null;
  const idx = Math.floor(Date.now() / rotationMs) % list.length;
  return list[idx];
}

// Pure local read + render. No network, no side effects — safe to call from
// the hot path, the CLI, and `status`.
export function currentLine(opts = {}) {
  const cfg = loadConfig();
  const cache = readJson(CACHE_PATH, null);
  const rotationMs = cache?.rotationMs || cfg.rotationMs;
  const sponsor = pickSponsor(cache, rotationMs);
  const showArt = cfg.logoArt && sponsor && Array.isArray(sponsor.grid) && sponsor.grid.length;
  const line = renderLine(sponsor, {
    brandLabel: cfg.brandLabel,
    accent: resolveAccent(cfg.accent),
    animation: cfg.animation,
    // When the full logo art is shown, drop the inline chip to avoid duplication.
    icons: showArt ? 'off' : cfg.icons,
    rotationMs,
    ...opts,
  });
  if (showArt) return gridToRows(sponsor.grid).join('\n') + '\n' + line;
  return line;
}
