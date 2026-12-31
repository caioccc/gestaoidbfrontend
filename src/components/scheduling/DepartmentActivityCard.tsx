import React from 'react';
import Link from 'next/link';
import { Button, Card, Group, Stack, Text } from '@mantine/core';
import {
  IconAlertTriangle,
  IconArrowRight,
  IconCopy,
  IconEdit,
  IconEye,
  IconPlus,
} from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import type {
  SchedulingActivity,
  SchedulingActivityStatus,
} from '../../types/scheduling';
import { formatActivityDate } from '../../utils/schedulingFormat';
import ActivityStatusBadge from './ActivityStatusBadge';
import ParticipationList from './ParticipationList';
import {
  resolveActivityStatus,
  serviceRoleMissing,
  statusLabel,
} from './statusVisuals';

interface DepartmentActivityCardProps {
  activity: SchedulingActivity;
  canManage: boolean;
  /** Departamento da página: define o status principal do cartão. */
  departmentId?: number;
  /** Rótulo do botão de edição; liderança de grupo vê "Editar escala do grupo". */
  editLabel?: string;
  /** Abre a prévia de "Repetir a última escala" (atividade futura). */
  onRepeatLast?: () => void;
  /** Confirmação em um toque na própria lista de pessoas/unidades. */
  onConfirmPerson?: (participationId: number, name: string) => void;
  confirmBusyParticipation?: number | null;
  onConfirmGroupAssignment?: (assignmentId: number, name: string) => void;
  confirmBusyGroupAssignment?: number | null;
  onConfirmDepartmentAssignment?: (assignmentId: number, name: string) => void;
  confirmBusyDepartmentAssignment?: number | null;
}

/**
 * Cartão da atividade na página do departamento, com a mesma gramática da
 * visão da igreja: data, situação, título, posições com pessoas e um rodapé
 * claro de ações.
 */
