import React from 'react';
import { Button } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import OrderBadge from './OrderBadge';
import StatusBadge from './StatusBadge';
import UnitRow from './UnitRow';
import { withoutGroupUnitsForPositions } from './worshipMoments';
import type { StatusKey } from './statusVisuals';

export interface ParticipationListPosition {
  id: number;
  function: string;
  team: string;
  required: number;
  filled: number;
  state: string;
  state_label: string;
  presentation_order?: number | null;
  people: Array<{
    participation?: number | null;
    name: string;
    status: string;
    status_label: string;
    display_state?: string;
    can_update_status?: boolean;
  }>;
}

interface ParticipationListProps {
  departmentName?: string;
  departmentColor?: string;
  positions: ParticipationListPosition[];
  groupAssignments?: Array<{
    id: number;
    team_name: string;
    status?: string;
    state: string;
    state_label: string;
    status_label?: string;
    presentation_order?: number | null;
    can_update_status?: boolean;
  }>;
  departmentAssignments?: Array<{
    id: number;
    department_name: string;
    status: string;
    state: string;
    state_label: string;
    can_update_status?: boolean;
  }>;
  emptyLabel?: string;
  /** Ação opcional na linha de vaga aberta (ex.: "Escalar pessoa"). */
  openSlotAction?: React.ReactNode;
  /** Confirmação em um toque para pessoas/unidades pendentes com permissão. */
  onConfirmPerson?: (participationId: number, name: string) => void;
  confirmBusyParticipation?: number | null;
  onConfirmGroupAssignment?: (assignmentId: number, name: string) => void;
  confirmBusyGroupAssignment?: number | null;
  onConfirmDepartmentAssignment?: (assignmentId: number, name: string) => void;
  confirmBusyDepartmentAssignment?: number | null;
}

function unitStatus(status: string | undefined, state: string): StatusKey {
  if (status === 'ABSENCE_NOTICED') return 'ABSENCE_NOTICED';
  if (state === 'CONFIRMED') return 'CONFIRMED';
  if (state === 'PENDING') return 'PENDING';
  if (state === 'ASSIGNED') return 'ASSIGNED';
  return 'OPEN';
}

/**
 * Lista função → pessoa com placeholders de "Vaga aberta" e grupos em ordem
 * de apresentação recebida do backend. Unidades sem pessoas usam `UnitRow`.
 */
