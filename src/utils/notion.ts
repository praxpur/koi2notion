import type {
  Book, Clipping, SyncResult, NotionPage, NotionBlock, NotionDatabase, NotionRichText,
} from '../types';

const NOTION_API_BASE = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';
const MAX_TEXT_LENGTH = 2000;
const MAX_RETRIES = 3;
const BLOCK_CHUNK_SIZE = 100;
const NOTE_SEPARATOR = '\n\n📝 ';

interface Database {
  id: string;
  name: string;
  titleProperty: string;
  authorProperty?: string;
}

interface NotionList<T> {
  results: T[];
  has_more: boolean;
  next_cursor: string | null;
}

class NotionError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export class NotionClient {
  constructor(private readonly token: string) {}

  async resolveDatabase(id: string): Promise<Database> {
    let database: NotionDatabase;
    try {
      database = await this.request('GET', '/databases/' + encodeURIComponent(id));
    } catch (error) {
      if (!(error instanceof NotionError) || error.status !== 404) throw error;
      const children = await this.getPageBlocks(id);
      const databases = children.filter(block => block.type === 'child_database' && block.id);
      if (databases.length !== 1) throw error;
      id = databases[0].id!;
      database = await this.request('GET', '/databases/' + encodeURIComponent(id));
    }

    const properties = database.properties ?? {};
    const titleProperty = Object.entries(properties).find(([, property]) => property.type === 'title')?.[0];
    if (!titleProperty) throw new Error('目标 Notion 数据库缺少标题属性');
    return {
      id: database.id || id,
      name: plainText(database.title),
      titleProperty,
      authorProperty: properties['作者']?.type === 'rich_text' ? '作者' : undefined,
    };
  }

  async queryPageByTitle(database: Database, title: string): Promise<NotionPage | undefined> {
    const data = await this.request<NotionList<NotionPage>>('POST', this.queryPath(database), {
      filter: { property: database.titleProperty, title: { equals: title } },
      page_size: 2,
    }, true);
    if (data.results.length > 1) throw new Error('Notion 中有多个同名页面：' + title);
    return data.results[0];
  }

  async queryAllPages(database: Database): Promise<NotionPage[]> {
    return this.list(cursor => this.request('POST', this.queryPath(database), {
      page_size: 100,
      start_cursor: cursor,
    }, true));
  }

  async createPage(database: Database, title: string, author: string): Promise<NotionPage> {
    const properties: Record<string, unknown> = {
      [database.titleProperty]: { title: splitText(title) },
    };
    if (database.authorProperty && author) {
      properties[database.authorProperty] = { rich_text: splitText(author) };
    }
    return this.request('POST', '/pages', { parent: { database_id: database.id }, properties });
  }

  async getPageBlocks(pageId: string): Promise<NotionBlock[]> {
    const path = '/blocks/' + encodeURIComponent(pageId) + '/children';
    return this.list(cursor => this.request('GET', cursor ? path + '?start_cursor=' + encodeURIComponent(cursor) : path));
  }

  async appendBlocks(pageId: string, groups: NotionBlock[][]): Promise<void> {
    const path = '/blocks/' + encodeURIComponent(pageId) + '/children';
    let chunk: NotionBlock[] = [];
    for (const group of groups) {
      if (chunk.length + group.length > BLOCK_CHUNK_SIZE) {
        await this.request('PATCH', path, { children: chunk });
        chunk = [];
      }
      chunk.push(...group);
    }
    if (chunk.length) await this.request('PATCH', path, { children: chunk });
  }

  private queryPath(database: Database): string {
    return '/databases/' + encodeURIComponent(database.id) + '/query';
  }

  private async list<T>(read: (cursor?: string) => Promise<NotionList<T>>): Promise<T[]> {
    const results: T[] = [];
    const seen = new Set<string>();
    let cursor: string | undefined;
    do {
      const page = await read(cursor);
      results.push(...page.results);
      if (!page.has_more) return results;
      if (!page.next_cursor || seen.has(page.next_cursor)) {
        throw new Error('Notion 返回了无效的分页游标');
      }
      cursor = page.next_cursor;
      seen.add(cursor);
    } while (cursor);
    return results;
  }

  private async request<T>(method: string, path: string, body?: unknown, safeToRetry = method === 'GET'): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      let response: Response;
      try {
        response = await fetch(NOTION_API_BASE + path, {
          method,
          headers: {
            Authorization: 'Bearer ' + this.token,
            'Content-Type': 'application/json',
            'Notion-Version': NOTION_VERSION,
          },
          body: body === undefined ? undefined : JSON.stringify(body),
          signal: AbortSignal.timeout(30_000),
        });
      } catch (error) {
        if (!safeToRetry || attempt >= MAX_RETRIES) throw error;
        await delay(1000 * (attempt + 1));
        continue;
      }

      if (attempt < MAX_RETRIES && (response.status === 429 || (safeToRetry && response.status >= 500))) {
        const retryAfter = Number(response.headers.get('retry-after')) || attempt + 1;
        await response.body?.cancel();
        await delay(Math.min(Math.max(retryAfter, 1), 60) * 1000);
        continue;
      }

      if (!response.ok) {
        const error = await response.json().catch(() => null);
        throw new NotionError(response.status, 'Notion HTTP ' + response.status + (error?.message ? ' · ' + error.message : ''));
      }
      return response.json() as Promise<T>;
    }
  }
}

