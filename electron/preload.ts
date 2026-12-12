import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  selectFile: () => ipcRenderer.invoke('select-file'),
  loadConfig: () => ipcRenderer.invoke('load-config'),
  saveConfig: (config: any) => ipcRenderer.invoke('save-config', config),
  readClippings: (filePath: string) => ipcRenderer.invoke('read-clippings', filePath),
  checkFileExists: (filePath: string) => ipcRenderer.invoke('check-file-exists', filePath),
  getFileSignature: (filePath: string) => ipcRenderer.invoke('get-file-signature', filePath),
  startWatch: (filePath: string, interval: number) => ipcRenderer.invoke('start-watch', filePath, interval),
  stopWatch: () => ipcRenderer.invoke('stop-watch'),
  loadSyncState: () => ipcRenderer.invoke('load-sync-state'),
  saveSyncState: (state: any) => ipcRenderer.invoke('save-sync-state', state),
  onFileChanged: (callback: (signature: any) => void) => {
    ipcRenderer.on('file-changed', (_, signature) => callback(signature));
  },
});
