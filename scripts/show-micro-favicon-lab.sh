#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "$0")/.."
clear
node scripts/micro-favicon-lab.js
printf '\nPress enter to close... '
read -r _
