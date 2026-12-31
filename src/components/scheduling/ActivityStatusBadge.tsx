import React from 'react';
import StatusBadge from './StatusBadge';
import type { StatusKey } from './statusVisuals';

interface ActivityStatusBadgeProps {
  status: StatusKey;
  size?: 'sm' | 'md' | 'lg';
  missingCount?: number;
  pendingCount?: number;
}

/**
 * Situação da atividade sempre com texto + ícone + cor.
 * Mantido como nome de compatibilidade; delega para `StatusBadge`.
 */
export default function ActivityStatusBadge({
  status,
  size = 'md',
  missingCount,
  pendingCount,
}: ActivityStatusBadgeProps) {
  return (
    <StatusBadge
      status={status}
      size={size}
      missingCount={missingCount}
      pendingCount={pendingCount}
    />
  );
}
