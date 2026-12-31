import React, { useEffect, useState } from 'react';
import { Avatar, Box, Group, Stack, Text } from '@mantine/core';
import { useLanguage } from '../../i18n';
import type {
  SchedulingExportActivity,
  SchedulingExportFallbackDepartment,
  SchedulingExportPosition,
  SchedulingExportPreview,
  SchedulingExportWorshipMoment,
  SchedulingExportWorshipTeamMoment,
} from '../../types/scheduling';
import {
  formatMonthLabel,
  formatSchedulingTimestamp,
  formatUpdatedAt,
} from '../../utils/schedulingFormat';
import ActivityStatusBadge from './ActivityStatusBadge';
import ChurchMonogram from './ChurchMonogram';
import OrderBadge from './OrderBadge';
import ServiceRoleList from './ServiceRoleList';
import StatusBadge from './StatusBadge';
import UnitRow from './UnitRow';
import { resolveActivityStatus, type StatusKey } from './statusVisuals';

interface ExportPaperProps {
  preview: SchedulingExportPreview;
  compact?: boolean;
  maxActivities?: number;
}

function unitStatusKey(status: string, state: string): StatusKey {
  if (status === 'ABSENCE_NOTICED') return 'ABSENCE_NOTICED';
  if (state === 'CONFIRMED') return 'CONFIRMED';
  if (state === 'PENDING') return 'PENDING';
  if (state === 'ASSIGNED') return 'ASSIGNED';
  return 'OPEN';
}

function personStatusKey(
  person: SchedulingExportPosition['people'][number],
): StatusKey {
  const state = person.display_state || person.status;
  if (state === 'CONFIRMED' || state === 'PENDING' || state === 'ASSIGNED') {
    return state;
  }
  return 'ASSIGNED';
}

function openCountFor(position: SchedulingExportPosition): number {
  if (typeof position.open_count === 'number') {
    return Math.max(position.open_count, 0);
  }
  return position.state === 'OPEN' ? 1 : 0;
}

function ExportLogo({
  preview,
  compact,
}: {
  preview: SchedulingExportPreview;
  compact: boolean;
}) {
  const { t } = useLanguage();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [preview.logo_url]);

  if (!preview.logo_url || failed) {
    return (
      <ChurchMonogram
        name={preview.church_name}
        size={compact ? 44 : 56}
      />
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={preview.logo_url}
      alt={t.scheduling.exportLogoAlt}
      onError={() => setFailed(true)}
      style={{
        maxHeight: compact ? 54 : 64,
        maxWidth: compact ? 150 : 190,
        objectFit: 'contain',
      }}
    />
  );
}

function DepartmentTag({
  name,
  color,
}: {
  name: string;
  color?: string | null;
}) {
  const deptColor = color || 'var(--primary)';
  return (
    <span
      className="sched-tag sched-dept-tag"
      style={{ '--dept-color': deptColor } as React.CSSProperties}
    >
      <span
        className="sched-dot"
        aria-hidden="true"
        style={{ backgroundColor: deptColor }}
      />
      {name}
    </span>
  );
}

function PositionBlock({
  position,
  compact,
}: {
  position: SchedulingExportPosition;
  compact: boolean;
}) {
  const { t } = useLanguage();
  const openCount = openCountFor(position);

  return (
    <div className="sched-slot" style={{ marginTop: compact ? 4 : 6 }}>
      <div className="sched-slot-head">
        <span className="sched-slot-role">{position.function}</span>
      </div>
      {position.people.map((person, index) => (
        <div
          key={`${person.name}-${index}`}
          className="sched-person-row"
          data-testid="export-person"
        >
          <Avatar
            size={compact ? 28 : 32}
            radius="xl"
            name={person.name}
            alt=""
            aria-hidden="true"
          />
          <span className="sched-person-name">{person.name}</span>
          <StatusBadge status={personStatusKey(person)} size="sm" />
        </div>
      ))}
      {Array.from({ length: openCount }).map((_, index) => (
        <div
          key={`open-${position.id ?? position.function}-${index}`}
          className="sched-ph-row"
          data-testid="export-open-slot"
        >
          <span
            className="sched-ph-avatar"
            aria-hidden="true"
            style={compact ? { width: 28, height: 28 } : undefined}
          />
          <span className="sched-ph-text">
            {t.scheduling.positionOpenSlot}
          </span>
        </div>
      ))}
    </div>
  );
}

