'use strict';
// Offline desktop shell. The only content ever loaded is the bundled index.html.
const electron = require('electron'); // dialog is read through this object at call time
const { app, BrowserWindow, protocol, session, Menu, ipcMain, screen } = electron;
const path = require('node:path');
const fs = require('node:fs');

const ORIGIN = 'app://bs8110';
protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true } }]);
app.commandLine.appendSwitch('disable-background-networking');
app.commandLine.appendSwitch('disable-component-update');
app.setAppUserModelId('com.bs8110.structuralpro.desktop');

let win;
if (!app.requestSingleInstanceLock()) app.quit();
else app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

// ── Window position and size are remembered between runs ──
const stateFile = () => path.join(app.getPath('userData'), 'window.json');
function readState() {
  try {
    const s = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    const onScreen = screen.getAllDisplays().some(({ workArea: a }) => s.x < a.x + a.width - 100 && s.x + s.width > a.x + 100 && s.y >= a.y - 10 && s.y < a.y + a.height - 100);
    return onScreen ? s : { maximized: s.maximized };
  } catch { return {}; }
}
function writeState() {
  try { fs.writeFileSync(stateFile(), JSON.stringify({ ...win.getNormalBounds(), maximized: win.isMaximized() })); } catch {}
}

// ── Native Save dialogs ──
const TYPES = { pdf: 'PDF', dxf: 'AutoCAD DXF', csv: 'CSV (Excel)', json: 'BS8110 Pro project', png: 'PNG image', svg: 'SVG drawing' };
const safeName = (n) => String(n || 'BS8110 Pro').replace(/[\\/:*?"<>|\u0000-\u001f]/g, '_').slice(0, 120);
function saveOptions(name) {
  const ext = path.extname(name).slice(1).toLowerCase();
  return { defaultPath: path.join(app.getPath('documents'), name), filters: TYPES[ext] ? [{ name: TYPES[ext], extensions: [ext] }] : [] };
}
const fromApp = (e) => !!win && e.senderFrame?.url === ORIGIN + '/index.html';

async function exportPDF(e, name) {
  if (!fromApp(e)) return { saved: false };
  const file = safeName(name).replace(/\.pdf$/i, '') + '.pdf';
  const r = await electron.dialog.showSaveDialog(win, saveOptions(file));
  if (r.canceled || !r.filePath) return { saved: false };
  try {
    const data = await win.webContents.printToPDF({ printBackground: true, preferCSSPageSize: true });
    fs.writeFileSync(r.filePath, data);
    return { saved: true };
  } catch (err) { return { saved: false, error: err.code || 'failed' }; }
}

function createWindow() {
  const state = readState();
  win = new BrowserWindow({
    width: 1440, height: 900, ...(state.width ? { x: state.x, y: state.y, width: state.width, height: state.height } : {}), minWidth: 960, minHeight: 640, show: false,
    backgroundColor: '#0d2833', title: 'BS8110 Pro', autoHideMenuBar: true,
    titleBarStyle: 'hidden', titleBarOverlay: { color: '#0f2c38', symbolColor: '#f2f4f2', height: 46 },
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true, nodeIntegration: false, sandbox: true,
      spellcheck: false, devTools: !app.isPackaged,
    },
  });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.once('ready-to-show', () => { if (state.maximized) win.maximize(); win.show(); });
  win.on('close', writeState);
  // If the page process dies, reload it: projects are saved on the device as they change.
  let reloads = 0;
  win.webContents.on('render-process-gone', (_e, d) => {
    console.error('render-process-gone', d.reason, d.exitCode);
    if (d.reason !== 'clean-exit' && reloads++ < 3) setTimeout(() => { if (win && !win.isDestroyed()) win.loadURL(ORIGIN + '/index.html'); }, 300);
  });
  win.webContents.on('before-input-event', (e, i) => {
    if (i.type !== 'keyDown') return;
    const wc = win.webContents;
    if (i.key === 'F11') win.setFullScreen(!win.isFullScreen());
    else if (i.control && (i.key === '=' || i.key === '+')) wc.setZoomLevel(Math.min(3, wc.getZoomLevel() + 0.5));
    else if (i.control && i.key === '-') wc.setZoomLevel(Math.max(-2, wc.getZoomLevel() - 0.5));
    else if (i.control && i.key === '0') wc.setZoomLevel(0);
    else return;
    e.preventDefault();
  });
  win.loadURL(ORIGIN + '/index.html');
}

app.whenReady().then(() => {
  const page = fs.readFileSync(path.join(__dirname, 'index.html'));
  protocol.handle('app', (req) => new URL(req.url).pathname === '/index.html'
    ? new Response(page, { headers: { 'content-type': 'text/html; charset=utf-8' } })
    : new Response('', { status: 404 }));
  const s = session.defaultSession;
  s.setSpellCheckerEnabled(false);
  s.webRequest.onBeforeRequest((d, cb) => cb({ cancel: !/^(app|data|blob|devtools|chrome-devtools):/.test(d.url) }));
  s.setPermissionRequestHandler((_w, _p, cb) => cb(false));
  s.setPermissionCheckHandler(() => false);
  Menu.setApplicationMenu(null);
  s.on('will-download', (_e, item) => {
    const target = electron.dialog.showSaveDialogSync(win, saveOptions(safeName(item.getFilename())));
    if (target) item.setSavePath(target); else item.cancel();
  });
  ipcMain.handle('export-pdf', exportPDF);
  ipcMain.on('chrome', (e, mode) => {
    if (e.senderFrame?.url !== ORIGIN + '/index.html' || !win) return;
    const color = { dark: '#0c0e0f', splash: '#0f2c38' }[mode] || '#171c1e';
    try { win.setTitleBarOverlay({ color, symbolColor: '#f2f4f2', height: 46 }); } catch {}
  });
  createWindow();
});
app.on('window-all-closed', () => app.quit());
