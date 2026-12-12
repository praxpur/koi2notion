import type { Book, Clipping } from '../types';

const WEEKDAY_PATTERN = /星期[一二三四五六日天]|周[一二三四五六日天]/g;
const CN_PAGE_PATTERN = /第\s*([\d-]+)\s*页/;
const CN_LOCATION_PATTERN = /位置\s*#?([\d-]+)/;
const CN_DATE_PATTERN = /(\d{4})年(\d{1,2})月(\d{1,2})日(?:\D*(上午|下午)\s*(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/;

export function parseClippings(rawText: string): Book[] {
  const sections = rawText.split('==========').filter(s => s.trim());
  const booksMap = new Map<string, Book>();

  for (const section of sections) {
    const lines = section.trim().split(/\r?\n/).filter(l => l.trim());

    if (lines.length < 3) continue;

    const { author, title } = parseAuthorAndTitle(lines[0]);
    const { page, location, date, isNote } = parseMetadata(lines[1]);
    const text = lines.slice(2).join('\n').trim();

    if (!text) continue;

    const clipping: Clipping = {
      text,
      page,
      location,
      date,
      isNote,
    };

    const key = title;
    if (!booksMap.has(key)) {
      booksMap.set(key, {
        title,
        author,
        highlights: [],
      });
    }

    booksMap.get(key)!.highlights.push(clipping);
  }

  return Array.from(booksMap.values());
}

function parseAuthorAndTitle(line: string): { author: string; title: string } {
  const matches = line.match(/\(([^)]+)\)/g);
  let author = '';
  let title = line.trim();

  if (matches && matches.length > 0) {
    const lastMatch = matches[matches.length - 1];
    author = lastMatch.slice(1, -1);

    if (line.endsWith(lastMatch)) {
      title = line.slice(0, -lastMatch.length).trim();
    } else {
      title = line.replace(lastMatch, '').trim();
    }
  }

  title = title.replace(/\(\)/g, '').trim();

  if (author.toLowerCase() === 'unknown' || author === '未知') {
    author = '';
  }

  return { author, title };
}

function parseMetadata(line: string): {
  page: string;
  location: string;
  date: string;
  isNote: boolean;
} {
  const parts = line.split('|').map(p => p.trim());
  let page = '';
  let location = '';
  let date = '';
  let isNote = false;

  for (const part of parts) {
    const lower = part.toLowerCase();

    if (lower.includes('note') || lower.includes('笔记')) {
      isNote = true;
    }

    if (lower.includes('page')) {
      const match = part.match(/page\s*#?([\d-]+)/i);
      if (match) page = match[1];
    } else if (part.includes('页')) {
      const match = part.match(CN_PAGE_PATTERN);
      if (match) page = match[1];
    }

    if (lower.includes('location')) {
      const match = part.match(/location\s*#?([\d-]+)/i);
      if (match) location = match[1];
    } else if (part.includes('位置')) {
      const match = part.match(CN_LOCATION_PATTERN);
      if (match) location = match[1];
    }

    if (lower.includes('added on')) {
      date = parseDate(part.replace(/added on/i, '').trim());
    } else if (part.includes('添加于')) {
      date = parseDate(part.split('添加于')[1].trim());
    }
  }

  return { page, location, date, isNote };
}

function parseDate(dateStr: string): string {
  if (!dateStr) return '';

  const cleaned = dateStr.replace(WEEKDAY_PATTERN, ' ').trim();
  const match = cleaned.match(CN_DATE_PATTERN);

  if (match) {
    const [_, year, month, day, meridiem, hourStr, minuteStr, secondStr] = match;
    let hour = hourStr ? parseInt(hourStr) : 0;

    if (meridiem === '下午' && hour < 12) {
      hour += 12;
    } else if (meridiem === '上午' && hour === 12) {
      hour = 0;
    }

    const date = new Date(
      parseInt(year),
      parseInt(month) - 1,
      parseInt(day),
      hour,
      parseInt(minuteStr || '0'),
      parseInt(secondStr || '0')
    );

    return date.toLocaleString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    });
  }

  // Try parsing English date
  try {
    const date = new Date(cleaned);
    if (!isNaN(date.getTime())) {
      return date.toLocaleString('en-US', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true,
      });
    }
  } catch {}

  return '';
}