function TeamMomentBlock({
  moment,
  compact,
}: {
  moment: SchedulingExportWorshipTeamMoment;
  compact: boolean;
}) {
  const { department } = moment;
  const hasPositions = moment.positions.length > 0;
  const hasGroups = (moment.group_assignments ?? []).length > 0;
  return (
    <div
      className="sched-moment"
      data-testid="export-moment"
      data-kind="TEAM"
    >
      {hasPositions ? (
        <div className="sched-slot-group">
          <div className="sched-grp-row">
            {moment.order != null ? (
              <OrderBadge
                order={moment.order}
                name={moment.name}
                size="sm"
              />
            ) : null}
            <span className="sched-grp-name">{moment.name}</span>
            <span className="sched-grp-meta">
              <span aria-hidden="true">·</span>
              <DepartmentTag
                name={department.name}
                color={department.color}
              />
            </span>
          </div>
          {moment.positions.map((position, index) => (
            <PositionBlock
              key={position.id ?? `${position.function}-${index}`}
              position={position}
              compact={compact}
            />
          ))}
        </div>
      ) : null}
      {hasGroups
        ? (moment.group_assignments ?? []).map((group, index) => (
          <UnitRow
            key={group.id ?? `${group.team_name}-${index}`}
            kind="group"
            name={group.team_name}
            departmentName={department.name}
            departmentColor={department.color || undefined}
            status={unitStatusKey(group.status, group.state)}
            order={group.presentation_order}
          />
        ))
        : null}
    </div>
  );
}

function RoleMomentBlock({
  moment,
}: {
  moment: Extract<SchedulingExportWorshipMoment, { kind: 'SERVICE_ROLE' }>;
}) {
  const role = moment.role.presentation_order === moment.order
    ? moment.role
    : { ...moment.role, presentation_order: moment.order };
  return (
    <div
      className="sched-moment"
      data-testid="export-moment"
      data-kind="SERVICE_ROLE"
    >
      <ServiceRoleList roles={[role]} withBorder={false} />
    </div>
  );
}

function groupedPositions(positions: SchedulingExportPosition[]) {
  const groups: Array<{
    teamName: string;
    order: number | null;
    positions: SchedulingExportPosition[];
  }> = [];
  const byName = new Map<string, (typeof groups)[number]>();
  positions.forEach((position) => {
    const teamName = (position.team ?? '').trim();
    const key = teamName || '__sem_grupo__';
    let group = byName.get(key);
    if (!group) {
      group = { teamName, order: null, positions: [] };
      byName.set(key, group);
      groups.push(group);
    }
    if (
      group.order == null
      && typeof position.presentation_order === 'number'
    ) {
      group.order = position.presentation_order;
    }
    group.positions.push(position);
  });
  return groups;
}

function FallbackDepartmentBlock({
  entry,
  compact,
}: {
  entry: SchedulingExportFallbackDepartment;
  compact: boolean;
}) {
  const { department } = entry;
  const groups = groupedPositions(entry.positions ?? []);
  const groupsAssignments = entry.group_assignments ?? [];
  const departmentAssignments = entry.department_assignments ?? [];

  return (
    <div
      className="sched-fallback-dept"
      data-testid="export-fallback-department"
    >
      <div className="sched-dept-head" style={{ marginBottom: 4 }}>
        <span
          className="sched-dot"
          aria-hidden="true"
          style={{
            backgroundColor: department.color || 'var(--primary)',
          }}
        />
        <span className="sched-dept-name">{department.name}</span>
        {departmentAssignments.map((assignment, index) => (
          <StatusBadge
            key={assignment.id ?? `${assignment.department}-${index}`}
            status={unitStatusKey(
              assignment.status,
              assignment.state,
            )}
            size="sm"
          />
        ))}
      </div>
      {groups.map((group) => (
        <div
          key={group.teamName || '__sem_grupo__'}
          className="sched-slot-group"
        >
          {group.teamName ? (
            <div className="sched-grp-row">
              {group.order != null ? (
                <OrderBadge
                  order={group.order}
                  name={group.teamName}
                  size="sm"
                />
              ) : null}
              <span className="sched-grp-name">{group.teamName}</span>
            </div>
          ) : null}
          {group.positions.map((position, index) => (
            <PositionBlock
              key={position.id ?? `${position.function}-${index}`}
              position={position}
              compact={compact}
            />
          ))}
        </div>
      ))}
      {groupsAssignments.map((group, index) => (
        <UnitRow
          key={group.id ?? `${group.team_name}-${index}`}
          kind="group"
          name={group.team_name}
          departmentName={department.name}
          departmentColor={department.color || undefined}
          status={unitStatusKey(group.status, group.state)}
          order={group.presentation_order}
        />
      ))}
    </div>
  );
}

