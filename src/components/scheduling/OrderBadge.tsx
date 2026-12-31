import React from 'react';
import { useLanguage } from '../../i18n';
import {
  formatOrdinalNumber,
  ordinalWord,
} from '../../utils/schedulingFormat';

interface OrderBadgeProps {
  /** Posição de apresentação, começando em 1. */
  order: number;
  size?: 'sm' | 'md';
  /** Nome do grupo/unidade incluído no texto acessível. */
  name?: string;
  /** Mostra a legenda visível "Ordem de apresentação". */
  withLegend?: boolean;
  className?: string;
}

/**
 * Selo "1º"/"2º" da ordem de apresentação. O texto acessível traz a ordem
 * por extenso e, quando fornecida, o nome do grupo ("Ordem de apresentação:
 * primeiro lugar — Águia da Paz").
 */
export default function OrderBadge({
  order,
  size = 'md',
  name,
  withLegend = false,
  className,
}: OrderBadgeProps) {
  const { t, locale } = useLanguage();
  const ordinal = formatOrdinalNumber(order, locale);
  const spelled = ordinalWord(order, t.scheduling.ordinalWords, locale);
  const accessible = name
    ? t.scheduling.orderAccessibleNamed
      .replace('{order}', spelled)
      .replace('{name}', name)
    : t.scheduling.orderAccessible.replace('{order}', spelled);

  return (
    <span className={`sched-order${className ? ` ${className}` : ''}`}>
      <span
        className={`sched-order-badge${
          size === 'sm' ? ' sched-order-badge--sm' : ''
        }`}
        role="img"
        aria-label={accessible}
      >
        {ordinal}
      </span>
      {withLegend ? (
        <span className="sched-order-caption">
          {t.scheduling.presentationOrder}
        </span>
      ) : null}
    </span>
  );
}
