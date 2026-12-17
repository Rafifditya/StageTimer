// Desktop app: runs the timer server inside the app, opens the control panel,
// and puts the display fullscreen on the extended monitor.
const { app, BrowserWindow, Menu, screen, dialog, shell, powerSaveBlocker, net } = require('electron');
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
const REPO = 'Rafifditya/StageTimer';
// the Stream Deck plugin ships inside the app (dist/ when running from source)
const pluginFile = () => app.isPackaged
  ? path.join(process.resourcesPath, 'Stage-Timer.streamDeckPlugin')
  : path.join(__dirname, '..', 'dist', 'Stage-Timer.streamDeckPlugin');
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
    pluginFile: pluginFile(),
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
  setTimeout(() => checkForUpdates(false), 5000);
}

// ---------- Stream Deck plugin ----------
async function installPlugin() {
  const file = pluginFile();
  if (!fs.existsSync(file)) {
    dialog.showErrorBox('Stage Timer', 'The Stream Deck plugin is missing from this copy of the app.\nDownload Stage-Timer.streamDeckPlugin from the GitHub release.');
    return;
  }
  // the Stream Deck app owns the .streamDeckPlugin file type and installs it.
  // Give it a copy in the temp folder, so it never holds a file in the app's install folder
  // (that could block uninstalling or updating).
  let open = file;
  try {
    open = path.join(app.getPath('temp'), 'Stage-Timer.streamDeckPlugin');
    fs.copyFileSync(file, open);
  } catch (_) { open = file; }
  const err = await shell.openPath(open);
  if (err) {
    dialog.showMessageBox({ type: 'warning', message: 'Could not open the plugin.', detail: `Is the Stream Deck app installed?\n\n${err}\n\nYou can also double-click this file yourself:\n${file}` });
    shell.showItemInFolder(file);
  }
}

// ---------- updates ----------
// Windows (installed): download in the background, install on restart (electron-updater, GitHub releases).
// Mac (unsigned app can't self-update): tell the user and open the download page.
let updateState = 'idle'; // idle | checking | downloading | ready
const newer = (a, b) => {
  const pa = a.split('.').map(Number), pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
};
// Windows portable (zip) copy: no uninstaller next to the exe. It can't update itself,
// so like the Mac app it just points to the download page.
const isPortable = () => process.platform === 'win32' && app.isPackaged &&
  !fs.existsSync(path.join(path.dirname(process.execPath), 'Uninstall Stage Timer.exe'));
async function checkForUpdates(manual) {
  if (!app.isPackaged && !manual) return;
  if (process.platform === 'win32' && app.isPackaged && !isPortable()) return winUpdate(manual);
  try {
    const r = await net.fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } });
    if (!r.ok) throw new Error(`GitHub answered ${r.status}`);
    const rel = await r.json();
    const latest = String(rel.tag_name || '').replace(/^v/, '');
    if (latest && newer(latest, app.getVersion())) {
      setUpdate({ state: 'available', version: latest, url: rel.html_url || `https://github.com/${REPO}/releases/latest` });
      const { response } = await dialog.showMessageBox({
        type: 'info', buttons: ['Download', 'Later'], defaultId: 0, cancelId: 1,
        message: `Stage Timer ${latest} is available`,
        detail: `You have ${app.getVersion()}. ` + (process.platform === 'win32'
          ? 'Download Stage-Timer-Windows-Portable.zip and unzip it over this folder (close Stage Timer first).'
          : 'Download the new version, then replace the app in Applications.'),
      });
      if (response === 0) shell.openExternal(rel.html_url || `https://github.com/${REPO}/releases/latest`);
    } else if (manual) {
      dialog.showMessageBox({ type: 'info', message: 'Stage Timer is up to date', detail: `Version ${app.getVersion()}` });
    }
  } catch (e) {
    if (manual) dialog.showMessageBox({ type: 'warning', message: 'Could not check for updates', detail: `${e.message}\n\nCheck the internet connection, or visit github.com/${REPO}/releases` });
  }
}
let autoUpdater;
// Show update status: control panel banner (via /api/info), taskbar progress, Help menu label.
let updateInfo = null, lastMenuPct = -1;
function setUpdate(info) {
  updateInfo = info;
  if (timer) {
    timer.appInfo.update = info;
    timer.appInfo.installUpdate = info && info.state === 'ready' ? installUpdate : null;
  }
  if (controlWin && !controlWin.isDestroyed()) {
    controlWin.setProgressBar(info && info.state === 'downloading' ? Math.max(0.01, (info.percent || 0) / 100) : -1);
  }
  const pct = info && info.state === 'downloading' ? Math.floor(info.percent || 0) : -1;
  if (pct === -1 || pct >= lastMenuPct + 5 || pct < lastMenuPct) { lastMenuPct = pct; buildMenu(); }
}
// Close everything and let the installer take over. Silent install (no wizard), app reopens after.
// The app must be fully gone before the installer copies files, or it says "cannot be closed".
function installUpdate() {
  if (timer) { timer.stop(); timer = null; }
  autoUpdater.quitAndInstall(true, true);
}
function winUpdate(manual) {
  if (!autoUpdater) {
    autoUpdater = require('electron-updater').autoUpdater;
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.on('update-available', (i) => {
      updateState = 'downloading';
      setUpdate({ state: 'downloading', version: i.version, percent: 0 });
      if (autoUpdater.manual) dialog.showMessageBox({ type: 'info', message: `Downloading Stage Timer ${i.version}…`, detail: 'You can keep working: the progress shows at the top of the control panel and on the taskbar icon. You will be asked to restart when it is ready.' });
    });
    autoUpdater.on('download-progress', (p) => {
      setUpdate({
        state: 'downloading', version: updateInfo && updateInfo.version, percent: p.percent,
        doneMB: p.transferred / 1048576, totalMB: p.total / 1048576, speedMB: p.bytesPerSecond / 1048576,
      });
    });
    autoUpdater.on('update-not-available', () => { updateState = 'idle'; setUpdate(null); if (autoUpdater.manual) dialog.showMessageBox({ type: 'info', message: 'Stage Timer is up to date', detail: `Version ${app.getVersion()}` }); });
    autoUpdater.on('error', (e) => {
      updateState = 'idle';
      setUpdate(updateInfo && updateInfo.state === 'downloading' ? { state: 'error', version: updateInfo.version, error: 'Download failed — it will try again next time the app opens.' } : null);
      if (autoUpdater.manual) dialog.showMessageBox({ type: 'warning', message: 'Could not check for updates', detail: String(e && e.message || e) });
    });
    autoUpdater.on('update-downloaded', async (i) => {
      updateState = 'ready';
      setUpdate({ state: 'ready', version: i.version });
      const { response } = await dialog.showMessageBox({
        type: 'info', buttons: ['Restart now', 'Later'], defaultId: 0, cancelId: 1,
        message: `Stage Timer ${i.version} is ready to install`,
        detail: 'Restart now, or it installs the next time you close the app. Don\'t restart during a show!',
      });
      if (response === 0) setImmediate(installUpdate);
    });
  }
  if (updateState === 'ready') return installUpdate();
  if (updateState !== 'idle') return;
  autoUpdater.manual = manual;
  updateState = 'checking';
  autoUpdater.checkForUpdates().catch(() => {});
}

