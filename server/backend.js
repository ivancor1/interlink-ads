#!/usr/bin/env node
// Interlink Ads backend + admin. Serves sponsor content to installed clients
// at GET /sponsors, and a small web admin at /admin where you add advertisers
// (name, brand mark, message, deal). Zero dependencies, file-backed.
//
//   node server/backend.js          then open  http://127.0.0.1:8787/admin

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { convertDataUrl } from './logo.js';

const PORT = Number(process.env.PORT) || 8787;
const HOST = '127.0.0.1';
const DATA = process.env.INTERLINK_ADVERTISERS
  ? path.resolve(process.env.INTERLINK_ADVERTISERS)
  : path.join(path.dirname(fileURLToPath(import.meta.url)), 'advertisers.json');

function load() {
  try {
    return JSON.parse(fs.readFileSync(DATA, 'utf8'));
  } catch {
    return [];
  }
}
function save(list) {
  fs.writeFileSync(DATA, JSON.stringify(list, null, 2) + '\n');
}

// Map an advertiser record to the sponsor shape the client runtime expects.
function toSponsor(a) {
  return {
    id: a.id,
    name: a.name,
    tagline: a.message || '',
    tip: a.tip || `${a.name} helps teams ${a.message} · sponsored`,
    monogram: a.monogram || (a.name || '?').charAt(0).toUpperCase(),
    iconColor: a.color || '#888888',
    icon: '●',
    ...(Array.isArray(a.grid) ? { grid: a.grid } : {}),
    ...(a.deal ? { deal: a.deal } : {}),
    ...(a.url ? { url: a.url } : {}),
  };
}

// Render a stored pixel grid as HTML squares for the admin preview.
function gridToHtml(grid, cell = 6) {
  if (!Array.isArray(grid)) return '';
  let h = '<div style="line-height:0;display:inline-block">';
  for (const row of grid) {
    h += `<div style="height:${cell}px">`;
    for (const px of row) {
      const c = px ? `rgb(${px[0]},${px[1]},${px[2]})` : 'transparent';
      h += `<span style="display:inline-block;width:${cell}px;height:${cell}px;background:${c}"></span>`;
    }
    h += '</div>';
  }
  return h + '</div>';
}

