// Takes the README screenshots into docs/ with a throwaway timer on port 7099.
// Run: npx electron tools/screenshots.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), os = require('os'), path = require('path');
const { start } = require('../server.js');
const ROOT = path.join(__dirname, '..');
const PORT = Number(process.env.PORT) || 7070, base = `http://127.0.0.1:${PORT}`;
const wait = ms => new Promise(r => setTimeout(r, ms));
const http = require('http');
const api = q => new Promise((res, rej) => http.get({ host: '127.0.0.1', port: PORT, path: `/api/${q}`, agent: false },
  r => { r.resume(); r.on('end', res); }).on('error', rej));

let win; // one offscreen window, reused (destroying one can stall Electron's main loop)
async function shot(url, w, h, file) {
  if (!win) win = new BrowserWindow({ width: w, height: h, show: false, useContentSize: true,
    enableLargerThanScreen: true, webPreferences: { offscreen: true } });
  win.setContentSize(w, h);
  // the page keeps a live connection open, so don't wait for loading to finish cleanly
  win.loadURL(url).catch(() => {});
  await wait(1800);
  const img = await win.webContents.capturePage();
  fs.writeFileSync(path.join(ROOT, 'docs', file), img.resize({ width: w }).toPNG());
  console.log('docs/' + file);
}

app.whenReady().then(async () => {
  const stateFile = path.join(os.tmpdir(), `st-shots-${Date.now()}.json`);
  const t = start({ port: PORT, host: '127.0.0.1', publicDir: path.join(ROOT, 'public'), stateFile });
  await t.ready;
  await api('settings?bar=0&hours=0&shownext=1&cuestart=0');
  await api('cues?list=' + encodeURIComponent('Opening 5:00\nKeynote 30\nQ&A 10:00\nCoffee break 15\nPanel discussion 45'));
  await api('cue?n=2');
  await api('clock?on=1&style=top');
  await api('set?time=12:34&start=1'); await api('settings?title=Keynote');
  await shot(`${base}/display`, 1600, 900, 'display.png');
  await api('settings?bar=0'); await api('clock?on=0'); await api('set?time=0:42&start=1');
  await api('message?text=Please%20wrap%20up');
  await shot(`${base}/display`, 1600, 900, 'display-warning.png');
  await api('clearmessage'); await api('clock?on=1&style=top'); await api('set?time=12:34&start=1');
  await shot(`${base}/control`, 520, 1000, 'control.png');
  await shot(`${base}/streamdeck`, 1280, 860, 'streamdeck-setup.png');
  await shot(`${base}/operator`, 1280, 760, 'operator.png');
  await shot(`${base}/remote`, 390, 760, 'remote.png');
  await api('pause');
  fs.rmSync(stateFile, { force: true });
  app.exit(0);
});
