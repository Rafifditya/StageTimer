#!/usr/bin/env node
// Stage countdown timer server — zero dependencies.
// Serves the display page (for the extended monitor), the operator panel,
// and simple HTTP endpoints that Stream Deck / Companion buttons can call.
// Run directly (`npm start`) or start from the desktop app via start().

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const TimerEngine = require('./public/engine.js');

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' };

function start({
  port = Number(process.env.PORT) || 7070,
  host = process.env.HOST || '127.0.0.1',
  publicDir = path.join(__dirname, 'public'),
  stateFile = path.join(__dirname, '.timer-state.json'),
  pluginFile = path.join(__dirname, 'dist', 'Stage-Timer.streamDeckPlugin'),
} = {}) {
  let saved = null;
  try { saved = JSON.parse(fs.readFileSync(stateFile, 'utf8')); } catch (_) {}
  const engine = TimerEngine.create(saved);
  const { remaining, fmt, snapshot } = engine;

  function save() {
    fs.writeFile(stateFile, JSON.stringify(engine.persist()), () => {});
  }

  // ---------- live updates (Server-Sent Events) ----------
  const clients = new Set();
  function broadcast() {
    const data = `data: ${JSON.stringify(snapshot())}\n\n`;
    for (const res of clients) res.write(data);
  }
  const keepAlive = setInterval(broadcast, 5000); // keep-alive + periodic resync
  // 00:00 / amber events and run sheet auto-advance
  const ticker = setInterval(() => { if (engine.tick()) { broadcast(); save(); } }, 100);

  // ---------- who may control the timer ----------
  // This computer always may. Phones / other computers need the PIN when one is set.
  const isLocal = (req) => /^(127\.|::1$|::ffff:127\.)/.test(req.socket.remoteAddress || '');
  const pinOf = (req, url) => String(req.headers['x-stage-pin'] || url.searchParams.get('pin') || '');
  const allowed = (req, url) => isLocal(req) || !engine.state.pin || pinOf(req, url) === engine.state.pin;

  // ---------- Bitfocus Companion: push live values into custom variables ----------
  // Companion 3: POST <companion>/api/custom-variable/<name>/value  (variable must exist)
  const companion = { base: '', ok: null, error: '', lastSent: 0, sent: {} };
  async function pushCompanion() {
    const base = engine.state.companion;
    if (base !== companion.base) {
      // address changed: start fresh so the status reflects the new address
      Object.assign(companion, { base, ok: null, error: '', lastSent: 0, sent: {} });
    }
    if (!base) return;
    const st = engine.state;
    let ms = remaining();
    if (ms < 0 && !st.overtime) ms = 0;
    const vars = {
      timer_remaining: fmt(ms, false),
      timer_status: st.running ? 'running' : 'paused',
      timer_phase: engine.phase(ms),
      timer_duration: fmt(st.durationMs, false),
      timer_message: st.message || '',
    };
    const resendAll = Date.now() - companion.lastSent > 10000; // in case Companion restarted
    const changed = Object.entries(vars).filter(([k, v]) => resendAll || companion.sent[k] !== v);
    if (!changed.length) return;
    try {
      for (const [k, v] of changed) {
        const r = await fetch(`${base}/api/custom-variable/${k}/value?value=${encodeURIComponent(v)}`, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain' },
          body: v,
          signal: AbortSignal.timeout(1500),
        });
        if (!r.ok) {
          throw new Error(r.status === 404
            ? `Companion found, but the custom variable "${k}" is missing — create it in Companion → Variables → Custom Variables (Companion 3 or newer is needed)`
            : r.status === 401 || r.status === 403
              ? `Companion refused the request (${r.status}) — in Companion → Settings → Protocols, turn on the HTTP API`
              : `Companion answered ${r.status} for "${k}"`);
        }
        companion.sent[k] = v;
      }
      if (resendAll) companion.lastSent = Date.now();
      if (base !== engine.state.companion) return; // changed meanwhile
      companion.ok = true;
      companion.error = '';
    } catch (e) {
      companion.ok = false;
      companion.error = e.name === 'TimeoutError' ? `no answer from ${base} — is Companion running, and is the port right? (Companion's default is 8000)`
        : e.cause ? `cannot reach ${base} — check Companion is open and its address/port (see the top of the Companion window, default 8000)` : e.message;
      companion.sent = {};
    }
  }
  let pushing = false;
  const companionTimer = setInterval(async () => {
    if (pushing) return;
    pushing = true;
    try { await pushCompanion(); } finally { pushing = false; }
  }, 100);

  function lanAddresses() {
    const out = [];
    for (const ifs of Object.values(os.networkInterfaces()))
      for (const i of ifs || []) if (i.family === 'IPv4' && !i.internal) out.push(i.address);
    return out;
  }

  function readBody(req) {
    return new Promise((resolve) => {
      let b = '';
      req.on('data', (c) => { b += c; if (b.length > 1e5) req.destroy(); });
      req.on('end', () => {
        if (!b) return resolve({});
        try { resolve(JSON.parse(b)); } catch (_) { resolve(Object.fromEntries(new URLSearchParams(b))); }
      });
    });
  }

  function json(res, code, obj) {
    res.writeHead(code, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(obj));
  }

  // filled in by the desktop app: update status for the control panel, and how to install it
  const appInfo = { update: null, installUpdate: null };

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname.replace(/\/+$/, '') || '/';
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET,POST', 'Access-Control-Allow-Headers': 'Content-Type, X-Stage-Pin' }); return res.end(); }

    if (p === '/events') {
      res.writeHead(200, { 'Content-Type': 'text/event-stream', Connection: 'keep-alive' });
      res.write(`data: ${JSON.stringify(snapshot())}\n\n`);
      clients.add(res);
      req.on('close', () => clients.delete(res));
      return;
    }

    // plain-text remaining time, handy for Stream Deck "API ticker" style buttons
    if (p === '/api/remaining') {
      res.writeHead(200, { 'Content-Type': 'text/plain' });
      const fr = url.searchParams.get('frames');
      return res.end(fmt(remaining(), fr === '1' || fr === 'true'));
    }
    if (p === '/api/state') return json(res, 200, snapshot());

    // Stream Deck setup page: saved layout (mode, deck size, keys)
    if (p === '/deck-config') {
      const file = path.join(path.dirname(stateFile), 'deck-config.json');
      if (req.method === 'POST' || req.method === 'PUT') {
        if (!allowed(req, url)) return json(res, 401, { ok: false, error: 'PIN required', pin: true });
        const body = await readBody(req);
        if (!body || typeof body !== 'object' || !Array.isArray(body.keys)) return json(res, 400, { ok: false, error: 'expected { mode, size, keys: [] }' });
        fs.writeFile(file, JSON.stringify(body), () => {});
        return json(res, 200, { ok: true });
      }
      fs.readFile(file, 'utf8', (err, txt) => {
        if (err) return json(res, 200, null);
        try { json(res, 200, JSON.parse(txt)); } catch (_) { json(res, 200, null); }
      });
      return;
    }
    if (p === '/api/info') {
      const network = host === '0.0.0.0';
      const local = isLocal(req);
      return json(res, 200, {
        port, network, local,
        pin: local ? engine.state.pin : undefined, // only this computer sees the PIN
        pinOk: allowed(req, url),
        urls: network ? lanAddresses().map((a) => `http://${a}:${port}`) : [],
        companion: { url: engine.state.companion, ok: companion.ok, error: companion.error },
        plugin: fs.existsSync(pluginFile),
        update: appInfo.update,
      });
    }

    if (p === '/app/install-update' && req.method === 'POST') {
      if (!isLocal(req)) return json(res, 403, { ok: false, error: 'only on this computer' });
      if (!appInfo.installUpdate) return json(res, 404, { ok: false, error: 'no update ready' });
      json(res, 200, { ok: true });
      setTimeout(appInfo.installUpdate, 200);
      return;
    }
    if (p === '/download/streamdeck-plugin') {
      return fs.readFile(pluginFile, (err, buf) => {
        if (err) return json(res, 404, { ok: false, error: 'plugin not built (npm run plugin)' });
        res.writeHead(200, { 'Content-Type': 'application/octet-stream', 'Content-Disposition': 'attachment; filename="Stage-Timer.streamDeckPlugin"' });
        res.end(buf);
      });
    }
    if (p.startsWith('/api/')) {
      if (!allowed(req, url)) return json(res, 401, { ok: false, error: 'PIN required — enter the Stage Timer PIN', pin: true });
      const q = { ...Object.fromEntries(url.searchParams), ...(req.method === 'POST' ? await readBody(req) : {}) };
      if (!isLocal(req)) delete q.pin; // pin= from a phone is the way in, not a new PIN (set it on this computer)
      let result;
      try {
        result = engine.apply(p.slice(5), q);
      } catch (e) {
        return json(res, e.code === 404 ? 404 : 400, { ok: false, error: e.message, actions: e.code === 404 ? engine.actionNames : undefined });
      }
      broadcast();
      save();
      return json(res, 200, result);
    }

    // static files
    const PAGES = { '/': '/control.html', '/control': '/control.html', '/display': '/display.html', '/streamdeck': '/streamdeck.html', '/operator': '/operator.html', '/remote': '/remote.html' };
    const file = PAGES[p] || p;
    const full = path.normalize(path.join(publicDir, file));
    if (!full.startsWith(publicDir)) { res.writeHead(403); return res.end(); }
    fs.readFile(full, (err, buf) => {
      if (err) { res.writeHead(404); return res.end('not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(full)] || 'application/octet-stream' });
      res.end(buf);
    });
  });

  const ready = new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => resolve({ port, host }));
  });

  function stop() {
    clearInterval(keepAlive);
    clearInterval(ticker);
    clearInterval(companionTimer);
    save();
    for (const res of clients) res.end();
    server.close();
  }

  return { server, engine, ready, stop, appInfo };
}

module.exports = { start };

// ---------- command line ----------
if (require.main === module) {
  const t = start();
  t.ready.then(({ port, host }) => {
    const local = `http://localhost:${port}`;
    console.log('\n  Countdown timer running\n');
    console.log(`  Control panel : ${local}/control`);
    console.log(`  Display       : ${local}/display   (drag to the extended monitor, press F)`);
    console.log(`  Stream Deck   : ${local}/api/toggle  (see README for all endpoints)`);
    if (host === '0.0.0.0') {
      for (const ifs of Object.values(os.networkInterfaces()))
        for (const i of ifs || []) if (i.family === 'IPv4' && !i.internal) console.log(`  On LAN        : http://${i.address}:${port}/display`);
    }
    console.log('');
  }).catch((e) => {
    if (e.code === 'EADDRINUSE') {
      const port = Number(process.env.PORT) || 7070;
      console.error(`\n  Port ${port} is already in use — the timer is probably already running.`);
      console.error(`  Open http://localhost:${port}/control, or stop the other copy,`);
      console.error(`  or use another port:  PORT=${port + 1} npm start\n`);
      process.exit(1);
    }
    throw e;
  });
}
