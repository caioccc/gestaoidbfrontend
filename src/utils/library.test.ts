import { describe, expect, it } from 'vitest';
import { formatIsbn, naturalCompare, normalizeIsbn, sortBooksNaturally } from './library';

describe('library utils', () => {
  it('normalizes and formats isbn', () => {
    expect(normalizeIsbn('978-85-359-0277-5')).toBe('9788535902775');
    expect(formatIsbn('9788535902775')).toBe('978-8-5359-0277-5');
    expect(formatIsbn('0306406152')).toBe('0-306-40615-2');
  });

  it('compares natural strings', () => {
    expect(naturalCompare('Livro 2', 'Livro 10')).toBeLessThan(0);
    expect(naturalCompare('A10', 'A2')).toBeGreaterThan(0);
  });

  it('sorts books naturally by call number/title', () => {
    const sorted = sortBooksNaturally([
      { title: 'B', call_number: '220.2 B' },
      { title: 'A', call_number: '220.10 A' },
      { title: 'C', call_number: '220.2 A' },
    ]);
    expect(sorted.map((b) => b.call_number)).toEqual(['220.2 A', '220.2 B', '220.10 A']);
  });
});
