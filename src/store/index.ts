import { create } from 'zustand';
import { Config, SyncState } from '@/types';

interface AppState {
  config: Config | null;
  syncState: SyncState;
  logs: string[];
  isWatching: boolean;

  setConfig: (config: Config) => void;
  setSyncState: (state: Partial<SyncState>) => void;
  addLog: (message: string) => void;
  clearLogs: () => void;
  setIsWatching: (watching: boolean) => void;
  resetSyncState: () => void;
}

const initialSyncState: SyncState = {
  isRunning: false,
  currentBook: null,
  results: [],
  totalBooks: 0,
  processedBooks: 0,
};

export const useAppStore = create<AppState>((set) => ({
  config: null,
  syncState: initialSyncState,
  logs: [],
  isWatching: false,

  setConfig: (config) => set({ config }),

  setSyncState: (state) =>
    set((prev) => ({
      syncState: { ...prev.syncState, ...state }
    })),

  addLog: (message) =>
    set((prev) => ({
      logs: [...prev.logs, `[${new Date().toLocaleTimeString()}] ${message}`]
    })),

  clearLogs: () => set({ logs: [] }),

  setIsWatching: (watching) => set({ isWatching: watching }),

  resetSyncState: () => set({ syncState: initialSyncState }),
}));
