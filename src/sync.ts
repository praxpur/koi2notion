import { readFile, stat } from 'node:fs/promises';
import type { Config, SyncEvent, SyncResult } from './types';
import { requireConfig } from './config';
import { NotionClient, syncBookToNotion } from './utils/notion';
import { parseClippings } from './utils/parser';

export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export class SyncSession {
  private active = false;
  private timer?: ReturnType<typeof setTimeout>;
  private watchedConfig?: Config;
  private lastSuccess?: { config: Config; signature: string };

  constructor(private readonly emit: (event: SyncEvent) => void) {}

  async run(config: Config, onlyChanged = false): Promise<boolean> {
    if (this.active) return false;
    this.active = true;

    try {
      requireConfig(config);
      const file = await stat(config.clippingsFile, { bigint: true });
      if (!file.isFile()) throw new Error('请选择剪贴板文本文件');
      const signature = file.mtimeNs + ':' + file.size;
      if (onlyChanged && this.lastSuccess?.config === config && this.lastSuccess.signature === signature) {
        return true;
      }

      this.emit({ type: 'start' });
      const books = parseClippings(await readFile(config.clippingsFile, 'utf8'));
      this.emit({ type: 'parsed', total: books.length });
      const results: SyncResult[] = [];

      if (books.length) {
        const client = new NotionClient(config.notionToken);
        const database = await client.resolveDatabase(config.databaseId);
        for (const book of books) {
          this.emit({ type: 'book', title: book.title });
          const result = await syncBookToNotion(book, client, database, config.titleAlias ?? undefined);
          results.push(result);
          this.emit({ type: 'result', result });
        }
      }

      const success = results.every(result => !result.error);
      if (success) this.lastSuccess = { config, signature };
      this.emit({ type: 'finish', success, results });
      return success;
    } catch (error) {
      this.emit({ type: 'error', message: errorMessage(error) });
      return false;
    } finally {
      this.active = false;
    }
  }

  watch(config: Config): void {
    requireConfig(config);
    this.stop();
    this.watchedConfig = config;

    const poll = async () => {
      if (this.watchedConfig !== config) return;
      await this.run(config, true);
      if (this.watchedConfig === config) {
        this.timer = setTimeout(poll, config.watchInterval * 1000);
      }
    };

    void poll();
  }

  stop(): void {
    this.watchedConfig = undefined;
    clearTimeout(this.timer);
  }
}
