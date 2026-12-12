export interface ElectronAPI {
  selectFile: () => Promise<string | null>;
  loadConfig: () => Promise<Config | null>;
  saveConfig: (config: Config) => Promise<boolean>;
  testConnection: (token: string, databaseId: string) => Promise<string>;
  runSync: (config: Config) => Promise<boolean>;
  startWatch: (config: Config) => Promise<void>;
  stopWatch: () => Promise<void>;
  onSyncEvent: (callback: (event: SyncEvent) => void) => () => void;
}

declare global {
  interface Window {
    electronAPI: ElectronAPI;
  }
}

export interface Config {
  notionToken: string;
  databaseId: string;
  clippingsFile: string;
  titleAlias: Record<string, string> | null;
  watchInterval: number;
}

export interface Clipping {
  text: string;
  page: string;
  location: string;
  date: string;
  isNote: boolean;
}

export interface Book {
  title: string;
  author: string;
  highlights: Clipping[];
}

export interface SyncResult {
  bookTitle: string;
  added: number;
  skipped: number;
  error?: string;
}

export interface SyncState {
  isRunning: boolean;
  currentBook: string | null;
  results: SyncResult[];
  totalBooks: number;
  processedBooks: number;
}

export type SyncEvent =
  | { type: 'start' }
  | { type: 'parsed'; total: number }
  | { type: 'book'; title: string }
  | { type: 'result'; result: SyncResult }
  | { type: 'finish'; success: boolean; results: SyncResult[] }
  | { type: 'error'; message: string };

export interface NotionRichText {
  type: 'text';
  text: { content: string; link?: { url: string } | null };
  annotations?: Record<string, unknown>;
  plain_text?: string;
  href?: string | null;
}

export interface NotionPage {
  id: string;
  properties: Record<string, unknown>;
}

export interface NotionBlock {
  id?: string;
  type: string;
  [key: string]: unknown;
}

export interface NotionDatabase {
  id?: string;
  title?: NotionRichText[];
  properties?: Record<string, { type: string }>;
}
