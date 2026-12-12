import { contextBridge, ipcRenderer } from 'electron';
import type { ElectronAPI, SyncEvent } from '../src/types';

const api: ElectronAPI = {
  selectFile: () => ipcRenderer.invoke('select-file'),
  loadConfig: () => ipcRenderer.invoke('load-config'),
  saveConfig: config => ipcRenderer.invoke('save-config', config),
  testConnection: (token, id) => ipcRenderer.invoke('test-connection', token, id),
  runSync: config => ipcRenderer.invoke('run-sync', config),
  startWatch: config => ipcRenderer.invoke('start-watch', config),
  stopWatch: () => ipcRenderer.invoke('stop-watch'),
  onSyncEvent: callback => {
    const listener = (_: unknown, event: SyncEvent) => callback(event);
    ipcRenderer.on('sync-event', listener);
    return () => {
      ipcRenderer.removeListener('sync-event', listener);
    };
  },
};

contextBridge.exposeInMainWorld('electronAPI', api);
