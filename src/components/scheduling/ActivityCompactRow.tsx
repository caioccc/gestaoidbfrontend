import React from 'react';
import Link from 'next/link';
import { IconChevronRight } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import StatusBadge from './StatusBadge';
import type { StatusKey } from './statusVisuals';

interface ActivityCompactRowProps {
  href: string;
  dateLabel: string;
  title: string;
  status: StatusKey;
  /** Sub-linha opcional (ex.: "Na igreja: falta 1 confirmação em …"). */
  subline?: React.ReactNode;
  /** Rótulo acessível do link; padrão "Ver atividade: <título>". */
  actionLabel?: string;
  className?: string;
}

/**
 * Linha compacta para atividades "Escala completa" ou "Não precisa de escala".
 * A linha inteira é um link com nome acessível.
 */
export default function ActivityCompactRow({
  href,
  dateLabel,
  title,
  status,
  subline,
  actionLabel,
  className,
}: ActivityCompactRowProps) {
  const { t } = useLanguage();
  const accessible = actionLabel
    ?? t.scheduling.openActivityNamed.replace('{title}', title);

  return (
    <Link
      href={href}
      className={`sched-compact-row${className ? ` ${className}` : ''}`}
      aria-label={accessible}
    >
      <span className="sched-compact-date">{dateLabel}</span>
      <span className="sched-compact-main">
        <span className="sched-compact-title">{title}</span>
        {subline ? <span className="sched-compact-sub">{subline}</span> : null}
      </span>
      <StatusBadge status={status} size="sm" />
      <IconChevronRight
        size={16}
        className="sched-chevron"
        aria-hidden="true"
      />
    </Link>
  );
}
