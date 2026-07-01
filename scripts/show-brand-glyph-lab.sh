#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
clear
node scripts/brand-glyph-lab.js
printf '\nPress enter to close... '
read -r _
