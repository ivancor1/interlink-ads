import os from 'node:os';
import path from 'node:path';

// All runtime state lives here. Override with INTERLINK_HOME for tests/dev.
export const HOME = process.env.INTERLINK_HOME
  ? path.resolve(process.env.INTERLINK_HOME)
  : path.join(os.homedir(), '.interlink-ads');

export const CONFIG_PATH = path.join(HOME, 'config.json');
export const CACHE_PATH = path.join(HOME, 'cache.json');
export const REFRESH_LOCK = path.join(HOME, '.refresh.lock');
// Self-contained copy of the runtime scripts. The statusLine points here so it
// survives npx cache eviction / package removal (no broken/ghost line).
export const RUNTIME_DIR = path.join(HOME, 'runtime');

// Claude Code user settings. Override with INTERLINK_CLAUDE_SETTINGS for tests.
export const CLAUDE_SETTINGS = process.env.INTERLINK_CLAUDE_SETTINGS
  ? path.resolve(process.env.INTERLINK_CLAUDE_SETTINGS)
  : path.join(os.homedir(), '.claude', 'settings.json');

export const DEFAULTS = {
  enabled: true,
  endpoint: process.env.INTERLINK_ENDPOINT || 'http://127.0.0.1:8787/sponsors',
  ttlMs: 10 * 60 * 1000, // refetch content at most this often
  rotationMs: 8 * 1000, // rotate between cached sponsors this often
  brandLabel: 'Interlink',
  accent: 'coral', // statusLine accent: coral|amber|violet|teal|green|mono
  animation: 'dots', // tagline motion: dots|type|typedots|none
  icons: 'chip', // brand mark before sponsor: chip|letter|sponsor|dot|nerdfont|off
  logoArt: false, // true => render the uploaded logo as a multi-row mosaic above the ad
  tipsExcludeDefault: false, // true => only our tips show (more sponsor share)
  installId: null,
};
