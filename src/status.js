import { loadConfig, readJson } from './store.js';
import { readClaudeSettings } from './settings.js';
import { ourCommand } from './install.js';
import { currentLine } from './current.js';
import { CACHE_PATH, CLAUDE_SETTINGS } from './paths.js';

function ageStr(ms) {
  if (!ms) return 'never';
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  return `${Math.round(s / 3600)}h ago`;
}

export function status() {
  const cfg = loadConfig();
  const cache = readJson(CACHE_PATH, null);
  const settings = readClaudeSettings();
  const cmd = cfg.statusLineCommand || ourCommand();
  const installed = !!(settings.statusLine && settings.statusLine.command === cmd);
  const tipsOverride = settings.spinnerTipsOverride;
  const tipsActive = !!(cfg.tipsInstalled && tipsOverride);

  const lines = [];
  lines.push('Interlink Ads — status');
  lines.push('');
  lines.push(`  statusLine    ${installed ? 'active' : 'not installed'}`);
  lines.push(
    `  tip line      ${tipsActive ? `active (${tipsOverride.tips?.length || 0} tips, blend=${!tipsOverride.excludeDefault})` : 'not installed'}`,
  );
  lines.push(`  enabled       ${cfg.enabled ? 'yes' : 'no'}`);
  lines.push(`  endpoint      ${cfg.endpoint}`);
  lines.push(`  install id    ${cfg.installId || '(none yet)'}`);
  lines.push(`  settings      ${CLAUDE_SETTINGS}`);
  lines.push(
    `  cache         ${
      cache?.sponsors
        ? `${cache.sponsors.length} sponsor(s), fetched ${ageStr(cache.fetchedAt)}`
        : 'empty'
    }`,
  );
  if (cache?.lastError) {
    lines.push(`  last error    ${cache.lastError} (last try ${ageStr(cache.lastTry)})`);
  }
  lines.push('');
  lines.push('  preview       ' + currentLine({ maxWidth: 200 }));
  lines.push('');

  return { installed, cfg, cache, text: lines.join('\n') };
}
