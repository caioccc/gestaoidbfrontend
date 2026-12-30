import React from 'react';
import { useLanguage } from '../../i18n';
import SummaryStrip, { type SummaryStripLink } from './SummaryStrip';

interface AttentionSummary {
  activities: number;
  attention: number;
  ready: number;
}

export interface AttentionBandItem {
  label: string;
  href?: string;
  targetId?: string;
}

interface AttentionBandProps {
  summary: AttentionSummary;
  attentionItems?: Array<string | AttentionBandItem>;
  onShowMore?: () => void;
}

/**
 * Compatibilidade com a faixa de atenção anterior: adapta `summary` e
 * `attentionItems` para o `SummaryStrip`. Nunca usa "escala completa"/variante
 * `good` quando há pendência.
 */
export default function AttentionBand({
  summary,
  attentionItems = [],
  onShowMore,
}: AttentionBandProps) {
  const { t } = useLanguage();

  if (summary.activities === 0) {
    return null;
  }

  const items: SummaryStripLink[] = attentionItems.map((item) => (
    typeof item === 'string' ? { label: item } : item
  ));
  const hasAttention = summary.attention > 0 || items.length > 0;
  const attentionCount = summary.attention > 0
    ? summary.attention
    : items.length;
  const title = hasAttention
    ? `${attentionCount} ${
      attentionCount === 1
        ? t.scheduling.attentionOne
        : t.scheduling.attentionMany
    }`
    : t.scheduling.attentionNothing;
  const namedItems = items.slice(0, 5);
  const remaining = Math.max(items.length - namedItems.length, 0);
  const moreLabel = remaining > 0
    ? (
      remaining === 1
        ? t.scheduling.attentionMoreOne
        : t.scheduling.attentionMoreMany
    ).replace('{count}', String(remaining))
    : undefined;

  return (
    <SummaryStrip
      variant={hasAttention ? 'warn' : 'good'}
      compact={!hasAttention}
      ariaLabel={title}
      message={hasAttention ? (
        <>
          <strong>{title}</strong>{' '}
          <span>{t.scheduling.attentionHint}</span>
        </>
      ) : (
        <>
          <span>{t.scheduling.attentionNothing}</span>{' '}
          <span>{t.scheduling.attentionNothingDetail}</span>
        </>
      )}
      items={hasAttention ? namedItems : []}
      itemsLabel={hasAttention ? t.scheduling.attentionListLabel : undefined}
      moreLabel={moreLabel}
      onShowMore={onShowMore}
    />
  );
}
