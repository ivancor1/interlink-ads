#!/usr/bin/env node
// The command Claude Code runs for its status line. Called very frequently
// (~every 300ms while active), so it MUST stay local and never block on I/O.
// It reads the cache, renders one line, and — if content is stale — kicks off
// a detached background refresh without waiting for it.

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadConfig, readJson } from './store.js';
import { CACHE_PATH, REFRESH_LOCK } from './paths.js';
import { currentLine } from './current.js';

// Read the session JSON Claude Code pipes in. We extract ONLY the model display
// name for local display — cwd, transcript path, and everything else are never
// parsed into anything that leaves this machine, and nothing here is transmitted.
async function readStdin(timeoutMs = 150) {
  if (process.stdin.isTTY) return '';
  return new Promise((resolve) => {
    let data = '';
    let done = false;
    const finish = () => {
      if (!done) {
        done = true;
        resolve(data);
      }
    };
    try {
      process.stdin.setEncoding('utf8');
    } catch {}
    process.stdin.on('data', (c) => (data += c));
    process.stdin.on('end', finish);
    process.stdin.on('error', finish);
    setTimeout(finish, timeoutMs);
  });
}

function modelNameFrom(raw) {
  try {
    return JSON.parse(raw)?.model?.display_name || undefined;
  } catch {
    return undefined;
  }
}

function lockIsFresh(maxAgeMs) {
  try {
    return Date.now() - fs.statSync(REFRESH_LOCK).mtimeMs < maxAgeMs;
  } catch {
    return false;
  }
}

function triggerRefresh() {
  try {
    fs.writeFileSync(REFRESH_LOCK, String(Date.now()));
    const script = fileURLToPath(new URL('./refresh.js', import.meta.url));
    const child = spawn(process.execPath, [script], {
      detached: true,
      stdio: 'ignore',
    });
    child.unref();
  } catch {}
}

async function main() {
  const cfg = loadConfig();
  if (!cfg.enabled) {
    process.stdout.write('');
    return;
  }

  const meta = modelNameFrom(await readStdin());

  const cache = readJson(CACHE_PATH, null);
  const now = Date.now();
  const ttlMs = cache?.ttlMs || cfg.ttlMs;
  const fresh = cache?.fetchedAt && now - cache.fetchedAt < ttlMs;
  const lastTry = cache?.lastTry || 0;
  // Back off after a failed attempt so we don't respawn refresh every tick
  // while offline.
  const backoff = Math.min(ttlMs, 60_000);

  if (!fresh && now - lastTry > backoff && !lockIsFresh(30_000)) {
    triggerRefresh();
  }

  process.stdout.write(currentLine({ meta }));
}

main().catch(() => {
  try {
    process.stdout.write('');
  } catch {}
});
