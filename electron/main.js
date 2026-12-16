// Desktop app: runs the timer server inside the app, opens the control panel,
// and puts the display fullscreen on the extended monitor.
const { app, BrowserWindow, Menu, screen, dialog, shell, powerSaveBlocker } = require('electron');
const path = require('path');
const fs = require('fs');
const { start } = require('../server.js');

// app settings that need a restart (kept apart from the timer state)
const configFile = () => path.join(app.getPath('userData'), 'app-config.json');
function readConfig() {
  try { return JSON.parse(fs.readFileSync(configFile(), 'utf8')); } catch (_) { return {}; }
}
function writeConfig(c) {
  fs.mkdirSync(path.dirname(configFile()), { recursive: true });
  fs.writeFileSync(configFile(), JSON.stringify(c, null, 2));
}

const PORT = Number(process.env.PORT) || 7070;
let timer, controlWin, displayWin, base;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (controlWin) { if (controlWin.isMinimized()) controlWin.restore(); controlWin.focus(); }
  });
  app.whenReady().then(boot);
}

async function boot() {
  const config = readConfig();
  timer = start({
    port: PORT,
    // allowNetwork: Companion / Stream Deck on another computer can reach the timer
    host: config.allowNetwork ? '0.0.0.0' : '127.0.0.1',
    publicDir: path.join(__dirname, '..', 'public'),
    stateFile: path.join(app.getPath('userData'), 'timer-state.json'),
  });
  try {
    await timer.ready;
  } catch (e) {
    dialog.showErrorBox(
      'Stage Timer',
      e.code === 'EADDRINUSE'
        ? `Port ${PORT} is already in use.\n\nThe timer may already be running (for example from "npm start"). Close it and open the app again.`
        : String(e)
    );
    app.exit(1);
    return;
  }
  base = `http://127.0.0.1:${PORT}`;
  powerSaveBlocker.start('prevent-display-sleep');
  openControl();
  // put the display straight onto the extended monitor if there is one
  if (externalDisplay()) openDisplay();
  buildMenu();
  screen.on('display-added', buildMenu);
  screen.on('display-removed', buildMenu);
}

function externalDisplay() {
  const primary = screen.getPrimaryDisplay();
  return screen.getAllDisplays().find((d) => d.id !== primary.id) || null;
}

function openControl() {
  controlWin = new BrowserWindow({
    width: 1100,
    height: 860,
    minWidth: 520,
    title: 'Stage Timer — Control',
    backgroundColor: '#111214',
    webPreferences: { contextIsolation: true },
  });
  controlWin.loadURL(`${base}/control`);
  // the control page's "Open display window" button → our managed display window
  controlWin.webContents.setWindowOpenHandler(({ url }) => {
    if (url.includes('/display')) openDisplay();
    else if (url.includes('/streamdeck')) openDeckSetup();
    else shell.openExternal(url);
    return { action: 'deny' };
  });
  controlWin.on('closed', () => {
    controlWin = null;
    app.quit();
  });
}

let deckWin;
function openDeckSetup() {
  if (deckWin && !deckWin.isDestroyed()) { deckWin.focus(); return; }
  deckWin = new BrowserWindow({
    width: 1200, height: 900, title: 'Stage Timer — Stream Deck setup', backgroundColor: '#111214',
    parent: undefined, webPreferences: { contextIsolation: true },
  });
  deckWin.loadURL(`${base}/streamdeck`);
  deckWin.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  deckWin.on('closed', () => { deckWin = null; });
}

function openDisplay(target) {
  target = target || externalDisplay() || screen.getPrimaryDisplay();
  const onExternal = target.id !== screen.getPrimaryDisplay().id;
  const b = target.bounds;

  if (displayWin && !displayWin.isDestroyed()) {
    displayWin.setFullScreen(false);
    displayWin.setBounds({ x: b.x + 40, y: b.y + 40, width: Math.min(1280, b.width - 80), height: Math.min(720, b.height - 80) });
    if (onExternal) setTimeout(() => displayWin.setFullScreen(true), 300);
    displayWin.show();
    return;
  }

  displayWin = new BrowserWindow({
    x: b.x + 40,
    y: b.y + 40,
    width: Math.min(1280, b.width - 80),
    height: Math.min(720, b.height - 80),
    title: 'Stage Timer — Display',
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true },
  });
  displayWin.loadURL(`${base}/display`);
  displayWin.once('ready-to-show', () => {
    if (onExternal) displayWin.setFullScreen(true);
  });
  displayWin.on('closed', () => { displayWin = null; buildMenu(); });
  buildMenu();
}

function buildMenu() {
  const displays = screen.getAllDisplays();
  const primary = screen.getPrimaryDisplay();
  const screenItems = displays.map((d, i) => ({
    label: `Show display on screen ${i + 1}${d.id === primary.id ? ' (main)' : ''} — ${d.size.width}×${d.size.height}`,
    click: () => openDisplay(d),
  }));
  const hasDisplay = displayWin && !displayWin.isDestroyed();
  const config = readConfig();

  const template = [
    ...(process.platform === 'darwin' ? [{ role: 'appMenu' }] : []),
    {
      label: 'Display',
      submenu: [
        ...screenItems,
        { type: 'separator' },
        { label: 'Toggle fullscreen', accelerator: 'CmdOrCtrl+Shift+F', enabled: !!hasDisplay, click: () => displayWin.setFullScreen(!displayWin.isFullScreen()) },
        { label: 'Close display', enabled: !!hasDisplay, click: () => displayWin.close() },
      ],
    },
    {
      label: 'Network',
      submenu: [
        {
          label: 'Allow control from other computers (Companion on another PC)',
          type: 'checkbox',
          checked: !!config.allowNetwork,
          click: async (item) => {
            const r = await dialog.showMessageBox({
              type: 'question',
              buttons: ['Restart now', 'Cancel'],
              defaultId: 0,
              message: item.checked ? 'Allow other computers on this network to control the timer?' : 'Only allow this computer to control the timer?',
              detail: item.checked
                ? 'Use this when Bitfocus Companion or the Stream Deck runs on a different computer. Anyone on the same network can then control the timer. The app restarts to apply this.'
                : 'The app restarts to apply this.',
            });
            if (r.response !== 0) { buildMenu(); return; }
            writeConfig({ ...readConfig(), allowNetwork: item.checked });
            app.relaunch();
            app.exit(0);
          },
        },
      ],
    },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }],
    },
    {
      label: 'Help',
      submenu: [
        { label: 'Stream Deck / Companion setup…', click: openDeckSetup },
        { type: 'separator' },
        { label: `Stream Deck URLs start with ${base}/api/…`, enabled: false },
        { label: 'Open control panel in browser', click: () => shell.openExternal(`${base}/control`) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { if (timer) timer.stop(); });
