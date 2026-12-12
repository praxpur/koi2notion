import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from './config';
import { SyncSession } from './sync';
import type { Config, SyncEvent } from './types';

const highlight = 'The important passage.';
const note = 'A note.';
const clipping = 'Book (Author)\r\n- Your Highlight on page 1\r\n\r\n' + highlight + '\r\n==========\r\n';
const noteClipping = 'Book (Author)\r\n- Your Note on page 1\r\n\r\n' + note + '\r\n==========\r\n';
const quote = (text: string) => ({ type: 'quote', quote: { rich_text: [{ plain_text: text }] } });
const noteParagraph = { type: 'paragraph', paragraph: { rich_text: [{ plain_text: '📝 ' + note }] } };

interface MockOptions {
  blocks?: unknown[];
  queryStatus?: number;
  blocksStatus?: number;
  appendStatus?: number;
}

function mockNotion(options: MockOptions = {}) {
  const writes: unknown[] = [];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init: RequestInit) => {
    const request = new URL(url);
    const payload = (data: unknown, status = 200) => Response.json(data, { status });
    if (request.pathname.endsWith('/databases/db')) {
      return payload({ id: 'db', properties: { Name: { type: 'title' }, 作者: { type: 'rich_text' } } });
    }
    if (request.pathname.endsWith('/query')) {
      expect(JSON.parse(String(init.body)).filter.property).toBe('Name');
      if (options.queryStatus) return payload({ message: 'Bad query' }, options.queryStatus);
      return payload({ results: [{ id: 'page', properties: {} }], has_more: false });
    }
    if (request.pathname.endsWith('/children') && init.method === 'GET') {
      if (options.blocksStatus) return payload({ message: 'Cannot read' }, options.blocksStatus);
      return payload({ results: options.blocks ?? [], has_more: false });
    }
    if (request.pathname.endsWith('/children') && init.method === 'PATCH') {
      writes.push(JSON.parse(String(init.body)));
      if (options.appendStatus) return payload({ message: 'Cannot append' }, options.appendStatus);
      return payload({ results: [] });
    }
    throw new Error('Unexpected mocked endpoint: ' + request.pathname);
  }));
  return writes;
}

describe('shared sync service', () => {
  let folder: string;
  let config: Config;
  let events: SyncEvent[];
  let session: SyncSession;

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'koi2notion-test-'));
    config = {
      notionToken: 'offline-token',
      databaseId: 'db',
      clippingsFile: join(folder, 'clippings.txt'),
      titleAlias: null,
      watchInterval: 1,
    };
    await writeFile(config.clippingsFile, clipping + noteClipping);
    events = [];
    session = new SyncSession(event => events.push(event));
  });

  afterEach(async () => {
    session.stop();
    vi.unstubAllGlobals();
    await rm(folder, { recursive: true, force: true });
  });

  it.each([
    ['Python', [quote(highlight), noteParagraph]],
    ['desktop', [quote(highlight + '\n\n📝 ' + note)]],
  ])('skips existing highlights in the old %s format', async (_, blocks) => {
    const writes = mockNotion({ blocks });
    expect(await session.run(config)).toBe(true);
    expect(writes).toHaveLength(0);
    expect(events).toContainEqual({
      type: 'result',
      result: { bookTitle: 'Book', added: 0, skipped: 1 },
    });
  });

  it('deduplicates entries within one sync', async () => {
    await writeFile(config.clippingsFile, clipping + noteClipping + clipping + noteClipping);
    const writes = mockNotion();
    expect(await session.run(config)).toBe(true);
    expect(writes).toHaveLength(1);
    expect(writes[0]).toMatchObject({ children: [{ type: 'divider' }, { type: 'quote' }] });
    expect(events).toContainEqual({
      type: 'result',
      result: { bookTitle: 'Book', added: 1, skipped: 1 },
    });
  });

  it.each([{ queryStatus: 403 }, { blocksStatus: 403 }])('stops before writing when a read fails', async options => {
    const writes = mockNotion(options);
    expect(await session.run(config)).toBe(false);
    expect(writes).toHaveLength(0);
    expect(events.at(-1)).toMatchObject({ type: 'finish', success: false });
  });

  it('does not automatically replay an ambiguous write or mark the file synced', async () => {
    const writes = mockNotion({ appendStatus: 503 });
    expect(await session.run(config, true)).toBe(false);
    expect(await session.run(config, true)).toBe(false);
    expect(writes).toHaveLength(2);
    expect(events.at(-1)).toMatchObject({ type: 'finish', success: false });
  });

  it('detects later file changes in watch mode', async () => {
    const writes = mockNotion();
    session.watch(config);
    await vi.waitFor(() => expect(writes).toHaveLength(1));
    await writeFile(config.clippingsFile, clipping + 'Book (Author)\n- Your Highlight on page 2\n\nNext.\n==========\n');
    await vi.waitFor(() => expect(writes).toHaveLength(2), { timeout: 3000 });
    expect(events.filter(event => event.type === 'finish')).toHaveLength(2);
  });

  it('reads legacy config keys and an alias path relative to the config', async () => {
    const file = join(folder, 'config.json');
    await writeFile(join(folder, 'aliases.json'), JSON.stringify({ Book: 'Renamed' }));
    await writeFile(file, '\uFEFF' + JSON.stringify({
      notion_token: 'test',
      database_id: 'db',
      clippings_file: 'clippings.txt',
      title_alias: 'aliases.json',
      watch_interval: 7,
    }));
    expect(await loadConfig(file)).toEqual({
      notionToken: 'test',
      databaseId: 'db',
      clippingsFile: config.clippingsFile,
      titleAlias: { Book: 'Renamed' },
      watchInterval: 7,
    });
  });
});
