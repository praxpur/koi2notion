import { describe, it, expect } from 'vitest';
import { parseClippings } from './parser';

describe('parseClippings', () => {
  it('解析英文格式的剪贴板', () => {
    const raw = [
      'The Great Book (John Doe)',
      '- Your Highlight on Page 10 | Location 200-210 | Added on Monday, 1 January 2024 10:30:00',
      '',
      'This is a highlight text',
      '==========',
    ].join('\n');

    const books = parseClippings(raw);

    expect(books).toHaveLength(1);
    expect(books[0].title).toBe('The Great Book');
    expect(books[0].author).toBe('John Doe');
    expect(books[0].highlights).toHaveLength(1);

    const clip = books[0].highlights[0];
    expect(clip.text).toBe('This is a highlight text');
    expect(clip.page).toBe('10');
    expect(clip.location).toBe('200-210');
    expect(clip.isNote).toBe(false);
  });

  it('解析中文格式的剪贴板', () => {
    const raw = [
      '三体 (刘慈欣)',
      '- 您在位置 #1234-1240 的标注 | 添加于 2024年3月15日星期五 下午2:30:00',
      '',
      '这是中文高亮内容',
      '==========',
    ].join('\n');

    const books = parseClippings(raw);

    expect(books).toHaveLength(1);
    expect(books[0].title).toBe('三体');
    expect(books[0].author).toBe('刘慈欣');

    const clip = books[0].highlights[0];
    expect(clip.text).toBe('这是中文高亮内容');
    expect(clip.location).toBe('1234-1240');
    expect(clip.isNote).toBe(false);
  });

  it('识别笔记（Note）类型', () => {
    const raw = [
      'Book (Author)',
      '- Your Note on Page 5 | Location 100 | Added on Monday, 1 January 2024 10:00:00',
      '',
      'This is a note',
      '==========',
    ].join('\n');

    const books = parseClippings(raw);
    expect(books[0].highlights[0].isNote).toBe(true);
  });

  it('识别中文笔记类型', () => {
    const raw = [
      '书 (作者)',
      '- 您在位置 #100 的笔记 | 添加于 2024年1月1日星期一 上午10:00:00',
      '',
      '这是一条笔记',
      '==========',
    ].join('\n');

    const books = parseClippings(raw);
    expect(books[0].highlights[0].isNote).toBe(true);
  });

  it('按书名分组多本书', () => {
    const raw = [
      'Book A (Author A)',
      '- Your Highlight on Page 1 | Location 10-20 | Added on Monday, 1 January 2024 10:00:00',
      '',
      'Highlight A',
      '==========',
      'Book B (Author B)',
      '- Your Highlight on Page 2 | Location 30-40 | Added on Monday, 1 January 2024 11:00:00',
      '',
      'Highlight B',
      '==========',
    ].join('\n');

    const books = parseClippings(raw);
    expect(books).toHaveLength(2);
    expect(books[0].title).toBe('Book A');
    expect(books[1].title).toBe('Book B');
  });

  it('同一本书的多条高亮合并', () => {
    const raw = [
      'Book (Author)',
      '- Your Highlight on Page 1 | Location 10-20 | Added on Monday, 1 January 2024 10:00:00',
      '',
      'First highlight',
      '==========',
      'Book (Author)',
      '- Your Highlight on Page 2 | Location 30-40 | Added on Monday, 1 January 2024 11:00:00',
      '',
      'Second highlight',
      '==========',
    ].join('\n');

    const books = parseClippings(raw);
    expect(books).toHaveLength(1);
    expect(books[0].highlights).toHaveLength(2);
  });

  it('忽略空文本的剪贴板', () => {
    const raw = [
      'Book (Author)',
      '- Your Highlight on Page 1 | Location 10-20 | Added on Monday, 1 January 2024 10:00:00',
      '',
      '',
      '==========',
    ].join('\n');

    const books = parseClippings(raw);
    expect(books).toHaveLength(0);
  });

  it('处理 unknown 作者', () => {
    const raw = [
      'Book (Unknown)',
      '- Your Highlight on Page 1 | Location 10-20 | Added on Monday, 1 January 2024 10:00:00',
      '',
      'Highlight',
      '==========',
    ].join('\n');

    const books = parseClippings(raw);
    expect(books[0].author).toBe('');
  });

  it('处理标题中带括号的情况', () => {
    const raw = [
      'The Book (2nd Edition) (John Doe)',
      '- Your Highlight on Page 1 | Location 10-20 | Added on Monday, 1 January 2024 10:00:00',
      '',
      'Highlight',
      '==========',
    ].join('\n');

    const books = parseClippings(raw);
    expect(books[0].title).toBe('The Book (2nd Edition)');
    expect(books[0].author).toBe('John Doe');
  });

  it('解析中文日期（下午 12 小时制换算）', () => {
    const raw = [
      '书 (作者)',
      '- 您在位置 #100 的标注 | 添加于 2024年3月15日星期五 下午2:30:00',
      '',
      '高亮',
      '==========',
    ].join('\n');

    const books = parseClippings(raw);
    const date = books[0].highlights[0].date;
    // 下午2:30 应换算为 14:30
    expect(date).toContain('2:30:00 PM');
  });
});
