'use strict';
/**
 * MindHaven — Electron main process.
 *
 * Responsibilities:
 *  - Serve the bundled renderer over a private `app://` protocol (no HTTP server).
 *  - Hard-block every network request so the app is guaranteed to run offline.
 *  - Persist the SQLite database file (bytes produced by sql.js in the renderer).
 *  - Small helpers: export files (drawings), pick a local music folder.
 */
const { app, BrowserWindow, ipcMain, protocol, net, session, dialog, shell, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const APP_SCHEME = 'app';
const RENDERER_DIR = path.join(__dirname, '..', '..', 'build', 'renderer');
const AUDIO_EXT = new Set(['.mp3', '.wav', '.ogg', '.flac', '.m4a', '.aac', '.opus', '.webm']);

protocol.registerSchemesAsPrivileged([
  { scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

// Single instance: focus the existing window instead of opening a second copy.
if (!app.requestSingleInstanceLock()) {
  app.quit();
}

let mainWindow = null;

function dataDir() {
  const dir = app.getPath('userData');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
const dbPath = () => path.join(dataDir(), 'mindhaven.sqlite');

function atomicWrite(file, buffer) {
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, buffer);
  // Keep one rolling backup in case of corruption.
  if (fs.existsSync(file)) {
    try { fs.copyFileSync(file, file + '.bak'); } catch { /* ignore */ }
  }
  fs.renameSync(tmp, file);
}

function registerProtocol() {
  protocol.handle(APP_SCHEME, (request) => {
    const url = new URL(request.url);
    let rel = decodeURIComponent(url.pathname);
    if (rel === '/' || rel === '') rel = '/index.html';
    const target = path.normalize(path.join(RENDERER_DIR, rel));
    if (!target.startsWith(RENDERER_DIR)) {
      return new Response('Forbidden', { status: 403 });
    }
    return net.fetch(pathToFileURL(target).toString());
  });
}

function blockNetwork() {
  // Offline guarantee: only our own app:// scheme, devtools and in-memory URLs are allowed.
  const allowed = /^(app|devtools|data|blob|chrome-extension|file):/i;
  session.defaultSession.webRequest.onBeforeRequest((details, cb) => {
    cb({ cancel: !allowed.test(details.url) });
  });
  session.defaultSession.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
}

function createWindow() {
  const isWin = process.platform === 'win32';
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    show: false,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0d1017' : '#f4f6fb',
    title: 'MindHaven',
    icon: path.join(__dirname, '..', '..', 'assets', isWin ? 'icon.ico' : 'icon.png'),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#00000000', symbolColor: '#8a93a6', height: 40 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
      backgroundThrottling: true,
    },
  });
  mainWindow.removeMenu();
  mainWindow.once('ready-to-show', () => mainWindow.show());
  mainWindow.loadURL(`${APP_SCHEME}://mindhaven/index.html`);

  // Never open new windows or navigate away from the app.
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  mainWindow.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith(`${APP_SCHEME}://`)) e.preventDefault();
  });
  mainWindow.webContents.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && input.key === 'F12' && !app.isPackaged) {
      mainWindow.webContents.toggleDevTools();
    }
  });
  mainWindow.on('closed', () => { mainWindow = null; });
}

// ---------------------------------------------------------------- IPC
ipcMain.handle('db:load', () => {
  const file = dbPath();
  for (const candidate of [file, file + '.bak']) {
    try {
      if (fs.existsSync(candidate)) return new Uint8Array(fs.readFileSync(candidate));
    } catch (err) {
      console.error('db:load failed for', candidate, err);
    }
  }
  return null;
});

ipcMain.handle('db:save', (_e, bytes) => {
  try {
    atomicWrite(dbPath(), Buffer.from(bytes));
    return true;
  } catch (err) {
    console.error('db:save failed', err);
    return false;
  }
});

// Synchronous save used while the window is closing so no progress is lost.
ipcMain.on('db:save-sync', (e, bytes) => {
  try { atomicWrite(dbPath(), Buffer.from(bytes)); e.returnValue = true; }
  catch (err) { console.error(err); e.returnValue = false; }
});

ipcMain.handle('app:info', () => ({
  version: app.getVersion(),
  dataDir: dataDir(),
  platform: process.platform,
}));

ipcMain.handle('app:openDataDir', () => shell.openPath(dataDir()));

ipcMain.handle('theme:titlebar', (_e, { color, symbolColor }) => {
  if (mainWindow && process.platform === 'win32') {
    try { mainWindow.setTitleBarOverlay({ color, symbolColor, height: 40 }); } catch { /* not supported */ }
  }
});

ipcMain.handle('file:saveImage', async (_e, { dataUrl, defaultName }) => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Save image',
    defaultPath: path.join(app.getPath('pictures'), defaultName || 'mindhaven.png'),
    filters: [{ name: 'PNG image', extensions: ['png'] }],
  });
  if (canceled || !filePath) return null;
  const base64 = String(dataUrl).replace(/^data:image\/png;base64,/, '');
  fs.writeFileSync(filePath, Buffer.from(base64, 'base64'));
  return filePath;
});

ipcMain.handle('file:saveText', async (_e, { text, defaultName }) => {
  const { canceled, filePath } = await dialog.showSaveDialog(mainWindow, {
    title: 'Export',
    defaultPath: path.join(app.getPath('documents'), defaultName || 'mindhaven.txt'),
    filters: [{ name: 'Text', extensions: ['txt', 'md'] }],
  });
  if (canceled || !filePath) return null;
  fs.writeFileSync(filePath, String(text), 'utf8');
  return filePath;
});

function listAudio(dir) {
  try {
    return fs.readdirSync(dir, { withFileTypes: true })
      .filter((d) => d.isFile() && AUDIO_EXT.has(path.extname(d.name).toLowerCase()))
      .map((d) => ({ name: path.parse(d.name).name, path: path.join(dir, d.name) }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch { return []; }
}

ipcMain.handle('audio:pickFolder', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose a folder with music',
    properties: ['openDirectory'],
  });
  if (canceled || !filePaths[0]) return null;
  return { folder: filePaths[0], tracks: listAudio(filePaths[0]) };
});

ipcMain.handle('audio:listFolder', (_e, folder) => (folder ? listAudio(folder) : []));

ipcMain.handle('audio:read', (_e, file) => {
  if (!AUDIO_EXT.has(path.extname(String(file)).toLowerCase())) return null;
  try { return new Uint8Array(fs.readFileSync(file)); } catch { return null; }
});

// ---------------------------------------------------------------- lifecycle
app.on('second-instance', () => {
  if (mainWindow) {
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  }
});

app.whenReady().then(() => {
  registerProtocol();
  blockNetwork();
  createWindow();
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
