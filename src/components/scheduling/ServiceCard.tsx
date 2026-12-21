import React, { useState } from 'react';
import Link from 'next/link';
import { Badge, Box, Button, Card, Group, Stack, Text } from '@mantine/core';
import {
  IconArrowRight,
  IconCalendarEvent,
  IconChevronDown,
  IconPlus,
} from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import type { SchedulingActivity } from '../../types/scheduling';
import {
  formatActivityDate,
  formatVacancyCount,
} from '../../utils/schedulingFormat';
import ActivityStatusBadge from './ActivityStatusBadge';
import ParticipationStatusIcon from './ParticipationStatusIcon';
import ServiceRoleList from './ServiceRoleList';

interface ServiceCardProps {
  activity: SchedulingActivity;
}

/**
 * Cartão de um culto/atividade na visão por exceção.
 *
 * A igreja enxerga a orquestração em uma única lista de departamentos:
 * nome, cobertura, situação e, quando houver, o que falta em cada um.
 * A cor é usada só como acento de atenção; prontidão fica neutra.
 * O detalhe (pessoas e funções) abre somente pelo link "Ver escala".
 */
export default function ServiceCard({ activity }: ServiceCardProps) {
  const { t } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  const isReady = activity.requires_scale && activity.status === 'READY';
  const compact = isReady && !expanded;
  const isScaleNotMounted = activity.requires_scale
    && activity.status === 'OPEN_SLOTS'
    && (
      activity.departments.length === 0
      || activity.departments.every((department) => (
        department.positions.length === 0
        && (department.group_assignments ?? []).length === 0
      ))
    );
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
  // A visão é por exceção: quem precisa de atenção aparece primeiro; os
  // departamentos prontos ficam no fim da mesma lista, sem cor de destaque.
  const orderedDepartments = [
    ...issueDepartments,
    ...activity.departments.filter(
      (department) => !issueDepartments.includes(department),
    ),
  ];
  const showDepartments = !compact
    && activity.requires_scale
    && activity.status !== 'CANCELLED'
    && activity.departments.length > 0;

  const openLabel = activity.requires_scale
    ? t.scheduling.serviceCardOpen
    : t.scheduling.serviceCardOpenActivity;
  const vacancyLabels = {
    one: t.scheduling.positionVacancyOne,
    many: t.scheduling.positionVacancyMany,
  };
  const personStateLabels: Record<string, string> = {
    CONFIRMED: t.scheduling.positionStateConfirmed,
    PENDING: t.scheduling.positionStatePending,
    ASSIGNED: t.scheduling.positionStateAssigned,
  };

  return (
    <Card
      component="article"
      id={`service-card-${activity.id}`}
      withBorder
      radius="md"
      padding="md"
      aria-label={activity.title}
    >
      <Stack gap="sm">
        <Group justify="space-between" align="flex-start" wrap="nowrap">
          <Text size="xs" c="dimmed" fw={500}>
            {kicker}
          </Text>
          {isScaleNotMounted ? (
            <Badge
              color="blue"
              variant="light"
              size="sm"
              leftSection={
                <IconCalendarEvent size={14} aria-hidden="true" />
              }
            >
              {t.scheduling.statusScaleNotMounted}
            </Badge>
          ) : (
            <ActivityStatusBadge status={activity.status} size="sm" />
          )}
        </Group>

        <Text component="h3" fw={600} size="md">
          {activity.title}
        </Text>
        {compact && activity.departments.length > 0 ? (
          <Text size="xs" c="dimmed">
            {activity.departments
              .map((department) => department.name)
              .join(' · ')}
          </Text>
        ) : null}

        {showDepartments ? (
          <Stack gap={6}>
            <Text size="xs" fw={600} c="dimmed">
              {t.scheduling.departmentsLabel}
            </Text>

            <Box
              role="list"
              style={{
                border: '1px solid var(--mantine-color-default-border)',
                borderRadius: 'var(--mantine-radius-md)',
                overflow: 'hidden',
              }}
            >
              {orderedDepartments.map((department, index) => {
                const issue =
                  department.status === 'OPEN_SLOTS'
                  || department.status === 'PENDING_CONFIRMATION';
                return (
                  <Box
                    key={department.id}
                    role="listitem"
                    data-testid="service-card-department"
                    style={{
                      padding: '10px 12px',
                      borderTop:
                        index === 0
                          ? undefined
                          : '1px solid var(--mantine-color-default-border)',
                      borderLeft: `3px solid ${
                        issue
                          ? 'var(--mantine-color-orange-6)'
                          : 'transparent'
                      }`,
                    }}
                  >
                    <Stack gap={6} style={{ minWidth: 0 }}>
                      <Text size="md" fw={700}>
                        {department.name}
                      </Text>
                      {department.positions.length > 0 ? (
                        department.positions.map((position) => {
                          const missing = Math.max(
                            position.required - position.filled,
                            0,
                          );
                          return (
                            <Stack key={position.id} gap={4}>
                              <Group gap={6} align="baseline" wrap="wrap">
                                <Text size="sm" fw={600}>
                                  {position.function}
                                </Text>
                                <Text size="xs" c="dimmed">
                                  {formatVacancyCount(
                                    position.required,
                                    vacancyLabels,
                                  )}
                                </Text>
                                {position.team ? (
                                  <Text size="xs" c="dimmed">
                                    · {position.team}
                                  </Text>
                                ) : null}
                              </Group>

                              {position.people.length > 0 || missing > 0 ? (
                                <Box
                                  component="ul"
                                  style={{
                                    margin: 0,
                                    paddingLeft: 0,
                                    listStyle: 'none',
                                    display: 'grid',
                                    gap: 2,
                                  }}
                                >
                                  {position.people.map(
                                    (person, personIndex) => (
                                      <Group
                                        key={`${person.name}-${personIndex}`}
                                        component="li"
                                        gap={6}
                                        wrap="nowrap"
                                        align="center"
                                      >
                                        <ParticipationStatusIcon
                                          state={person.display_state}
                                        />
                                        <Text size="sm">{person.name}</Text>
                                        <Text size="xs" c="dimmed">
                                          {personStateLabels[
                                            person.display_state
                                          ] ?? person.status_label}
                                        </Text>
                                      </Group>
                                    ),
                                  )}
                                  {Array.from({ length: missing }).map(
                                    (_, index) => (
                                      <Group
                                        key={`open-${position.id}-${index}`}
                                        component="li"
                                        gap={6}
                                        wrap="nowrap"
                                        align="center"
                                      >
                                        <Box
                                          style={{
                                            width: 14,
                                            height: 14,
                                            borderRadius: '50%',
                                            border:
                                              '1px dashed '
                                              + 'var(--mantine-color-default-border)',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            color:
                                              'var(--mantine-color-dimmed)',
                                            flexShrink: 0,
                                          }}
                                        >
                                          <IconPlus
                                            size={9}
                                            aria-hidden="true"
                                          />
                                        </Box>
                                        <Text size="sm" c="dimmed">
                                          {t.scheduling.positionOpenSlot}
                                        </Text>
                                      </Group>
                                    ),
                                  )}
                                </Box>
                              ) : null}
                            </Stack>
                          );
                        })
                      ) : null}
                      {(department.group_assignments ?? []).map((group) => (
                        <Group
                          key={`group-${group.id}`}
                          gap={6}
                          wrap="nowrap"
                          align="center"
                        >
                          <ParticipationStatusIcon state={group.state} />
                          <Text size="sm" fw={600}>
                            {t.scheduling.groupUnitName.replace(
                              '{name}', group.team_name,
                            )}
                          </Text>
                          <Text size="xs" c="dimmed">
                            {group.state_label}
                          </Text>
                        </Group>
                      ))}
                      {department.positions.length === 0
                        && (department.group_assignments ?? []).length === 0 ? (
                          <Text size="sm" c="dimmed">
                            {t.scheduling.noPositions}
                          </Text>
                        ) : null}
                    </Stack>
                  </Box>
                );
              })}
            </Box>
          </Stack>
        ) : null}

        {!compact
          && activity.service_roles
          && activity.service_roles.length > 0 ? (
          <Stack gap={6}>
            <Text size="xs" fw={600} c="dimmed">
              {t.scheduling.serviceRolesLabel}
            </Text>
            <ServiceRoleList roles={activity.service_roles} />
          </Stack>
        ) : null}

        {!compact
          && (!showDepartments
            || activity.departments.every(
              (department) => (
                department.positions.length === 0
                && (department.group_assignments ?? []).length === 0
              ),
            ))
          && activity.attention.length > 0 ? (
          <Stack gap={4} component="ul" style={{ margin: 0, paddingLeft: 18 }}>
            {activity.attention.slice(0, 3).map((item, index) => (
              <Text key={`${item}-${index}`} component="li" size="sm" c="dimmed">
                {item}
              </Text>
            ))}
          </Stack>
        ) : null}

        <Group justify="flex-end" gap="xs" wrap="wrap">
          {isReady ? (
            <Button
              variant="subtle"
              size="sm"
              onClick={() => setExpanded((value) => !value)}
              aria-expanded={expanded}
              leftSection={(
                <IconChevronDown
                  size={16}
                  aria-hidden="true"
                  style={{
                    transform: expanded ? 'rotate(180deg)' : undefined,
                  }}
                />
              )}
              style={{ minHeight: 48 }}
            >
              {expanded
                ? t.scheduling.hideDetailsAction
                : t.scheduling.showDetailsAction}
            </Button>
          ) : null}
          <Link
            href={`/escalas/atividade/${activity.id}`}
            aria-label={`${openLabel}: ${activity.title}`}
            style={{
              minHeight: 48,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              padding: '8px 14px',
              borderRadius: 'var(--mantine-radius-md)',
              border: '1px solid var(--mantine-color-default-border)',
              backgroundColor: 'var(--mantine-color-body)',
              color: 'var(--mantine-color-text)',
              textDecoration: 'none',
              fontWeight: 600,
            }}
          >
            {openLabel}
            <IconArrowRight size={16} aria-hidden="true" />
          </Link>
        </Group>
      </Stack>
    </Card>
  );
}
