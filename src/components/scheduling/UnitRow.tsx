import React from 'react';
import { IconBuilding, IconUsers } from '@tabler/icons-react';
import OrderBadge from './OrderBadge';
import StatusBadge from './StatusBadge';
import type { StatusKey } from './statusVisuals';

export type UnitKind = 'group' | 'department';

interface UnitRowProps {
  kind: UnitKind;
  /** Nome do grupo ou do departamento responsável. */
  name: string;
  /** Departamento ao qual o grupo pertence (tag colorida). */
  departmentName?: string;
  departmentColor?: string;
  status: StatusKey;
  /** Número na ordem do culto, quando houver. */
  order?: number | null;
  /** Linha de apoio opcional (ex.: "Escalado sem pessoas nomeadas"). */
  description?: React.ReactNode;
  /** Ações opcionais à direita (ex.: "Escalar grupo"). */
  actions?: React.ReactNode;
  /** Oculta o nome quando o cabeçalho do departamento já o mostra. */
  showLabel?: boolean;
  className?: string;
}

/**
 * Unidade sem pessoas nomeadas: grupo com tag colorida do departamento
 * ("X · Departamento", ícone de pessoas) ou departamento pelo próprio nome
 * (ícone de prédio), sempre com estado.
 */
export default function UnitRow({
  kind,
  name,
  departmentName,
  departmentColor,
  status,
  order,
  description,
  actions,
  showLabel = true,
  className,
}: UnitRowProps) {
  const groupDepartment = (departmentName ?? '').trim();
  const deptColor = departmentColor || 'var(--primary)';
  const displayName = name;
  const Icon = kind === 'group' ? IconUsers : IconBuilding;

  return (
    <div
      className={`sched-unit-row${
        showLabel ? '' : ' sched-unit-row--no-label'
      }${className ? ` ${className}` : ''}`}
      data-kind={kind}
    >
      {typeof order === 'number' ? (
        <OrderBadge order={order} name={name} size="sm" />
      ) : null}
      <span className="sched-icon-box" aria-hidden="true">
        <Icon size={15} />
      </span>
      {showLabel ? (
        <span className="sched-unit-info">
          <span className="sched-unit-title">
            <span className="sched-unit-name">{displayName}</span>
            {kind === 'group' && groupDepartment ? (
              <>
                <span className="sched-meta-sep" aria-hidden="true">·</span>
                <span
                  className="sched-tag sched-dept-tag"
                  style={{ '--dept-color': deptColor } as React.CSSProperties}
                >
                  <span
                    className="sched-dot"
                    aria-hidden="true"
                    style={{ backgroundColor: deptColor }}
                  />
                  {groupDepartment}
                </span>
              </>
            ) : null}
          </span>
          {description ? (
            <span className="sched-unit-note">{description}</span>
          ) : null}
        </span>
      ) : null}
      <StatusBadge status={status} />
      {actions ? <div className="sched-unit-actions">{actions}</div> : null}
    </div>
  );
}
