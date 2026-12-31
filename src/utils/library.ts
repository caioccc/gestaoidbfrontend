export function normalizeIsbn(value: string): string {
  return (value || '').replace(/[^0-9Xx]/g, '').toUpperCase();
}

export function formatIsbn(value: string): string {
  const raw = normalizeIsbn(value);
  if (raw.length === 13) return raw.replace(/(\d{3})(\d)(\d{4})(\d{4})(\d)/, '$1-$2-$3-$4-$5');
  if (raw.length === 10) return raw.replace(/(\d{1})(\d{3})(\d{5})([\dX])/, '$1-$2-$3-$4');
  return value || '';
}

export function naturalCompare(a: string, b: string): number {
  return (a || '').localeCompare(b || '', undefined, { numeric: true, sensitivity: 'base' });
}

export function sortBooksNaturally<T extends { title: string; authors?: string; call_number?: string }>(items: T[]): T[] {
  return [...items].sort((x, y) => {
    const c = naturalCompare(x.call_number || x.title, y.call_number || y.title);
    if (c !== 0) return c;
    return naturalCompare(x.title, y.title);
  });
}
