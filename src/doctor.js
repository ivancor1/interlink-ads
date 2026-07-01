import fs from 'node:fs';
import { loadConfig, readJson } from './store.js';
import { readClaudeSettings } from './settings.js';
import { ourCommand } from './install.js';
import { CLAUDE_SETTINGS, CONFIG_PATH, CACHE_PATH, HOME } from './paths.js';

function scriptPathFromCommand(cmd) {
  if (!cmd) return null;
  const m = /"([^"]+\.js)"|(\S+\.js)/.exec(cmd);
  return m ? m[1] || m[2] : null;
}

function ageStr(ms) {
  if (!ms) return 'never';
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  return `${Math.round(s / 3600)}h ago`;
}

// Full transparency report: exactly what Interlink changed, whether anything is
// orphaned, and how to fully reverse it — even if the package was deleted.
export function doctor() {
  const cfg = loadConfig();
  const cache = readJson(CACHE_PATH, null);
  const configExists = fs.existsSync(CONFIG_PATH);

  let settings = {};
  let settingsErr = null;
  try {
    settings = readClaudeSettings();
  } catch (e) {
    settingsErr = e.message;
  }

  const cmd = cfg.statusLineCommand || ourCommand();
  const sl = settings.statusLine;
  const slIsOurs = !!(sl && sl.command === cmd);
  const slScript = sl ? scriptPathFromCommand(sl.command) : null;
  const slScriptExists = slScript ? fs.existsSync(slScript) : false;

  const tips = settings.spinnerTipsOverride;
  const tipsExactOurs = !!(
    tips && JSON.stringify(tips) === JSON.stringify(cfg.installedSpinnerTips)
  );
  const tipsLikelyOurs = !!(tips && (tipsExactOurs || slIsOurs || cfg.tipsInstalled));

  const warnings = [];
  if (settingsErr) {
    warnings.push(`Could not parse your settings.json: ${settingsErr}`);
  }
  if (sl && slIsOurs && !slScriptExists) {
    warnings.push(
      'Your statusLine points to an Interlink script that no longer exists. ' +
        'Claude may show a blank/error line. Run `interlink-ads uninstall`.',
    );
  }
  if (tips && tipsLikelyOurs && !configExists) {
    warnings.push(
      'Interlink sponsor tips are still in your settings, but local state ' +
        `(${HOME}) is gone — they will keep showing until removed. ` +
        'Run `interlink-ads uninstall`, or delete the `spinnerTipsOverride` key by hand.',
    );
  }
  if (tips && tipsLikelyOurs && configExists && !cfg.tipsInstalled) {
    warnings.push(
      'A spinnerTipsOverride is present but not tracked as installed — possible ' +
        'leftover. Run `interlink-ads uninstall` to clear it.',
    );
  }

  const managed = [];
  if (slIsOurs) managed.push('statusLine');
  if (tipsLikelyOurs) managed.push('spinnerTipsOverride');

  const lines = [];
  lines.push('Interlink Rewards — doctor');
  lines.push('');
  lines.push('  Environment');
  lines.push(`    node                ${process.version}`);
  lines.push(`    settings file       ${CLAUDE_SETTINGS}`);
  lines.push(`    settings readable   ${settingsErr ? 'NO' : 'yes'}`);
  lines.push('');
  lines.push('  What Interlink changed in your settings');
  lines.push(
    `    statusLine          ${
      sl ? (slIsOurs ? `ours${slScriptExists ? '' : ' (script MISSING)'}` : 'present, NOT ours — untouched') : 'not set'
    }`,
  );
  lines.push(
    `    spinnerTipsOverride ${
      tips
        ? `${tipsLikelyOurs ? 'ours' : 'present, NOT ours — untouched'} (${tips.tips?.length || 0} tips${tips.excludeDefault ? ', exclusive' : ', blend'})`
        : 'not set'
    }`,
  );
  lines.push('');
  lines.push('  Local state');
  lines.push(`    folder              ${HOME}`);
  lines.push(`    config.json         ${configExists ? 'present' : 'absent'}`);
  lines.push(
    `    cache.json          ${cache?.sponsors ? `${cache.sponsors.length} sponsor(s), fetched ${ageStr(cache.fetchedAt)}` : 'absent'}`,
  );
  lines.push(`    install id          ${cfg.installId || '(none)'}`);
  lines.push(
    `    backup              ${fs.existsSync(`${HOME}/claude-settings.backup.json`) ? 'saved' : 'none'}`,
  );
  lines.push('');

  if (warnings.length) {
    lines.push('  ! Attention');
    for (const w of warnings) lines.push(`    - ${w}`);
    lines.push('');
  } else if (managed.length) {
    lines.push('  Health');
    lines.push('    OK — installed cleanly and fully reversible.');
    lines.push('');
  } else {
    lines.push('  Health');
    lines.push('    Not installed — Interlink is not changing anything.');
    lines.push('');
  }

  if (managed.length) {
    lines.push('  To remove everything');
    lines.push('    interlink-ads uninstall            restore your prior settings');
    lines.push('    interlink-ads uninstall --purge    also delete local state');
    lines.push('    Manual fallback: delete these keys from the settings file above:');
    lines.push(`      ${managed.join(', ')}`);
    lines.push('');
  }

  return { healthy: warnings.length === 0, managed, text: lines.join('\n') };
}
