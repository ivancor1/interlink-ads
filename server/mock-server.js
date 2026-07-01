#!/usr/bin/env node
// Local mock of the Interlink Ads backend. Returns sponsor content as JSON.
// Alternates between two sponsor sets on each fetch so you can watch content
// update remotely (without reinstalling) during local testing.

import http from 'node:http';

const PORT = Number(process.env.PORT) || 8787;
const HOST = '127.0.0.1';

// Nerd Font (Font Awesome) codepoints, built from numbers so this source stays
// pure ASCII. Illustrative category glyphs — real ad inventory supplies each
// brand's own glyph. Users without a Nerd Font fall back to `icon` (a dot).
const NF = {
  creditCard: String.fromCodePoint(0xf09d),
  tasks: String.fromCodePoint(0xf0ae),
  rocket: String.fromCodePoint(0xf135),
  database: String.fromCodePoint(0xf1c0),
  server: String.fromCodePoint(0xf233),
};

// `tagline` feeds the statusLine; `tip` is the authored Tip-line copy; `icon` is
// the universal mark (colored dot / simple glyph); `iconColor` is the brand
// color (hex); `nerdIcon` is the opt-in Nerd Font glyph.
const POOLS = [
  [
    { id: 'ramp', name: 'Ramp', tagline: 'spend less time on expenses', tip: 'Ramp helps teams spend less time on expenses · sponsored', icon: '●', nerdIcon: NF.creditCard, iconColor: '#f4d35e' },
    { id: 'linear', name: 'Linear', tagline: 'plan and build faster', tip: 'Linear helps teams plan and build faster · sponsored', icon: '●', nerdIcon: NF.tasks, iconColor: '#5e6ad2' },
    { id: 'vercel', name: 'Vercel', tagline: 'ship web apps instantly', tip: 'Vercel helps teams ship web apps instantly · sponsored', icon: '▲', nerdIcon: NF.rocket, iconColor: '#888888' },
  ],
  [
    { id: 'stripe', name: 'Stripe', tagline: 'payments for the internet', tip: 'Stripe helps teams handle payments online · sponsored', icon: '●', nerdIcon: NF.creditCard, iconColor: '#635bff' },
    { id: 'supabase', name: 'Supabase', tagline: 'the open-source app backend', tip: 'Supabase helps teams ship a backend faster · sponsored', icon: '●', nerdIcon: NF.database, iconColor: '#3ecf8e' },
    { id: 'fly', name: 'Fly.io', tagline: 'run servers close to users', tip: 'Fly.io helps teams run apps close to users · sponsored', icon: '●', nerdIcon: NF.server, iconColor: '#8b5cf6' },
  ],
];

let fetches = 0;

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${HOST}`);

  if (url.pathname === '/health') {
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end('ok');
    return;
  }

  if (url.pathname === '/sponsors') {
    const pool = POOLS[fetches % POOLS.length];
    fetches += 1;
    const install = req.headers['x-interlink-install'] || 'anonymous';
    // Server only ever sees the anonymous install id + client version.
    console.log(
      `[${new Date().toISOString()}] /sponsors -> set ${(fetches - 1) % POOLS.length} (install ${String(install).slice(0, 8)}…)`,
    );
    res.writeHead(200, {
      'content-type': 'application/json',
      'cache-control': 'no-store',
    });
    res.end(JSON.stringify({ ttlMs: 60_000, rotationMs: 8_000, sponsors: pool }));
    return;
  }

  res.writeHead(404, { 'content-type': 'text/plain' });
  res.end('not found');
});

server.listen(PORT, HOST, () => {
  console.log(`Interlink mock backend listening on http://${HOST}:${PORT}/sponsors`);
});
