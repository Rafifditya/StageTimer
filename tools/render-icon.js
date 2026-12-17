// Renders build/icon.svg to build/icon.png (1024x1024, transparent) with Chromium, so gradients,
// glow and shadow look right. Run: npx electron tools/render-icon.js
const { app, BrowserWindow } = require('electron');
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
app.whenReady().then(async () => {
  const svg = fs.readFileSync(path.join(ROOT, 'build', 'icon.svg'), 'utf8');
  const win = new BrowserWindow({ width: 1024, height: 1024, show: false, transparent: true, frame: false,
    useContentSize: true, webPreferences: { offscreen: true, zoomFactor: 1 } });
  const html = `<html><body style="margin:0;background:transparent">${svg}</body></html>`;
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  await new Promise(r => setTimeout(r, 300));
  const img = await win.webContents.capturePage({ x: 0, y: 0, width: 1024, height: 1024 });
  const out = img.resize({ width: 1024, height: 1024 });
  fs.writeFileSync(path.join(ROOT, 'build', 'icon.png'), out.toPNG());
  console.log('build/icon.png', out.getSize());
  app.quit();
});
