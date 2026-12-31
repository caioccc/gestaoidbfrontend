import React from 'react';
import {
  IconAlertTriangle,
  IconChevronRight,
  IconCircleCheck,
  IconInfoCircle,
} from '@tabler/icons-react';

export type SummaryStripVariant = 'warn' | 'good' | 'info' | 'neutral';

export interface SummaryStripLink {
  label: string;
  href?: string;
  targetId?: string;
  onClick?: () => void;
}

interface SummaryStripProps {
  variant?: SummaryStripVariant;
  /** Uma frase de resumo. */
  message: React.ReactNode;
  /** Link principal à direita (ex.: "Ver escala"). */
  link?: SummaryStripLink | null;
  /** Ação à direita (ex.: desfazer registro), com contrato de botão. */
  action?: React.ReactNode;
  /** Pendências nomeadas e clicáveis. */
  items?: SummaryStripLink[];
  itemsLabel?: string;
  moreLabel?: string;
  onShowMore?: () => void;
  compact?: boolean;
  ariaLabel?: string;
  className?: string;
}

const VARIANT_ICONS = {
  warn: IconAlertTriangle,
  good: IconCircleCheck,
  info: IconInfoCircle,
  neutral: IconInfoCircle,
} as const;

function resolveHref(item: SummaryStripLink): string | undefined {
  return item.href ?? (item.targetId ? `#${item.targetId}` : undefined);
}

function scrollToTarget(item: SummaryStripLink): boolean {
  if (!item.targetId || typeof document === 'undefined') return false;
  const element = document.getElementById(item.targetId);
  if (!element || typeof element.scrollIntoView !== 'function') return false;
  element.scrollIntoView({ behavior: 'smooth', block: 'start' });
  return true;
}

/**
 * Faixa de resumo (atenção, tudo certo ou informação): uma frase, um link
 * principal e pendências nomeadas clicáveis. Nunca usa a variante `good`
 * quando há pendências — nesse caso assume `warn`.
 */
export default function SummaryStrip({
  variant = 'neutral',
  message,
  link,
  action,
  items = [],
  itemsLabel,
  moreLabel,
  onShowMore,
  compact = false,
  ariaLabel,
  className,
}: SummaryStripProps) {
  const resolvedVariant: SummaryStripVariant = variant === 'good'
    && items.length > 0
    ? 'warn'
    : variant;
  const Icon = VARIANT_ICONS[resolvedVariant];

  const renderAction = (
    item: SummaryStripLink,
    className: string,
    withChevron: boolean,
  ) => {
    const href = resolveHref(item);
    const content = (
      <>
        {item.label}
        {withChevron ? (
          <IconChevronRight size={14} aria-hidden="true" />
        ) : null}
      </>
    );
    if (href) {
      return (
        <a
          className={className}
          href={href}
          onClick={(event) => {
            item.onClick?.();
            if (!item.targetId) return;
            if (scrollToTarget(item)) {
              event.preventDefault();
            } else if (!item.href) {
              event.preventDefault();
            }
          }}
        >
          {content}
        </a>
      );
    }
    if (item.onClick) {
      return (
        <button
          type="button"
          className={className}
          onClick={item.onClick}
        >
          {content}
        </button>
      );
    }
    return <span>{item.label}</span>;
  };

  return (
    <div
      role="status"
      aria-label={ariaLabel}
      className={`sched-summary sched-summary--${resolvedVariant}${
        compact ? ' sched-summary--compact' : ''
      }${className ? ` ${className}` : ''}`}
      data-variant={resolvedVariant}
    >
      <span className="sched-summary-icon" aria-hidden="true">
        <Icon size={18} />
      </span>
      <p className="sched-summary-message">{message}</p>
      {action ? <div className="sched-summary-action">{action}</div> : null}
      {link ? renderAction(link, 'sched-summary-link', true) : null}
      {items.length > 0 ? (
        <ul
          className="sched-summary-items"
          aria-label={itemsLabel}
        >
          {items.map((item, index) => (
            <li key={`${item.label}-${index}`}>
              {renderAction(item, 'sched-summary-item-link', false)}
            </li>
          ))}
        </ul>
      ) : null}
      {moreLabel ? (
        onShowMore ? (
          <button
            type="button"
            className="sched-summary-more"
            onClick={onShowMore}
          >
            {moreLabel}
          </button>
        ) : (
          <span>{moreLabel}</span>
        )
      ) : null}
    </div>
  );
}
