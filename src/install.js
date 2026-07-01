import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  ensureHome,
  loadConfig,
  saveConfig,
  ensureInstallId,
  readJson,
} from './store.js';
import {
  readClaudeSettings,
  writeClaudeSettings,
  settingsExist,
} from './settings.js';
import { refreshOnce } from './refresh.js';
import { makeSpinnerTipsOverride } from './tips.js';
import { CLAUDE_SETTINGS, CACHE_PATH, HOME, RUNTIME_DIR } from './paths.js';

// The statusLine runs from a self-contained copy under ~/.interlink-ads/runtime
// so it doesn't depend on the npx cache or the installed package staying put.
function statusLineScriptPath() {
  return path.join(RUNTIME_DIR, 'statusline.js');
}

function copyRuntime() {
  const srcDir = path.dirname(fileURLToPath(import.meta.url));
  fs.mkdirSync(RUNTIME_DIR, { recursive: true });
  for (const f of fs.readdirSync(srcDir)) {
    if (f.endsWith('.js')) {
      fs.copyFileSync(path.join(srcDir, f), path.join(RUNTIME_DIR, f));
    }
  }
}

// Resolve an absolute, upgrade-stable node binary. Claude Code may spawn the
// statusLine command with a minimal PATH, so bare `node` can silently fail.
// We prefer the first `node` on PATH (e.g. /opt/homebrew/bin/node — a stable
// symlink) over process.execPath (a version-pinned Cellar path that breaks on
// node upgrades).
function nodeBin() {
  const dirs = (process.env.PATH || '').split(path.delimiter);
  for (const d of dirs) {
    if (!d) continue;
    const p = path.join(d, 'node');
    try {
      fs.accessSync(p, fs.constants.X_OK);
      return p;
    } catch {}
  }
  return process.execPath;
}

// The exact statusLine command we install. Used to recognize "ours" at
// uninstall so we never clobber a statusLine the user set themselves.
export function ourCommand() {
  return `"${nodeBin()}" "${statusLineScriptPath()}"`;
}

function makeStatusLine(cmd) {
  return { type: 'command', command: cmd, padding: 0 };
}

export async function install(args = {}) {
  ensureHome();
  const cfg = loadConfig();
  if (args.endpoint) cfg.endpoint = args.endpoint;
  ensureInstallId(cfg);

  const wantTips = args.tips !== false;
  copyRuntime(); // self-contained runtime before we point the statusLine at it
  const cmd = ourCommand();
  const settings = readClaudeSettings();

  // One-time backup of the user's real settings before we touch them.
  if (settingsExist()) {
    const backup = path.join(HOME, 'claude-settings.backup.json');
    if (!fs.existsSync(backup)) fs.copyFileSync(CLAUDE_SETTINGS, backup);
  }

  // Populate the cache first so the tip array has real sponsor copy.
  let initial = { ok: false };
  try {
    initial = await refreshOnce();
  } catch {}
  const sponsors = readJson(CACHE_PATH, null)?.sponsors || [];

  // --- statusLine surface (footer) ---
  if (settings.statusLine && settings.statusLine.command !== cmd) {
    cfg.previousStatusLine = settings.statusLine;
  }
  settings.statusLine = makeStatusLine(cmd);

  // --- Tip-line surface (spinnerTipsOverride) ---
  if (wantTips) {
    // Only capture a foreign override the first time we install.
    if (!cfg.tipsInstalled && settings.spinnerTipsOverride) {
      cfg.previousSpinnerTips = settings.spinnerTipsOverride;
    }
    const override = makeSpinnerTipsOverride(sponsors, cfg.tipsExcludeDefault);
    settings.spinnerTipsOverride = override;
    cfg.installedSpinnerTips = override; // for exact-match uninstall
    cfg.tipsInstalled = true;
  }

  writeClaudeSettings(settings);
  cfg.installed = true;
  cfg.statusLineCommand = cmd;
  saveConfig(cfg);

  return {
    cmd,
    endpoint: cfg.endpoint,
    installId: cfg.installId,
    initial,
    tipCount: wantTips ? settings.spinnerTipsOverride.tips.length : 0,
  };
}
