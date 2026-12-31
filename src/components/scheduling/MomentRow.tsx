import React from 'react';
import { IconBuilding, IconUser, IconUsers } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import OrderBadge from './OrderBadge';
import OrderMoveButtons from './OrderMoveButtons';

export interface MomentRowProps {
  kind: 'TEAM' | 'SERVICE_ROLE';
  name: string;
  order: number | null;
  departmentName?: string;
  departmentColor?: string;
  subtitle?: string;
  canReorder?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  dragHandle?: React.ReactNode;
  actions?: React.ReactNode;
  onToggle?: () => void;
  expanded?: boolean;
  panelId?: string;
  children?: React.ReactNode;
  testId?: string;
  rowRef?: (node: HTMLElement | null) => void;
  style?: React.CSSProperties;
}

/**
 * Linha ordenada (grupo ou função de culto) do editor: número (ou sem número
 * em "Fora da ordem"), nome, contexto, ações à direita, setas acessíveis e
 * alça de arrastar (quando permitido).
 */
export default function MomentRow({
  kind,
  name,
  order,
  departmentName,
  departmentColor,
  subtitle,
  canReorder = false,
  canMoveUp = false,
  canMoveDown = false,
  onMoveUp,
  onMoveDown,
  dragHandle,
  actions,
  onToggle,
  expanded = false,
  panelId,
  children,
  testId,
  rowRef,
  style,
}: MomentRowProps) {
  const { t } = useLanguage();
  const Icon = kind === 'TEAM'
    ? IconUsers
    : (departmentName ? IconBuilding : IconUser);

  return (
    <div
      ref={rowRef}
      className="sched-moment-row"
      data-testid={testId ?? 'moment-row'}
      data-kind={kind}
      style={style}
    >
      <div className="sched-moment-row-head">
        {order != null ? (
          <OrderBadge order={order} name={name} size="sm" />
        ) : null}
        <span className="sched-icon-box" aria-hidden="true">
          <Icon size={15} />
        </span>
        <span className="sched-moment-row-name">{name}</span>
        {departmentName ? (
          <span
            className="sched-tag sched-dept-tag"
            style={{
              '--dept-color': departmentColor || 'var(--primary)',
            } as React.CSSProperties}
          >
            <span
              className="sched-dot"
              aria-hidden="true"
              style={{ backgroundColor: departmentColor || 'var(--primary)' }}
            />
            {departmentName}
          </span>
        ) : null}
        {subtitle ? (
          <span className="sched-meta sched-moment-row-sub">{subtitle}</span>
        ) : null}
        <span className="sched-moment-row-actions">
          {actions}
          {canReorder && onMoveUp && onMoveDown ? (
            <OrderMoveButtons
              name={name}
              canMoveUp={canMoveUp}
              canMoveDown={canMoveDown}
              onMoveUp={onMoveUp}
              onMoveDown={onMoveDown}
            />
          ) : null}
          {dragHandle}
          {onToggle ? (
            <button
              type="button"
              className="sched-btn sched-btn--ghost sched-btn--sm"
              aria-expanded={expanded}
              aria-controls={panelId}
              onClick={onToggle}
              style={{ minHeight: 48 }}
            >
              {expanded
                ? t.scheduling.collapseAction
                : t.scheduling.editAction}
            </button>
          ) : null}
        </span>
      </div>
      {children ? (
        <div
          id={panelId}
          className="sched-moment-row-body"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}
