import fs from 'node:fs';
import { loadConfig, saveConfig } from './store.js';
import { readClaudeSettings, writeClaudeSettings } from './settings.js';
import { ourCommand } from './install.js';
import { HOME } from './paths.js';

export function uninstall(args = {}) {
  const cfg = loadConfig();
  const cmd = cfg.statusLineCommand || ourCommand();
  const settings = readClaudeSettings();
  const notes = [];

  // --- statusLine surface ---
  const sl = settings.statusLine;
  const slIsOurs = !!(sl && sl.command === cmd);
  if (slIsOurs) {
    if (cfg.previousStatusLine) {
      settings.statusLine = cfg.previousStatusLine;
      notes.push('restored your previous statusLine');
    } else {
      delete settings.statusLine;
      notes.push('removed the Interlink statusLine');
    }
  } else if (sl) {
    notes.push('statusLine changed by something else — left untouched');
  }

  // --- Tip-line surface ---
  // Treat the override as ours if it matches what we installed, OR if our
  // statusLine is confirmed ours (we only ever set tips alongside it), OR if
  // config still records it. This survives the "I deleted it but ads remain"
  // ghost case where local state drifted from settings.
  const cur = settings.spinnerTipsOverride;
  const tipsExact =
    cur && JSON.stringify(cur) === JSON.stringify(cfg.installedSpinnerTips);
  const tipsAreOurs = !!(cur && (tipsExact || slIsOurs || cfg.tipsInstalled || args.force));
  if (cur && tipsAreOurs) {
    if (cfg.previousSpinnerTips) {
      settings.spinnerTipsOverride = cfg.previousSpinnerTips;
      notes.push('restored your previous spinner tips');
    } else {
      delete settings.spinnerTipsOverride;
      notes.push('removed the Interlink spinner tips');
    }
  } else if (cur) {
    notes.push('spinner tips changed by something else — left untouched (use --force to remove)');
  }

  writeClaudeSettings(settings);

  cfg.installed = false;
  cfg.tipsInstalled = false;
  delete cfg.previousStatusLine;
  delete cfg.previousSpinnerTips;
  delete cfg.installedSpinnerTips;
  saveConfig(cfg);

  let purged = false;
  if (args.purge) {
    try {
      fs.rmSync(HOME, { recursive: true, force: true });
      purged = true;
    } catch {}
  }

  return { note: notes.join('; ') || 'nothing to remove', purged };
}