export default function DepartmentActivityCard({
  activity,
  canManage,
  departmentId,
  editLabel,
  onRepeatLast,
  onConfirmPerson,
  confirmBusyParticipation,
  onConfirmGroupAssignment,
  confirmBusyGroupAssignment,
  onConfirmDepartmentAssignment,
  confirmBusyDepartmentAssignment,
}: DepartmentActivityCardProps) {
  const { t } = useLanguage();
  const canEdit = canManage && !activity.has_occurred;
  const kicker = formatActivityDate(
    activity.date,
    activity.start_time,
    t.scheduling.weekdayShort,
  );
  const departments = activity.departments.filter(
    (department) => (
      department.positions.length > 0
      || (department.group_assignments ?? []).length > 0
    ),
  );
  const label = editLabel ?? (
    resolveActivityStatus(activity) === 'SCALE_NOT_MOUNTED'
      ? t.scheduling.manageScaleAction
      : t.scheduling.editScaleAction
  );
  const originQuery = departmentId != null
    ? `from=department:${departmentId}`
    : '';
  const editHref = `/escalas/atividade/${activity.id}?edit=1${
    originQuery ? `&${originQuery}` : ''
  }`;
  const detailHref = `/escalas/atividade/${activity.id}${
    originQuery ? `?${originQuery}` : ''
  }`;
  const scopeDepartment = (
    departmentId != null
      ? activity.departments.find((item) => item.id === departmentId)
      : undefined
  ) ?? activity.departments[0];
  const primaryStatus: SchedulingActivityStatus = (
    activity.status === 'NO_SCALE' || activity.status === 'CANCELLED'
      ? activity.status
      : (scopeDepartment?.status ?? activity.status)
  );
  const countSource = primaryStatus === activity.status
    ? activity.coverage
    : (scopeDepartment ?? activity.coverage);
  const missingCount = Math.max(
    countSource.required - countSource.filled,
    0,
  );
  const pendingCount = countSource.pending_confirmation;
  const globalStatus = activity.status === 'OPEN_SLOTS'
    && serviceRoleMissing(activity)
    ? 'SERVICE_ROLE_OPEN'
    : activity.status;
  const globalStatusLabel = statusLabel(globalStatus, t.scheduling, {
    missingCount: Math.max(
      activity.coverage.required - activity.coverage.filled,
      0,
    ) || undefined,
    pendingCount: activity.coverage.pending_confirmation || undefined,
  });
  const showGlobalSecondary = primaryStatus !== activity.status
    && (
      activity.status === 'OPEN_SLOTS'
      || activity.status === 'PENDING_CONFIRMATION'
    );
  const scopePositions = scopeDepartment?.positions ?? [];
  const pendingDetail = (() => {
    if (
      primaryStatus !== 'OPEN_SLOTS'
      && primaryStatus !== 'PENDING_CONFIRMATION'
    ) {
      return '';
    }
    const position = primaryStatus === 'OPEN_SLOTS'
      ? scopePositions.find(
        (item) => item.required > item.filled || item.state === 'OPEN',
      )
      : scopePositions.find(
        (item) => item.people.some((person) => person.status === 'PENDING'),
      );
    if (!position) return '';
    return position.team
      ? `${position.function} · ${position.team}`
      : position.function;
  })();

  return (
    <Card
      component="article"
      id={`department-activity-${activity.id}`}
      withBorder
      radius="md"
      padding="md"
      aria-label={activity.title}
    >
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start" wrap="nowrap">
          <Text size="xs" c="dimmed" fw={600}>
            {kicker}
          </Text>
          <ActivityStatusBadge
            status={primaryStatus}
            size="sm"
            missingCount={missingCount || undefined}
            pendingCount={pendingCount || undefined}
          />
        </Group>

        <Text component="h3" fw={700} size="md">
          {activity.title}
        </Text>
        {pendingDetail ? (
          <p
            className="sched-meta"
            data-testid="department-activity-pending-detail"
          >
            <IconAlertTriangle size={14} aria-hidden="true" />
            <span>{pendingDetail}</span>
          </p>
        ) : null}
        {showGlobalSecondary ? (
          <p
            className="sched-meta"
            data-testid="department-activity-activity-status"
          >
            {t.scheduling.churchPendingLine.replace(
              '{detail}', globalStatusLabel,
            )}
          </p>
        ) : null}

        {activity.requires_scale ? (
          departments.length > 0 ? (
            <Stack gap={8}>
              {departments.map((department) => (
                <Stack key={department.id} gap={6}>
                  <Text size="xs" fw={600} c="dimmed">
                    {department.name}
                  </Text>
                  <ParticipationList
                    departmentName={department.name}
                    departmentColor={department.color}
                    positions={department.positions}
                    groupAssignments={department.group_assignments}
                    departmentAssignments={department.department_assignments}
                    openSlotAction={canEdit && activity.requires_scale ? (
                      <Button
                        component={Link}
                        href={editHref}
                        variant="default"
                        size="sm"
                        leftSection={<IconPlus size={14} aria-hidden="true" />}
                        style={{ minHeight: 48 }}
                      >
                        {t.scheduling.schedulePersonAction}
                      </Button>
                    ) : undefined}
                    onConfirmPerson={onConfirmPerson}
                    confirmBusyParticipation={confirmBusyParticipation}
                    onConfirmGroupAssignment={onConfirmGroupAssignment}
                    confirmBusyGroupAssignment={confirmBusyGroupAssignment}
                    onConfirmDepartmentAssignment={
                      onConfirmDepartmentAssignment
                    }
                    confirmBusyDepartmentAssignment={
                      confirmBusyDepartmentAssignment
                    }
                  />
                </Stack>
              ))}
            </Stack>
          ) : (
            <Text size="sm" c="dimmed">
              {t.scheduling.noPositions}
            </Text>
          )
        ) : (
          <Text size="sm" c="dimmed">
            {t.scheduling.statusNoScale}
          </Text>
        )}

        <Group justify="flex-end" gap="xs" wrap="wrap">
          {activity.requires_scale ? (
            <Button
              component={Link}
              href={detailHref}
              variant="default"
              size="sm"
              leftSection={<IconEye size={16} aria-hidden="true" />}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.viewScaleAction}
            </Button>
          ) : (
            <Button
              component={Link}
              href={detailHref}
              variant="default"
              size="sm"
              leftSection={<IconEye size={16} aria-hidden="true" />}
              rightSection={<IconArrowRight size={16} aria-hidden="true" />}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.serviceCardOpenActivity}
            </Button>
          )}
          {canEdit
            && activity.requires_scale
            && primaryStatus !== 'READY'
            && onRepeatLast ? (
            <Button
              onClick={onRepeatLast}
              leftSection={<IconCopy size={16} aria-hidden="true" />}
              variant="filled"
              size="sm"
              style={{ minHeight: 48 }}
            >
              {t.scheduling.repeatLastScaleAction}
            </Button>
          ) : null}
          {canEdit && activity.requires_scale ? (
            <Button
              component={Link}
              href={editHref}
              leftSection={<IconEdit size={16} aria-hidden="true" />}
              variant={onRepeatLast ? 'default' : 'filled'}
              size="sm"
              style={{ minHeight: 48 }}
            >
              {label}
            </Button>
          ) : null}
        </Group>
      </Stack>
    </Card>
  );
}
