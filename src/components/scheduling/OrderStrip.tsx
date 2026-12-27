import React from 'react';
import { IconChevronDown, IconChevronUp } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import OrderBadge from './OrderBadge';

export interface OrderStripItem {
  key: string;
  name: string;
  kind?: 'TEAM' | 'SERVICE_ROLE';
}

interface OrderStripProps {
  items: OrderStripItem[];
  canReorder: boolean;
  reordering?: boolean;
  onMove: (key: string, direction: -1 | 1) => void;
  helpText: string;
}

/**
 * Faixa "Ordem do culto": grupos e funções de culto em pílulas numeradas,
 * com setas apenas para quem pode reordenar. A ordem exibida é a recebida
 * do backend e salva junto com a escala.
 */
export default function OrderStrip({
  items,
  canReorder,
  reordering = false,
  onMove,
  helpText,
}: OrderStripProps) {
  const { t } = useLanguage();
  if (items.length === 0) return null;

  return (
    <div className="sched-order-strip" data-testid="order-strip">
      <span className="sched-order-strip-label">
        {t.scheduling.worshipOrder}
      </span>
      {items.map((item, index) => (
        <span
          key={item.key}
          className="sched-order-pill"
          data-kind={item.kind ?? 'TEAM'}
        >
          <OrderBadge order={index + 1} name={item.name} size="sm" />
          <span>{item.name}</span>
          {canReorder ? (
            <>
              <button
                type="button"
                className="sched-ord-btn"
                aria-label={t.scheduling.moveGroupUpAria.replace(
                  '{group}', item.name,
                )}
                disabled={reordering || index === 0}
                onClick={() => onMove(item.key, -1)}
              >
                <IconChevronUp size={12} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="sched-ord-btn"
                aria-label={t.scheduling.moveGroupDownAria.replace(
                  '{group}', item.name,
                )}
                disabled={reordering || index === items.length - 1}
                onClick={() => onMove(item.key, 1)}
              >
                <IconChevronDown size={12} aria-hidden="true" />
              </button>
            </>
          ) : null}
        </span>
      ))}
      <span className="sched-order-help">{helpText}</span>
    </div>
  );
}
