#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [, , command, ...rest] = process.argv;

function flags(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const m = /^--([^=]+)(?:=(.*))?$/.exec(argv[i]);
    if (!m) continue;
    if (m[2] !== undefined) out[m[1]] = m[2]; // --key=value
    else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) {
      out[m[1]] = argv[i + 1]; // --key value
      i++;
    } else out[m[1]] = true; // --flag
  }
  return out;
}

function help() {
  process.stdout.write(
    [
      'Interlink Rewards — tasteful, privacy-safe sponsor messages for Claude Code.',
      'No account · no code/prompt access · fully reversible.',
      '',
      'Usage: interlink-ads <command>',
      '',
      '  install [--endpoint=URL]   Add the Interlink surfaces to Claude Code',
      '  uninstall [--purge]        Remove everything (restores prior settings)',
      '  doctor                     Show exactly what Interlink changed + how to undo',
      '  privacy                    Show exactly what we collect and never collect',
      '  status                     Show install state, cache, and a preview',
      '  colors                     Compare statusLine accent colors',
      '  icons                      Compare brand-mark modes + Nerd Font detection',
      '  config [key=value ...]     View/set options (icons, accent, animation, …)',
      '  frames [--anim=MODE]       Preview the tagline animation as time frames',
      '  refresh                    Fetch sponsor content now (foreground)',
      '  render                     Print the current status line once',
      '  backend [--port=8787]      Run the real backend + web admin (/admin)',
      '  serve [--port=8787]        Run the local mock sponsor backend',
      '',
    ].join('\n') + '\n',
  );
}