function ActivityBlock({
  activity,
  compact,
}: {
  activity: SchedulingExportActivity;
  compact: boolean;
}) {
  const { t, locale } = useLanguage();
  const { worship } = activity;
  const hasLeadership = worship.leadership_roles.length > 0;
  const hasMoments = worship.moments.length > 0;
  const hasOtherRoles = worship.other_out_of_order_roles.length > 0;
  const hasFallback = worship.fallback_departments.length > 0;

  return (
    <Box
      style={{
        border: '1px solid #e5e7eb',
        borderRadius: 10,
        overflow: 'hidden',
        breakInside: 'avoid',
      }}
    >
      <Box
        style={{
          padding: compact ? '8px 10px' : '10px 12px',
          backgroundColor: '#f8fafc',
          borderBottom: '1px solid #e5e7eb',
        }}
      >
        <Group justify="space-between" align="flex-start" wrap="nowrap">
          <Text size="xs" style={{ color: '#4b5563' }}>
            {activity.date_label}
            {activity.time_label ? ` · ${activity.time_label}` : ''}
          </Text>
          <ActivityStatusBadge
            status={resolveActivityStatus(activity)}
            size="sm"
          />
        </Group>
        <Text fw={700} size="sm" mt={2}>
          {activity.title}
        </Text>
      </Box>

      <Stack gap={compact ? 6 : 8} p={compact ? 10 : 12}>
        {activity.pending_acknowledgment?.active && !activity.has_occurred ? (
          <Box>
            <Text size="xs" fw={700} style={{ color: '#1f4468' }}>
              {t.scheduling.pendingAckStateLabel}
            </Text>
            <Text size="xs" style={{ color: '#6b7280' }}>
              {`${t.scheduling.recordedByLabel}: ${
                activity.pending_acknowledgment.acknowledged_by_name
                || t.scheduling.absenceReceiptUnknownUser
              } · ${formatSchedulingTimestamp(
                activity.pending_acknowledgment.acknowledged_at,
                locale,
              )}`}
            </Text>
          </Box>
        ) : null}
        {!activity.requires_scale ? (
          <Text size="sm" style={{ color: '#6b7280' }}>
            {t.scheduling.statusNoScale}
          </Text>
        ) : (
          <>
            {hasLeadership ? (
              <Box
                className="sched-outside-order"
                data-testid="export-leadership"
                style={{ paddingBottom: 4, marginBottom: 0 }}
              >
                <p className="sched-role-title" style={{ margin: 0 }}>
                  {t.scheduling.outsideOrderSubtitle}
                </p>
                <ServiceRoleList
                  roles={worship.leadership_roles}
                  withBorder={false}
                />
              </Box>
            ) : null}

            {hasMoments ? (
              <Box data-testid="export-moments">
                <p className="sched-role-title" style={{ margin: '0 0 4px' }}>
                  {t.scheduling.worshipOrder}
                </p>
                <div
                  className="sched-moment-list"
                  style={{ gap: compact ? 8 : 10 }}
                >
                  {worship.moments.map((moment) => (
                    moment.kind === 'SERVICE_ROLE' ? (
                      <RoleMomentBlock
                        key={moment.key}
                        moment={moment}
                      />
                    ) : (
                      <TeamMomentBlock
                        key={moment.key}
                        moment={moment}
                        compact={compact}
                      />
                    )
                  ))}
                </div>
              </Box>
            ) : null}

            {hasFallback || hasOtherRoles ? (
              <Box data-testid="export-fallback">
                <p className="sched-role-title" style={{ margin: '0 0 4px' }}>
                  {t.scheduling.departmentsLabel}
                </p>
                {hasOtherRoles ? (
                  <>
                    <p
                      className="sched-role-title"
                      style={{ margin: 0 }}
                    >
                      {t.scheduling.otherServiceRolesSubtitle}
                    </p>
                    <Box className="sched-other-roles">
                      <ServiceRoleList
                        roles={worship.other_out_of_order_roles}
                        withBorder={false}
                      />
                    </Box>
                  </>
                ) : null}
                {worship.fallback_departments.map((entry) => (
                  <FallbackDepartmentBlock
                    key={entry.department.id}
                    entry={entry}
                    compact={compact}
                  />
                ))}
              </Box>
            ) : null}
          </>
        )}
      </Stack>
    </Box>
  );
}

/**
 * Papel da exportação: mesma gramática visual da lista, em versão
 * imprimível e legível no celular. Usado na prévia e na imagem.
 */
