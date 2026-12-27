import React from 'react';
import { useLanguage } from '../../i18n';
import {
  STATUS_VISUALS,
  statusLabel,
  type StatusKey,
} from './statusVisuals';

export type StatusBadgeSize = 'sm' | 'md' | 'lg';

interface StatusBadgeProps {
  status: StatusKey;
  size?: StatusBadgeSize;
  /** Contagem dinâmica para OPEN_SLOTS ("Falta 1 pessoa"/"Faltam N pessoas"). */
  missingCount?: number;
  /** Contagem dinâmica para PENDING_CONFIRMATION. */
  pendingCount?: number;
  className?: string;
}

/**
 * Status sempre com ícone + texto + cor (nunca só cor), em caixa de frase.
 * Os rótulos e ícones vêm de `statusVisuals.tsx` (fonte única).
 */
export default function StatusBadge({
  status,
  size = 'md',
  missingCount,
  pendingCount,
  className,
}: StatusBadgeProps) {
  const { t } = useLanguage();
  const label = statusLabel(status, t.scheduling, {
    missingCount,
    pendingCount,
  });
  const visual = STATUS_VISUALS[status] ?? STATUS_VISUALS.NO_SCALE;
  const Icon = visual.icon;
  const iconSize = size === 'sm' ? 12 : 14;

  return (
    <span
      className={`sched-status sched-status--${visual.tone} sched-status--${size}${
        className ? ` ${className}` : ''
      }`}
      data-status={status}
      data-tone={visual.tone}
      aria-label={`${t.scheduling.statusLabel}: ${label}`}
    >
      <Icon size={iconSize} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