async function run() {
  const opts = flags(rest);
  switch (command) {
    case 'install': {
      const { install } = await import('../src/install.js');
      const r = await install({ endpoint: opts.endpoint });
      process.stdout.write(
        [
          'Installed Interlink Ads into Claude Code.',
          '',
          `  status line   ${r.cmd}`,
          `  tip line      spinnerTipsOverride (blend) · ${r.tipCount} tip(s)`,
          `  endpoint      ${r.endpoint}`,
          `  install id    ${r.installId}`,
          `  initial fetch ${r.initial.ok ? `ok (${r.initial.count} sponsors)` : `skipped/failed (${r.initial.reason || 'n/a'})`}`,
          '',
          'Privacy: no account, no code/prompt/file access. See `interlink-ads privacy`.',
          'Reversible: `interlink-ads uninstall` restores your prior settings exactly.',
          'Restart Claude Code (or open a new session) to see it.',
          '',
        ].join('\n'),
      );
      break;
    }
    case 'uninstall': {
      const { uninstall } = await import('../src/uninstall.js');
      const r = uninstall({ purge: !!opts.purge, force: !!opts.force });
      process.stdout.write(
        `Uninstalled: ${r.note}${r.purged ? ' (purged local state)' : ''}\n`,
      );
      break;
    }
    case 'doctor': {
      const { doctor } = await import('../src/doctor.js');
      process.stdout.write(doctor().text + '\n');
      break;
    }
    case 'privacy': {
      const { privacyReport } = await import('../src/privacy.js');
      process.stdout.write(privacyReport() + '\n');
      break;
    }
    case 'status': {
      const { status } = await import('../src/status.js');
      process.stdout.write(status().text + '\n');
      break;
    }
    case 'refresh': {
      const { refreshOnce } = await import('../src/refresh.js');
      const r = await refreshOnce();
      process.stdout.write(
        r.ok
          ? `Refreshed: ${r.count} sponsor(s) cached.\n`
          : `Refresh failed: ${r.reason}. Kept last-good cache.\n`,
      );
      break;
    }
    case 'render': {
      const { currentLine } = await import('../src/current.js');
      process.stdout.write(currentLine() + '\n');
      break;
    }
    case 'frames': {
      const [{ renderLine, resolveAccent }, { readJson }, { loadConfig }, { CACHE_PATH }] =
        await Promise.all([
          import('../src/render.js'),
          import('../src/store.js'),
          import('../src/store.js'),
          import('../src/paths.js'),
        ]);
      const cfg = loadConfig();
      const cache = readJson(CACHE_PATH, null);
      const rotationMs = cache?.rotationMs || cfg.rotationMs;
      const n = Number(opts.n) || 10;
      const step = Number(opts.step) || 250;
      const base = Math.floor(Date.now() / rotationMs) * rotationMs; // phase 0
      const list = cache?.sponsors;
      const sponsor =
        Array.isArray(list) && list.length
          ? list[Math.floor(base / rotationMs) % list.length]
          : { name: 'Ramp', tagline: 'spend less time on expenses' };
      const modes = opts.anim ? [opts.anim] : ['dots', 'type', 'typedots'];
      for (const anim of modes) {
        process.stdout.write(`animation: ${anim}   (each line = +${step}ms; read top→bottom)\n`);
        for (let i = 0; i < n; i++) {
          const line = renderLine(sponsor, {
            accent: resolveAccent(cfg.accent),
            animation: anim,
            rotationMs,
            now: base + i * step,
            meta: 'Opus 4.8',
          });
          process.stdout.write('  ' + line + '\n');
        }
        process.stdout.write('\n');
      }
      break;
    }
    case 'colors': {
      const [{ renderLine, ACCENTS, resolveAccent }, { pickSponsor }, { readJson }, { loadConfig }, { CACHE_PATH }] =
        await Promise.all([
          import('../src/render.js'),
          import('../src/current.js'),
          import('../src/store.js'),
          import('../src/store.js'),
          import('../src/paths.js'),
        ]);
      const cache = readJson(CACHE_PATH, null);
      const cfg = loadConfig();
      const sponsor = pickSponsor(cache, cache?.rotationMs || cfg.rotationMs) || {
        name: 'Ramp',
        tagline: 'spend less time on expenses',
      };
      process.stdout.write('statusLine accents (set with config.accent):\n\n');
      for (const name of Object.keys(ACCENTS)) {
        const line = renderLine(sponsor, { accent: resolveAccent(name), meta: 'Opus 4.8' });
        const mark = name === cfg.accent ? '  ← current' : '';
        process.stdout.write(`  ${name.padEnd(7)} ${line}${mark}\n`);
      }
      process.stdout.write('\n');
      break;
    }
    case 'logo': {
      const { convertFile } = await import('../server/logo.js');
      const file = rest.find((a) => !a.startsWith('--'));
      if (!file) {
        process.stderr.write('usage: interlink-ads logo <image.png> [--rows N]\n');
        break;
      }
      const out = convertFile(file, { rows: Number(opts.rows) || 6 });
      process.stdout.write('\n' + out.art.join('\n') + '\n');
      process.stdout.write(`\n  recreated as ${out.width}x${out.rows * 2}px · ${out.rows} rows · dominant color ${out.color}\n\n`);
      break;
    }
    case 'probe': {
      // Drop-in statusLine to confirm multi-row truecolor renders inside CC.
      // Set: "statusLine": { "type":"command", "command":"node .../bin/interlink-ads.js probe" }
      const { sampleMosaic } = await import('../src/mosaic.js');
      const rows = sampleMosaic();
      process.stdout.write(rows.join('\n') + '\n');
      process.stdout.write('\x1b[2mInterlink probe · if you see a red heart in 4 rows, multi-row truecolor works\x1b[0m\n');
      break;
    }
    case 'icons': {
      const [{ renderLine, resolveAccent }, { detectNerdFont }, { readJson }, { loadConfig }, { CACHE_PATH }] =
        await Promise.all([
          import('../src/render.js'),
          import('../src/icons.js'),
          import('../src/store.js'),
          import('../src/store.js'),
          import('../src/paths.js'),
        ]);
      const cfg = loadConfig();
      const list = readJson(CACHE_PATH, null)?.sponsors;
      const sponsor =
        Array.isArray(list) && list.length
          ? list[0]
          : { name: 'Ramp', tagline: 'spend less time on expenses', icon: '●', iconColor: '#f4d35e' };
      process.stdout.write('brand mark modes (set with: interlink-ads config icons=MODE):\n\n');
      for (const mode of ['chip', 'letter', 'sponsor', 'dot', 'nerdfont', 'off']) {
        const line = renderLine(sponsor, { accent: resolveAccent(cfg.accent), icons: mode, meta: 'Opus 4.8' });
        process.stdout.write(`  ${mode.padEnd(9)} ${line}${mode === cfg.icons ? '  ← current' : ''}\n`);
      }
      const nf = detectNerdFont();
      process.stdout.write(
        '\nNerd Font: ' + (nf.likely ? `likely (${nf.signals.join(', ')})` : 'not detected') + '\n',
      );
      process.stdout.write(
        nf.likely
          ? 'Real brand logos available — enable with: interlink-ads config icons=nerdfont\n\n'
          : "nerdfont is opt-in (shows boxes without a Nerd Font). If yours is a Nerd Font: interlink-ads config icons=nerdfont\n\n",
      );
      break;
    }
    case 'config': {
      const { loadConfig, saveConfig } = await import('../src/store.js');
      const cfg = loadConfig();
      const KEYS = ['icons', 'accent', 'animation', 'logoArt', 'tipsExcludeDefault', 'brandLabel', 'rotationMs', 'ttlMs', 'endpoint'];
      const ALLOWED = {
        icons: ['chip', 'letter', 'sponsor', 'dot', 'nerdfont', 'off'],
        animation: ['dots', 'type', 'typedots', 'none'],
      };
      const assigns = rest.filter((a) => a.includes('=') && !a.startsWith('--'));
      if (assigns.length === 0) {
        process.stdout.write('Interlink config (set with: interlink-ads config key=value)\n\n');
        for (const k of KEYS) process.stdout.write(`  ${k.padEnd(18)} ${cfg[k]}\n`);
        process.stdout.write('\n');
        break;
      }
      const changed = [];
      for (const a of assigns) {
        const i = a.indexOf('=');
        const k = a.slice(0, i);
        let v = a.slice(i + 1);
        if (!KEYS.includes(k)) {
          process.stderr.write(`unknown key: ${k}\n`);
          continue;
        }
        if (ALLOWED[k] && !ALLOWED[k].includes(v)) {
          process.stderr.write(`invalid ${k}: ${v} (allowed: ${ALLOWED[k].join('|')})\n`);
          continue;
        }
        if (v === 'true') v = true;
        else if (v === 'false') v = false;
        else if (/^\d+$/.test(v)) v = Number(v);
        cfg[k] = v;
        changed.push(`${k}=${v}`);
      }
      saveConfig(cfg);
      process.stdout.write(`Updated: ${changed.join(', ') || '(nothing)'}\n`);
      process.stdout.write('statusLine changes (icons/accent/animation) apply on the next render.\n');
      break;
    }
    case 'preview': {
      const [{ buildPreviews, formatPreviewBlock }, { pickSponsor }, { readJson }, { loadConfig }, { CACHE_PATH }] =
        await Promise.all([
          import('../src/formats.js'),
          import('../src/current.js'),
          import('../src/store.js'),
          import('../src/store.js'),
          import('../src/paths.js'),
        ]);
      const cache = readJson(CACHE_PATH, null);
      const sponsor = pickSponsor(cache, cache?.rotationMs || loadConfig().rotationMs) || { name: 'Ramp' };
      process.stdout.write(formatPreviewBlock(buildPreviews(sponsor)) + '\n');
      break;
    }
    case 'backend': {
      const script = fileURLToPath(new URL('../server/backend.js', import.meta.url));
      const env = { ...process.env };
      if (opts.port) env.PORT = String(opts.port);
      const child = spawn(process.execPath, [script], { stdio: 'inherit', env });
      child.on('exit', (code) => process.exit(code ?? 0));
      break;
    }
    case 'serve': {
      const script = fileURLToPath(new URL('../server/mock-server.js', import.meta.url));
      const env = { ...process.env };
      if (opts.port) env.PORT = String(opts.port);
      const child = spawn(process.execPath, [script], { stdio: 'inherit', env });
      child.on('exit', (code) => process.exit(code ?? 0));
      break;
    }
    default:
      help();
  }
}

run().catch((err) => {
  process.stderr.write(`interlink-ads: ${err?.message || err}\n`);
  process.exit(1);
});
