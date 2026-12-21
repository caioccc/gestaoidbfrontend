import React, { useState } from 'react';
import {
  Avatar,
  Box,
  Collapse,
  Group,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core';
import {
  IconChevronDown,
  IconStar,
  IconUser,
  IconUsers,
} from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import type {
  SchedulingCollaborator,
  SchedulingDepartment,
  SchedulingDepartmentFunction,
} from '../../types/scheduling';

interface DepartmentStructurePreviewProps {
  department: SchedulingDepartment;
}

/**
 * Prévia somente leitura do departamento na lista: estrutura (liderança,
 * grupos e funções com pessoas alocadas) e o bloco separado de Pessoas, em
 * expandable com rolagem interna. Pessoas vem fechado por padrão quando o
 * departamento tem grupos e aberto quando não tem.
 */
export default function DepartmentStructurePreview({
  department,
}: DepartmentStructurePreviewProps) {
  const { t } = useLanguage();
  const leaders = department.leaders ?? [];
  const teams = (department.teams ?? []).filter((team) => team.is_active);
  const functions = (department.functions ?? [])
    .filter((item) => item.is_active)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const collaborators = (department.collaborators ?? [])
    .filter((person) => person.is_active);

  const [peopleOpen, setPeopleOpen] = useState(
    collaborators.length > 0 && teams.length === 0,
  );

  const teamIds = new Set(teams.map((team) => team.id));
  const activeFunctionIds = new Set(functions.map((item) => item.id));
  const hasActiveFunction = (person: SchedulingCollaborator) =>
    (person.functions ?? []).some(
      (link) => link.is_active !== false
        && activeFunctionIds.has(link.function),
    );
  const peopleForFunction = (
    functionId: number,
  ): SchedulingCollaborator[] => collaborators.filter((person) =>
    (person.functions ?? []).some(
      (link) => link.function === functionId && link.is_active !== false,
    ),
  );
  const generalPeopleForTeam = (teamId: number) =>
    collaborators.filter(
      (person) => person.team === teamId && !hasActiveFunction(person),
    );

  const teamRows = teams.map((team) => ({
    key: `team-${team.id}`,
    teamId: team.id,
    title: team.name,
    leaders: team.leaders ?? [],
    canManage: team.can_manage,
    functions: functions.filter((item) => item.team === team.id),
  }));
  const looseFunctions = functions.filter(
    (item) => item.team == null || !teamIds.has(item.team),
  );
  const hasLeadership = leaders.length > 0;
  const hasStructure = teamRows.length > 0 || looseFunctions.length > 0;
  const showPeople = collaborators.length > 0;

  const renderPerson = (person: SchedulingCollaborator) => (
    <Group
      key={person.id}
      component="li"
      gap={8}
      wrap="nowrap"
      align="center"
    >
      <Avatar
        size={40}
        radius="xl"
        src={person.photo_url || undefined}
        name={person.name || person.manual_name || ''}
        alt=""
        aria-hidden="true"
        data-testid={`department-person-avatar-${person.id}`}
      />
      <Text size="sm">{person.name || person.manual_name}</Text>
    </Group>
  );

  const renderFunction = (item: SchedulingDepartmentFunction) => {
    const people = peopleForFunction(item.id);
    return (
      <Stack key={item.id} gap={4}>
        <Text size="sm" fw={600}>
          {item.name}
        </Text>
        {people.length > 0 ? (
          <Box
            component="ul"
            style={{
              margin: 0,
              paddingLeft: 0,
              listStyle: 'none',
              display: 'grid',
              gridTemplateColumns:
                'repeat(auto-fill, minmax(min(220px, 100%), 1fr))',
              gap: '6px 12px',
            }}
          >
            {people.map(renderPerson)}
          </Box>
        ) : (
          <Text size="xs" c="dimmed">
            {t.scheduling.noPeopleInFunction}
          </Text>
        )}
      </Stack>
    );
  };

  const sectionStyle = (hasPrevious: boolean) => ({
    padding: '10px 12px',
    borderTop: hasPrevious
      ? '1px solid var(--mantine-color-default-border)'
      : undefined,
  });

  let renderedSections = 0;
  const nextHasPrevious = () => {
    const hasPrevious = renderedSections > 0;
    renderedSections += 1;
    return hasPrevious;
  };

  const peopleId = `department-people-panel-${department.id}`;

  return (
    <Stack gap="sm">
      {hasLeadership ? (
        <Box
          data-testid={`department-leadership-block-${department.id}`}
          style={{
            border: '1px solid var(--mantine-color-default-border)',
            borderRadius: 'var(--mantine-radius-md)',
            overflow: 'hidden',
          }}
        >
          <Stack gap={6} style={{ padding: '10px 12px', minWidth: 0 }}>
            <Group gap={6} align="center" wrap="wrap">
              <IconStar size={15} aria-hidden="true" />
              <Text size="sm" fw={700}>
                {t.scheduling.departmentLeadershipLabel}
              </Text>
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
              {leaders.map((leader) => (
                <Group
                  key={leader.id}
                  component="li"
                  gap={8}
                  wrap="nowrap"
                  align="center"
                >
                  <Avatar
                    size={40}
                    radius="xl"
                    name={leader.name}
                    alt=""
                    aria-hidden="true"
                    data-testid={`department-leader-avatar-${leader.id}`}
                  />
                  <Text size="sm">{leader.name}</Text>
                </Group>
              ))}
            </Box>
          </Stack>
        </Box>
      ) : null}

      {hasStructure ? (
        <Stack gap={6}>
          <Text size="xs" fw={600} c="dimmed">
            {t.scheduling.departmentStructureLabel}
            {teams.length > 0
              ? ` · ${t.scheduling[
                teams.length === 1
                  ? 'departmentTeamsOne'
                  : 'departmentTeamsMany'
              ].replace('{count}', String(teams.length))}`
              : ''}
          </Text>
          <Box
            role="list"
            aria-label={`${t.scheduling.departmentStructureLabel}: ${
              department.name
            }`}
            style={{
              border: '1px solid var(--mantine-color-default-border)',
              borderRadius: 'var(--mantine-radius-md)',
              overflow: 'hidden',
            }}
          >
            {teamRows.map((row) => {
              const generalPeople = generalPeopleForTeam(row.teamId);
              return (
                <Box
                  key={row.key}
                  role="listitem"
                  style={sectionStyle(nextHasPrevious())}
                >
                  <Stack gap={6} style={{ minWidth: 0 }}>
                    <Group gap={6} align="center" wrap="wrap">
                      <IconUsers size={15} aria-hidden="true" />
                      <Text size="sm" fw={700}>
                        {row.title}
                      </Text>
                    </Group>
                    {row.leaders.length > 0 ? (
                      <Group gap={6} align="center" wrap="wrap">
                        <IconStar size={13} aria-hidden="true" />
                        {row.leaders.map((leader) => (
                          <Group key={leader.id} gap={4} wrap="nowrap">
                            <Avatar
                              size={24}
                              radius="xl"
                              name={leader.name}
                              alt=""
                              aria-hidden="true"
                            />
                            <Text size="xs" c="dimmed">
                              {leader.name}
                            </Text>
                          </Group>
                        ))}
                      </Group>
                    ) : null}
                    {row.functions.map(renderFunction)}
                    {generalPeople.length > 0 ? (
                      row.functions.length > 0 ? (
                        <Stack gap={4}>
                          <Text size="sm" fw={600}>
                            {t.scheduling.teamGeneralLabel}
                          </Text>
                          <Box
                            component="ul"
                            style={{
                              margin: 0,
                              paddingLeft: 0,
                              listStyle: 'none',
                              display: 'grid',
                              gridTemplateColumns:
                                'repeat(auto-fill, minmax(min(220px, 100%), 1fr))',
                              gap: '6px 12px',
                            }}
                          >
                            {generalPeople.map(renderPerson)}
                          </Box>
                        </Stack>
                      ) : (
                        <Box
                          component="ul"
                          style={{
                            margin: 0,
                            paddingLeft: 0,
                            listStyle: 'none',
                            display: 'grid',
                            gridTemplateColumns:
                              'repeat(auto-fill, minmax(min(220px, 100%), 1fr))',
                            gap: '6px 12px',
                          }}
                        >
                          {generalPeople.map(renderPerson)}
                        </Box>
                      )
                    ) : null}
                    {row.functions.length === 0
                      && generalPeople.length === 0 ? (
                      <Text size="xs" c="dimmed">
                        {t.scheduling.noGroupFunctions}
                      </Text>
                    ) : null}
                  </Stack>
                </Box>
              );
            })}

            {looseFunctions.length > 0 ? (
              <Box
                role="listitem"
                style={sectionStyle(nextHasPrevious())}
              >
                <Stack gap={8} style={{ minWidth: 0 }}>
                  <Text size="sm" fw={700}>
                    {t.scheduling.departmentFunctions}
                  </Text>
                  {looseFunctions.map(renderFunction)}
                </Stack>
              </Box>
            ) : null}
          </Box>
        </Stack>
      ) : null}

      {showPeople ? (
        <Box
          style={{
            border: '1px solid var(--mantine-color-default-border)',
            borderRadius: 'var(--mantine-radius-md)',
            overflow: 'hidden',
          }}
        >
          <UnstyledButton
            type="button"
            onClick={() => setPeopleOpen((value) => !value)}
            aria-expanded={peopleOpen}
            aria-controls={peopleId}
            data-testid={`department-people-toggle-${department.id}`}
            style={{
              width: '100%',
              minHeight: 48,
              padding: '10px 12px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <Group gap={6} align="center" wrap="nowrap">
              <IconUser size={15} aria-hidden="true" />
              <Text size="sm" fw={700}>
                {t.scheduling.peopleLabel}
              </Text>
              <Text size="xs" c="dimmed">
                {collaborators.length}
              </Text>
            </Group>
            <IconChevronDown
              size={16}
              aria-hidden="true"
              style={{
                transform: peopleOpen ? 'rotate(180deg)' : undefined,
                transition: 'transform 150ms ease',
                flexShrink: 0,
              }}
            />
          </UnstyledButton>
          <Collapse expanded={peopleOpen} keepMounted={false}>
            <Box
              id={peopleId}
              data-testid={`department-people-panel-${department.id}`}
              style={{
                borderTop: '1px solid var(--mantine-color-default-border)',
                maxHeight: 280,
                overflowY: 'auto',
                padding: '10px 12px',
              }}
            >
              {collaborators.length > 0 ? (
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
                  {collaborators.map(renderPerson)}
                </Box>
              ) : (
                <Text size="xs" c="dimmed">
                  {t.scheduling.noPeopleInFunction}
                </Text>
              )}
            </Box>
          </Collapse>
        </Box>
      ) : null}
    </Stack>
  );
}