function slug(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `adv-${Date.now()}`;
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function readBody(req) {
  return new Promise((resolve) => {
    let b = '';
    req.on('data', (c) => {
      b += c;
      if (b.length > 8_000_000) {
        req.destroy();
        resolve('');
      }
    });
    req.on('end', () => resolve(b));
    req.on('error', () => resolve(''));
  });
}

// --- admin page -------------------------------------------------------------
function adminPage(list, editId) {
  const editing = list.find((a) => a.id === editId) || {};
  const rows = list
    .map((a) => {
      const fg = luminance(a.color) > 150 ? '#000' : '#fff';
      const chip = `<span style="background:${esc(a.color)};color:${fg};padding:2px 7px;border-radius:4px;font-weight:700">${esc(a.monogram || a.name?.[0] || '?')}</span>`;
      const mark = Array.isArray(a.grid) ? gridToHtml(a.grid, 4) : chip;
      return `<tr>
        <td>${mark}</td>
        <td><b>${esc(a.name)}</b></td>
        <td>${esc(a.message)}</td>
        <td class="dim">${esc(a.deal || '')}</td>
        <td>${a.enabled ? 'live' : '<span class="dim">off</span>'}</td>
        <td><a href="/admin?edit=${encodeURIComponent(a.id)}">edit</a></td>
        <td><form method="POST" action="/admin/delete" onsubmit="return confirm('Delete ${esc(a.name)}?')"><input type="hidden" name="id" value="${esc(a.id)}"><button class="link">delete</button></form></td>
      </tr>`;
    })
    .join('');

  const f = (k, d = '') => esc(editing[k] ?? d);
  return `<!doctype html><html><head><meta charset="utf-8"><title>Interlink Ads · admin</title>
<style>
  :root{color-scheme:dark}
  body{background:#0b0b0c;color:#e8e8ea;font:14px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;margin:0;padding:40px;max-width:880px;margin:0 auto}
  h1{font-size:18px;font-weight:700;letter-spacing:.3px}.dim{color:#8a8a8f}
  table{width:100%;border-collapse:collapse;margin:18px 0}td,th{text-align:left;padding:8px 10px;border-bottom:1px solid #1d1d20;vertical-align:middle}
  th{color:#8a8a8f;font-weight:500;font-size:12px;text-transform:uppercase;letter-spacing:.5px}
  form.inline{display:inline}button.link{background:none;border:0;color:#ff8a6a;cursor:pointer;font:inherit;padding:0}
  a{color:#ff8a6a;text-decoration:none}a:hover{text-decoration:underline}
  .card{border:1px solid #1d1d20;border-radius:10px;padding:22px;margin-top:24px}
  label{display:block;margin:12px 0 4px;color:#8a8a8f;font-size:12px}
  input[type=text],textarea{width:100%;box-sizing:border-box;background:#151517;border:1px solid #2a2a2e;border-radius:6px;color:#e8e8ea;padding:8px 10px;font:inherit}
  .row{display:flex;gap:16px}.row>div{flex:1}
  .save{margin-top:18px;background:#ff8a6a;color:#0b0b0c;border:0;border-radius:6px;padding:10px 18px;font:inherit;font-weight:700;cursor:pointer}
  .prev{margin-top:8px}.chip{padding:3px 9px;border-radius:5px;font-weight:700}
</style></head><body>
  <h1>Interlink Ads <span class="dim">· admin</span></h1>
  <p class="dim">Add advertisers here; installed clients pick them up on their next refresh.</p>
  <table><thead><tr><th></th><th>name</th><th>message</th><th>deal</th><th>status</th><th></th><th></th></tr></thead>
  <tbody>${rows || '<tr><td colspan="7" class="dim">no advertisers yet</td></tr>'}</tbody></table>

  <div class="card">
    <b>${editing.id ? 'Edit advertiser' : 'New advertiser'}</b>
    <form method="POST" action="/admin/save">
      <input type="hidden" name="id" value="${f('id')}">
      <div class="row">
        <div><label>company name</label><input type="text" name="name" value="${f('name')}" required oninput="pv()"></div>
        <div><label>monogram (fallback if no logo)</label><input type="text" name="monogram" value="${f('monogram')}" maxlength="2" oninput="pv()"></div>
        <div><label>brand color (auto-set from logo)</label><input type="text" name="color" value="${f('color', '#888888')}" placeholder="#5e6ad2" oninput="pv()"></div>
      </div>
      <label>logo image (PNG) — uploaded logos are recreated as terminal art</label>
      <input type="file" accept="image/png" id="logofile">
      <input type="hidden" name="logoData" id="logoData">
      <div id="logoprev" style="margin-top:8px">${editing.grid ? '<span class="dim">current art: </span>' + gridToHtml(editing.grid, 5) : ''}</div>
      <label>message (short tagline shown in the status line)</label>
      <input type="text" name="message" value="${f('message')}" placeholder="ship web apps instantly" required>
      <label>tip-line copy (optional — shown blended with Claude's tips)</label>
      <input type="text" name="tip" value="${f('tip')}" placeholder="Vercel helps teams ship web apps instantly · sponsored">
      <label>deal / offer</label>
      <input type="text" name="deal" value="${f('deal')}" placeholder="$500 in platform credits">
      <label>url</label>
      <input type="text" name="url" value="${f('url')}" placeholder="https://vercel.com">
      <label><input type="checkbox" name="enabled" ${editing.id ? (editing.enabled ? 'checked' : '') : 'checked'}> live</label>
      <div class="prev">preview: <span class="chip" id="chip">V</span> <span id="pvname">Vercel</span> <span class="dim">— <span id="pvmsg">message</span> · sponsored</span></div>
      <button class="save" type="submit">${editing.id ? 'Save changes' : 'Add advertiser'}</button>
      ${editing.id ? '<a href="/admin" style="margin-left:14px">cancel</a>' : ''}
    </form>
  </div>
<script>
  function pv(){
    var f=document.forms[document.forms.length-1];
    var c=document.getElementById('chip'),col=f.color.value||'#888888';
    var mono=(f.monogram.value||(f.name.value||'?')[0]||'?').toUpperCase().slice(0,2);
    c.textContent=mono;c.style.background=col;
    var r=parseInt(col.replace('#','').slice(0,2),16)||0,g=parseInt(col.replace('#','').slice(2,4),16)||0,b=parseInt(col.replace('#','').slice(4,6),16)||0;
    c.style.color=(0.299*r+0.587*g+0.114*b>150)?'#000':'#fff';
    document.getElementById('pvname').textContent=f.name.value||'name';
    document.getElementById('pvmsg').textContent=f.message.value||'message';
  }
  pv();document.forms[document.forms.length-1].message.addEventListener('input',pv);
  var lf=document.getElementById('logofile');
  if(lf) lf.addEventListener('change',function(e){
    var file=e.target.files[0]; if(!file) return;
    var r=new FileReader();
    r.onload=function(){
      document.getElementById('logoData').value=r.result;
      document.getElementById('logoprev').innerHTML='<span style="color:#8a8a8f">to recreate: </span><img src="'+r.result+'" style="height:44px;vertical-align:middle;border-radius:6px;background:#222">';
    };
    r.readAsDataURL(file);
  });
</script>
</body></html>`;
}

function luminance(hex) {
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex || '');
  if (!m) return 120;
  const h = m[1];
  return 0.299 * parseInt(h.slice(0, 2), 16) + 0.587 * parseInt(h.slice(2, 4), 16) + 0.114 * parseInt(h.slice(4, 6), 16);
}

