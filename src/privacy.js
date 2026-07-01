import { HOME, CLAUDE_SETTINGS } from './paths.js';

// Static, auditable statement. Mirrors exactly what the code does — if this
// ever drifts from the code, the code is the bug.
export function privacyReport() {
  return [
    'Interlink Rewards — privacy',
    '',
    '  What leaves your machine (only to fetch sponsor content):',
    '    + anonymous install id   (a random UUID, not tied to you or your machine)',
    '    + client version         (e.g. interlink-ads/0.1.0)',
    '    + impression / click counts',
    '',
    '  What we NEVER read, store, or send:',
    '    x your prompts',
    '    x your code or file contents',
    '    x file names, repo names, or directory paths (cwd)',
    '    x terminal commands',
    '    x Claude transcripts or chat history',
    '    x environment variables or secrets',
    '',
    '  How it actually works:',
    "    - The status line reads Claude's session JSON and keeps ONLY the model",
    '      name (e.g. "Opus 4.8") for local display. Nothing from it is transmitted.',
    `    - All state is local under ${HOME}`,
    '    - Backend calls are plain GET requests with just the install id + version.',
    '',
    '  Verify it yourself:',
    '    - Read src/statusline.js — it is the only thing Claude runs.',
    '    - `interlink-ads doctor`   shows exactly what we changed in your settings.',
    '    - `interlink-ads uninstall` reverses every change.',
    `    - Settings file: ${CLAUDE_SETTINGS}`,
    '',
  ].join('\n');
}
