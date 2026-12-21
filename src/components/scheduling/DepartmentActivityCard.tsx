import React from 'react';
import Link from 'next/link';
import { Button, Card, Group, Stack, Text } from '@mantine/core';
import {
  IconArrowRight,
  IconEdit,
  IconEye,
} from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import type {
  SchedulingActivity,
  SchedulingActivityStatus,
} from '../../types/scheduling';
import { formatActivityDate } from '../../utils/schedulingFormat';
import ActivityStatusBadge from './ActivityStatusBadge';
import ParticipationList from './ParticipationList';

interface DepartmentActivityCardProps {
  activity: SchedulingActivity;
  canManage: boolean;
  /** Departamento da página: define o status principal do cartão. */
  departmentId?: number;
  /** Rótulo do botão de edição; liderança de grupo vê "Editar escala do grupo". */
  editLabel?: string;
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
}: DepartmentActivityCardProps) {
  const { t } = useLanguage();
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
  const label = editLabel ?? t.scheduling.editScaleAction;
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
  const statusLabels: Record<string, string> = {
    READY: t.scheduling.statusReady,
    OPEN_SLOTS: t.scheduling.statusOpenSlots,
    PENDING_CONFIRMATION: t.scheduling.statusPendingConfirmation,
    NO_SCALE: t.scheduling.statusNoScale,
    CANCELLED: t.scheduling.statusCancelled,
  };
  const primaryStatus: SchedulingActivityStatus = (
    activity.status === 'NO_SCALE' || activity.status === 'CANCELLED'
      ? activity.status
      : (scopeDepartment?.status ?? activity.status)
  );
  const globalStatusLabel = activity.status_label
    || statusLabels[activity.status]
    || activity.status;
  const showGlobalSecondary = primaryStatus !== activity.status;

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
          <ActivityStatusBadge status={primaryStatus} size="sm" />
        </Group>

        <Text component="h3" fw={700} size="md">
          {activity.title}
        </Text>
        {showGlobalSecondary ? (
          <Text
            size="sm"
            c="dimmed"
            data-testid="department-activity-activity-status"
          >
            {t.scheduling.activityStatusSecondary.replace(
              '{status}', globalStatusLabel,
            )}
          </Text>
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
                    positions={department.positions}
                    groupAssignments={department.group_assignments}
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
          {canManage && activity.requires_scale ? (
            <Button
              component={Link}
              href={editHref}
              leftSection={<IconEdit size={16} aria-hidden="true" />}
              variant="light"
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