function delay(milliseconds: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

export async function syncBookToNotion(
  book: Book,
  client: NotionClient,
  database: Database,
  titleAlias?: Record<string, string>,
): Promise<SyncResult> {
  const title = titleAlias && Object.hasOwn(titleAlias, book.title) ? titleAlias[book.title] || book.title : book.title;

  try {
    const items = pairNotesWithHighlights(book.highlights);
    const page = await findOrCreatePage(client, database, title, book.author);
    const existing = extractExistingQuotes(await client.getPageBlocks(page.id));
    const pending = items.filter(item => {
      const normalized = normalizeText(item.text);
      if (!normalized || existing.has(normalized)) return false;
      existing.add(normalized);
      return true;
    });

    await client.appendBlocks(page.id, pending.map(buildClippingBlocks));
    return { bookTitle: title, added: pending.length, skipped: items.length - pending.length };
  } catch (error) {
    return { bookTitle: title, added: 0, skipped: 0, error: error instanceof Error ? error.message : String(error) };
  }
}

async function findOrCreatePage(client: NotionClient, database: Database, title: string, author: string): Promise<NotionPage> {
  const exact = await client.queryPageByTitle(database, title);
  if (exact) return exact;

  const normalized = normalizeText(title);
  const matches = (await client.queryAllPages(database)).filter(page => {
    const property = page.properties[database.titleProperty] as { title?: NotionRichText[] } | undefined;
    return normalizeText(plainText(property?.title)) === normalized;
  });
  if (matches.length > 1) throw new Error('Notion 中有多个归一化后同名的页面：' + title);

  return matches[0] ?? client.createPage(database, title, author);
}

function plainText(richText?: NotionRichText[]): string {
  return (richText ?? []).map(run => run.plain_text ?? run.text?.content ?? '').join('');
}

function blockText(block: NotionBlock): string {
  return plainText((block[block.type] as { rich_text?: NotionRichText[] } | undefined)?.rich_text);
}

function extractExistingQuotes(blocks: NotionBlock[]): Set<string> {
  const quotes = new Set<string>();
  for (let index = 0; index < blocks.length; index++) {
    if (blocks[index].type !== 'quote') continue;
    const text = blockText(blocks[index]);
    const next = blocks[index + 1];
    quotes.add(normalizeText(text));
    const inlineNotes = text.split(NOTE_SEPARATOR);
    quotes.add(normalizeText(inlineNotes[0]));
    for (const note of inlineNotes.slice(1)) {
      quotes.add(normalizeText(inlineNotes[0] + NOTE_SEPARATOR + note));
    }
    if (next?.type === 'paragraph') {
      const note = blockText(next).trimStart();
      if (note.startsWith('📝 ')) quotes.add(normalizeText(text + '\n\n' + note));
    }
  }
  return quotes;
}

function pairNotesWithHighlights(clippings: Clipping[]): Clipping[] {
  const items: Clipping[] = [];
  for (const clipping of clippings) {
    const previous = items.at(-1);
    if (clipping.isNote && previous && !previous.isNote && notesBelongToHighlight(previous, clipping)) {
      previous.text += NOTE_SEPARATOR + clipping.text;
    } else {
      items.push({ ...clipping });
    }
  }
  return items;
}

function notesBelongToHighlight(highlight: Clipping, note: Clipping): boolean {
  if (note.location && highlight.location) return rangesOverlap(note.location, highlight.location);
  if (note.page && highlight.page) return rangesOverlap(note.page, highlight.page);
  return false;
}

function rangesOverlap(a: string, b: string): boolean {
  const range = /^\s*(\d+)(?:-(\d+))?/;
  const first = a.match(range);
  const second = b.match(range);
  if (!first || !second) return a === b;
  return Number(first[1]) <= Number(second[2] ?? second[1]) && Number(second[1]) <= Number(first[2] ?? first[1]);
}

function buildClippingBlocks(item: Clipping): NotionBlock[] {
  const blocks: NotionBlock[] = [
    { type: 'divider', divider: {} },
    { type: 'quote', quote: { rich_text: splitText(item.text) } },
  ];

  const date = new Date(item.date);
  if (!Number.isNaN(date.getTime())) {
    const formatted = date.toLocaleString('zh-CN', {
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
    });
    blocks.push({
      type: 'paragraph',
      paragraph: {
        rich_text: [{
          type: 'text',
          text: { content: 'Added on ' + formatted },
          annotations: { italic: true, color: 'gray' },
        }],
      },
    });
  }
  return blocks;
}

function splitText(text: string): NotionRichText[] {
  const chunks: NotionRichText[] = [];
  for (let start = 0; start < text.length;) {
    let end = Math.min(start + MAX_TEXT_LENGTH, text.length);
    if (end < text.length && /[\uD800-\uDBFF]/.test(text[end - 1])) end--;
    chunks.push({ type: 'text', text: { content: text.slice(start, end) } });
    start = end;
  }
  return chunks;
}

function normalizeText(text: string): string {
  return text.normalize('NFC').toLowerCase().replace(/ß/g, 'ss').replace(/ς/g, 'σ').replace(/\s+/g, ' ').trim();
}
