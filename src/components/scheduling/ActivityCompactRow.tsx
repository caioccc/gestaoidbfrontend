import React, { useState } from 'react';
import Link from 'next/link';
import { IconChevronDown } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import type { SchedulingActivity } from '../../types/scheduling';
import ServiceCard from './ServiceCard';
import StatusBadge from './StatusBadge';
import type { StatusKey } from './statusVisuals';

interface ActivityCompactRowProps {
  href: string;
  dateLabel: string;
  title: string;
  status: StatusKey;
  /** Atividade completa para expandir os detalhes na própria linha. */
  activity: SchedulingActivity;
  /** Sub-linha opcional (ex.: "Na igreja: falta 1 confirmação em …"). */
  subline?: React.ReactNode;
  /** Rótulo acessível do link; padrão "<Ver escala|Ver atividade>: <título>". */
  actionLabel?: string;
  className?: string;
}

/**
 * Linha compacta para atividades "Escala completa", "Não precisa de escala"
 * ou já realizadas. Expande os detalhes da própria atividade no local (mesmo
 * corpo do cartão) sem abrir a página completa; o link direto continua
 * disponível ao lado.
 */
export default function ActivityCompactRow({
  href,
  dateLabel,
  title,
  status,
  activity,
  subline,
  actionLabel,
  className,
}: ActivityCompactRowProps) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const openLabel = activity.requires_scale
    ? t.scheduling.serviceCardOpen
    : t.scheduling.serviceCardOpenActivity;
  const accessible = actionLabel ?? `${openLabel}: ${title}`;
  const detailsId = `compact-details-${activity.id}`;

  return (
    <div
      className={`sched-compact-item${
        expanded ? ' sched-compact-item--expanded' : ''
      }${className ? ` ${className}` : ''}`}
    >
      <div className="sched-compact-row">
        <span className="sched-compact-date">{dateLabel}</span>
        <span className="sched-compact-main">
          <span className="sched-compact-title">{title}</span>
          {subline ? <span className="sched-compact-sub">{subline}</span> : null}
        </span>
        <StatusBadge status={status} size="sm" />
        <span className="sched-compact-actions">
          <button
            type="button"
            className="sched-btn sched-btn--ghost sched-btn--sm sched-compact-toggle"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            aria-controls={detailsId}
            aria-label={`${
              expanded
                ? t.scheduling.hideDetailsAction
                : t.scheduling.showDetailsAction
            }: ${title}`}
            style={{ minHeight: 48 }}
          >
            <IconChevronDown
              size={16}
              aria-hidden="true"
              style={{
                transform: expanded ? 'rotate(180deg)' : undefined,
              }}
            />
            {expanded
              ? t.scheduling.hideDetailsAction
              : t.scheduling.showDetailsAction}
          </button>
          <Link
            href={href}
            className="sched-btn sched-btn--secondary sched-btn--sm"
            aria-label={accessible}
            style={{ minHeight: 48, textDecoration: 'none' }}
          >
            {openLabel}
          </Link>
        </span>
      </div>
      {expanded ? (
        <div id={detailsId} className="sched-compact-details">
          <ServiceCard activity={activity} embedded />
        </div>
      ) : null}
    </div>
  );
}
