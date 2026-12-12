import {
  Book,
  Clipping,
  SyncResult,
  NotionPage,
  NotionBlock,
  NotionDatabase,
  NotionQueryResponse,
  NotionBlockListResponse,
  NotionRichText,
  NotionTitleProperty,
} from '@/types';

const NOTION_API_BASE = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';
const MAX_TEXT_LENGTH = 2000;
const MAX_RETRIES = 3;
const BLOCK_CHUNK_SIZE = 100;

export class NotionClient {
  private headers: HeadersInit;

  constructor(token: string) {
    this.headers = {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
      'Notion-Version': NOTION_VERSION,
    };
  }

  async testConnection(): Promise<boolean> {
    try {
      const response = await this.fetchWithRetry(`${NOTION_API_BASE}/users/me`);
      return response.ok;
    } catch {
      return false;
    }
  }

  async getDatabase(databaseId: string): Promise<NotionDatabase> {
    const response = await this.fetchWithRetry(
      `${NOTION_API_BASE}/databases/${databaseId}`
    );
    if (!response.ok) {
      throw new Error(`Database not found: ${databaseId}`);
    }
    return response.json();
  }

  async queryPageByTitle(databaseId: string, title: string): Promise<NotionPage | null> {
    const response = await this.fetchWithRetry(
      `${NOTION_API_BASE}/databases/${databaseId}/query`,
      {
        method: 'POST',
        body: JSON.stringify({
          filter: {
            property: '书名',
            title: {
              equals: title,
            },
          },
          page_size: 1,
        }),
      }
    );

    const data: NotionQueryResponse = await response.json();
    return data.results && data.results.length > 0 ? data.results[0] : null;
  }

  async queryAllPageTitles(databaseId: string): Promise<Map<string, string>> {
    const titles = new Map<string, string>();
    let hasMore = true;
    let startCursor: string | undefined;

    while (hasMore) {
      const body: Record<string, unknown> = { page_size: 100 };
      if (startCursor) body.start_cursor = startCursor;

      const response = await this.fetchWithRetry(
        `${NOTION_API_BASE}/databases/${databaseId}/query`,
        {
          method: 'POST',
          body: JSON.stringify(body),
        }
      );

      const data: NotionQueryResponse = await response.json();

      for (const page of data.results || []) {
        const title = extractTitle(page);
        if (title) {
          titles.set(page.id, title);
        }
      }

      hasMore = data.has_more;
      startCursor = data.next_cursor ?? undefined;
    }

    return titles;
  }

