import { app, BrowserWindow, ipcMain, dialog } from 'electron';
import { rename, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Config } from '../src/types';
import { loadConfig, normalizeConfig, requireConfig } from '../src/config';
import { SyncSession } from '../src/sync';
import { NotionClient } from '../src/utils/notion';

let mainWindow: BrowserWindow | null = null;
let watchEnabled = false;

const sync = new SyncSession(event => {
  if (mainWindow && !mainWindow.isDestroyed()) mainWindow.webContents.send('sync-event', event);
});

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      preload: join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
    titleBarStyle: 'default',
    frame: true,
  });

  if (process.env.NODE_ENV === 'development' && !app.isPackaged) {
    void mainWindow.loadURL('http://localhost:5173');
    mainWindow.webContents.openDevTools();
  } else {
    void mainWindow.loadFile(join(__dirname, 'renderer/index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
    watchEnabled = false;
    sync.stop();
  });
}

app.whenReady().then(createWindow);
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

ipcMain.handle('select-file', async () => {
  if (!mainWindow) return null;

  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile'],
    filters: [
      { name: 'Text Files', extensions: ['txt'] },
      { name: 'All Files', extensions: ['*'] },
    ],
  });
  return result.canceled ? null : result.filePaths[0];
});

function configPath(): string {
  return join(app.getPath('userData'), 'config.json');
}

ipcMain.handle('load-config', async () => {
  const file = configPath();
  try {
    return await loadConfig(file);
  } catch (error) {
    const failure = error as NodeJS.ErrnoException;
    if (failure.code === 'ENOENT' && failure.path === file) return null;
    throw error;
  }
});

ipcMain.handle('save-config', async (_, input: Config) => {
  const config = await normalizeConfig(input, app.getPath('userData'));
  requireConfig(config);
  const file = configPath();
  const candidate = file + '.tmp';
  await writeFile(candidate, JSON.stringify(config, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
  await rename(candidate, file);
  if (watchEnabled) sync.watch(config);
  return true;
});

ipcMain.handle('test-connection', async (_, token: string, id: string) => {
  const client = new NotionClient(token.trim());
  const database = await client.resolveDatabase(id.trim());
  return database.name;
});

ipcMain.handle('run-sync', async (_, input: Config) => {
  const config = await normalizeConfig(input, app.getPath('userData'));
  return sync.run(config);
});

ipcMain.handle('start-watch', async (_, input: Config) => {
  const config = await normalizeConfig(input, app.getPath('userData'));
  sync.watch(config);
  watchEnabled = true;
});

ipcMain.handle('stop-watch', () => {
  watchEnabled = false;
  sync.stop();
});
