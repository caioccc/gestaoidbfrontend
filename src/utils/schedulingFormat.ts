// Formatação de datas do módulo de escalas. Mantém a exibição no fuso local
// do navegador e evita depender de bibliotecas de locale adicionais.

export function formatVacancyCount(
  count: number,
  labels: { one: string; many: string },
): string {
  return `${count} ${count === 1 ? labels.one : labels.many}`;
}

export function monthParts(month: string): { year: number; monthIndex: number } {
  const [year, monthNumber] = month.split('-').map(Number);
  return { year, monthIndex: monthNumber - 1 };
}

export function shiftMonth(month: string, delta: number): string {
  const { year, monthIndex } = monthParts(month);
  const shifted = new Date(year, monthIndex + delta, 1);
  return `${shifted.getFullYear()}-${String(shifted.getMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(month: string, monthNames: string[]): string {
  const { year, monthIndex } = monthParts(month);
  return `${monthNames[monthIndex]} de ${year}`;
}

export function parseLocalDate(isoDate: string): Date {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(year, month - 1, day);
}

export function formatActivityDate(
  isoDate: string,
  startTime: string | null,
  weekdaysShort: string[],
  { withYear = false }: { withYear?: boolean } = {},
): string {
  const date = parseLocalDate(isoDate);
  const [year, month, day] = isoDate.split('-');
  const weekday = weekdaysShort[date.getDay()] ?? '';
  const time = startTime ? startTime.slice(0, 5) : null;
  const dateLabel = withYear ? `${day}/${month}/${year}` : `${day}/${month}`;
  return `${weekday}, ${dateLabel}${time ? ` · ${time}` : ''}`;
}

export function formatUpdatedAt(isoTimestamp: string | null): string {
  if (!isoTimestamp) return '—';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

const INTL_LOCALES: Record<string, string> = {
  'pt-br': 'pt-BR',
  en: 'en-US',
  es: 'es-ES',
};

/**
 * Exibe um timestamp no fuso da igreja (America/Sao_Paulo), sem depender do
 * fuso local do navegador. Usado no comprovante de registro de ausência.
 */
export function formatSchedulingTimestamp(
  isoTimestamp: string | null | undefined,
  locale: string = 'pt-br',
): string {
  if (!isoTimestamp) return '—';
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '—';
  try {
    return new Intl.DateTimeFormat(INTL_LOCALES[locale] ?? 'pt-BR', {
      timeZone: 'America/Sao_Paulo',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  } catch {
    return '—';
  }
}