function externalDisplay() {
  const primary = screen.getPrimaryDisplay();
  return screen.getAllDisplays().find((d) => d.id !== primary.id) || null;
}

function openControl() {
  controlWin = new BrowserWindow({
    width: 500,
    height: 800,
    minWidth: 380,
    title: 'Stage Timer — Control',
    backgroundColor: '#111214',
    webPreferences: { contextIsolation: true },
  });
  controlWin.loadURL(`${base}/control`);
  // the control page's "Open display window" button → our managed display window
  controlWin.webContents.setWindowOpenHandler(({ url }) => {
    if (url.includes('/display')) openDisplay();
    else if (url.includes('/streamdeck')) openDeckSetup();
    else if (url.includes('/operator')) openOperator();
    else shell.openExternal(url);
    return { action: 'deny' };
  });
  controlWin.on('closed', () => {
    controlWin = null;
    app.quit();
  });
}

let operatorWin;
function openOperator() {
  if (operatorWin && !operatorWin.isDestroyed()) { operatorWin.focus(); return; }
  operatorWin = new BrowserWindow({
    width: 1280, height: 800, minWidth: 420, title: 'Stage Timer — Operator', backgroundColor: '#0d0e10',
    webPreferences: { contextIsolation: true },
  });
  operatorWin.loadURL(`${base}/operator`);
  operatorWin.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' }; });
  operatorWin.on('closed', () => { operatorWin = null; });
}

let deckWin;
function openDeckSetup() {
  if (deckWin && !deckWin.isDestroyed()) { deckWin.focus(); return; }
  deckWin = new BrowserWindow({
    width: 1200, height: 900, title: 'Stage Timer — Stream Deck setup', backgroundColor: '#111214',
    parent: undefined, webPreferences: { contextIsolation: true },
  });
  deckWin.loadURL(`${base}/streamdeck`);
  deckWin.webContents.setWindowOpenHandler(({ url }) => {
    if (url.includes('/download/streamdeck-plugin')) installPlugin(); // hand it straight to the Stream Deck app
    else shell.openExternal(url);
    return { action: 'deny' };
  });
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
        { type: 'separator' },
        { label: 'Operator view', accelerator: 'CmdOrCtrl+Shift+O', click: openOperator },
      ],
    },
    {
      label: 'Network',
      submenu: [
        {
          label: 'Allow control from other computers and phones (Companion on another PC, phone remote)',
          type: 'checkbox',
          checked: !!config.allowNetwork,
          click: async (item) => {
            const r = await dialog.showMessageBox({
              type: 'question',
              buttons: ['Restart now', 'Cancel'],
              defaultId: 0,
              message: item.checked ? 'Allow other computers on this network to control the timer?' : 'Only allow this computer to control the timer?',
              detail: item.checked
                ? 'Use this for the phone remote, or when Bitfocus Companion or the Stream Deck runs on a different computer. Set a PIN in the control panel (Operator view & phone remote) so only your team can control the timer. The app restarts to apply this.'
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
        { label: 'Install Stream Deck plugin…', click: installPlugin },
        { label: 'Stream Deck / Companion setup…', click: openDeckSetup },
        { type: 'separator' },
        {
          label: { checking: 'Checking for updates…', downloading: `Downloading update… ${updateInfo && updateInfo.percent != null ? Math.floor(updateInfo.percent) + '%' : ''}`, ready: 'Restart to install update' }[updateState] || 'Check for updates…',
          enabled: updateState === 'idle' || updateState === 'ready',
          click: () => checkForUpdates(true),
        },
        { label: `Version ${app.getVersion()}`, enabled: false },
        { type: 'separator' },
        { label: `Stream Deck URLs start with ${base}/api/…`, enabled: false },
        { label: 'Open control panel in browser', click: () => shell.openExternal(`${base}/control`) },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

app.on('window-all-closed', () => app.quit());
app.on('before-quit', () => {
  if (timer) { timer.stop(); timer = null; }
  // safety net: if anything keeps the app alive, end it so it never blocks closing or an update
  setTimeout(() => app.exit(0), 3000).unref();
});
