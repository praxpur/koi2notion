import { readFile } from 'node:fs/promises';
import { dirname, isAbsolute, resolve } from 'node:path';
import type { Config } from './types';

function field(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export async function normalizeConfig(input: unknown, base: string): Promise<Config> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('配置必须是 JSON 对象');
  }

  const raw = input as Record<string, unknown>;
  const clippingsFile = field(raw.clippingsFile ?? raw.clippings_file);
  const interval = raw.watchInterval ?? raw.watch_interval ?? 300;
  if (typeof interval !== 'number' || !Number.isInteger(interval) || interval < 1 || interval > 2_147_483) {
    throw new Error('监听间隔必须是有效的正整数秒数');
  }

  let aliases: unknown = raw.titleAlias ?? raw.title_alias ?? null;
  if (aliases === '') aliases = null;
  if (typeof aliases === 'string') {
    const aliasPath = aliases;
    try {
      aliases = await readJson(resolve(base, aliasPath));
    } catch (error) {
      if (isAbsolute(aliasPath) || (error as NodeJS.ErrnoException).code !== 'ENOENT' || base === process.cwd()) {
        throw error;
      }
      aliases = await readJson(resolve(aliasPath));
    }
  }
  if (aliases !== null && (
    typeof aliases !== 'object' || Array.isArray(aliases) ||
    Object.values(aliases).some(value => typeof value !== 'string')
  )) {
    throw new Error('书名映射必须是由书名和目标书名组成的 JSON 对象');
  }

  return {
    notionToken: field(raw.notionToken ?? raw.notion_token),
    databaseId: field(raw.databaseId ?? raw.database_id),
    clippingsFile: clippingsFile ? resolve(base, clippingsFile) : '',
    titleAlias: aliases as Config['titleAlias'],
    watchInterval: interval,
  };
}

export async function readJson(file: string): Promise<unknown> {
  const text = await readFile(file, 'utf8');
  try {
    return JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new Error('无效的 JSON 文件 · ' + file);
  }
}

export async function loadConfig(file: string): Promise<Config> {
  return normalizeConfig(await readJson(file), dirname(file));
}

export function requireConfig(config: Config): void {
  if (!config.notionToken || !config.databaseId || !config.clippingsFile) {
    throw new Error('请提供 Notion Token、数据库 ID 和剪贴板文件路径');
  }
}