  async createPage(databaseId: string, title: string, author: string): Promise<NotionPage> {
    const response = await this.fetchWithRetry(`${NOTION_API_BASE}/pages`, {
      method: 'POST',
      body: JSON.stringify({
        parent: { database_id: databaseId },
        properties: {
          '书名': {
            title: [{ text: { content: title } }],
          },
          '作者': {
            rich_text: author ? [{ text: { content: author } }] : [],
          },
        },
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(`Failed to create page: ${error.message}`);
    }

    return response.json();
  }

  async getPageBlocks(pageId: string): Promise<NotionBlock[]> {
    const blocks: NotionBlock[] = [];
    let hasMore = true;
    let startCursor: string | undefined;

    while (hasMore) {
      const url = startCursor
        ? `${NOTION_API_BASE}/blocks/${pageId}/children?start_cursor=${startCursor}`
        : `${NOTION_API_BASE}/blocks/${pageId}/children`;

      const response = await this.fetchWithRetry(url);
      const data: NotionBlockListResponse = await response.json();

      blocks.push(...(data.results || []));
      hasMore = data.has_more;
      startCursor = data.next_cursor ?? undefined;
    }

    return blocks;
  }

  async appendBlocks(pageId: string, blocks: NotionBlock[]): Promise<void> {
    // Split into chunks of 100 blocks (Notion API limit)
    for (let i = 0; i < blocks.length; i += BLOCK_CHUNK_SIZE) {
      const chunk = blocks.slice(i, i + BLOCK_CHUNK_SIZE);
      const response = await this.fetchWithRetry(
        `${NOTION_API_BASE}/blocks/${pageId}/children`,
        {
          method: 'PATCH',
          body: JSON.stringify({ children: chunk }),
        }
      );

      if (!response.ok) {
        const error = await response.json();
        throw new Error(`Failed to append blocks: ${error.message}`);
      }
    }
  }

  private async fetchWithRetry(
    url: string,
    options?: RequestInit,
    retries = 0
  ): Promise<Response> {
    try {
      const response = await fetch(url, {
        ...options,
        headers: this.headers,
      });

      if (response.status === 429 && retries < MAX_RETRIES) {
        const retryAfter = parseInt(response.headers.get('Retry-After') || '1');
        await new Promise(resolve => setTimeout(resolve, retryAfter * 1000));
        return this.fetchWithRetry(url, options, retries + 1);
      }

      if (response.status >= 500 && retries < MAX_RETRIES) {
        await new Promise(resolve => setTimeout(resolve, 1000 * (retries + 1)));
        return this.fetchWithRetry(url, options, retries + 1);
      }

      return response;
    } catch (error) {
      if (retries < MAX_RETRIES) {
        await new Promise(resolve => setTimeout(resolve, 1000 * (retries + 1)));
        return this.fetchWithRetry(url, options, retries + 1);
      }
      throw error;
    }
  }
}

export async function syncBookToNotion(
  book: Book,
  client: NotionClient,
  databaseId: string,
  titleAlias?: Record<string, string>
): Promise<SyncResult> {
  const title = titleAlias?.[book.title] || book.title;

  try {
    const page = await findOrCreatePage(client, databaseId, title, book.author);
    const newItems = await computeNewItems(client, page.id, book.highlights);

    if (newItems.length > 0) {
      const blocks = newItems.flatMap(buildClippingBlocks);
      await client.appendBlocks(page.id, blocks);
    }

    return {
      bookTitle: title,
      added: newItems.length,
      skipped: book.highlights.length - newItems.length,
    };
  } catch (error) {
    return {
      bookTitle: title,
      added: 0,
      skipped: 0,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function findOrCreatePage(
  client: NotionClient,
  databaseId: string,
  title: string,
  author: string
): Promise<NotionPage> {
  // 1. 精确匹配
  const exact = await client.queryPageByTitle(databaseId, title);
  if (exact) return exact;

  // 2. 模糊匹配：遍历所有页面标题，做归一化比对
  const allTitles = await client.queryAllPageTitles(databaseId);
  const normalizedTarget = normalizeText(title);

  for (const [pageId, pageTitle] of allTitles) {
    if (normalizeText(pageTitle) === normalizedTarget) {
      return { id: pageId, properties: {} };
    }
  }

  // 3. 都不匹配则创建新页面
  return client.createPage(databaseId, title, author);
}

async function computeNewItems(
  client: NotionClient,
  pageId: string,
  highlights: Clipping[]
): Promise<Clipping[]> {
  const existingBlocks = await client.getPageBlocks(pageId);
  const existingTexts = extractExistingQuotes(existingBlocks);

  const items = pairNotesWithHighlights(highlights);

  return items.filter(item => {
    const normalized = normalizeText(item.text);
    return normalized && !existingTexts.has(normalized);
  });
}

function extractTitle(page: NotionPage): string {
  const prop = page.properties['书名'] as NotionTitleProperty | undefined;
  return prop?.title?.[0]?.plain_text ?? '';
}

function extractExistingQuotes(blocks: NotionBlock[]): Set<string> {
  const quotes = new Set<string>();

  for (const block of blocks) {
    if (block.type === 'quote') {
      const richText = (block.quote as { rich_text?: NotionRichText[] })?.rich_text || [];
      const text = richText.map(rt => rt.plain_text || '').join('');
      if (text) {
        quotes.add(normalizeText(text));
      }
    }
  }

  return quotes;
}

function pairNotesWithHighlights(clippings: Clipping[]): Clipping[] {
  const items: Clipping[] = [];

  for (const clipping of clippings) {
    if (
      clipping.isNote &&
      items.length > 0 &&
      !items[items.length - 1].isNote &&
      notesBelongToHighlight(items[items.length - 1], clipping)
    ) {
      // This is a note for the previous highlight
      items[items.length - 1] = {
        ...items[items.length - 1],
        text: items[items.length - 1].text + '\n\n📝 ' + clipping.text,
      };
    } else {
      items.push(clipping);
    }
  }

  return items;
}

function notesBelongToHighlight(highlight: Clipping, note: Clipping): boolean {
  if (note.location && highlight.location) {
    return rangesOverlap(note.location, highlight.location);
  }
  if (note.page && highlight.page) {
    return rangesOverlap(note.page, highlight.page);
  }
  return false;
}

function rangesOverlap(a: string, b: string): boolean {
  const [aStart, aEnd] = parseRange(a);
  const [bStart, bEnd] = parseRange(b);

  if (aStart === null || bStart === null || aEnd === null || bEnd === null) {
    return a === b;
  }

  return aStart <= bEnd && bStart <= aEnd;
}

function parseRange(value: string): [number | null, number | null] {
  const match = value.match(/^\s*(\d+)(?:-(\d+))?/);
  if (!match) return [null, null];

  const start = parseInt(match[1]);
  const end = match[2] ? parseInt(match[2]) : start;

  return [start, end];
}

function buildClippingBlocks(item: Clipping): NotionBlock[] {
  const blocks: NotionBlock[] = [
    { type: 'divider', divider: {} },
    {
      type: 'quote',
      quote: {
        rich_text: splitText(item.text),
      },
    },
  ];

  if (item.date) {
    const formatted = formatDate(item.date);
    if (formatted) {
      blocks.push({
        type: 'paragraph',
        paragraph: {
          rich_text: [
            {
              type: 'text',
              text: { content: `Added on ${formatted}` },
              annotations: { italic: true, color: 'gray' },
            },
          ],
        },
      });
    }
  }

  return blocks;
}

function splitText(text: string): NotionRichText[] {
  const chunks: NotionRichText[] = [];
  for (let i = 0; i < text.length; i += MAX_TEXT_LENGTH) {
    chunks.push({
      type: 'text',
      text: { content: text.slice(i, i + MAX_TEXT_LENGTH) },
    });
  }
  return chunks;
}

function normalizeText(text: string): string {
  return text.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();
}

function formatDate(date: string): string {
  try {
    const parsed = new Date(date);
    if (isNaN(parsed.getTime())) return '';

    return parsed.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}
