import type { SchedulingCopyResult } from '../../types/scheduling';

export function copySourceLabel(
  source?: { date: string; title: string } | null,
): string {
  if (!source) return '';
  const parts = source.date.split('-');
  const dayMonth = parts.length === 3
    ? `${parts[2]}/${parts[1]}`
    : source.date;
  return `${dayMonth} · ${source.title}`;
}

/** Mensagem calma da faixa pós-cópia (rascunho novo × merge). */
export function copyResultMessage(
  result: SchedulingCopyResult,
  messages: { draft: string; merge: string },
): string {
  const template = result.applied?.created === false
    ? messages.merge
    : messages.draft;
  return template.replace('{source}', copySourceLabel(result.source));
}
