// Desktop app: runs the timer server inside the app, opens the control panel,
// and puts the display fullscreen on the extended monitor.
const { app, BrowserWindow, Menu, screen, dialog, shell, powerSaveBlocker } = require('electron');
const path = require('path');
const { start } = require('../server.js');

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
  timer = start({
    port: PORT,
    host: '127.0.0.1',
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
    else shell.openExternal(url);
    return { action: 'deny' };
  });
  controlWin.on('closed', () => {
    controlWin = null;
    app.quit();
  });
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
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [{ role: 'reload' }, { role: 'toggleDevTools' }, { type: 'separator' }, { role: 'resetZoom' }, { role: 'zoomIn' }, { role: 'zoomOut' }],
    },
    {
      label: 'Help',
      submenu: [
        { label: `Stream Deck URLs start with ${base}/api/…`, enabled: false },
        { label: 'Open control panel in browser', click: () => shell.openExternal(`${base}/control`) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => { if (timer) timer.stop(); });