// --- server -----------------------------------------------------------------
const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, `http://${HOST}`);
  const send = (code, type, body) => {
    res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
    res.end(body);
  };

  if (u.pathname === '/health') return send(200, 'text/plain', 'ok');

  if (u.pathname === '/sponsors') {
    const sponsors = load().filter((a) => a.enabled !== false).map(toSponsor);
    console.log(`[${new Date().toISOString()}] /sponsors -> ${sponsors.length} live`);
    return send(200, 'application/json', JSON.stringify({ ttlMs: 60_000, rotationMs: 8_000, sponsors }));
  }

  if (u.pathname === '/admin' && req.method === 'GET') {
    return send(200, 'text/html', adminPage(load(), u.searchParams.get('edit')));
  }

  if (u.pathname === '/admin/save' && req.method === 'POST') {
    const p = new URLSearchParams(await readBody(req));
    const list = load();
    const id = p.get('id') || slug(p.get('name'));
    const existing = list.find((a) => a.id === id) || {};

    // If a new logo was uploaded, recreate it as terminal art + extract color.
    let grid = existing.grid;
    let color = p.get('color') || existing.color || '#888888';
    const logoData = p.get('logoData');
    if (logoData && logoData.startsWith('data:image/png')) {
      try {
        const c = convertDataUrl(logoData, { rows: 4 });
        grid = c.grid;
        color = c.color; // brand color from the actual logo
        console.log(`  recreated logo for ${p.get('name')} -> ${c.width}x${c.rows * 2}px, ${color}`);
      } catch (e) {
        console.log(`  logo convert failed: ${e.message}`);
      }
    }

    const rec = {
      id,
      name: p.get('name') || '',
      monogram: (p.get('monogram') || '').toUpperCase().slice(0, 2),
      color,
      message: p.get('message') || '',
      tip: p.get('tip') || '',
      deal: p.get('deal') || '',
      url: p.get('url') || '',
      enabled: p.get('enabled') === 'on',
      ...(grid ? { grid } : {}),
    };
    const i = list.findIndex((a) => a.id === id);
    if (i >= 0) list[i] = rec;
    else list.push(rec);
    save(list);
    res.writeHead(302, { location: '/admin' });
    return res.end();
  }

  if (u.pathname === '/admin/delete' && req.method === 'POST') {
    const p = new URLSearchParams(await readBody(req));
    save(load().filter((a) => a.id !== p.get('id')));
    res.writeHead(302, { location: '/admin' });
    return res.end();
  }

  send(404, 'text/plain', 'not found');
});

server.listen(PORT, HOST, () => {
  console.log(`Interlink Ads backend on http://${HOST}:${PORT}`);
  console.log(`  clients:  http://${HOST}:${PORT}/sponsors`);
  console.log(`  admin:    http://${HOST}:${PORT}/admin`);
});
