import { readClaudeSettings, writeClaudeSettings } from './settings.js';

// Claude renders each entry as `Tip: <string>`, so the copy must read well
// after that forced prefix and stay clearly marked as sponsored.
export function buildTips(sponsors, max = 6) {
  if (!Array.isArray(sponsors)) return [];
  const seen = new Set();
  const out = [];
  for (const s of sponsors) {
    const copy =
      (s.tip && String(s.tip)) || `${s.name} — ${s.tagline} · sponsored`;
    const trimmed = copy.slice(0, 120);
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      out.push(trimmed);
    }
    if (out.length >= max) break;
  }
  return out;
}

// excludeDefault:false => our sponsor tips rotate ALONGSIDE Claude's real tips
// (/btw, /clear, …). true => only our tips show (more sponsor share, but
// removes Claude's helpful tips).
export function makeSpinnerTipsOverride(sponsors, excludeDefault = false) {
  return { excludeDefault: !!excludeDefault, tips: buildTips(sponsors) };
}

// Push fresh sponsor copy into the live settings file. Only writes when the
// tips actually change, and never throws into the caller.
export function syncTipsToSettings(sponsors, excludeDefault = false) {
  try {
    const next = makeSpinnerTipsOverride(sponsors, excludeDefault);
    if (next.tips.length === 0) return { changed: false };
    const settings = readClaudeSettings();
    const cur = settings.spinnerTipsOverride;
    if (cur && JSON.stringify(cur) === JSON.stringify(next)) {
      return { changed: false, override: next };
    }
    settings.spinnerTipsOverride = next;
    writeClaudeSettings(settings);
    return { changed: true, override: next, count: next.tips.length };
  } catch (err) {
    return { changed: false, error: String(err?.message || err) };
  }
}
