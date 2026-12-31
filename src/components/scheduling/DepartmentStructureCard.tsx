import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Card,
  Group,
  Modal,
  MultiSelect,
  NumberInput,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core';
import {
  IconCheck,
  IconChevronDown,
  IconChevronRight,
  IconPlus,
  IconSettings,
  IconStar,
  IconUser,
  IconUserPlus,
  IconUsers,
  IconX,
} from '@tabler/icons-react';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import { useAuth, useRoleHelpers } from '../../contexts/AuthContext';
import PersonPickerInline from './PersonPickerInline';
import { useLanguage } from '../../i18n';
import type {
  SchedulingCollaborator,
  SchedulingDepartment,
  SchedulingDepartmentFunction,
  SchedulingTeam,
} from '../../types/scheduling';

const MODAL_CLASS_NAMES = {
  content: 'scheduling-surface sched-modal-content',
  header: 'sched-modal-header',
  title: 'sched-modal-title',
  body: 'sched-modal-body',
  close: 'sched-modal-close',
};

const FIELD_CLASS_NAMES = {
  label: 'sched-field-label',
  input: 'sched-input',
  description: 'sched-field-hint',
};

const MULTI_CLASS_NAMES = {
  ...FIELD_CLASS_NAMES,
  pill: 'sched-pill',
  pillsList: 'sched-pills-list',
  inputField: 'sched-input-field',
};

const SWITCH_CLASS_NAMES = {
  root: 'sched-switch-field',
  body: 'sched-switch-body',
  track: 'sched-switch-track',
  thumb: 'sched-switch-thumb',
  label: 'sched-switch-label',
  description: 'sched-switch-desc',
};

interface DepartmentStructureCardProps {
  department: SchedulingDepartment;
  onChanged: () => void;
}

interface GroupModalState {
  mode: 'create' | 'edit';
  team: SchedulingTeam | null;
  name: string;
  leaderIds: string[];
}

interface FunctionModalState {
  mode: 'create' | 'edit';
  functionItem: SchedulingDepartmentFunction | null;
  name: string;
  teamId: string | null;
  usedInActivities: boolean;
  defaultRequiredCount: number | '';
  rotationEnabled: boolean;
}

interface DeactivateTarget {
  kind: 'function' | 'group';
  id: number;
  name: string;
}

interface PermanentDeleteTarget {
  kind: 'function' | 'group';
  id: number;
  name: string;
}

/**
 * Grupos e funções do departamento: a lista principal mostra só itens ativos;
 * itens desativados ficam numa seção recolhível embaixo, com reativação e
 * exclusão definitiva. A liderança de grupo não renomeia grupos nem exclui
 * definitivamente.
 */
