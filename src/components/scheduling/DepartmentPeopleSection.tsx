import React, { useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  Badge,
  Box,
  Button,
  Card,
  Group,
  Modal,
  Select,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core';
import {
  IconChevronDown,
  IconChevronRight,
  IconPencil,
  IconPlus,
  IconSearch,
  IconUserPlus,
  IconUsers,
} from '@tabler/icons-react';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingCollaborator,
  SchedulingDepartment,
} from '../../types/scheduling';
import SchedulingEmptyState from './SchedulingEmptyState';

interface DepartmentPeopleSectionProps {
  department: SchedulingDepartment;
  canManage: boolean;
  canDeletePermanently?: boolean;
  isGroupLeader?: boolean;
  managedTeamIds?: number[];
  onAdd: () => void;
  onImport: () => void;
  onEdit: (collaborator: SchedulingCollaborator) => void;
  onChanged: () => void;
}

/**
 * Aba Pessoas: toolbar de busca/filtro e pessoas ativas agrupadas por grupo.
 * Pessoas desativadas ficam numa seção recolhível embaixo, com Reativar e
 * Excluir definitivamente (esta última só para gestão plena).
 */
export default function DepartmentPeopleSection({
  department,
  canManage,
  canDeletePermanently = false,
  isGroupLeader = false,
  managedTeamIds = [],
  onAdd,
  onImport,
  onEdit,
  onChanged,
}: DepartmentPeopleSectionProps) {
  const { t } = useLanguage();
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [inactiveExpanded, setInactiveExpanded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [permanentDeleteTarget, setPermanentDeleteTarget] =
    useState<SchedulingCollaborator | null>(null);
  const [deleteError, setDeleteError] = useState('');

  const teams = (department.teams ?? [])
    .filter((team) => team.is_active)
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0));
  const visibleTeams = isGroupLeader
    ? teams.filter((team) => managedTeamIds.includes(team.id))
    : teams;

  const functionNames = useMemo(() => {
    const map = new Map<number, string>();
    (department.functions ?? []).forEach((item) => {
      map.set(item.id, item.name);
    });
    return map;
  }, [department.functions]);

  const functionTeams = useMemo(() => {
    const map = new Map<number, number | null>();
    (department.functions ?? []).forEach((item) => {
      map.set(item.id, item.team);
    });
    return map;
  }, [department.functions]);

  const effectiveTeamOf = (person: SchedulingCollaborator): number | null => {
    if (person.team != null) return person.team;
    const groups = new Set<number>();
    (person.functions ?? [])
      .filter((link) => link.is_active !== false)
      .forEach((link) => {
        const team = functionTeams.get(link.function);
        if (team != null) groups.add(team);
      });
    return groups.size === 1 ? Array.from(groups)[0] : null;
  };

  const derivedFunctionName = (person: SchedulingCollaborator): string => {
    if (person.team != null) return '';
    const team = effectiveTeamOf(person);
    if (team == null) return '';
    const link = (person.functions ?? []).find((item) => (
      item.is_active !== false && functionTeams.get(item.function) === team
    ));
    if (!link) return '';
    return functionNames.get(link.function) ?? link.function_name ?? '';
  };

  const inScope = (person: SchedulingCollaborator) => (
    !isGroupLeader || (
      effectiveTeamOf(person) != null
      && managedTeamIds.includes(effectiveTeamOf(person) as number)
    )
  );
  const allActivePeople = (department.collaborators ?? []).filter(
    (person) => person.is_active && inScope(person),
  );
  const inactivePeople = (department.collaborators ?? []).filter(
    (person) => !person.is_active && inScope(person),
  );

  const normalizedSearch = search.trim().toLowerCase();
  const matchesSearch = (person: SchedulingCollaborator) => {
    if (!normalizedSearch) return true;
    const name = (person.name || person.manual_name || '').toLowerCase();
    if (name.includes(normalizedSearch)) return true;
    return (person.functions ?? []).some((link) => (
      (functionNames.get(link.function) ?? '').toLowerCase()
        .includes(normalizedSearch)
    ));
  };

  const matchesGroup = (teamId: number | null | undefined) => {
    if (isGroupLeader) return true;
    if (groupFilter === 'all') return true;
    if (groupFilter === 'none') return teamId == null;
    return teamId === Number(groupFilter);
  };

  const filteredPeople = allActivePeople.filter(
    (person) => matchesGroup(effectiveTeamOf(person)) && matchesSearch(person),
  );

  const teamIds = new Set(visibleTeams.map((team) => team.id));
  const sections = [
    ...visibleTeams.map((team) => ({
      key: `team-${team.id}`,
      title: team.name,
      people: filteredPeople.filter(
        (person) => effectiveTeamOf(person) === team.id,
      ),
    })),
    ...(!isGroupLeader ? [{
      key: 'no-team',
      title: t.scheduling.noGroupFilter,
      people: filteredPeople.filter((person) => {
        const team = effectiveTeamOf(person);
        return team == null || !teamIds.has(team);
      }),
    }] : []),
  ].filter((section) => (
    section.people.length > 0
    || (groupFilter !== 'all' && section.key === `team-${groupFilter}`)
  ));

  const groupFilterData = [
    { value: 'all', label: t.scheduling.allGroupsFilter },
    ...visibleTeams.map((team) => ({
      value: String(team.id),
      label: team.name,
    })),
    { value: 'none', label: t.scheduling.noGroupFilter },
  ];

  const reactivatePerson = (person: SchedulingCollaborator) => {
    const name = person.name || person.manual_name || '';
    setSaving(true);
    setError('');
    setNotice('');
    schedulingApi
      .updateCollaborator(person.id, { is_active: true })
      .then(() => {
        setNotice(t.scheduling.personReactivated.replace('{name}', name));
        onChanged();
      })
      .catch((requestError) => {
        setError(toSchedulingApiError(requestError).detail);
      })
      .finally(() => setSaving(false));
  };

  const confirmPermanentDelete = () => {
    if (!permanentDeleteTarget) return;
    const person = permanentDeleteTarget;
    const name = person.name || person.manual_name || '';
    setSaving(true);
    setDeleteError('');
    schedulingApi
      .deleteCollaboratorPermanently(person.id)
      .then(() => {
        setPermanentDeleteTarget(null);
        setNotice(
          t.scheduling.personDeletedPermanently.replace('{name}', name),
        );
        onChanged();
      })
      .catch((requestError) => {
        setDeleteError(toSchedulingApiError(requestError).detail);
      })
      .finally(() => setSaving(false));
  };

  const functionBadges = (person: SchedulingCollaborator) => (
    <Group gap={4} wrap="wrap">
      {(person.functions ?? [])
        .filter((link) => link.is_active !== false)
        .map((link, index) => (
          <Badge
            key={`${link.function}-${index}`}
            size="xs"
            variant="light"
            color="blue"
          >
            {functionNames.get(link.function) ?? link.function_name ?? ''}
            {link.is_primary ? ' · principal' : ''}
          </Badge>
        ))}
    </Group>
  );

  const renderPerson = (person: SchedulingCollaborator, index: number) => (
    <Box
      key={person.id}
      component="li"
      style={{
        padding: '10px 12px',
        borderTop: index === 0
          ? undefined
          : '1px solid var(--mantine-color-default-border)',
      }}
    >
      <Group justify="space-between" align="center" wrap="wrap" gap="sm">
        <Group gap="sm" align="center" wrap="nowrap" style={{ minWidth: 0 }}>
          <Avatar
            size={40}
            radius="xl"
            src={person.photo_url || undefined}
            name={person.name || person.manual_name || ''}
            alt=""
            aria-hidden="true"
          />
          <Stack gap={2} style={{ minWidth: 0 }}>
            <Group gap={6} wrap="wrap" align="center">
              <Text size="sm" fw={600}>
                {person.name || person.manual_name}
              </Text>
            </Group>
            {person.source === 'MANUAL' ? (
              <Text size="xs" c="dimmed">
                {t.scheduling.manualRegistration}
              </Text>
            ) : null}
            {functionBadges(person)}
            {derivedFunctionName(person) ? (
              <Text size="xs" c="dimmed">
                {t.scheduling.groupDerivedFromFunction.replace(
                  '{name}', derivedFunctionName(person),
                )}
              </Text>
            ) : null}
          </Stack>
        </Group>
        {canManage ? (
          <Button
            variant="subtle"
            size="sm"
            leftSection={<IconPencil size={15} aria-hidden="true" />}
            onClick={() => onEdit(person)}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.editAction}
          </Button>
        ) : null}
      </Group>
    </Box>
  );

  const renderInactivePerson = (person: SchedulingCollaborator) => (
    <Box
      key={person.id}
      component="li"
      style={{
        padding: '10px 12px',
        border: '1px solid var(--mantine-color-default-border)',
        borderRadius: 'var(--mantine-radius-md)',
      }}
    >
      <Group justify="space-between" align="center" wrap="wrap" gap="sm">
        <Group gap="sm" align="center" wrap="nowrap" style={{ minWidth: 0 }}>
          <Avatar
            size={40}
            radius="xl"
            src={person.photo_url || undefined}
            name={person.name || person.manual_name || ''}
            alt=""
            aria-hidden="true"
          />
          <Stack gap={2} style={{ minWidth: 0 }}>
            <Group gap={6} wrap="wrap" align="center">
              <Text size="sm" fw={600}>
                {person.name || person.manual_name}
              </Text>
              <Badge size="xs" color="gray" variant="light">
                {t.scheduling.inactiveLabel}
              </Badge>
              {person.source === 'MANUAL' ? (
                <Badge size="xs" variant="light" color="orange">
                  {t.scheduling.manualRegistration}
                </Badge>
              ) : null}
            </Group>
            {functionBadges(person)}
          </Stack>
        </Group>
        <Group gap={4} wrap="wrap">
          {canManage ? (
            <Button
              variant="light"
              size="xs"
              onClick={() => reactivatePerson(person)}
              loading={saving}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.reactivatePersonAction}
            </Button>
          ) : null}
          {canManage && canDeletePermanently ? (
            <Button
              variant="subtle"
              color="red"
              size="xs"
              onClick={() => {
                setDeleteError('');
                setPermanentDeleteTarget(person);
              }}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.deletePermanentlyAction}
            </Button>
          ) : null}
        </Group>
      </Group>
    </Box>
  );

  const inactiveCount = inactivePeople.length;

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end" wrap="wrap" gap="sm">
        <div>
          <Group gap="xs" align="center">
            <Text component="h2" fw={700} size="lg">
              {t.scheduling.peopleTitle}
            </Text>
            <Text size="sm" c="dimmed" data-testid="department-people-count">
              {filteredPeople.length}
            </Text>
          </Group>
        </div>
        {canManage ? (
          <Group gap="sm" wrap="wrap">
            <Button
              variant="default"
              leftSection={<IconPlus size={18} aria-hidden="true" />}
              onClick={onImport}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.importMembers}
            </Button>
            <Button
              leftSection={<IconUserPlus size={18} aria-hidden="true" />}
              onClick={onAdd}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.addCollaborator}
            </Button>
          </Group>
        ) : null}
      </Group>

      {error ? (
        <Alert color="red" title={t.scheduling.errorGeneric}>
          {error}
        </Alert>
      ) : null}
      {notice ? <Alert color="teal">{notice}</Alert> : null}

      {allActivePeople.length > 0 || visibleTeams.length > 0 ? (
        <Group gap="sm" align="flex-end" wrap="wrap">
          <TextInput
            leftSection={<IconSearch size={16} aria-hidden="true" />}
            placeholder={t.scheduling.peopleFilterPlaceholder}
            aria-label={t.scheduling.peopleFilterPlaceholder}
            value={search}
            onChange={(event) => setSearch(event.currentTarget.value)}
            style={{ flex: 1, minWidth: 200 }}
            size="md"
            styles={{ input: { minHeight: 48 } }}
          />
          {!isGroupLeader && visibleTeams.length > 0 ? (
            <Select
              aria-label={t.scheduling.teamLabel}
              data={groupFilterData}
              value={groupFilter}
              onChange={(value) => setGroupFilter(value ?? 'all')}
              allowDeselect={false}
              size="md"
              style={{ minWidth: 180 }}
              styles={{ input: { minHeight: 48 } }}
            />
          ) : null}
        </Group>
      ) : null}

      {allActivePeople.length === 0 && inactiveCount === 0 ? (
        <SchedulingEmptyState
          title={t.scheduling.noCollaborators}
          description={t.scheduling.noCollaboratorsHint}
        />
      ) : null}

      {allActivePeople.length > 0 && filteredPeople.length === 0 ? (
        <Card withBorder radius="md" padding="md">
          <Text size="sm" c="dimmed">
            {t.scheduling.noPeopleFound}
          </Text>
        </Card>
      ) : null}

      {sections.map((section) => (
        <Card
          key={section.key}
          component="section"
          withBorder
          radius="md"
          padding="md"
          aria-label={section.title}
        >
          <Stack gap="sm">
            <Group gap="sm" align="center" justify="space-between" wrap="wrap">
              <Group gap={8} align="center">
                <ThemeIcon
                  variant="light"
                  color="blue"
                  size={32}
                  radius="md"
                  aria-hidden="true"
                >
                  <IconUsers size={16} />
                </ThemeIcon>
                <Text component="h3" fw={700} size="md">
                  {section.title}
                </Text>
                <Badge variant="light" color="gray" size="sm">
                  {section.people.length}
                </Badge>
              </Group>
            </Group>
            {section.key === 'no-team' ? (
              <Text size="sm" c="dimmed">
                {t.scheduling.noGroupSectionHint}
              </Text>
            ) : null}
            {section.people.length === 0 ? (
              <Text size="sm" c="dimmed">
                {t.scheduling.noPeopleInGroup}
              </Text>
            ) : (
              <Box
                component="ul"
                style={{
                  margin: 0,
                  paddingLeft: 0,
                  listStyle: 'none',
                  border: '1px solid var(--mantine-color-default-border)',
                  borderRadius: 'var(--mantine-radius-md)',
                  overflow: 'hidden',
                }}
              >
                {section.people.map((person, index) => (
                  renderPerson(person, index)
                ))}
              </Box>
            )}
          </Stack>
        </Card>
      ))}

      {inactiveCount > 0 ? (
        <Stack gap="xs">
          <Button
            variant="subtle"
            color="dark"
            fullWidth
            justify="space-between"
            leftSection={inactiveExpanded
              ? <IconChevronDown size={18} aria-hidden="true" />
              : <IconChevronRight size={18} aria-hidden="true" />}
            onClick={() => setInactiveExpanded((value) => !value)}
            aria-expanded={inactiveExpanded}
            aria-controls="inactive-people-items"
            styles={{ inner: { justifyContent: 'space-between' } }}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.inactivePeopleSection.replace(
              '{count}', String(inactiveCount),
            )}
          </Button>
          {inactiveExpanded ? (
            <Card
              id="inactive-people-items"
              withBorder
              radius="md"
              padding="md"
            >
              <Stack gap="sm">
                <Text size="xs" c="dimmed">
                  {t.scheduling.inactivePeopleHint}
                </Text>
                <Box
                  component="ul"
                  style={{
                    margin: 0,
                    paddingLeft: 0,
                    listStyle: 'none',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  {inactivePeople.map(renderInactivePerson)}
                </Box>
              </Stack>
            </Card>
          ) : null}
        </Stack>
      ) : null}

      <Modal
        opened={permanentDeleteTarget !== null}
        onClose={() => setPermanentDeleteTarget(null)}
        title={permanentDeleteTarget
          ? t.scheduling.confirmDeletePersonTitle.replace(
            '{name}',
            permanentDeleteTarget.name
              || permanentDeleteTarget.manual_name
              || '',
          )
          : ''}
        size="md"
        closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
        classNames={{ content: 'scheduling-surface' }}
      >
        <Stack gap="md">
          <Text size="sm">
            {t.scheduling.confirmDeletePersonDescription}
          </Text>
          {deleteError ? (
            <Alert
              color="orange"
              variant="light"
              title={t.scheduling.deleteBlockedTitle}
            >
              {deleteError}
            </Alert>
          ) : null}
          <Group justify="flex-end" gap="sm">
            <Button
              variant="default"
              onClick={() => setPermanentDeleteTarget(null)}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.cancelAction}
            </Button>
            <Button
              color="red"
              loading={saving}
              onClick={confirmPermanentDelete}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.deletePermanentlyAction}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
