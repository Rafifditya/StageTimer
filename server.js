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

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const p = url.pathname.replace(/\/+$/, '') || '/';
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    if (req.method === 'OPTIONS') { res.writeHead(204, { 'Access-Control-Allow-Methods': 'GET,POST', 'Access-Control-Allow-Headers': 'Content-Type' }); return res.end(); }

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

    if (p.startsWith('/api/')) {
      const q = { ...Object.fromEntries(url.searchParams), ...(req.method === 'POST' ? await readBody(req) : {}) };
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
    const file = p === '/' || p === '/control' ? '/control.html' : p === '/display' ? '/display.html' : p;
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
    save();
    for (const res of clients) res.end();
    server.close();
  }

  return { server, engine, ready, stop };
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