export default function ParticipationList({
  departmentName,
  departmentColor,
  positions,
  groupAssignments = [],
  departmentAssignments = [],
  emptyLabel,
  openSlotAction,
  onConfirmPerson,
  confirmBusyParticipation,
  onConfirmGroupAssignment,
  confirmBusyGroupAssignment,
  onConfirmDepartmentAssignment,
  confirmBusyDepartmentAssignment,
}: ParticipationListProps) {
  const { t } = useLanguage();

  const renderUnitConfirm = (
    id: number,
    name: string,
    status: string,
    canUpdate: boolean | undefined,
    callback: ((unitId: number, unitName: string) => void) | undefined,
    busy: boolean,
  ) => {
    if (status !== 'PENDING' || !canUpdate || !callback) return undefined;
    return (
      <Button
        size="xs"
        variant="subtle"
        className="sched-quick-confirm sched-action-ghost sched-action-ghost--good"
        leftSection={<IconCheck size={14} aria-hidden="true" />}
        loading={busy}
        aria-label={t.scheduling.confirmPresenceAria.replace('{name}', name)}
        onClick={() => callback(id, name)}
        style={{ minHeight: 48 }}
      >
        {t.scheduling.confirmPresenceAction}
      </Button>
    );
  };

  if (
    positions.length === 0
    && groupAssignments.length === 0
    && departmentAssignments.length === 0
  ) {
    return <p className="sched-meta">{emptyLabel ?? t.scheduling.noPositions}</p>;
  }

  const groupMap = new Map<string, {
    teamName: string;
    order: number | null;
    positions: ParticipationListPosition[];
  }>();
  positions.forEach((position) => {
    const teamName = position.team?.trim() ?? '';
    const key = teamName || '__sem_grupo__';
    if (!groupMap.has(key)) {
      groupMap.set(key, {
        teamName,
        order: typeof position.presentation_order === 'number'
          ? position.presentation_order
          : null,
        positions: [],
      });
    }
    const group = groupMap.get(key)!;
    if (
      group.order === null
      && typeof position.presentation_order === 'number'
    ) group.order = position.presentation_order;
    group.positions.push(position);
  });

  return (
    <div role="list" className="sched-slot-list">
      {Array.from(groupMap.values()).map((group) => (
        <div
          key={group.teamName || '__sem_grupo__'}
          role="listitem"
          className="sched-slot-group"
        >
          {group.teamName ? (
            <div className="sched-grp-row">
              {group.order !== null ? (
                <OrderBadge
                  order={group.order}
                  name={group.teamName}
                  size="sm"
                />
              ) : null}
              <span className="sched-grp-name">{group.teamName}</span>
            </div>
          ) : null}
          {group.positions.map((position) => {
            const missing = Math.max(position.required - position.filled, 0);
            return (
              <div key={position.id} className="sched-slot">
                <div className="sched-slot-head">
                  <span className="sched-slot-role">{position.function}</span>
                </div>
                <ul
                  style={{
                    margin: 0,
                    paddingLeft: 0,
                    listStyle: 'none',
                    display: 'grid',
                    gap: 2,
                  }}
                >
                  {position.people.map((person, index) => (
                    <li
                      key={`${person.participation ?? person.name}-${index}`}
                      className="sched-person-row"
                    >
                      <span className="sched-person-name">{person.name}</span>
                      <StatusBadge
                        status={
                          (person.display_state || person.status) as StatusKey
                        }
                        size="sm"
                      />
                      {person.status === 'PENDING'
                        && person.can_update_status
                        && person.participation != null
                        && onConfirmPerson ? (
                        <Button
                          size="xs"
                          variant="subtle"
                          className="sched-quick-confirm sched-action-ghost sched-action-ghost--good"
                          leftSection={
                            <IconCheck size={14} aria-hidden="true" />
                          }
                          loading={
                            confirmBusyParticipation === person.participation
                          }
                          aria-label={t.scheduling.confirmPresenceAria.replace(
                            '{name}', person.name,
                          )}
                          onClick={() => onConfirmPerson(
                            person.participation as number,
                            person.name,
                          )}
                          style={{ minHeight: 48 }}
                        >
                          {t.scheduling.confirmPresenceAction}
                        </Button>
                      ) : null}
                    </li>
                  ))}
                  {Array.from({ length: missing }).map((_, index) => (
                    <li
                      key={`open-${position.id}-${index}`}
                      className="sched-ph-row"
                    >
                      <span className="sched-ph-avatar" aria-hidden="true" />
                      <span className="sched-ph-text">
                        {t.scheduling.positionOpenSlot}
                      </span>
                      {openSlotAction ? (
                        <span className="sched-ph-action">
                          {openSlotAction}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      ))}
      {withoutGroupUnitsForPositions(positions, groupAssignments).map((group) => (
        <UnitRow
          key={`group-${group.id}`}
          kind="group"
          name={group.team_name}
          departmentName={departmentName}
          departmentColor={departmentColor}
          status={unitStatus(group.status, group.state)}
          order={group.presentation_order}
          actions={renderUnitConfirm(
            group.id,
            group.team_name,
            group.status ?? '',
            group.can_update_status,
            onConfirmGroupAssignment,
            confirmBusyGroupAssignment === group.id,
          )}
        />
      ))}
      {departmentAssignments.map((assignment) => (
        <div
          key={`department-${assignment.id}`}
          className="sched-dept-unit sched-dept-unit--row"
        >
          <StatusBadge status={unitStatus(assignment.status, assignment.state)} />
          {renderUnitConfirm(
            assignment.id,
            assignment.department_name,
            assignment.status,
            assignment.can_update_status,
            onConfirmDepartmentAssignment,
            confirmBusyDepartmentAssignment === assignment.id,
          )}
        </div>
      ))}
    </div>
  );
}
