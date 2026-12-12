import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import * as path from 'path';
import * as fs from 'fs/promises';
import { existsSync, statSync, watch, FSWatcher } from 'fs';

const isDevelopment = process.env.NODE_ENV === 'development';

let mainWindow: BrowserWindow | null = null;
let fileWatcher: FSWatcher | null = null;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: 'default',
    frame: true,
  });

  if (isDevelopment) {
    mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    mainWindow.loadFile(path.join(__dirname, 'renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
    stopFileWatcher();
  });
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (mainWindow === null) {
    createWindow();
  }
});

// IPC Handlers
ipcMain.handle('select-file', async () => {
  const result = await dialog.showOpenDialog({
    properties: ['openFile'],
    filters: [
      { name: 'Text Files', extensions: ['txt'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  return result.filePaths[0] || null;
});

ipcMain.handle('load-config', async () => {
  const configPath = path.join(app.getPath('userData'), 'config.json');
  try {
    const data = await fs.readFile(configPath, 'utf-8');
    return JSON.parse(data);
  } catch {
    return null;
  }
});

ipcMain.handle('save-config', async (_, config) => {
  const configPath = path.join(app.getPath('userData'), 'config.json');
  await fs.writeFile(configPath, JSON.stringify(config, null, 2), 'utf-8');
  return true;
});

ipcMain.handle('read-clippings', async (_, filePath: string) => {
  try {
    const data = await fs.readFile(filePath, 'utf-8');
    // Remove BOM if present
    return data.replace(/^﻿/, '');
  } catch (error: any) {
    throw new Error(`Failed to read file: ${error.message}`);
  }
});

ipcMain.handle('check-file-exists', async (_, filePath: string) => {
  return existsSync(filePath);
});

ipcMain.handle('get-file-signature', async (_, filePath: string) => {
  try {
    const stats = statSync(filePath);
    return {
      mtime: stats.mtimeMs,
      size: stats.size,
    };
  } catch {
    return null;
  }
});

ipcMain.handle('start-watch', async (_, filePath: string, interval: number) => {
  stopFileWatcher();

  if (!existsSync(filePath)) {
    throw new Error(`File not found: ${filePath}`);
  }

  // 使用 fs.watch 实时监听文件变化，interval 作为防抖窗口（毫秒）
  const debounceMs = Math.max(interval * 1000, 1000);
  let debounceTimer: NodeJS.Timeout | null = null;

  fileWatcher = watch(filePath, () => {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }
    debounceTimer = setTimeout(() => {
      if (mainWindow && existsSync(filePath)) {
        const stats = statSync(filePath);
        mainWindow.webContents.send('file-changed', {
          mtime: stats.mtimeMs,
          size: stats.size,
        });
      }
    }, debounceMs);
  });

  return true;
});

ipcMain.handle('stop-watch', async () => {
  stopFileWatcher();
  return true;
});

function stopFileWatcher() {
  if (fileWatcher) {
    fileWatcher.close();
    fileWatcher = null;
  }
}

ipcMain.handle('load-sync-state', async () => {
  const statePath = path.join(app.getPath('userData'), 'sync_state.json');
  try {
    const data = await fs.readFile(statePath, 'utf-8');
    return JSON.parse(data);
  } catch {
    return {};
  }
});

ipcMain.handle('save-sync-state', async (_, state) => {
  const statePath = path.join(app.getPath('userData'), 'sync_state.json');
  await fs.writeFile(statePath, JSON.stringify(state, null, 2), 'utf-8');
  return true;
});
