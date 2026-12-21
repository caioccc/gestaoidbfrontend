import React from 'react';
import { Box, Group, Stack, Text } from '@mantine/core';
import { IconPlus } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import { formatVacancyCount } from '../../utils/schedulingFormat';
import ParticipationStatusIcon from './ParticipationStatusIcon';

export interface ParticipationListPosition {
  id: number;
  function: string;
  team: string;
  required: number;
  filled: number;
  state: string;
  state_label: string;
  people: Array<{
    participation?: number;
    name: string;
    status: string;
    status_label: string;
    display_state?: string;
  }>;
}

interface ParticipationListProps {
  positions: ParticipationListPosition[];
  groupAssignments?: Array<{
    id: number;
    team_name: string;
    state: string;
    state_label: string;
    status_label?: string;
  }>;
  emptyLabel?: string;
}

/**
 * Lista função → pessoa com placeholders de vaga dentro de um contêiner
 * único. A leitura principal é o estado de cada posição, não a aritmética.
 */
export default function ParticipationList({
  positions,
  groupAssignments = [],
  emptyLabel,
}: ParticipationListProps) {
  const { t } = useLanguage();
  const vacancyLabels = {
    one: t.scheduling.positionVacancyOne,
    many: t.scheduling.positionVacancyMany,
  };
  const stateLabels: Record<string, string> = {
    CONFIRMED: t.scheduling.positionStateConfirmed,
    PENDING: t.scheduling.positionStatePending,
    ASSIGNED: t.scheduling.positionStateAssigned,
    OPEN: t.scheduling.positionStateOpen,
  };

  if (positions.length === 0 && groupAssignments.length === 0) {
    return (
      <Text size="sm" c="dimmed">
        {emptyLabel ?? t.scheduling.noPositions}
      </Text>
    );
  }

  return (
    <Box
      role="list"
      style={{
        border: '1px solid var(--mantine-color-default-border)',
        borderRadius: 'var(--mantine-radius-md)',
        overflow: 'hidden',
      }}
    >
      {positions.map((position, positionIndex) => {
        const missing = Math.max(position.required - position.filled, 0);
        return (
          <Stack
            key={position.id}
            role="listitem"
            gap={6}
            style={{
              padding: '10px 12px',
              borderTop: positionIndex === 0
                ? undefined
                : '1px solid var(--mantine-color-default-border)',
              minWidth: 0,
            }}
          >
            <Group gap={6} align="baseline" wrap="wrap">
              <Text size="sm" fw={600}>
                {position.function}
              </Text>
              <Text size="xs" c="dimmed">
                {formatVacancyCount(position.required, vacancyLabels)}
              </Text>
              {position.team ? (
                <Text size="xs" c="dimmed">
                  · {position.team}
                </Text>
              ) : null}
            </Group>
            <Box
              component="ul"
              style={{
                margin: 0,
                paddingLeft: 0,
                listStyle: 'none',
                display: 'grid',
                gap: 4,
              }}
            >
              {position.people.map((person, index) => (
                <Group
                  key={`${person.participation ?? person.name}-${index}`}
                  component="li"
                  gap={6}
                  wrap="nowrap"
                  align="center"
                >
                  <ParticipationStatusIcon
                    state={person.display_state ?? person.status}
                  />
                  <Text size="sm">{person.name}</Text>
                  <Text size="xs" c="dimmed">
                    {stateLabels[person.display_state ?? person.status]
                      ?? person.status_label}
                  </Text>
                </Group>
              ))}
              {Array.from({ length: missing }).map((_, index) => (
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
                        '1px dashed var(--mantine-color-default-border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: 'var(--mantine-color-dimmed)',
                      flexShrink: 0,
                    }}
                  >
                    <IconPlus size={9} aria-hidden="true" />
                  </Box>
                  <Text size="sm" c="dimmed">
                    {t.scheduling.positionOpenSlot}
                  </Text>
                </Group>
              ))}
            </Box>
          </Stack>
        );
      })}
      {groupAssignments.map((group, groupIndex) => (
        <Group
          key={`group-${group.id}`}
          role="listitem"
          gap={6}
          align="center"
          wrap="wrap"
          style={{
            padding: '10px 12px',
            borderTop: positions.length === 0 && groupIndex === 0
              ? undefined
              : '1px solid var(--mantine-color-default-border)',
            minWidth: 0,
          }}
        >
          <ParticipationStatusIcon state={group.state} />
          <Text size="sm" fw={600}>
            {t.scheduling.groupUnitName.replace('{name}', group.team_name)}
          </Text>
          <Text size="sm" c="dimmed">
            {group.state_label || group.status_label}
          </Text>
        </Group>
      ))}
    </Box>
  );
}
