import React, { useState } from 'react';
import Link from 'next/link';
import { Button } from '@mantine/core';
import {
  IconCheck,
  IconChevronDown,
  IconPlus,
} from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import type { SchedulingActivity } from '../../types/scheduling';
import {
  formatActivityDate,
  parseLocalDate,
} from '../../utils/schedulingFormat';
import ActivityStatusBadge from './ActivityStatusBadge';
import OrderBadge from './OrderBadge';
import PendingAcknowledgmentPanel from './PendingAcknowledgmentPanel';
import ServiceRoleList from './ServiceRoleList';
import StatusBadge from './StatusBadge';
import UnitRow from './UnitRow';
import {
  buildWorshipSequence,
  groupServiceRoles,
  withoutGroupUnitsForPositions,
} from './worshipMoments';
import { resolveActivityStatus } from './statusVisuals';
import type { StatusKey } from './statusVisuals';

interface ServiceCardProps {
  activity: SchedulingActivity;
  /**
   * Estado inicial dos detalhes. Padrão: aberto para pendências e recolhido
   * para "Escala completa".
   */
  defaultExpanded?: boolean;
  /** Renderiza só o corpo de detalhes, sem cabeçalho/rodapé (lista compacta). */
  embedded?: boolean;
  /** Confirmação em um toque na própria lista de pessoas/unidades. */
  onConfirmPerson?: (participationId: number, name: string) => void;
  confirmBusyParticipation?: number | null;
  onConfirmGroupAssignment?: (assignmentId: number, name: string) => void;
  confirmBusyGroupAssignment?: number | null;
  onConfirmDepartmentAssignment?: (assignmentId: number, name: string) => void;
  confirmBusyDepartmentAssignment?: number | null;
  onPendingAcknowledgmentUpdated?: () => void;
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function unitStatusKey(status: string, state: string): StatusKey {
  if (status === 'ABSENCE_NOTICED') return 'ABSENCE_NOTICED';
  if (status === 'DECLINED') return 'DECLINED';
  if (status === 'SUBSTITUTED') return 'SUBSTITUTED';
  if (state === 'CONFIRMED') return 'CONFIRMED';
  if (state === 'PENDING') return 'PENDING';
  if (state === 'ASSIGNED') return 'ASSIGNED';
  return 'OPEN';
}

/**
 * Cartão de uma atividade: exceção primeiro, hierarquia departamento →
 * grupo (ordem de apresentação vinda do backend) → função → pessoa, sem
 * caixa dentro de caixa. Prontidão fica em linha compacta.
 */
export default function ServiceCard({
  activity,
  defaultExpanded,
  embedded = false,
  onConfirmPerson,
  confirmBusyParticipation,
  onConfirmGroupAssignment,
  confirmBusyGroupAssignment,
  onConfirmDepartmentAssignment,
  confirmBusyDepartmentAssignment,
  onPendingAcknowledgmentUpdated,
}: ServiceCardProps) {
  const { t } = useLanguage();
  const isReady = activity.requires_scale && activity.status === 'READY';
  const [expandedState, setExpandedState] = useState(
    defaultExpanded ?? !isReady,
  );
  const expanded = embedded || expandedState;
  const compact = !embedded && isReady && !expandedState;
  const activeAck = Boolean(activity.pending_acknowledgment?.active);
  const attention = !activeAck && (
    activity.status === 'OPEN_SLOTS'
    || activity.status === 'PENDING_CONFIRMATION'
  );
  const effectiveStatus = resolveActivityStatus(activity);
  const kicker = formatActivityDate(
    activity.date,
    activity.start_time,
    t.scheduling.weekdayShort,
  );
  const issueDepartments = activity.departments.filter(
    (department) =>
      department.status === 'OPEN_SLOTS'
      || department.status === 'PENDING_CONFIRMATION',
  );
  // A ordem dos grupos vem ordenada do backend; aqui apenas mantemos a
  // sequência recebida. Departamentos com pendência continuam primeiro.
  const orderedDepartments = [
    ...issueDepartments,
    ...activity.departments.filter(
      (department) => !issueDepartments.includes(department),
    ),
  ];
  const showDepartments = expanded
    && activity.requires_scale
    && activity.status !== 'CANCELLED'
    && activity.departments.length > 0;
  const morePendingCount = Math.max(activity.attention.length - 1, 0);
  const morePendingLabel = morePendingCount === 1
    ? t.scheduling.pendingMoreOne
    : t.scheduling.pendingMoreMany.replace(
      '{count}',
      String(morePendingCount),
    );

  const openLabel = activity.requires_scale
    ? t.scheduling.serviceCardOpen
    : t.scheduling.serviceCardOpenActivity;
  const missingTotal = Math.max(
    activity.coverage.required - activity.coverage.filled,
    0,
  );
  const pendingTotal = activity.coverage.pending_confirmation;
  const openPosition = activity.departments
    .flatMap((department) => department.positions)
    .find((position) => position.required > position.filled);
  const openGroupName = openPosition?.team?.trim() ?? '';
  const {
    inOrder: inOrderServiceRoles,
    leadershipOutOfOrder: leadershipRoles,
    otherOutOfOrder: otherOutOfOrderRoles,
  } = groupServiceRoles(activity.service_roles);
  const unifiedOrder = (activity.order_items?.length ?? 0) > 1;
  const sequence = unifiedOrder
    ? buildWorshipSequence(
      activity.departments,
      activity.service_roles,
      activity.order_items,
    )
    : null;
  const hasRoleListAfterLeadership = expanded
    && !unifiedOrder
    && !showDepartments
    && inOrderServiceRoles.length + otherOutOfOrderRoles.length > 0;
  const hasSectionAfterLeadership = expanded && (
    (unifiedOrder && sequence && (
      sequence.moments.length > 0
      || sequence.fallbackDepartments.length > 0
      || otherOutOfOrderRoles.length > 0
    ))
    || (!unifiedOrder && (
      showDepartments
      || inOrderServiceRoles.length + otherOutOfOrderRoles.length > 0
    ))
  );
  const leadershipDividerHidden = !hasSectionAfterLeadership
    || hasRoleListAfterLeadership;

  const date = parseLocalDate(activity.date);
  const weekdayShort = t.scheduling.weekdayShort[date.getDay()] ?? '';
  const dayNumber = date.getDate();
  const monthShort = (
    t.scheduling.monthNames[date.getMonth()] ?? ''
  ).slice(0, 3).toLowerCase();

  const renderPosition = (
    position: SchedulingActivity['departments'][number]['positions'][number],
  ) => {
    const missing = Math.max(position.required - position.filled, 0);
    return (
      <div key={position.id} className="sched-slot">
        <div className="sched-slot-head">
          <span className="sched-slot-role">
            {position.function}
          </span>
        </div>
        {position.people.length > 0 || missing > 0 ? (
          <ul
            style={{
              margin: 0,
              padding: 0,
              listStyle: 'none',
              display: 'grid',
              gap: 2,
            }}
          >
            {position.people.map((person, personIndex) => (
              <li
                key={`${person.name}-${personIndex}`}
                className="sched-person-row"
              >
                <span
                  className="sched-avatar"
                  aria-hidden="true"
                >
                  {initials(person.name)}
                </span>
                <span className="sched-person-info">
                  <span className="sched-person-name">
                    {person.name}
                  </span>
                </span>
                <StatusBadge
                  status={
                    (person.display_state
                      || person.status) as StatusKey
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
                      confirmBusyParticipation
                      === person.participation
                    }
                    aria-label={
                      t.scheduling.confirmPresenceAria.replace(
                        '{name}', person.name,
                      )
                    }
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
            {Array.from({ length: missing }).map(
              (_, index) => (
                <li
                  key={`open-${position.id}-${index}`}
                  className="sched-ph-row"
                >
                  <span
                    className="sched-ph-avatar"
                    aria-hidden="true"
                  />
                  <span className="sched-ph-text">
                    {t.scheduling.positionOpenSlot}
                  </span>
                </li>
              ),
            )}
          </ul>
        ) : null}
      </div>
    );
  };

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

  const renderDepartment = (
    department: SchedulingActivity['departments'][number],
    content?: {
      positions: SchedulingActivity['departments'][number]['positions'];
      groupAssignments?: NonNullable<
        SchedulingActivity['departments'][number]['group_assignments']
      >;
      departmentAssignments?: NonNullable<
        SchedulingActivity['departments'][number]['department_assignments']
      >;
    },
  ) => {
    const positions = content?.positions ?? department.positions;
    const groupAssignments = withoutGroupUnitsForPositions(
      positions,
      content?.groupAssignments ?? department.group_assignments ?? [],
    );
    const departmentAssignments = content?.departmentAssignments
      ?? department.department_assignments ?? [];
    const groupMap = new Map<string, {
      teamName: string;
      order: number | null;
      positions: typeof positions;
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
      ) {
        group.order = position.presentation_order;
      }
      group.positions.push(position);
    });
    const groups = Array.from(groupMap.values());
    const isDepartmentOrdered = positions.some((position) => (
      typeof position.presentation_order === 'number'
    ));
    const isEmpty = positions.length === 0
      && groupAssignments.length === 0
      && departmentAssignments.length === 0;

    return (
      <section
        key={department.id}
        className="sched-dept-block"
        data-testid="service-card-department"
      >
        <div className="sched-dept-head">
          <span
            className="sched-dot"
            aria-hidden="true"
            style={{
              backgroundColor: department.color || 'var(--primary)',
            }}
          />
          <span className="sched-dept-name">{department.name}</span>
          {isDepartmentOrdered ? (
            <span className="sched-order-caption-right">
              {t.scheduling.presentationOrder}
            </span>
          ) : null}
          {departmentAssignments.map((assignment) => (
            <span
              key={`department-unit-${assignment.id}`}
              className="sched-dept-unit"
              data-testid={`department-unit-${assignment.id}`}
            >
              <StatusBadge
                status={unitStatusKey(assignment.status, assignment.state)}
              />
              {renderUnitConfirm(
                assignment.id,
                assignment.department_name,
                assignment.status,
                assignment.can_update_status,
                onConfirmDepartmentAssignment,
                confirmBusyDepartmentAssignment === assignment.id,
              )}
            </span>
          ))}
        </div>
        {groups.length > 0 ? (
          <div className="sched-slot-list">
            {groups.map((group) => (
              <div
                key={group.teamName || '__sem_grupo__'}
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
                {group.positions.map(renderPosition)}
              </div>
            ))}
          </div>
        ) : null}
        {groupAssignments.map((group) => (
          <UnitRow
            key={`group-${group.id}`}
            kind="group"
            name={group.team_name}
            departmentName={department.name}
            departmentColor={department.color}
            status={unitStatusKey(group.status, group.state)}
            order={group.presentation_order}
            actions={renderUnitConfirm(
              group.id,
              group.team_name,
              group.status,
              group.can_update_status,
              onConfirmGroupAssignment,
              confirmBusyGroupAssignment === group.id,
            )}
          />
        ))}
        {isEmpty ? (
          <p className="sched-meta">{t.scheduling.noPositions}</p>
        ) : null}
      </section>
    );
  };

  const canToggle = !embedded && (isReady || attention || activeAck);
  const handleCardClick = (event: React.MouseEvent<HTMLElement>) => {
    if (!canToggle) return;
    const target = event.target as Node | null;
    // Modais ficam em portal: o evento React sobe pela árvore de componentes
    // mesmo quando o alvo está fora do cartão; só reage a cliques internos.
    if (!target || !event.currentTarget.contains(target)) return;
    const element = target as HTMLElement;
    if (
      element.closest?.(
        'a, button, input, select, textarea, [role="button"], [role="list"]',
      )
    ) {
      return;
    }
    setExpandedState((value) => !value);
  };

  const body = (
      <div
        className="sched-card-body"
        id={`service-card-body-${activity.id}`}
      >
        {!embedded && (activity.pending_acknowledgment
          || (activity.can_acknowledge_pending
            && !activity.has_occurred)) ? (
            <PendingAcknowledgmentPanel
              activityId={activity.id}
              pending={activity.pending_acknowledgment}
              canAcknowledge={
                Boolean(activity.can_acknowledge_pending)
                && !activity.has_occurred
              }
              onUpdated={() => onPendingAcknowledgmentUpdated?.()}
            />
          ) : null}
        {embedded && (
          !activity.requires_scale
          || Boolean(activity.location)
          || Boolean(activity.description)
        ) ? (
          <div className="sched-embedded-meta">
            {!activity.requires_scale ? (
              <p className="sched-meta" style={{ margin: 0 }}>
                {t.scheduling.statusNoScale}
              </p>
            ) : null}
            {activity.location ? (
              <p className="sched-meta" style={{ margin: 0 }}>
                {activity.location}
              </p>
            ) : null}
            {activity.description ? (
              <p className="sched-meta" style={{ margin: 0 }}>
                {activity.description}
              </p>
            ) : null}
          </div>
        ) : null}
        {compact && activity.departments.length > 0 ? (
          <p className="sched-meta" style={{ marginTop: 0 }}>
            {activity.departments
              .map((department) => department.name)
              .join(' · ')}
          </p>
        ) : null}

        {!expanded && attention && activity.attention.length > 0 ? (
          <p
            className="sched-meta"
            style={{ marginTop: 0 }}
            data-testid="service-card-collapsed-summary"
          >
            <span>{activity.attention[0]}</span>
            {morePendingCount > 0 ? (
              <>
                <span className="sched-meta-sep" aria-hidden="true">·</span>
                <span>{morePendingLabel}</span>
              </>
            ) : null}
          </p>
        ) : null}

        {expanded && leadershipRoles.length > 0 ? (
          <div
            className="sched-outside-order"
            data-testid="worship-leadership"
            style={leadershipDividerHidden
              ? { borderBottomWidth: 0, marginBottom: 0 }
              : undefined}
          >
            <p className="sched-role-title" style={{ margin: 0 }}>
              {t.scheduling.outsideOrderSubtitle}
            </p>
            <ServiceRoleList
              roles={leadershipRoles}
              withBorder={false}
            />
          </div>
        ) : null}

        {expanded && unifiedOrder && sequence ? (
          <>
            {sequence.moments.length > 0 ? (
              <>
                <p className="sched-role-title" style={{ margin: 0 }}>
                  {t.scheduling.worshipOrder}
                </p>
                <div
                  className="sched-moment-list"
                  data-testid="worship-moment-list"
                >
                  {sequence.moments.map((moment) => {
                    if (moment.kind === 'SERVICE_ROLE') {
                      const role = moment.role.presentation_order
                        === moment.order
                        ? moment.role
                        : {
                          ...moment.role,
                          presentation_order: moment.order,
                        };
                      return (
                        <div
                          key={moment.key}
                          className="sched-moment"
                          data-testid="worship-moment"
                          data-kind="SERVICE_ROLE"
                        >
                          <ServiceRoleList
                            roles={[role]}
                            withBorder={false}
                          />
                        </div>
                      );
                    }
                    const deptColor = moment.department.color
                      || 'var(--primary)';
                    return (
                      <div
                        key={moment.key}
                        className="sched-moment"
                        data-testid="worship-moment"
                        data-kind="TEAM"
                      >
                        {moment.positions.length > 0 ? (
                          <div className="sched-slot-group">
                            <div className="sched-grp-row">
                              {moment.order != null ? (
                                <OrderBadge
                                  order={moment.order}
                                  name={moment.name}
                                  size="sm"
                                />
                              ) : null}
                              <span className="sched-grp-name">
                                {moment.name}
                              </span>
                              <span className="sched-grp-meta">
                                <span aria-hidden="true">·</span>
                                <span
                                  className="sched-tag sched-dept-tag"
                                  style={{
                                    '--dept-color': deptColor,
                                  } as React.CSSProperties}
                                >
                                  <span
                                    className="sched-dot"
                                    aria-hidden="true"
                                    style={{ backgroundColor: deptColor }}
                                  />
                                  {moment.department.name}
                                </span>
                              </span>
                            </div>
                            {moment.positions.map(renderPosition)}
                          </div>
                        ) : null}
                        {moment.groupAssignments.map((group) => (
                          <UnitRow
                            key={`group-${group.id}`}
                            kind="group"
                            name={group.team_name}
                            departmentName={moment.department.name}
                            departmentColor={deptColor}
                            status={unitStatusKey(group.status, group.state)}
                            order={
                              moment.positions.length === 0
                                ? moment.order
                                : undefined
                            }
                            actions={renderUnitConfirm(
                              group.id,
                              group.team_name,
                              group.status,
                              group.can_update_status,
                              onConfirmGroupAssignment,
                              confirmBusyGroupAssignment === group.id,
                            )}
                          />
                        ))}
                      </div>
                    );
                  })}
                </div>
              </>
            ) : null}
            {sequence.fallbackDepartments.length > 0
              || otherOutOfOrderRoles.length > 0 ? (
              <>
                <p
                  className="sched-role-title"
                  style={{ margin: 0 }}
                  aria-hidden="false"
                >
                  {t.scheduling.departmentsLabel}
                </p>
                {otherOutOfOrderRoles.length > 0 ? (
                  <>
                    <p className="sched-role-title" style={{ margin: 0 }}>
                      {t.scheduling.otherServiceRolesSubtitle}
                    </p>
                    <div
                      className="sched-other-roles"
                      data-testid="worship-other-outside"
                    >
                      <ServiceRoleList
                        roles={otherOutOfOrderRoles}
                        withBorder={false}
                      />
                    </div>
                  </>
                ) : null}
                {sequence.fallbackDepartments.map((entry) => (
                  renderDepartment(entry.department, entry)
                ))}
              </>
            ) : null}
          </>
        ) : (
          <>
            {showDepartments ? (
              <>
                <p
                  className="sched-role-title"
                  style={{ margin: 0 }}
                  aria-hidden="false"
                >
                  {t.scheduling.departmentsLabel}
                </p>
                {orderedDepartments.map((department) => (
                  renderDepartment(department)
                ))}
              </>
            ) : null}

            {expanded
              && inOrderServiceRoles.length + otherOutOfOrderRoles.length > 0 ? (
              <ServiceRoleList
                roles={[...inOrderServiceRoles, ...otherOutOfOrderRoles]}
                showTitle
              />
            ) : null}
          </>
        )}

        {expanded
          && (!showDepartments
            || activity.departments.every(
              (department) => (
                department.positions.length === 0
                && (department.group_assignments ?? []).length === 0
                && (department.department_assignments ?? []).length === 0
              ),
            ))
          && activity.attention.length > 0 ? (
          <ul
            style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 4 }}
          >
            {activity.attention.slice(0, 3).map((item, index) => (
              <li key={`${item}-${index}`} className="sched-meta">
                {item}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
  );

  if (embedded) {
    return (
      <div className="sched-embedded-details">
        {body}
      </div>
    );
  }

  return (
    <article
      id={`service-card-${activity.id}`}
      className={`sched-card${
        !activeAck && (attention || !compact)
          ? ' sched-card--attention'
          : ''
      }${attention || activeAck ? '' : ' sched-card--plain'}`}
      aria-label={activity.title}
      onClick={handleCardClick}
      style={{ cursor: canToggle ? 'pointer' : undefined }}
    >
      <div className="sched-card-head">
        {compact ? null : (
          <div className="sched-date-anchor" aria-hidden="true">
            <span className="sched-date-wd">{weekdayShort}</span>
            <span className="sched-date-day">{dayNumber}</span>
            <span className="sched-date-mo">{monthShort}</span>
          </div>
        )}
        <div className="sched-ac-titles">
          {compact ? (
            <p className="sched-meta" style={{ marginTop: 0 }}>
              {kicker}
            </p>
          ) : (
            <p className="sched-meta" style={{ marginTop: 0 }}>
              {activity.start_time ? (
                <>
                  <span>{activity.start_time.slice(0, 5)}</span>
                  <span className="sched-meta-sep" aria-hidden="true">·</span>
                </>
              ) : null}
              {activity.category ? (
                <>
                  <span>{activity.category}</span>
                  {activity.location ? (
                    <span className="sched-meta-sep" aria-hidden="true">·</span>
                  ) : null}
                </>
              ) : null}
              {activity.location ? <span>{activity.location}</span> : null}
            </p>
          )}
          <h3 className="sched-card-title">{activity.title}</h3>
        </div>
        {effectiveStatus === 'SCALE_NOT_MOUNTED' ? (
          <StatusBadge status="SCALE_NOT_MOUNTED" size="md" />
        ) : (
          <StatusBadge
            status={effectiveStatus}
            size={compact ? 'sm' : 'lg'}
            missingCount={missingTotal || undefined}
            pendingCount={pendingTotal || undefined}
          />
        )}
      </div>

      {body}

      <div className="sched-card-foot">
        <span className="sched-card-foot-note">
          {attention && openGroupName
            ? t.scheduling.openSlotLeadershipNote.replace(
              '{group}', openGroupName,
            )
            : null}
        </span>
        <div className="sched-head-actions">
          {isReady || attention || activeAck ? (
            <button
              type="button"
              className="sched-btn sched-btn--ghost"
              onClick={() => setExpandedState((value) => !value)}
              aria-expanded={expanded}
              aria-controls={`service-card-body-${activity.id}`}
              aria-label={`${
                expanded
                  ? t.scheduling.hideDetailsAction
                  : t.scheduling.showDetailsAction
              }: ${activity.title}`}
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
          ) : null}
          <Link
            href={`/escalas/atividade/${activity.id}`}
            aria-label={`${openLabel}: ${activity.title}`}
            className="sched-btn sched-btn--secondary"
            style={{ minHeight: 48, textDecoration: 'none' }}
          >
            {openLabel}
          </Link>
        </div>
      </div>
    </article>
  );
}
