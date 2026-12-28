const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const fs = require('fs');
const path = require('path');

let mainWindow = null;

function getSavesDir() {
  const dir = path.join(app.getPath('userData'), 'saves');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return dir;
}

function safeFileForKey(key) {
  const clean = String(key).replace(/[^a-zA-Z0-9_-]/g, '_');
  return path.join(getSavesDir(), `${clean}.json`);
}

function createMainWindow() {
  Menu.setApplicationMenu(null);

  mainWindow = new BrowserWindow({
    width: 1280,
    height: 760,
    minWidth: 900,
    minHeight: 600,
    title: 'CITY TYCOON 3D',
    icon: path.join(__dirname, 'icon.png'),
    backgroundColor: '#DCEEFF',
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // F11 toggles fullscreen cleanly
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F11') {
      event.preventDefault();
      mainWindow.setFullScreen(!mainWindow.isFullScreen());
    }
  });

  const distIndex = path.join(__dirname, '..', 'dist', 'index.html');
  mainWindow.loadFile(distIndex);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

ipcMain.handle('ct3d:readKey', async (_, key) => {
  try {
    const file = safeFileForKey(key);
    if (!fs.existsSync(file)) return null;
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
});

ipcMain.handle('ct3d:writeKey', async (_, key, value) => {
  try {
    const file = safeFileForKey(key);
    fs.writeFileSync(file, String(value), 'utf8');
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('ct3d:removeKey', async (_, key) => {
  try {
    const file = safeFileForKey(key);
    if (fs.existsSync(file)) fs.unlinkSync(file);
    return true;
  } catch {
    return false;
  }
});

ipcMain.handle('ct3d:toggleFullscreen', async () => {
  if (!mainWindow) return false;
  const next = !mainWindow.isFullScreen();
  mainWindow.setFullScreen(next);
  return next;
});

ipcMain.handle('ct3d:isFullscreen', async () => {
  return mainWindow ? mainWindow.isFullScreen() : false;
});

ipcMain.handle('ct3d:quitApp', async () => {
  app.quit();
});

app.whenReady().then(() => {
  createMainWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createMainWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
