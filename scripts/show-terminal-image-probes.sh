#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."

clear
printf 'Interlink terminal image probe\n'
printf '==============================\n\n'

printf '1) ANSI / Unicode glyphs\n'
node scripts/terminal-image-probe.js ansi
printf '\n'

printf '2) iTerm2 inline image escape\n'
node scripts/terminal-image-probe.js iterm
printf '\n'

printf '3) Kitty graphics escape\n'
node scripts/terminal-image-probe.js kitty
printf '\n'

printf '4) Chafa one-line conversion\n'
node scripts/terminal-image-probe.js chafa
printf '\n'

printf 'Notes:\n'
printf '  - If iTerm/Kitty works, you should see an actual tiny image before Ramp.\n'
printf '  - If you see raw escape-looking text, that protocol is not supported here.\n'
printf '  - Chafa needs `brew install chafa` before it can do real logo conversion.\n\n'
printf 'Press enter to close... '
read -r _