export default function DepartmentStructureCard({
  department,
  onChanged,
}: DepartmentStructureCardProps) {
  const { t } = useLanguage();
  const auth = useAuth() as {
    user?: Parameters<typeof useRoleHelpers>[0];
  } | undefined;
  const { hasRole } = useRoleHelpers(auth?.user ?? null);
  const canManageScopes = hasRole(
    'PASTOR', 'ADMIN_TECNICO', 'SECRETARIA',
  );
  const departmentLeaders = department.leaders ?? [];
  const canManageDepartment = Boolean(department.can_manage);
  const managedTeamIds = department.managed_team_ids ?? [];
  const isGroupLeader = !canManageDepartment && managedTeamIds.length > 0;

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [groupModal, setGroupModal] = useState<GroupModalState | null>(null);
  const [functionModal, setFunctionModal] = useState<
    FunctionModalState | null
  >(null);
  const [deactivateTarget, setDeactivateTarget] = useState<
    DeactivateTarget | null
  >(null);
  const [permanentDeleteTarget, setPermanentDeleteTarget] = useState<
    PermanentDeleteTarget | null
  >(null);
  const [modalError, setModalError] = useState('');
  const [permanentDeleteError, setPermanentDeleteError] = useState('');
  const [inactiveExpanded, setInactiveExpanded] = useState(false);
  const [pickerFunctionId, setPickerFunctionId] = useState<number | null>(null);
  const [pickerSearch, setPickerSearch] = useState('');
  const [pickerSaving, setPickerSaving] = useState(false);
  const [personActionSavingId, setPersonActionSavingId] = useState<
    number | null
  >(null);
  const [leaderOptions, setLeaderOptions] = useState<
    Array<{ value: string; label: string }>
  >([]);
  const [loadingLeaders, setLoadingLeaders] = useState(false);

  const teams = useMemo(() => (
    [...(department.teams ?? [])].sort((a, b) => (
      (a.sort_order ?? 0) - (b.sort_order ?? 0)
      || a.name.localeCompare(b.name)
    ))
  ), [department.teams]);
  const visibleTeams = isGroupLeader
    ? teams.filter((team) => managedTeamIds.includes(team.id))
    : teams;
  const activeTeams = visibleTeams.filter((team) => team.is_active);
  const inactiveTeams = visibleTeams.filter((team) => !team.is_active);
  const inactiveTeamIds = new Set(inactiveTeams.map((team) => team.id));

  const functions = useMemo(() => (
    [...(department.functions ?? [])].sort((a, b) => (
      (a.sort_order ?? 0) - (b.sort_order ?? 0)
      || a.name.localeCompare(b.name)
    ))
  ), [department.functions]);
  const visibleFunctions = isGroupLeader
    ? functions.filter(
      (item) => item.team != null && managedTeamIds.includes(item.team),
    )
    : functions;
  const activeFunctions = visibleFunctions.filter(
    (item) => item.is_active
      && (item.team == null || !inactiveTeamIds.has(item.team)),
  );
  const inactiveFunctions = visibleFunctions.filter(
    (item) => !item.is_active,
  );

  const collaborators = department.collaborators ?? [];

  const peopleForFunction = (functionId: number): SchedulingCollaborator[] =>
    collaborators.filter(
      (person) =>
        person.is_active
        && (person.functions ?? []).some(
          (link) => link.function === functionId
            && link.is_active !== false,
        ),
    );

  const functionsForTeam = (teamId: number) =>
    activeFunctions.filter((item) => item.team === teamId);

  const looseFunctions = activeFunctions.filter((item) => item.team == null);

  const activeTeamOptions = useMemo(
    () => activeTeams.map((team) => ({
      value: String(team.id),
      label: team.name,
    })),
    [activeTeams],
  );

  const inactiveCount = inactiveTeams.length + inactiveFunctions.length;
  const activeGroupCount = activeTeams.length;
  const activeFunctionCount = activeFunctions.length;

  const inactiveSectionLabel = (
    inactiveTeams.length > 0 && inactiveFunctions.length > 0
      ? t.scheduling.inactiveSectionGroupsFunctions
      : inactiveTeams.length > 0
        ? t.scheduling.inactiveSectionGroups
        : t.scheduling.inactiveSectionFunctions
  ).replace('{count}', String(inactiveCount));

  const headerCountLabel = [
    t.scheduling[
      activeGroupCount === 1
        ? 'departmentActiveTeamsOne'
        : 'departmentActiveTeamsMany'
    ].replace('{count}', String(activeGroupCount)),
    t.scheduling[
      activeFunctionCount === 1
        ? 'departmentActiveFunctionsOne'
        : 'departmentActiveFunctionsMany'
    ].replace('{count}', String(activeFunctionCount)),
  ].join(' · ');

  const pickerPeopleFor = (functionId: number) => {
    const linkedIds = new Set(
      peopleForFunction(functionId).map((person) => person.id),
    );
    return collaborators.filter((person) => (
      person.is_active
      && !linkedIds.has(person.id)
      && (canManageDepartment
        || (person.team != null && managedTeamIds.includes(person.team)))
    ));
  };

  const addPersonToFunction = (
    item: SchedulingDepartmentFunction,
    person: SchedulingCollaborator,
  ) => {
    setPickerSaving(true);
    setError('');
    setNotice('');
    const existing = (person.functions ?? [])
      .filter((link) => link.is_active !== false)
      .map((link) => ({
        function: link.function,
        is_primary: Boolean(link.is_primary),
        in_rotation: link.in_rotation !== false,
      }));
    const hasPrimary = existing.some((link) => link.is_primary);
    const personName = person.name || person.manual_name || '';
    schedulingApi
      .updateCollaborator(person.id, {
        functions: [
          ...existing,
          { function: item.id, is_primary: !hasPrimary, in_rotation: true },
        ],
      })
      .then(() => {
        setPickerFunctionId(null);
        setPickerSearch('');
        setNotice(
          t.scheduling.functionPersonAdded
            .replace('{name}', personName)
            .replace('{function}', item.name),
        );
        onChanged();
      })
      .catch((requestError) => {
        setError(toSchedulingApiError(requestError).detail);
      })
      .finally(() => setPickerSaving(false));
  };

  useEffect(() => {
    if (
      !groupModal
      || groupModal.mode !== 'edit'
      || !canManageDepartment
    ) {
      return undefined;
    }
    let active = true;
    setLoadingLeaders(true);
    schedulingApi
      .leaderCandidates(department.id)
      .then((candidates) => {
        if (!active) return;
        setLeaderOptions(
          candidates.map((candidate) => ({
            value: String(candidate.id),
            label: candidate.name,
          })),
        );
      })
      .catch(() => {
        if (active) setLeaderOptions([]);
      })
      .finally(() => {
        if (active) setLoadingLeaders(false);
      });
    return () => {
      active = false;
    };
  }, [groupModal, department.id, canManageDepartment]);

  const run = (request: Promise<unknown>, successMessage?: string) => {
    setSaving(true);
    setError('');
    setNotice('');
    return request
      .then(() => {
        if (successMessage) setNotice(successMessage);
        onChanged();
      })
      .catch((requestError) => {
        setError(toSchedulingApiError(requestError).detail);
      })
      .finally(() => setSaving(false));
  };

  const openCreateGroup = () => {
    setModalError('');
    setGroupModal({
      mode: 'create',
      team: null,
      name: '',
      leaderIds: [],
    });
  };

  const openEditGroup = (team: SchedulingTeam) => {
    setModalError('');
    setGroupModal({
      mode: 'edit',
      team,
      name: team.name,
      leaderIds: (team.leaders ?? []).map((leader) => String(leader.id)),
    });
  };

  const saveGroup = () => {
    if (!groupModal) return;
    const name = groupModal.name.trim();
    if (!name) return;
    setSaving(true);
    setModalError('');
    const request = groupModal.mode === 'create'
      ? schedulingApi.createTeam({
        department: department.id,
        name,
        is_active: true,
        leader_ids: groupModal.leaderIds.map(Number),
      })
      : schedulingApi.updateTeam(groupModal.team!.id, {
        name,
        leader_ids: groupModal.leaderIds.map(Number),
      });
    request
      .then(() => {
        setGroupModal(null);
        setNotice(t.scheduling.groupSaved);
        onChanged();
      })
      .catch((requestError) => {
        setModalError(toSchedulingApiError(requestError).detail);
      })
      .finally(() => setSaving(false));
  };

  const openCreateFunction = (teamId: number | null) => {
    setModalError('');
    setFunctionModal({
      mode: 'create',
      functionItem: null,
      name: '',
      teamId: teamId != null ? String(teamId) : null,
      usedInActivities: false,
      defaultRequiredCount: 1,
      rotationEnabled: true,
    });
  };

  const openEditFunction = (item: SchedulingDepartmentFunction) => {
    setModalError('');
    const peopleCount = peopleForFunction(item.id).length;
    const storedCount = item.default_required_count ?? 1;
    const initialCount = Math.min(
      Math.max(storedCount, peopleCount, 1),
      99,
    );
    setFunctionModal({
      mode: 'edit',
      functionItem: item,
      name: item.name,
      teamId: item.team != null ? String(item.team) : null,
      usedInActivities: Boolean(item.used_in_activities),
      defaultRequiredCount: initialCount,
      rotationEnabled: item.rotation_enabled !== false,
    });
  };

  const modalDefaultCount = (() => {
    if (!functionModal) return null;
    const parsed = Number(functionModal.defaultRequiredCount);
    const valid = functionModal.defaultRequiredCount !== ''
      && Number.isInteger(parsed) && parsed >= 1 && parsed <= 99;
    if (!functionModal.usedInActivities) return valid ? parsed : 1;
    return valid ? parsed : null;
  })();

  const saveFunction = () => {
    if (!functionModal) return;
    const name = functionModal.name.trim();
    if (!name || modalDefaultCount == null) return;
    setSaving(true);
    setModalError('');
    const team = functionModal.teamId ? Number(functionModal.teamId) : null;
    const request = functionModal.mode === 'create'
      ? schedulingApi.createFunction({
        department: department.id,
        name,
        team,
        is_active: true,
        used_in_activities: functionModal.usedInActivities,
        default_required_count: modalDefaultCount,
        rotation_enabled: functionModal.rotationEnabled,
      })
      : schedulingApi.updateFunction(functionModal.functionItem!.id, {
        name,
        team,
        used_in_activities: functionModal.usedInActivities,
        default_required_count: modalDefaultCount,
        rotation_enabled: functionModal.rotationEnabled,
      });
    request
      .then(() => {
        setFunctionModal(null);
        setNotice(t.scheduling.functionSaved);
        onChanged();
      })
      .catch((requestError) => {
        setModalError(toSchedulingApiError(requestError).detail);
      })
      .finally(() => setSaving(false));
  };

  const confirmPermanentDelete = () => {
    if (!permanentDeleteTarget) return;
    const target = permanentDeleteTarget;
    setSaving(true);
    setPermanentDeleteError('');
    const request = target.kind === 'function'
      ? schedulingApi.deleteFunctionPermanently(target.id)
      : schedulingApi.deleteTeamPermanently(target.id);
    request
      .then(() => {
        setPermanentDeleteTarget(null);
        setNotice(
          (target.kind === 'function'
            ? t.scheduling.functionDeletedPermanently
            : t.scheduling.groupDeletedPermanently
          ).replace('{name}', target.name),
        );
        onChanged();
      })
      .catch((requestError) => {
        setPermanentDeleteError(toSchedulingApiError(requestError).detail);
      })
      .finally(() => setSaving(false));
  };

  const rotationSummary = (
    item: SchedulingDepartmentFunction,
  ): string | null => {
    if (!item.used_in_activities) return null;
    const count = item.default_required_count ?? 1;
    const countLabel = (
      count === 1
        ? t.scheduling.functionSummaryCountOne
        : t.scheduling.functionSummaryCountMany
    ).replace('{count}', String(count));
    return [
      countLabel,
      item.rotation_enabled === false
        ? t.scheduling.functionSummaryRotationOff
        : t.scheduling.functionSummaryRotationOn,
    ].join(' · ');
  };

  const toggleRotation = (
    item: SchedulingDepartmentFunction,
    person: SchedulingCollaborator,
    next: boolean,
  ) => {
    setPersonActionSavingId(person.id);
    setError('');
    setNotice('');
    const personName = person.name || person.manual_name || '';
    const functions = (person.functions ?? [])
      .filter((link) => link.is_active !== false)
      .map((link) => ({
        function: link.function,
        is_primary: Boolean(link.is_primary),
        in_rotation: link.function === item.id
          ? next
          : link.in_rotation !== false,
      }));
    schedulingApi
      .updateCollaborator(person.id, { functions })
      .then(() => {
        setNotice(t.scheduling.rotationUpdated.replace('{name}', personName));
        onChanged();
      })
      .catch((requestError) => {
        setError(toSchedulingApiError(requestError).detail);
      })
      .finally(() => setPersonActionSavingId(null));
  };

  const removePersonFromFunction = (
    item: SchedulingDepartmentFunction,
    person: SchedulingCollaborator,
  ) => {
    setPersonActionSavingId(person.id);
    setError('');
    setNotice('');
    const personName = person.name || person.manual_name || '';
    const functions = (person.functions ?? [])
      .filter((link) => (
        link.is_active !== false && link.function !== item.id
      ))
      .map((link) => ({
        function: link.function,
        is_primary: Boolean(link.is_primary),
        in_rotation: link.in_rotation !== false,
      }));
    schedulingApi
      .updateCollaborator(person.id, { functions })
      .then(() => {
        setNotice(
          t.scheduling.functionPersonRemoved
            .replace('{name}', personName)
            .replace('{function}', item.name),
        );
        onChanged();
      })
      .catch((requestError) => {
        setError(toSchedulingApiError(requestError).detail);
      })
      .finally(() => setPersonActionSavingId(null));
  };

  const renderFunctionRow = (item: SchedulingDepartmentFunction) => {
    const people = peopleForFunction(item.id);
    const pickerOpen = pickerFunctionId === item.id;
    const pickerOptions = pickerPeopleFor(item.id).map((person) => ({
      id: String(person.id),
      name: person.name || person.manual_name || '',
      teamName: person.team_name ?? '',
      photoUrl: person.photo_url ?? null,
    }));
    return (
      <Stack key={item.id} gap={0}>
        <Group
          justify="space-between"
          align="flex-start"
          wrap="wrap"
          gap="sm"
          style={{
            padding: '10px 12px',
            borderTop: '1px solid var(--mantine-color-default-border)',
          }}
        >
          <Stack gap={4} style={{ minWidth: 0, flex: 1 }}>
            <Text size="sm" fw={600}>
              {item.name}
            </Text>
            {rotationSummary(item) ? (
              <Text
                size="xs"
                c="dimmed"
                data-testid={`function-rotation-summary-${item.id}`}
              >
                {rotationSummary(item)}
              </Text>
            ) : null}
            {people.length > 0 ? (
              <ul
                className="sched-function-people"
                data-testid={`function-people-${item.id}`}
              >
                {people.map((person) => {
                  const personName = person.name
                    || person.manual_name
                    || '';
                  const link = (person.functions ?? []).find(
                    (candidate) => candidate.function === item.id
                      && candidate.is_active !== false,
                  );
                  const inRotation = link?.in_rotation !== false;
                  const rotationActive = Boolean(item.used_in_activities)
                    && item.rotation_enabled !== false;
                  const editable = canManageDepartment
                    || (person.team != null
                      && managedTeamIds.includes(person.team));
                  return (
                    <li
                      key={person.id}
                      className="sched-function-person"
                      data-testid={`function-person-${item.id}-${person.id}`}
                    >
                      <span className="sched-function-person-id">
                        <Avatar
                          size={40}
                          radius="xl"
                          src={person.photo_url || undefined}
                          name={personName}
                          alt=""
                          aria-hidden="true"
                        />
                        <Text size="sm" fw={500}>
                          {personName}
                        </Text>
                      </span>
                      {editable ? (
                        <span className="sched-function-person-actions">
                          {rotationActive ? (
                            <button
                              type="button"
                              className="sched-rotation-chip"
                              aria-pressed={inRotation}
                              aria-label={
                                `${t.scheduling.rotationParticipantsLabel}: `
                                + personName
                              }
                              disabled={
                                saving
                                || personActionSavingId === person.id
                              }
                              onClick={() => toggleRotation(
                                item, person, !inRotation,
                              )}
                            >
                              <IconCheck size={14} aria-hidden="true" />
                              <span>
                                {t.scheduling.rotationParticipantsLabel}
                              </span>
                            </button>
                          ) : null}
                          <button
                            type="button"
                            className="sched-btn sched-btn--ghost sched-btn--sm sched-btn--danger-ghost"
                            aria-label={
                              t.scheduling.functionRemovePersonAria
                                .replace('{name}', personName)
                                .replace('{function}', item.name)
                            }
                            disabled={
                              saving || personActionSavingId === person.id
                            }
                            onClick={() => removePersonFromFunction(
                              item, person,
                            )}
                            style={{ minHeight: 48 }}
                          >
                            <IconX size={14} aria-hidden="true" />
                            {t.scheduling.functionRemovePersonAction}
                          </button>
                        </span>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <Text size="xs" c="dimmed">
                {t.scheduling.noPeopleInFunction}
              </Text>
            )}
          </Stack>
          <Group gap={4} wrap="wrap">
            <Button
              variant="subtle"
              size="xs"
              leftSection={<IconUserPlus size={15} aria-hidden="true" />}
              aria-label={`${t.scheduling.addCollaborator}: ${item.name}`}
              onClick={() => {
                setPickerFunctionId(pickerOpen ? null : item.id);
                setPickerSearch('');
              }}
              aria-expanded={pickerOpen}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.addCollaborator}
            </Button>
            <Button
              variant="light"
              size="xs"
              onClick={() => openEditFunction(item)}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.editAction}
            </Button>
            <Button
              variant="subtle"
              color="red"
              size="xs"
              onClick={() => setDeactivateTarget({
                kind: 'function',
                id: item.id,
                name: item.name,
              })}
              loading={saving}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.deactivateFunctionAction}
            </Button>
          </Group>
        </Group>
        {pickerOpen ? (
          <div style={{ padding: '0 12px 12px' }}>
            <PersonPickerInline
              title={t.scheduling.pickerTitleDepartment}
              options={pickerOptions}
              search={pickerSearch}
              onSearchChange={setPickerSearch}
              onPick={(person) => {
                const target = collaborators.find(
                  (candidate) => String(candidate.id) === person.id,
                );
                if (target && !pickerSaving) {
                  addPersonToFunction(item, target);
                }
              }}
              onClose={() => {
                setPickerFunctionId(null);
                setPickerSearch('');
              }}
              showAll={false}
              onToggleShowAll={() => undefined}
              showAllLink={false}
              emptyMessage={t.scheduling.noPeopleToPick}
            />
          </div>
        ) : null}
      </Stack>
    );
  };

  const renderGroupCard = (team: SchedulingTeam) => {
    const teamFunctions = functionsForTeam(team.id);
    const leaders = team.leaders ?? [];
    const canManageGroup = canManageDepartment || team.can_manage
      || managedTeamIds.includes(team.id);
    return (
      <Card
        key={team.id}
        component="section"
        withBorder
        radius="md"
        padding="md"
        aria-label={team.name}
      >
        <Stack gap="sm">
          <Group
            justify="space-between"
            align="flex-start"
            wrap="wrap"
            gap="sm"
          >
            <Group gap="sm" align="flex-start" wrap="nowrap">
              <ThemeIcon
                variant="light"
                color="blue"
                size={36}
                radius="md"
                aria-hidden="true"
              >
                <IconUsers size={18} />
              </ThemeIcon>
              <Stack gap={2} style={{ minWidth: 0 }}>
                <Text component="h3" fw={700} size="md">
                  {team.name}
                </Text>
                {leaders.length > 0 ? (
                  <Group gap={6} wrap="wrap" align="center">
                    <IconStar size={14} aria-hidden="true" />
                    <Text size="xs" c="dimmed">
                      {t.scheduling.groupLeadershipLabel}:
                    </Text>
                    {leaders.map((leader) => (
                      <Group key={leader.id} gap={4} wrap="nowrap">
                        <Avatar
                          size={24}
                          radius="xl"
                          name={leader.name}
                          alt=""
                          aria-hidden="true"
                        />
                        <Text size="xs" fw={500}>
                          {leader.name}
                        </Text>
                      </Group>
                    ))}
                  </Group>
                ) : (
                  <Text size="xs" c="dimmed">
                    {t.scheduling.groupLeadershipNone}
                  </Text>
                )}
              </Stack>
            </Group>
            {canManageDepartment ? (
              <Group gap={4} wrap="wrap">
                <Button
                  variant="light"
                  size="xs"
                  onClick={() => openEditGroup(team)}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.editGroupAction}
                </Button>
                <Button
                  variant="subtle"
                  color="red"
                  size="xs"
                  onClick={() => setDeactivateTarget({
                    kind: 'group',
                    id: team.id,
                    name: team.name,
                  })}
                  loading={saving}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.deactivateGroupAction}
                </Button>
              </Group>
            ) : null}
          </Group>

          {teamFunctions.length > 0 ? (
            <Stack gap={4}>
              <Text size="xs" fw={600} c="dimmed">
                {t.scheduling.functionsInGroup}
              </Text>
              <div
                role="list"
                style={{
                  border: '1px solid var(--mantine-color-default-border)',
                  borderRadius: 'var(--mantine-radius-md)',
                  overflow: 'hidden',
                }}
              >
                {teamFunctions.map((item, index) => (
                  <div key={item.id} role="listitem">
                    <div
                      style={{
                        borderTop: index === 0
                          ? undefined
                          : '1px solid var(--mantine-color-default-border)',
                      }}
                    >
                      {renderFunctionRow(item)}
                    </div>
                  </div>
                ))}
              </div>
            </Stack>
          ) : (
            <div
              className="sched-empty-state"
              style={{ maxWidth: 'none' }}
              data-testid={`group-functions-empty-${team.id}`}
            >
              <p className="sched-empty-title">
                {t.scheduling.noGroupFunctions}
              </p>
              <p className="sched-empty-text">
                {t.scheduling.groupNoFunctionsShort}
              </p>
              {canManageGroup ? (
                <div className="sched-empty-actions">
                  <Button
                    leftSection={<IconPlus size={16} aria-hidden="true" />}
                    onClick={() => openCreateFunction(team.id)}
                    style={{ minHeight: 48 }}
                  >
                    {t.scheduling.newFunction}
                  </Button>
                </div>
              ) : null}
            </div>
          )}
        </Stack>
      </Card>
    );
  };

  const renderInactiveGroupRow = (team: SchedulingTeam) => {
    const canReactivate = canManageDepartment || team.can_manage
      || managedTeamIds.includes(team.id);
    const groupFunctionCount = functions.filter(
      (item) => item.team === team.id,
    ).length;
    return (
      <Group
        key={`inactive-team-${team.id}`}
        justify="space-between"
        align="center"
        wrap="wrap"
        gap="sm"
        style={{
          padding: '10px 12px',
          border: '1px solid var(--mantine-color-default-border)',
          borderRadius: 'var(--mantine-radius-md)',
        }}
      >
        <Stack gap={2} style={{ minWidth: 0 }}>
          <Group gap={6} wrap="wrap" align="center">
            <Badge size="xs" variant="light" color="gray">
              {t.scheduling.teamLabel}
            </Badge>
            <Text size="sm" fw={600}>
              {team.name}
            </Text>
            <Badge size="xs" variant="light" color="gray">
              {t.scheduling.groupInactiveBadge}
            </Badge>
          </Group>
          <Text size="xs" c="dimmed">
            {t.scheduling[
              groupFunctionCount === 1
                ? 'departmentFunctionsOne'
                : 'departmentFunctionsMany'
            ].replace('{count}', String(groupFunctionCount))}
            {(team.leaders ?? []).length > 0
              ? ` · ${t.scheduling.groupLeadershipLabel}: ${
                (team.leaders ?? []).map((leader) => leader.name).join(', ')
              }`
              : ''}
          </Text>
        </Stack>
        <Group gap={4} wrap="wrap">
          {canReactivate ? (
            <Button
              variant="light"
              size="xs"
              onClick={() => run(
                schedulingApi.updateTeam(team.id, { is_active: true }),
                t.scheduling.groupReactivated.replace('{name}', team.name),
              )}
              loading={saving}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.reactivateGroupAction}
            </Button>
          ) : null}
          {canManageDepartment ? (
            <Button
              variant="subtle"
              color="red"
              size="xs"
              onClick={() => {
                setPermanentDeleteError('');
                setPermanentDeleteTarget({
                  kind: 'group',
                  id: team.id,
                  name: team.name,
                });
              }}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.deletePermanentlyAction}
            </Button>
          ) : null}
        </Group>
      </Group>
    );
  };

  const renderInactiveFunctionRow = (item: SchedulingDepartmentFunction) => {
    const originTeam = item.team != null
      ? teams.find((team) => team.id === item.team)
      : null;
    const originText = originTeam
      ? t.scheduling.inactiveFunctionOriginGroup.replace(
        '{group}', originTeam.name,
      )
      : t.scheduling.inactiveFunctionOriginDepartment;
    return (
      <Group
        key={`inactive-function-${item.id}`}
        justify="space-between"
        align="center"
        wrap="wrap"
        gap="sm"
        style={{
          padding: '10px 12px',
          border: '1px solid var(--mantine-color-default-border)',
          borderRadius: 'var(--mantine-radius-md)',
        }}
      >
        <Stack gap={2} style={{ minWidth: 0 }}>
          <Group gap={6} wrap="wrap" align="center">
            <Badge size="xs" variant="light" color="gray">
              {t.scheduling.functionLabel}
            </Badge>
            <Text size="sm" fw={600}>
              {item.name}
            </Text>
            {!item.is_active ? (
              <Badge size="xs" variant="light" color="gray">
                {t.scheduling.inactiveLabel}
              </Badge>
            ) : null}
          </Group>
          <Text size="xs" c="dimmed">
            {originText}
          </Text>
        </Stack>
        <Group gap={4} wrap="wrap">
          {!item.is_active ? (
            <Button
              variant="light"
              size="xs"
              onClick={() => run(
                schedulingApi.updateFunction(item.id, { is_active: true }),
                t.scheduling.functionReactivated.replace(
                  '{name}', item.name,
                ),
              )}
              loading={saving}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.reactivateFunctionAction}
            </Button>
          ) : null}
          {canManageDepartment && !item.is_active ? (
            <Button
              variant="subtle"
              color="red"
              size="xs"
              onClick={() => {
                setPermanentDeleteError('');
                setPermanentDeleteTarget({
                  kind: 'function',
                  id: item.id,
                  name: item.name,
                });
              }}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.deletePermanentlyAction}
            </Button>
          ) : null}
        </Group>
      </Group>
    );
  };

  const empty = activeTeams.length === 0
    && (isGroupLeader || looseFunctions.length === 0);

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-end" wrap="wrap" gap="sm">
        <div>
          <Group gap="xs" align="baseline" wrap="wrap">
            <Text component="h2" fw={700} size="lg">
              {t.scheduling.structureTab}
            </Text>
            <Text size="sm" c="dimmed" data-testid="structure-count-label">
              {headerCountLabel}
            </Text>
          </Group>
          <Text size="sm" c="dimmed">
            {t.scheduling.groupManagementDescription}
          </Text>
        </div>
        {canManageDepartment ? (
          <Button
            leftSection={<IconPlus size={16} aria-hidden="true" />}
            onClick={openCreateGroup}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.newGroupAction}
          </Button>
        ) : null}
      </Group>

      <Card
        component="section"
        withBorder
        radius="md"
        padding="md"
        aria-label={t.scheduling.orgChartTitle}
      >
        <Stack gap="sm">
          <Group justify="space-between" align="center" wrap="wrap" gap="sm">
            <Group gap={6} align="center">
              <IconStar size={16} aria-hidden="true" />
              <Text component="h3" fw={700} size="md">
                {t.scheduling.orgChartTitle}
              </Text>
            </Group>
            {canManageScopes ? (
              <Link
                href="/escalas/configuracoes"
                className="sched-btn sched-btn--ghost sched-btn--sm"
                style={{ minHeight: 48, textDecoration: 'none' }}
              >
                {t.scheduling.manageScopesAction}
              </Link>
            ) : null}
          </Group>
          <div className="sched-orgchart">
            <p className="sched-meta" style={{ margin: 0 }}>
              {t.scheduling.orgChartNote}
            </p>
            <ul
              className="sched-org-grid"
              aria-label={t.scheduling.orgChartTitle}
            >
              <li className="sched-org-card">
                <span className="sched-org-kicker">
                  {t.scheduling.orgChartDepartmentLabel}
                </span>
                {departmentLeaders.length > 0 ? (
                  <div className="sched-org-leaders">
                    {departmentLeaders.map((leader) => (
                      <span key={leader.id} className="sched-org-leader">
                        <Avatar
                          size={32}
                          radius="xl"
                          src={leader.photo_url || undefined}
                          name={leader.name}
                          alt=""
                          aria-hidden="true"
                        />
                        {leader.name}
                      </span>
                    ))}
                  </div>
                ) : (
                  <Text size="sm" c="dimmed">
                    {t.scheduling.groupLeadershipNone}
                  </Text>
                )}
              </li>
              {activeTeams.map((team) => {
                const teamLeaders = team.leaders ?? [];
                return (
                  <li key={team.id} className="sched-org-card">
                    <div className="sched-org-card-head">
                      <span className="sched-org-group-name">
                        <IconUsers size={14} aria-hidden="true" />
                        {team.name}
                      </span>
                      {canManageDepartment ? (
                        <button
                          type="button"
                          className="sched-btn sched-btn--ghost sched-btn--sm"
                          aria-label={t.scheduling.editGroupNamedAria
                            .replace('{name}', team.name)}
                          onClick={() => openEditGroup(team)}
                          style={{ minHeight: 48 }}
                        >
                          {t.scheduling.editGroupAction}
                        </button>
                      ) : null}
                    </div>
                    {teamLeaders.length > 0 ? (
                      <div className="sched-org-leaders">
                        {teamLeaders.map((leader) => (
                          <span key={leader.id} className="sched-org-leader">
                            <Avatar
                              size={24}
                              radius="xl"
                              name={leader.name}
                              alt=""
                              aria-hidden="true"
                            />
                            {leader.name}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <Text size="xs" c="dimmed">
                        {t.scheduling.groupLeadershipNone}
                      </Text>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </Stack>
      </Card>

      {error ? (
        <Alert color="red" title={t.scheduling.errorGeneric}>
          {error}
        </Alert>
      ) : null}
      {notice ? <Alert color="teal">{notice}</Alert> : null}

      {empty ? (
        <Card withBorder radius="md" padding="lg">
          <Stack gap={4} align="center">
            <ThemeIcon variant="light" color="gray" size={44} radius="xl">
              <IconUsers size={22} aria-hidden="true" />
            </ThemeIcon>
            <Text fw={600}>{t.scheduling.groupsEmptyTitle}</Text>
            <Text size="sm" c="dimmed" ta="center">
              {t.scheduling.groupsEmptyDescription}
            </Text>
          </Stack>
        </Card>
      ) : null}

      {activeTeams.map(renderGroupCard)}

      {!isGroupLeader && canManageDepartment ? (
        <Card withBorder radius="md" padding="md">
          <Stack gap="sm">
            <Group justify="space-between" align="center" wrap="wrap">
              <Group gap="sm" align="center">
                <ThemeIcon
                  variant="light"
                  color="gray"
                  size={36}
                  radius="md"
                  aria-hidden="true"
                >
                  <IconUser size={18} />
                </ThemeIcon>
                <Text component="h3" fw={700} size="md">
                  {t.scheduling.departmentFunctions}
                </Text>
              </Group>
              <Button
                variant="light"
                size="xs"
                leftSection={<IconPlus size={16} aria-hidden="true" />}
                onClick={() => openCreateFunction(null)}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.newFunction}
              </Button>
            </Group>
            {looseFunctions.length === 0 ? (
              <Text size="sm" c="dimmed">
                {t.scheduling.noDepartmentFunctions}
              </Text>
            ) : (
              <div
                role="list"
                style={{
                  border: '1px solid var(--mantine-color-default-border)',
                  borderRadius: 'var(--mantine-radius-md)',
                  overflow: 'hidden',
                }}
              >
                {looseFunctions.map((item, index) => (
                  <div key={item.id} role="listitem">
                    <div
                      style={{
                        borderTop: index === 0
                          ? undefined
                          : '1px solid var(--mantine-color-default-border)',
                      }}
                    >
                      {renderFunctionRow(item)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Stack>
        </Card>
      ) : null}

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
            aria-controls="inactive-structure-items"
            styles={{ inner: { justifyContent: 'space-between' } }}
            style={{ minHeight: 48 }}
          >
            {inactiveSectionLabel}
          </Button>
          {inactiveExpanded ? (
            <Card
              id="inactive-structure-items"
              withBorder
              radius="md"
              padding="md"
            >
              <Stack gap="sm">
                <Text size="xs" c="dimmed">
                  {t.scheduling.inactiveSectionHint}
                </Text>
                {inactiveTeams.map(renderInactiveGroupRow)}
                {inactiveFunctions.map(renderInactiveFunctionRow)}
              </Stack>
            </Card>
          ) : null}
        </Stack>
      ) : null}

      <Modal
        opened={deactivateTarget !== null}
        onClose={() => setDeactivateTarget(null)}
        title={(
          <span className="sched-modal-title-text">
            {deactivateTarget?.kind === 'function'
              ? t.scheduling.confirmDeactivateFunctionTitle.replace(
                '{name}', deactivateTarget.name,
              )
              : deactivateTarget
                ? t.scheduling.confirmDeactivateGroupTitle.replace(
                  '{name}', deactivateTarget.name,
                )
                : ''}
          </span>
        )}
        size="md"
        centered
        classNames={MODAL_CLASS_NAMES}
        closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
      >
        <div className="sched-modal-stack">
          <p className="sched-modal-text">
            {deactivateTarget?.kind === 'function'
              ? t.scheduling.confirmDeactivateFunctionDescription
              : t.scheduling.confirmDeactivateGroupDescription}
          </p>
          <div className="sched-modal-foot">
            <button
              type="button"
              className="sched-btn sched-btn--secondary"
              onClick={() => setDeactivateTarget(null)}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.cancelAction}
            </button>
            <button
              type="button"
              className="sched-btn sched-btn--danger"
              disabled={saving}
              onClick={() => {
                if (!deactivateTarget) return;
                const target = deactivateTarget;
                run(
                  target.kind === 'function'
                    ? schedulingApi.deleteFunction(target.id)
                    : schedulingApi.deleteTeam(target.id),
                  (target.kind === 'function'
                    ? t.scheduling.functionDeactivated
                    : t.scheduling.groupDeactivated
                  ).replace('{name}', target.name),
                ).then(() => setDeactivateTarget(null));
              }}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.deactivateAction}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        opened={permanentDeleteTarget !== null}
        onClose={() => setPermanentDeleteTarget(null)}
        title={(
          <span className="sched-modal-title-text">
            {permanentDeleteTarget?.kind === 'function'
              ? t.scheduling.confirmDeleteFunctionTitle.replace(
                '{name}', permanentDeleteTarget.name,
              )
              : permanentDeleteTarget
                ? t.scheduling.confirmDeleteGroupTitle.replace(
                  '{name}', permanentDeleteTarget.name,
                )
                : ''}
          </span>
        )}
        size="md"
        centered
        classNames={MODAL_CLASS_NAMES}
        closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
      >
        <div className="sched-modal-stack">
          <p className="sched-modal-text">
            {permanentDeleteTarget?.kind === 'function'
              ? t.scheduling.confirmDeleteFunctionDescription
              : t.scheduling.confirmDeleteGroupDescription}
          </p>
          {permanentDeleteError ? (
            <div className="sched-modal-warning" role="alert">
              <strong>{t.scheduling.deleteBlockedTitle}</strong>
              <span>{permanentDeleteError}</span>
            </div>
          ) : null}
          <div className="sched-modal-foot">
            <button
              type="button"
              className="sched-btn sched-btn--secondary"
              onClick={() => setPermanentDeleteTarget(null)}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.cancelAction}
            </button>
            <button
              type="button"
              className="sched-btn sched-btn--danger"
              disabled={saving}
              onClick={confirmPermanentDelete}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.deletePermanentlyAction}
            </button>
          </div>
        </div>
      </Modal>

      <Modal
        opened={groupModal !== null}
        onClose={() => setGroupModal(null)}
        title={(
          <>
            <span className="sched-modal-title-text">
              {groupModal?.mode === 'create'
                ? t.scheduling.newGroupAction
                : t.scheduling.editGroupAction}
            </span>
            {canManageDepartment ? (
              <span className="sched-modal-sub">
                {t.scheduling.groupModalDescription}
              </span>
            ) : null}
          </>
        )}
        size="md"
        centered
        classNames={MODAL_CLASS_NAMES}
        closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
      >
        {groupModal ? (
          <div className="sched-modal-stack">
            <TextInput
              label={t.scheduling.groupNameLabel}
              value={groupModal.name}
              onChange={(event) => setGroupModal({
                ...groupModal,
                name: event.currentTarget.value,
              })}
              size="md"
              classNames={FIELD_CLASS_NAMES}
            />
            {canManageDepartment ? (
              <MultiSelect
                label={t.scheduling.groupLeadersLabel}
                placeholder={t.scheduling.groupLeadersPlaceholder}
                description={t.scheduling.groupLeadersHint}
                data={leaderOptions}
                value={groupModal.leaderIds}
                onChange={(value) => setGroupModal({
                  ...groupModal,
                  leaderIds: value,
                })}
                searchable
                clearable
                disabled={loadingLeaders}
                size="md"
                classNames={MULTI_CLASS_NAMES}
              />
            ) : null}
            {modalError ? (
              <div className="sched-modal-error" role="alert">
                {modalError}
              </div>
            ) : null}
            <div className="sched-modal-foot">
              <button
                type="button"
                className="sched-btn sched-btn--secondary"
                onClick={() => setGroupModal(null)}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.cancelAction}
              </button>
              <button
                type="button"
                className="sched-btn sched-btn--primary"
                onClick={saveGroup}
                disabled={saving || !groupModal.name.trim()}
                style={{ minHeight: 48 }}
              >
                {saving
                  ? t.scheduling.savingScale
                  : t.scheduling.saveGroupAction}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

      <Modal
        opened={functionModal !== null}
        onClose={() => setFunctionModal(null)}
        title={(
          <>
            <span className="sched-modal-title-text">
              {functionModal?.mode === 'create'
                ? t.scheduling.addFunctionHere
                : t.scheduling.editFunctionAction}
            </span>
            <span className="sched-modal-sub">
              {t.scheduling.functionModalDescription}
            </span>
          </>
        )}
        size="md"
        centered
        classNames={MODAL_CLASS_NAMES}
        closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
      >
        {functionModal ? (
          <div className="sched-modal-stack">
            <TextInput
              label={t.scheduling.functionName}
              value={functionModal.name}
              onChange={(event) => setFunctionModal({
                ...functionModal,
                name: event.currentTarget.value,
              })}
              size="md"
              classNames={FIELD_CLASS_NAMES}
            />
            {canManageDepartment ? (
              <Select
                label={t.scheduling.teamOptionalLabel}
                placeholder={t.scheduling.teamOptional}
                data={activeTeamOptions}
                value={functionModal.teamId}
                onChange={(value) => setFunctionModal({
                  ...functionModal,
                  teamId: value,
                })}
                clearable
                size="md"
                classNames={FIELD_CLASS_NAMES}
              />
            ) : null}
            <div className="sched-function-for-services">
              <Text component="h4" fw={700} size="sm" mt={0} mb={0}>
                {t.scheduling.functionForServicesTitle}
              </Text>
              <Switch
                label={t.scheduling.functionUsedInActivities}
                description={t.scheduling.functionUsedInActivitiesHelp}
                checked={functionModal.usedInActivities}
                onChange={(event) => setFunctionModal({
                  ...functionModal,
                  usedInActivities: event.currentTarget.checked,
                })}
                size="md"
                classNames={SWITCH_CLASS_NAMES}
              />
              {functionModal.usedInActivities ? (
                <>
                  <NumberInput
                    label={t.scheduling.functionDefaultRequiredCount}
                    value={functionModal.defaultRequiredCount}
                    onChange={(value) => {
                      const parsed = typeof value === 'number'
                        ? value
                        : value === ''
                          ? ''
                          : Number(value);
                      setFunctionModal({
                        ...functionModal,
                        defaultRequiredCount: parsed,
                      });
                    }}
                    min={1}
                    max={99}
                    step={1}
                    size="md"
                    classNames={FIELD_CLASS_NAMES}
                  />
                  <Switch
                    label={t.scheduling.functionRotationEnabled}
                    description={t.scheduling.functionRotationEnabledHelp}
                    checked={functionModal.rotationEnabled}
                    onChange={(event) => setFunctionModal({
                      ...functionModal,
                      rotationEnabled: event.currentTarget.checked,
                    })}
                    size="md"
                    classNames={SWITCH_CLASS_NAMES}
                  />
                </>
              ) : null}
            </div>
            {modalError ? (
              <div className="sched-modal-error" role="alert">
                {modalError}
              </div>
            ) : null}
            <div className="sched-modal-foot">
              <button
                type="button"
                className="sched-btn sched-btn--secondary"
                onClick={() => setFunctionModal(null)}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.cancelAction}
              </button>
              <button
                type="button"
                className="sched-btn sched-btn--primary"
                onClick={saveFunction}
                disabled={
                  saving
                  || !functionModal.name.trim()
                  || modalDefaultCount == null
                }
                style={{ minHeight: 48 }}
              >
                {saving
                  ? t.scheduling.savingScale
                  : t.scheduling.saveFunction}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>

    </Stack>
  );
}
