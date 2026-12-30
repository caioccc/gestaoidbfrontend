import React from 'react';
import { Box, Group, Stack, Text } from '@mantine/core';
import { useLanguage } from '../../i18n';
import type {
  SchedulingExportActivity,
  SchedulingExportPreview,
  SchedulingExportPosition,
} from '../../types/scheduling';
import {
  formatMonthLabel,
  formatSchedulingTimestamp,
  formatUpdatedAt,
} from '../../utils/schedulingFormat';
import ActivityStatusBadge from './ActivityStatusBadge';
import ChurchMonogram from './ChurchMonogram';
import ParticipationStatusIcon from './ParticipationStatusIcon';
import ServiceRoleList from './ServiceRoleList';
import { resolveActivityStatus } from './statusVisuals';

interface ExportPaperProps {
  preview: SchedulingExportPreview;
  compact?: boolean;
  maxActivities?: number;
}

function PositionBlock({
  position,
  compact,
}: {
  position: SchedulingExportPosition;
  compact: boolean;
}) {
  const { t } = useLanguage();
  const hasPeople = position.people.length > 0;
  const label = position.team
    ? `${position.function} · ${position.team}`
    : position.function;

  return (
    <Box style={{ marginTop: compact ? 4 : 6 }}>
      <Text size="sm" fw={600}>
        {label}
      </Text>
      {hasPeople ? (
        <Stack gap={1} mt={2}>
          {position.people.map((person, index) => (
            <Group
              key={`${person.name}-${index}`}
              gap={6}
              wrap="nowrap"
              align="center"
            >
              <ParticipationStatusIcon
                state={person.display_state}
                size={13}
              />
              <Text size="sm">{person.name}</Text>
              <Text size="xs" style={{ color: '#6b7280' }}>
                {person.status_label}
              </Text>
            </Group>
          ))}
        </Stack>
      ) : (
        <Text size="sm" style={{ color: '#6b7280' }}>
          {t.scheduling.positionOpenSlot}
        </Text>
      )}
      {position.state === 'OPEN' && hasPeople ? (
        <Text size="xs" style={{ color: '#6b7280' }} mt={2}>
          {t.scheduling.positionOpenGap}
        </Text>
      ) : null}
    </Box>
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
        {activity.order_items && activity.order_items.length > 0 ? (
          <Text size="xs" fw={700} style={{ color: '#1f4468' }}>
            {t.scheduling.worshipOrder}:{' '}
            {activity.order_items
              .map((item) => `${item.order}º ${item.name}`)
              .join(' · ')}
          </Text>
        ) : null}
        {!activity.requires_scale ? (
          <Text size="sm" style={{ color: '#6b7280' }}>
            {t.scheduling.statusNoScale}
          </Text>
        ) : (
          activity.departments.map((department) => (
            <Box
              key={`${activity.id}-${department.id}`}
              style={{
                borderLeft: '3px solid #0f766e',
                paddingLeft: 10,
                marginBottom: compact ? 8 : 10,
              }}
            >
              <Text size="md" fw={700}>
                {department.name}
              </Text>
              {(department.group_order ?? []).length > 0 ? (
                <Text size="xs" fw={600} style={{ color: '#4b5563' }}>
                  {t.scheduling.presentationOrder}:{' '}
                  {(department.group_order ?? [])
                    .map((group) => `${group.order}º ${group.team_name}`)
                    .join(' · ')}
                </Text>
              ) : null}
              {department.positions.length > 0 ? (
                department.positions.map((position, index) => (
                  <Box key={`${department.id}-${position.function}-${index}`}>
                    {typeof position.presentation_order === 'number'
                      && position.team ? (
                      <Text
                        size="xs"
                        fw={700}
                        style={{ marginTop: compact ? 4 : 6, color: '#1f4468' }}
                      >
                        {position.presentation_order}º · {position.team}
                      </Text>
                    ) : null}
                    <PositionBlock
                      position={position}
                      compact={compact}
                    />
                  </Box>
                ))
              ) : null}
              {(department.department_assignments ?? []).map(
                (assignment, index) => (
                  <Text
                    key={`${department.id}-department-${index}`}
                    size="sm"
                    fw={600}
                    style={{ marginTop: compact ? 4 : 6 }}
                  >
                    {assignment.line}
                  </Text>
                ),
              )}
              {(department.group_assignments ?? []).map((group, index) => (
                <Text
                  key={`${department.id}-group-${index}`}
                  size="sm"
                  fw={600}
                  style={{ marginTop: compact ? 4 : 6 }}
                >
                  {typeof group.presentation_order === 'number'
                    ? `${group.presentation_order}º · ${group.line}`
                    : group.line}
                </Text>
              ))}
              {department.positions.length === 0
                && (department.group_assignments ?? []).length === 0
                && (department.department_assignments ?? []).length === 0 ? (
                  <Text size="sm" style={{ color: '#6b7280' }}>
                    {t.scheduling.noPositions}
                  </Text>
                ) : null}
            </Box>
          ))
        )}

        {activity.service_roles.length > 0 ? (
          <Box
            style={{
              borderTop: '1px solid #e5e7eb',
              paddingTop: compact ? 6 : 8,
            }}
          >
            <Text
              size="xs"
              fw={700}
              tt="uppercase"
              style={{ color: '#6b7280', letterSpacing: 0.4 }}
            >
              {t.scheduling.serviceRolesLabel}
            </Text>
            <Box
              style={{
                marginTop: 4,
                backgroundColor: '#f9fafb',
                borderRadius: 8,
                overflow: 'hidden',
              }}
            >
              <ServiceRoleList
                roles={activity.service_roles}
                withBorder={false}
              />
            </Box>
          </Box>
        ) : null}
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
            {preview.logo_url ? (
              <img
                src={preview.logo_url}
                alt={t.scheduling.exportLogoAlt}
                style={{
                  maxHeight: compact ? 54 : 64,
                  maxWidth: compact ? 150 : 190,
                  objectFit: 'contain',
                }}
              />
            ) : (
              <ChurchMonogram
                name={preview.church_name}
                size={compact ? 44 : 56}
              />
            )}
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
