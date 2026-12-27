const { app, BrowserWindow, dialog, ipcMain, Menu, shell } = require('electron');
const fs = require('fs');
const path = require('path');

// Keep a global reference to avoid garbage collection
let mainWindow = null;

function resolveDataFilePath() {
  let baseDir;
  if (app.isPackaged) {
    // Portable-first: store data next to SubPulse.exe so the whole folder can be moved anywhere
    const portableDir = process.env.PORTABLE_EXECUTABLE_DIR || path.dirname(app.getPath('exe'));
    const candidateDir = path.join(portableDir, 'data');
    try {
      fs.mkdirSync(candidateDir, { recursive: true });
      const probe = path.join(candidateDir, '.write-test');
      fs.writeFileSync(probe, 'ok', 'utf-8');
      fs.unlinkSync(probe);
      baseDir = candidateDir;
    } catch {
      // Fallback to standard userData if exe resides in a read-only location
      baseDir = path.join(app.getPath('userData'), 'data');
      fs.mkdirSync(baseDir, { recursive: true });
    }
  } else {
    baseDir = path.join(__dirname, '..', 'data');
    fs.mkdirSync(baseDir, { recursive: true });
  }
  return path.join(baseDir, 'subpulse-data.json');
}

let DATA_FILE_PATH = '';
// Set while quitting because the data file is unreadable and could not be copied aside
let writesBlocked = false;

// null means "first run": the renderer will then write a fresh file.
// An unreadable file must never be reported as null without being copied aside first.
function readDataFileSync() {
  if (!fs.existsSync(DATA_FILE_PATH)) return null;
  try {
    const raw = fs.readFileSync(DATA_FILE_PATH, 'utf-8').replace(/^\uFEFF/, '');
    if (!raw.trim()) return null;
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.subscriptions)) throw new Error('缺少 subscriptions');
    return data;
  } catch (err) {
    console.error('[SubPulse] Failed to read local data file:', err);
    return keepUnreadableDataFile(err);
  }
}

function keepUnreadableDataFile(err) {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const keptPath = DATA_FILE_PATH.replace(/\.json$/, `.损坏-${stamp}.json`);
  try {
    fs.copyFileSync(DATA_FILE_PATH, keptPath, fs.constants.COPYFILE_EXCL);
  } catch (copyErr) {
    writesBlocked = true;
    dialog.showErrorBox(
      'SubPulse 读不了数据文件',
      `${DATA_FILE_PATH}\n\n可能正被别的程序占用。为了不覆盖你的数据，软件先退出，请稍后再打开。\n\n${copyErr.message}`
    );
    app.exit(1);
    return null;
  }
  dialog.showErrorBox(
    'SubPulse 的数据文件损坏了',
    `原文件已经留底，没有丢：\n${keptPath}\n\n接下来会显示本机缓存里的数据，没有缓存就显示示例数据。你可以在“设置与备份”里用之前导出的 JSON 恢复。\n\n${err.message}`
  );
  return null;
}

// Antivirus or sync tools can hold the file for a moment, so retry briefly
function renameWithRetry(from, to) {
  for (let attempt = 1; ; attempt += 1) {
    try {
      fs.renameSync(from, to);
      return;
    } catch (err) {
      if (attempt >= 5 || !['EPERM', 'EBUSY', 'EACCES'].includes(err.code)) throw err;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 40);
    }
  }
}

function writeDataFileAtomic(payload) {
  if (writesBlocked) return false;
  try {
    const dir = path.dirname(DATA_FILE_PATH);
    fs.mkdirSync(dir, { recursive: true });
    const tmpPath = `${DATA_FILE_PATH}.tmp`;
    const serialized = JSON.stringify(
      {
        version: 1,
        updatedAt: new Date().toISOString(),
        ...payload,
      },
      null,
      2
    );
    fs.writeFileSync(tmpPath, serialized, 'utf-8');
    renameWithRetry(tmpPath, DATA_FILE_PATH);
    return true;
  } catch (err) {
    console.error('[SubPulse] Failed to write local data file:', err);
    return false;
  }
}

function createWindow() {
  const iconPath = path.join(__dirname, '..', 'build', 'icon.ico');
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 960,
    minHeight: 640,
    title: 'SubPulse · 订阅与续费高效看板',
    backgroundColor: '#070b14',
    show: false,
    autoHideMenuBar: true,
    icon: fs.existsSync(iconPath) ? iconPath : undefined,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  Menu.setApplicationMenu(null);

  // Open external http/https links in the system's default browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (/^https?:\/\//i.test(url) && !url.startsWith('http://127.0.0.1:') && !url.startsWith('http://localhost:')) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Prevent duplicate instances from racing on the same JSON file
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    DATA_FILE_PATH = resolveDataFilePath();

    ipcMain.on('subpulse:read-data-sync', (event) => {
      event.returnValue = readDataFileSync();
    });

    ipcMain.on('subpulse:write-data-sync', (event, payload) => {
      event.returnValue = writeDataFileAtomic(payload);
    });

    ipcMain.on('subpulse:get-data-path-sync', (event) => {
      event.returnValue = DATA_FILE_PATH;
    });

    ipcMain.handle('subpulse:open-data-folder', async () => {
      if (fs.existsSync(DATA_FILE_PATH)) {
        shell.showItemInFolder(DATA_FILE_PATH);
      } else {
        await shell.openPath(path.dirname(DATA_FILE_PATH));
      }
      return true;
    });

    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });
}
