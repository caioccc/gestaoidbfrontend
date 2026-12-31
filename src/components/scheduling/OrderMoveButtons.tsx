import React from 'react';
import { IconArrowDown, IconArrowUp } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';

interface OrderMoveButtonsProps {
  name: string;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onMoveUp: () => void;
  onMoveDown: () => void;
}

/**
 * Setas acessíveis para reordenar um momento (44/48 px). Ficam desabilitadas
 * nas pontas; são a via completa de teclado além de arrastar.
 */
export default function OrderMoveButtons({
  name,
  canMoveUp,
  canMoveDown,
  onMoveUp,
  onMoveDown,
}: OrderMoveButtonsProps) {
  const { t } = useLanguage();
  return (
    <span className="sched-move-buttons">
      <button
        type="button"
        className="sched-btn sched-btn--ghost sched-btn--icon sched-btn--sm"
        aria-label={t.scheduling.moveGroupUpAria.replace('{group}', name)}
        disabled={!canMoveUp}
        onClick={onMoveUp}
        style={{ minHeight: 48, minWidth: 48 }}
      >
        <IconArrowUp size={16} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="sched-btn sched-btn--ghost sched-btn--icon sched-btn--sm"
        aria-label={t.scheduling.moveGroupDownAria.replace('{group}', name)}
        disabled={!canMoveDown}
        onClick={onMoveDown}
        style={{ minHeight: 48, minWidth: 48 }}
      >
        <IconArrowDown size={16} aria-hidden="true" />
      </button>
    </span>
  );
}