export default function ExportPaper({
  preview,
  compact = false,
  maxActivities,
}: ExportPaperProps) {
  const { t } = useLanguage();
  const monthLabel = formatMonthLabel(
    preview.month,
    t.scheduling.monthNames,
  );
  const scopeLabel = preview.scope.type === 'church'
    ? t.scheduling.exportChurchScope
    : preview.scope.department_name
      ? `${t.scheduling.exportDepartmentScope} · ${
        preview.scope.department_name
      }`
      : t.scheduling.exportDepartmentScope;
  const activities = maxActivities
    ? preview.activities.slice(0, maxActivities)
    : preview.activities;
  const hiddenActivities = maxActivities
    ? Math.max(preview.activities.length - maxActivities, 0)
    : 0;

  return (
    <Box
      className="sched-export-paper"
      style={{
        backgroundColor: '#ffffff',
        color: '#111827',
        fontFamily: 'Helvetica, Arial, sans-serif',
      }}
    >
      <Box
        style={{
          padding: compact ? 14 : 18,
          backgroundColor: '#f8fafc',
          borderBottom: '3px solid #0f766e',
        }}
      >
        <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
          <Group gap={10} align="center" wrap="nowrap" style={{ minWidth: 0 }}>
            <ExportLogo preview={preview} compact={compact} />
            <Stack gap={0} style={{ minWidth: 0 }}>
              <Text
                size="xs"
                fw={700}
                style={{ color: '#0f766e', letterSpacing: 0.4 }}
              >
                {t.scheduling.exportDocumentTitle}
              </Text>
              <Text
                fw={700}
                size={compact ? 'sm' : 'md'}
                style={{ lineHeight: 1.25 }}
              >
                {preview.church_name}
              </Text>
              <Text size="xs" style={{ color: '#4b5563' }}>
                {monthLabel}
              </Text>
            </Stack>
          </Group>

          <Stack gap={2} align="flex-end" style={{ flexShrink: 0 }}>
            <img
              src={preview.qr_url}
              alt={t.scheduling.exportQrAlt}
              width={compact ? 58 : 72}
              height={compact ? 58 : 72}
            />
            <Text size="xs" style={{ color: '#4b5563' }}>
              {t.scheduling.exportScanHint}
            </Text>
          </Stack>
        </Group>

        <Group justify="space-between" align="center" mt={8} gap="xs">
          <Text size="xs" style={{ color: '#4b5563' }}>
            {t.scheduling.exportVersion} {preview.version} ·{' '}
            {t.scheduling.exportUpdatedAt}{' '}
            {formatUpdatedAt(preview.updated_at)}
          </Text>
          <Text size="xs" style={{ color: '#4b5563' }}>
            {scopeLabel}
          </Text>
        </Group>
      </Box>

      <Stack gap={compact ? 10 : 14} p={compact ? 12 : 16}>
        {activities.length === 0 ? (
          <Text size="sm" style={{ color: '#6b7280' }}>
            {t.scheduling.calendarEmptyTitle}
          </Text>
        ) : (
          activities.map((activity) => (
            <ActivityBlock
              key={activity.id}
              activity={activity}
              compact={compact}
            />
          ))
        )}
        {hiddenActivities > 0 ? (
          <Text size="xs" style={{ color: '#6b7280' }}>
            +{hiddenActivities}{' '}
            {hiddenActivities === 1
              ? t.scheduling.calendarActivitySingular
              : t.scheduling.calendarActivityPlural}
          </Text>
        ) : null}
      </Stack>

      <Box
        style={{
          padding: compact ? '10px 12px' : '12px 16px',
          borderTop: '1px solid #e5e7eb',
          backgroundColor: '#f8fafc',
        }}
      >
        {preview.verse ? (
          <Text
            size="xs"
            style={{
              color: '#134e4a',
              fontStyle: 'italic',
              borderLeft: '3px solid #0f766e',
              paddingLeft: 8,
              marginBottom: 6,
            }}
          >
            “{preview.verse}”{' '}
            {preview.verse_reference ? (
              <strong>{preview.verse_reference}</strong>
            ) : null}
            {preview.verse_translation
              ? ` · ${preview.verse_translation}`
              : ''}
          </Text>
        ) : null}
        {preview.footer_message ? (
          <Text size="xs" style={{ color: '#4b5563' }}>
            {preview.footer_message}
          </Text>
        ) : null}
        {preview.contact_text ? (
          <Text size="xs" style={{ color: '#4b5563' }}>
            {preview.contact_text}
          </Text>
        ) : null}
        <Text
          size="xs"
          style={{
            color: '#0f766e',
            marginTop: 4,
            wordBreak: 'break-all',
          }}
        >
          {preview.official_url}
        </Text>
      </Box>
    </Box>
  );
}
