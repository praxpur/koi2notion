export interface ElectronAPI {
  selectFile: () => Promise<string | null>;
  loadConfig: () => Promise<Config | null>;
  saveConfig: (config: Config) => Promise<boolean>;
  readClippings: (filePath: string) => Promise<string>;
  checkFileExists: (filePath: string) => Promise<boolean>;
  getFileSignature: (filePath: string) => Promise<FileSignature | null>;
  startWatch: (filePath: string, interval: number) => Promise<boolean>;
  stopWatch: () => Promise<boolean>;
  loadSyncState: () => Promise<Record<string, FileSignature>>;
  saveSyncState: (state: Record<string, FileSignature>) => Promise<boolean>;
  onFileChanged: (callback: (signature: FileSignature) => void) => void;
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

export interface FileSignature {
  mtime: number;
  size: number;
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

// ---- Notion API 类型 ----

export interface NotionRichText {
  type: 'text';
  text: { content: string; link?: { url: string } | null };
  annotations?: Record<string, unknown>;
  plain_text?: string;
  href?: string | null;
}

export interface NotionTitleProperty {
  title: NotionRichText[];
}

export interface NotionRichTextProperty {
  rich_text: NotionRichText[];
}

export interface NotionPage {
  id: string;
  properties: Record<string, NotionTitleProperty | NotionRichTextProperty | unknown>;
}

export interface NotionBlock {
  type: string;
  [key: string]: unknown;
}

export interface NotionDatabase {
  title?: NotionRichText[];
  [key: string]: unknown;
}

export interface NotionQueryResponse {
  results: NotionPage[];
  has_more: boolean;
  next_cursor: string | null;
}

export interface NotionBlockListResponse {
  results: NotionBlock[];
  has_more: boolean;
  next_cursor: string | null;
}
