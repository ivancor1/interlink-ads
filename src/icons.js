import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// Best-effort guess at whether the user has a Nerd Font. There is no reliable
// way to read the terminal's font, so this only looks for strong circumstantial
// signals (Starship / Powerlevel10k setups almost always imply a Nerd Font).
// It NEVER auto-enables nerdfont icons — it only suggests, because a wrong guess
// shows "tofu" boxes.
export function detectNerdFont() {
  const env = process.env;
  const home = os.homedir();
  const signals = [];

  if (env.STARSHIP_SHELL || env.STARSHIP_SESSION_KEY) signals.push('starship active');
  if (Object.keys(env).some((k) => k.startsWith('POWERLEVEL9K_') || k.startsWith('P9K_'))) {
    signals.push('powerlevel10k env');
  }
  for (const f of ['.config/starship.toml', '.p10k.zsh']) {
    if (fs.existsSync(path.join(home, f))) signals.push(`~/${f}`);
  }
  if (/Nerd/i.test(env.TERMINAL_FONT || env.NERD_FONT || '')) signals.push('font env mentions Nerd');

  return { likely: signals.length > 0, signals };
}
