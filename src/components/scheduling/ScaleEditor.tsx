import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Badge,
  Box,
  Button,
  Card,
  Checkbox,
  Group,
  Loader,
  Modal,
  MultiSelect,
  NumberInput,
  Select,
  Stack,
  Text,
} from '@mantine/core';
import {
  IconArrowLeft,
  IconCheck,
  IconCopy,
  IconPlus,
  IconTrash,
  IconUpload,
  IconUserPlus,
  IconUsers,
} from '@tabler/icons-react';
import {
  schedulingApi,
  schedulingListItems,
  toSchedulingApiError,
} from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingActivityDetail,
  SchedulingCandidateCollaborator,
  SchedulingDepartment,
  SchedulingGroupAssignmentStatus,
  SchedulingScale,
  SchedulingScalePayload,
  SchedulingScaleSection,
} from '../../types/scheduling';
import CollaboratorFormModal from './CollaboratorFormModal';
import SchedulingActionToast from './SchedulingActionToast';

interface EditorPosition {
  key: string;
  id?: number;
  functionId: string | null;
  teamId: string | null;
  requiredCount: number;
  collaboratorIds: string[];
  showAllPeople: boolean;
}

interface EditorGroupAssignment {
  key: string;
  id?: number;
  teamId: string | null;
  status?: SchedulingGroupAssignmentStatus;
}

interface EditorSection {
  departmentId: number;
  notes: string;
  positions: EditorPosition[];
  groupAssignments: EditorGroupAssignment[];
}

interface ScaleEditorProps {
  activity: SchedulingActivityDetail;
  onSaved?: () => void;
  /** Destino do "Voltar para a atividade", preservando a origem quando houver. */
  backHref?: string;
}

let keySequence = 0;
function nextKey(prefix: string): string {
  keySequence += 1;
  return `${prefix}-${keySequence}`;
}

export default function ScaleEditor({
  activity,
  onSaved,
  backHref,
}: ScaleEditorProps) {
  const { t } = useLanguage();
  const isScaleCoordinator = Boolean(activity.can_manage_all_scale);
  const [scale, setScale] = useState<SchedulingScale | null>(null);
  const [departments, setDepartments] = useState<SchedulingDepartment[]>([]);
  const [sections, setSections] = useState<EditorSection[]>([]);
  const [candidates, setCandidates] = useState<
    Record<number, SchedulingCandidateCollaborator[]>
  >({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<
    | { type: 'department'; sectionIndex: number; name: string }
    | {
      type: 'position';
      sectionIndex: number;
      positionIndex: number;
      name: string;
    }
    | {
      type: 'group';
      sectionIndex: number;
      groupIndex: number;
      name: string;
    }
    | null
  >(null);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [savedMessage, setSavedMessage] = useState('');
  const [publishWarnings, setPublishWarnings] = useState<string[]>([]);
  const [publishOpen, setPublishOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const copyDate = activity.date.slice(0, 7);
  const [copyCandidates, setCopyCandidates] = useState<
    Array<{ value: string; label: string }>
  >([]);
  const [copySourceId, setCopySourceId] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);
  const [collaboratorDepartment, setCollaboratorDepartment] =
    useState<SchedulingDepartment | null>(null);
  const departmentMap = useMemo(() => {
    const map = new Map<number, SchedulingDepartment>();
    departments.forEach((department) => map.set(department.id, department));
    return map;
  }, [departments]);

  const manageableIds = useMemo(
    () => new Set(
      isScaleCoordinator
        ? departments.map((department) => department.id)
        : departments
          .filter(
            (department) => department.can_manage
              || (department.managed_team_ids?.length ?? 0) > 0,
          )
          .map((department) => department.id),
    ),
    [departments, isScaleCoordinator],
  );

  const loadCandidateRows = (departmentIds: number[]) => {
    departmentIds.forEach((departmentId) => {
      schedulingApi
        .searchCandidates(departmentId)
        .then((data) => {
          setCandidates((current) => ({
            ...current,
            [departmentId]: data.collaborators,
          }));
        })
        .catch(() => {
          setCandidates((current) => ({ ...current, [departmentId]: [] }));
        });
    });
  };

  const mapSectionData = (section: SchedulingScaleSection): EditorSection => ({
    departmentId: section.department,
    notes: section.notes,
    positions: section.positions.map((position) => ({
      key: nextKey('position'),
      id: position.id,
      functionId: String(position.function),
      teamId: position.team ? String(position.team) : null,
      requiredCount: position.required_count,
      collaboratorIds: position.participations.map(
        (participation) => String(participation.collaborator),
      ),
      showAllPeople: false,
    })),
    groupAssignments: (section.group_assignments ?? []).map((assignment) => ({
      key: nextKey('group'),
      id: assignment.id,
      teamId: assignment.team ? String(assignment.team) : null,
      status: assignment.status,
    })),
  });

  const applyScale = (data: SchedulingScale) => {
    setScale(data);
    setSections(data.sections.map(mapSectionData));
    const departmentIds = data.sections.map(
      (section) => section.department,
    );
    if (departmentIds.length > 0) {
      loadCandidateRows(departmentIds);
    }
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      schedulingApi.getScale(activity.id),
      schedulingApi.listDepartments(),
    ])
      .then(async ([scaleData, departmentData]) => {
        if (!active) return;
        const list = schedulingListItems(departmentData)
          .filter(
            (department) => isScaleCoordinator
              || department.can_manage
              || (department.managed_team_ids?.length ?? 0) > 0,
          );
        const details = await Promise.all(
          list.map((department) => schedulingApi.getDepartment(department.id)),
        );
        if (!active) return;
        setDepartments(details);
        const manageable = new Set(
          details.map((department) => department.id),
        );
        if (scaleData.sections.some(
          (section) => manageable.has(section.department),
        )) {
          applyScale({
            ...scaleData,
            sections: scaleData.sections.filter(
              (section) => manageable.has(section.department),
            ),
          });
        } else {
          const fromActivity = activity.departments
            .filter((department) => manageable.has(department.id))
            .map((department) => ({
              departmentId: department.id,
              notes: '',
              positions: [],
              groupAssignments: [],
            }));
          setScale(scaleData);
          setSections(fromActivity);
          if (fromActivity.length > 0) {
            loadCandidateRows(
              fromActivity.map((section) => section.departmentId),
            );
          }
        }
      })
      .catch((loadError) => {
        if (!active) return;
        setError(toSchedulingApiError(loadError).detail);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // O editor é recarregado somente ao trocar de atividade.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activity.id]);

  const updateSection = (
    index: number,
    updater: (section: EditorSection) => EditorSection,
  ) => {
    setSections((current) => current.map((section, sectionIndex) => (
      sectionIndex === index ? updater(section) : section
    )));
  };

  const updatePosition = (
    sectionIndex: number,
    positionIndex: number,
    updater: (position: EditorPosition) => EditorPosition,
  ) => {
    updateSection(sectionIndex, (section) => ({
      ...section,
      positions: section.positions.map((position, index) => (
        index === positionIndex ? updater(position) : position
      )),
    }));
  };

  const addSection = (departmentId: string | null) => {
    if (!departmentId) return;
    const numericId = Number(departmentId);
    if (sections.some((section) => section.departmentId === numericId)) {
      return;
    }
    setSections((current) => [
      ...current,
      {
        departmentId: numericId,
        notes: '',
        positions: [],
        groupAssignments: [],
      },
    ]);
    loadCandidateRows([numericId]);
  };

  const addPosition = (sectionIndex: number) => {
    const section = sections[sectionIndex];
    const department = departmentMap.get(section.departmentId);
    const managedTeams = department && !department.can_manage
      ? (department.teams ?? []).filter((team) => (
        team.is_active
        && (department.managed_team_ids ?? []).includes(team.id)
      ))
      : [];
    const defaultTeamId = managedTeams.length > 0
      ? String(managedTeams[0].id)
      : null;
    updateSection(sectionIndex, (current) => ({
      ...current,
      positions: [
        ...current.positions,
        {
          key: nextKey('position'),
          functionId: null,
          teamId: defaultTeamId,
          requiredCount: 1,
          collaboratorIds: [],
          showAllPeople: false,
        },
      ],
    }));
  };

  const updateGroupAssignment = (
    sectionIndex: number,
    groupIndex: number,
    updater: (group: EditorGroupAssignment) => EditorGroupAssignment,
  ) => {
    updateSection(sectionIndex, (section) => ({
      ...section,
      groupAssignments: section.groupAssignments.map((group, index) => (
        index === groupIndex ? updater(group) : group
      )),
    }));
  };

  const addGroupAssignment = (sectionIndex: number) => {
    const section = sections[sectionIndex];
    const department = departmentMap.get(section.departmentId);
    if (!department) return;
    const deptCanManageAll = Boolean(department.can_manage)
      || isScaleCoordinator;
    const managedTeamIds = new Set(department.managed_team_ids ?? []);
    const availableTeams = (department.teams ?? []).filter((team) => (
      team.is_active
      && (deptCanManageAll || managedTeamIds.has(team.id))
    ));
    const usedTeamIds = new Set(
      section.groupAssignments
        .map((group) => group.teamId)
        .filter((value): value is string => value !== null),
    );
    const nextTeam = availableTeams.find(
      (team) => !usedTeamIds.has(String(team.id)),
    );
    updateSection(sectionIndex, (current) => ({
      ...current,
      groupAssignments: [
        ...current.groupAssignments,
        {
          key: nextKey('group'),
          teamId: nextTeam ? String(nextTeam.id) : null,
        },
      ],
    }));
  };

  const buildPayload = (
    options: {
      departmentIds?: number[];
      includeNotes?: boolean;
      partial?: boolean;
    } = {},
  ): SchedulingScalePayload => {
    const selected = sections.filter((section) => (
      options.departmentIds
        ? options.departmentIds.includes(section.departmentId)
        : manageableIds.has(section.departmentId)
    ));
    const payload: SchedulingScalePayload = {
      departments: selected.map((section) => ({
        department: section.departmentId,
        notes: section.notes,
        positions: section.positions
          .filter((position) => position.functionId)
          .map((position, index) => ({
            id: position.id,
            function: Number(position.functionId),
            team: position.teamId ? Number(position.teamId) : null,
            required_count: Math.max(position.requiredCount, 1),
            sort_order: index,
            collaborators: position.collaboratorIds.map(Number),
          })),
        group_assignments: section.groupAssignments
          .filter((group) => group.teamId)
          .map((group) => ({ team: Number(group.teamId) })),
      })),
    };
    if (options.includeNotes !== false) {
      payload.notes = scale?.notes ?? '';
    }
    if (options.partial) {
      payload.partial = true;
    }
    return payload;
  };

  const save = () => {
    setSaving(true);
    setError('');
    setErrorCode('');
    setSavedMessage('');
    setPublishWarnings([]);
    schedulingApi
      .saveScale(activity.id, buildPayload())
      .then((data) => {
        applyScale({
          ...data,
          sections: data.sections.filter(
            (section) => manageableIds.has(section.department),
          ),
        });
        setSavedMessage(
          data.status === 'PUBLISHED'
            ? t.scheduling.scaleSavedPublished
            : t.scheduling.scaleSavedDraft,
        );
        onSaved?.();
      })
      .catch((saveError) => {
        const normalized = toSchedulingApiError(saveError);
        setError(normalized.detail);
        setErrorCode(normalized.code);
      })
      .finally(() => setSaving(false));
  };

  const openPublishConfirm = () => {
    if (!scale || saving || publishing || isPublished) return;
    setSaving(true);
    setError('');
    setErrorCode('');
    setSavedMessage('');
    setPublishWarnings([]);
    schedulingApi
      .saveScale(activity.id, buildPayload())
      .then((data) => {
        applyScale({
          ...data,
          sections: data.sections.filter(
            (section) => manageableIds.has(section.department),
          ),
        });
        setPublishOpen(true);
      })
      .catch((saveError) => {
        const normalized = toSchedulingApiError(saveError);
        setError(normalized.detail);
        setErrorCode(normalized.code);
      })
      .finally(() => setSaving(false));
  };

  const publish = () => {
    setPublishing(true);
    setError('');
    setErrorCode('');
    setSavedMessage('');
    schedulingApi
      .publishScale(activity.id)
      .then((data) => {
        applyScale({
          ...data,
          sections: data.sections.filter(
            (section) => manageableIds.has(section.department),
          ),
        });
        setPublishWarnings(data.warnings ?? []);
        setPublishOpen(false);
        onSaved?.();
      })
      .catch((publishError) => {
        const normalized = toSchedulingApiError(publishError);
        setError(normalized.detail);
        setErrorCode(normalized.code);
        setPublishOpen(false);
      })
      .finally(() => setPublishing(false));
  };

  const openCopy = () => {
    const departmentId = sections[0]?.departmentId
      ?? activity.departments[0]?.id;
    if (!departmentId) return;
    setCopyOpen(true);
    setCopySourceId(null);
    schedulingApi
      .overview({
        month: copyDate,
        scope: `department:${departmentId}`,
        department: departmentId,
      })
      .then((data) => {
        setCopyCandidates(
          data.activities
            .filter((item) => item.id !== activity.id)
            .map((item) => ({
              value: String(item.id),
              label: `${item.date} · ${item.title}`,
            })),
        );
      })
      .catch(() => setCopyCandidates([]));
  };

  const copyPrevious = () => {
    if (!copySourceId) return;
    setCopying(true);
    setError('');
    schedulingApi
      .copyScale(activity.id, Number(copySourceId))
      .then((data) => {
        applyScale(data);
        setSavedMessage(t.scheduling.copyScaleSuccess);
        setCopyOpen(false);
        onSaved?.();
      })
      .catch((copyError) => {
        setError(toSchedulingApiError(copyError).detail);
      })
      .finally(() => setCopying(false));
  };

  const isGroupLeader = departments.length > 0
    && departments.every((department) => !department.can_manage);
  const managedGroupNames = departments.flatMap((department) => (
    (department.teams ?? [])
      .filter((team) => (
        team.is_active
        && (department.managed_team_ids ?? []).includes(team.id)
      ))
      .map((team) => team.name)
  ));

  const departmentOptions = departments
    .filter((department) => (
      manageableIds.has(department.id)
      && !sections.some(
        (section) => section.departmentId === department.id,
      )
    ))
    .map((department) => ({
      value: String(department.id),
      label: department.name,
    }));

  const isPublished = scale?.status === 'PUBLISHED';
  const canPublish = !saving && !publishing && !isPublished;
  const editorTitle = isGroupLeader
    ? t.scheduling.editGroupScaleTitle
    : (scale?.exists
      ? t.scheduling.editScaleAction
      : t.scheduling.editScaleTitle);

  if (loading) {
    return (
      <Stack align="center" py="xl" gap="sm" role="status">
        <Loader size="lg" />
        <Text size="sm" c="dimmed">
          {t.scheduling.loading}
        </Text>
      </Stack>
    );
  }

  if (departments.length === 0) {
    return (
      <Alert color="yellow" title={t.scheduling.departmentDeniedTitle}>
        {t.scheduling.departmentDeniedDescription}
      </Alert>
    );
  }

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-start" wrap="wrap">
        <div>
          <Text component="h2" fw={700} size="lg">
            {editorTitle}
          </Text>
          <Text size="sm" c="dimmed">
            {isGroupLeader
              ? t.scheduling.editGroupScaleDescription
              : t.scheduling.editScaleDescription}
          </Text>
          {scale?.exists ? (
            <Text size="xs" c="dimmed" mt={4}>
              {t.scheduling.scaleLabel} · {t.scheduling.exportVersion}{' '}
              {scale.version} · {scale.status_label}
            </Text>
          ) : null}
          {isGroupLeader && managedGroupNames.length > 0 ? (
            <Text size="sm" fw={600} mt={4}>
              {t.scheduling.groupScopeNotice.replace(
                '{group}', managedGroupNames.join(', '),
              )}
            </Text>
          ) : null}
          {scale?.status === 'PUBLISHED' ? (
            <Text size="sm" c="dimmed" mt={4}>
              {t.scheduling.editScalePublishedHelp}
            </Text>
          ) : null}
        </div>
        <Button
          component={Link}
          href={backHref ?? `/escalas/atividade/${activity.id}`}
          variant="default"
          leftSection={<IconArrowLeft size={16} aria-hidden="true" />}
          style={{ minHeight: 48 }}
        >
          {t.scheduling.backToActivity}
        </Button>
      </Group>

      {publishWarnings.length > 0 ? (
        <Alert color="orange" title={t.scheduling.publishWarningsTitle}>
          <Stack gap={4}>
            <Text size="sm">{t.scheduling.publishWarningsDescription}</Text>
            {publishWarnings.map((warning, index) => (
              <Text key={`${warning}-${index}`} size="sm">
                {warning}
              </Text>
            ))}
          </Stack>
        </Alert>
      ) : null}

      <Group justify="space-between" align="center" wrap="wrap" gap="sm">
        <Button
          variant="default"
          onClick={openCopy}
          leftSection={<IconCopy size={18} aria-hidden="true" />}
          style={{ minHeight: 48 }}
        >
          {t.scheduling.copyPreviousScale}
        </Button>
      </Group>

      {sections.map((section, sectionIndex) => {
        const department = departmentMap.get(section.departmentId);
        if (!department) return null;
        const deptCanManageAll = Boolean(department.can_manage)
          || isScaleCoordinator;
        const managedTeamIds = new Set(department.managed_team_ids ?? []);
        const managedTeams = (department.teams ?? []).filter(
          (team) => team.is_active && managedTeamIds.has(team.id),
        );
        const functions = (department.functions ?? [])
          .filter((item) => (
            deptCanManageAll || (item.team != null && managedTeamIds.has(item.team))
          ))
          .filter((item) => item.is_active || section.positions.some(
            (position) => position.id
              && position.functionId === String(item.id),
          ))
          .map((item) => ({ value: String(item.id), label: item.name }));
        const teams = (department.teams ?? [])
          .filter((team) => (
            team.is_active
            && (deptCanManageAll || managedTeamIds.has(team.id))
          ))
          .map((team) => ({ value: String(team.id), label: team.name }));
        const functionTeamById = new Map<number, number | null>(
          (department.functions ?? []).map((item) => [item.id, item.team]),
        );
        const collaboratorRows = (
          candidates[department.id] ?? []
        ).filter((collaborator) => (
          collaborator.is_active
          && (deptCanManageAll
            || (collaborator.team != null && managedTeamIds.has(collaborator.team)))
        )).map((collaborator) => ({
          value: String(collaborator.id),
          label: `${collaborator.name}${collaborator.team_name
            ? ` · ${collaborator.team_name}` : ''}`,
          teamId: collaborator.team ?? null,
          functionIds: new Set(
            (collaborator.functions ?? [])
              .filter((link) => link.is_active !== false)
              .map((link) => link.function),
          ),
        }));
        const collaboratorOptions = collaboratorRows.map(
          ({ value, label }) => ({ value, label }),
        );

        return (
          <Card
            key={section.departmentId}
            withBorder
            radius="md"
            padding="md"
          >
            <Stack gap="md">
              <Group justify="space-between" align="center" wrap="wrap">
                <Group gap="xs">
                  <Text fw={700} component="h3">
                    {department.name}
                  </Text>
                  <Badge variant="light">
                    {t.scheduling.departmentScope}
                  </Badge>
                </Group>
                <Group gap="xs" wrap="wrap">
                  <Button
                    variant="subtle"
                    leftSection={<IconUserPlus size={16} />}
                    onClick={() => setCollaboratorDepartment(department)}
                    style={{ minHeight: 48 }}
                  >
                    {deptCanManageAll
                      ? t.scheduling.addPersonToDepartment
                      : t.scheduling.addPersonToGroup}
                  </Button>
                  {deptCanManageAll ? (
                    <Button
                      variant="subtle"
                      color="red"
                      leftSection={<IconTrash size={16} />}
                      onClick={() => setRemoveTarget({
                        type: 'department',
                        sectionIndex,
                        name: department.name,
                      })}
                      style={{ minHeight: 48 }}
                    >
                      {t.scheduling.removeDepartmentAction}
                    </Button>
                  ) : null}
                </Group>
              </Group>

              <Stack
                gap={4}
                role="group"
                aria-label={deptCanManageAll
                  ? t.scheduling.peopleInDepartment
                  : t.scheduling.peopleInGroup}
              >
                <Group gap={6} wrap="wrap" align="center">
                  <Text size="xs" fw={600} c="dimmed">
                    {deptCanManageAll
                      ? t.scheduling.peopleInDepartment
                      : t.scheduling.peopleInGroup}
                  </Text>
                  {collaboratorRows.length === 0 ? (
                    <Text size="xs" c="dimmed">
                      {deptCanManageAll
                        ? t.scheduling.noCollaborators
                        : t.scheduling.noPeopleInGroup}
                    </Text>
                  ) : (
                    collaboratorRows.map((row) => (
                      <Badge
                        key={row.value}
                        size="sm"
                        variant="light"
                        color="blue"
                      >
                        {row.label}
                      </Badge>
                    ))
                  )}
                </Group>
              </Stack>

              {section.positions.length === 0 ? (
                <Text size="sm" c="dimmed">
                  {functions.length === 0
                    ? t.scheduling.noFunctionsYet
                    : t.scheduling.noPositions}
                </Text>
              ) : null}

              {section.positions.map((position, positionIndex) => {
                const positionFunctionName = functions.find(
                  (item) => item.value === position.functionId,
                )?.label ?? t.scheduling.functionLabel;
                const singleManagedTeam = isGroupLeader
                  && teams.length === 1
                  ? teams[0]
                  : null;
                const selectedTeamNumber = position.teamId
                  ? Number(position.teamId)
                  : null;
                const functionsWithTeam = functions.map((item) => ({
                  ...item,
                  team: functionTeamById.get(Number(item.value)) ?? null,
                }));
                const orderedFunctions = selectedTeamNumber == null
                  ? functionsWithTeam
                  : [
                    ...functionsWithTeam.filter(
                      (item) => item.team === selectedTeamNumber,
                    ),
                    ...functionsWithTeam.filter((item) => item.team === null),
                  ];
                const positionFunctionOptions = (
                  !position.functionId
                  || orderedFunctions.some(
                    (item) => item.value === position.functionId,
                  )
                    ? orderedFunctions
                    : [
                      ...orderedFunctions,
                      ...functionsWithTeam.filter(
                        (item) => item.value === position.functionId,
                      ),
                    ]
                ).map(({ value, label }) => ({ value, label }));
                const selectedFunctionTeam = position.functionId
                  ? (functionTeamById.get(Number(position.functionId)) ?? null)
                  : null;
                const effectiveTeamId = selectedTeamNumber
                  ?? selectedFunctionTeam;
                const hasPeopleFilter = Boolean(
                  position.functionId || effectiveTeamId != null,
                );
                const isCompatible = (
                  row: (typeof collaboratorRows)[number],
                ) => {
                  const matchesFunction = position.functionId
                    ? row.functionIds.has(Number(position.functionId))
                    : true;
                  let matchesTeam = true;
                  if (effectiveTeamId != null) {
                    const byFunction = Array.from(row.functionIds).some(
                      (functionId) => (
                        functionTeamById.get(functionId) === effectiveTeamId
                      ),
                    );
                    matchesTeam = row.teamId === effectiveTeamId
                      || (row.teamId === null && byFunction);
                  }
                  return matchesFunction && matchesTeam;
                };
                const compatibleOptions = collaboratorRows
                  .filter(isCompatible)
                  .map(({ value, label }) => ({ value, label }));
                const selectedIds = new Set(position.collaboratorIds);
                const selectedOutsideOptions = collaboratorRows
                  .filter(
                    (row) => selectedIds.has(row.value) && !isCompatible(row),
                  )
                  .map(({ value, label }) => ({ value, label }));
                const positionPeopleOptions = (
                  !hasPeopleFilter || position.showAllPeople
                    ? collaboratorOptions
                    : [
                      ...compatibleOptions,
                      ...selectedOutsideOptions.filter(
                        (outside) => !compatibleOptions.some(
                          (option) => option.value === outside.value,
                        ),
                      ),
                    ]
                );
                return (
                  <Card
                    key={position.key}
                    withBorder
                    radius="sm"
                    padding="sm"
                  >
                    <Stack gap="sm">
                      <Box className="scale-position-row">
                        <Select
                          className="scale-position-function"
                          label={t.scheduling.functionLabel}
                          placeholder={t.scheduling.noFunctionSelected}
                          data={positionFunctionOptions}
                          value={position.functionId}
                          onChange={(value) => updatePosition(
                            sectionIndex,
                            positionIndex,
                            (current) => {
                              const nextTeam = value
                                ? (functionTeamById.get(Number(value))
                                  ?? null)
                                : null;
                              return {
                                ...current,
                                functionId: value,
                                teamId: nextTeam != null
                                  ? String(nextTeam)
                                  : current.teamId,
                              };
                            },
                          )}
                          searchable
                          size="md"
                          style={{ minWidth: 0 }}
                          styles={{ input: { minHeight: 48 } }}
                        />
                        {singleManagedTeam ? (
                          <Box className="scale-position-team">
                            <Text
                              size="sm"
                              fw={600}
                              style={{
                                minHeight: 48,
                                display: 'flex',
                                alignItems: 'center',
                              }}
                            >
                              {t.scheduling.teamLabel}: {singleManagedTeam.label}
                            </Text>
                          </Box>
                        ) : (
                          <Select
                            className="scale-position-team"
                            label={t.scheduling.teamLabel}
                            placeholder={t.scheduling.teamOptional}
                            data={teams}
                            value={position.teamId}
                            onChange={(value) => updatePosition(
                              sectionIndex,
                              positionIndex,
                              (current) => {
                                const currentFunctionTeam = current.functionId
                                  ? (functionTeamById.get(
                                    Number(current.functionId),
                                  ) ?? null)
                                  : null;
                                const functionBecomesInvalid = Boolean(
                                  value
                                  && currentFunctionTeam != null
                                  && currentFunctionTeam !== Number(value),
                                );
                                return {
                                  ...current,
                                  teamId: value,
                                  functionId: functionBecomesInvalid
                                    ? null
                                    : current.functionId,
                                };
                              },
                            )}
                            clearable={deptCanManageAll}
                            size="md"
                            style={{ minWidth: 0 }}
                            styles={{ input: { minHeight: 48 } }}
                          />
                        )}
                        <NumberInput
                          className="scale-position-count"
                          label={t.scheduling.quantityLabel}
                          value={position.requiredCount}
                          min={1}
                          onChange={(value) => updatePosition(
                            sectionIndex,
                            positionIndex,
                            (current) => ({
                              ...current,
                              requiredCount: Number(value) || 1,
                            }),
                          )}
                          size="md"
                          w={100}
                          styles={{ input: { minHeight: 48 } }}
                        />
                        <Button
                          className="scale-position-remove"
                          variant="subtle"
                          color="red"
                          leftSection={<IconTrash size={16} />}
                          aria-label={`${t.scheduling.removePositionAction}: ${
                            positionFunctionName
                          }`}
                          onClick={() => setRemoveTarget({
                            type: 'position',
                            sectionIndex,
                            positionIndex,
                            name: positionFunctionName,
                          })}
                          style={{ minHeight: 48 }}
                        >
                          <Box
                            component="span"
                            className="scale-position-remove-label"
                          >
                            {t.scheduling.removePositionAction}
                          </Box>
                        </Button>
                      </Box>
                      <MultiSelect
                        label={t.scheduling.peopleLabel}
                        placeholder={t.scheduling.choosePerson}
                        data={positionPeopleOptions}
                        value={position.collaboratorIds}
                        onChange={(values) => updatePosition(
                          sectionIndex,
                          positionIndex,
                          (current) => ({
                            ...current,
                            collaboratorIds: values,
                          }),
                        )}
                        searchable
                        clearable
                        size="md"
                        styles={{ input: { minHeight: 48 } }}
                      />
                      {hasPeopleFilter ? (
                        <Stack gap={4}>
                          <Checkbox
                            size="md"
                            label={t.scheduling.showAllPeople}
                            checked={position.showAllPeople}
                            onChange={(event) => updatePosition(
                              sectionIndex,
                              positionIndex,
                              (current) => ({
                                ...current,
                                showAllPeople: event.currentTarget.checked,
                              }),
                            )}
                            styles={{
                              label: {
                                minHeight: 48,
                                display: 'flex',
                                alignItems: 'center',
                                cursor: 'pointer',
                              },
                            }}
                          />
                          {!position.showAllPeople
                            && compatibleOptions.length === 0 ? (
                              <Text size="sm" c="dimmed">
                                {t.scheduling.noCompatiblePeople}
                              </Text>
                            ) : null}
                        </Stack>
                      ) : null}
                    </Stack>
                  </Card>
                );
              })}

              {section.groupAssignments.length > 0 ? (
                <Stack gap="sm">
                  {section.groupAssignments.map((groupUnit, groupIndex) => {
                    const teamLabel = teams.find(
                      (team) => team.value === groupUnit.teamId,
                    )?.label
                      ?? (department.teams ?? []).find(
                        (team) => String(team.id) === groupUnit.teamId,
                      )?.name
                      ?? '';
                    const singleManagedTeam = isGroupLeader
                      && teams.length === 1
                      ? teams[0]
                      : null;
                    const unitTeamOptions = teams.filter(
                      (option) => (
                        option.value === groupUnit.teamId
                        || !section.groupAssignments.some(
                          (other) => (
                            other.key !== groupUnit.key
                            && other.teamId === option.value
                          ),
                        )
                      ),
                    );
                    return (
                      <Card
                        key={groupUnit.key}
                        withBorder
                        radius="sm"
                        padding="sm"
                        data-testid="scale-group-unit"
                      >
                        <Group align="flex-end" wrap="wrap" gap="sm">
                          {singleManagedTeam ? (
                            <Text
                              size="sm"
                              fw={600}
                              style={{
                                minHeight: 48,
                                display: 'flex',
                                alignItems: 'center',
                              }}
                            >
                              {t.scheduling.groupUnitName.replace(
                                '{name}', singleManagedTeam.label,
                              )}
                            </Text>
                          ) : (
                            <Select
                              label={t.scheduling.teamLabel}
                              placeholder={t.scheduling.teamOptional}
                              data={unitTeamOptions}
                              value={groupUnit.teamId}
                              onChange={(value) => updateGroupAssignment(
                                sectionIndex,
                                groupIndex,
                                (current) => ({
                                  ...current,
                                  teamId: value,
                                }),
                              )}
                              size="md"
                              style={{ minWidth: 0, flex: 1 }}
                              styles={{ input: { minHeight: 48 } }}
                            />
                          )}
                          <Button
                            variant="subtle"
                            color="red"
                            leftSection={<IconTrash size={16} />}
                            aria-label={`${t.scheduling.removeGroupUnitAction}: ${
                              teamLabel || t.scheduling.teamLabel
                            }`}
                            onClick={() => setRemoveTarget({
                              type: 'group',
                              sectionIndex,
                              groupIndex,
                              name: teamLabel || t.scheduling.teamLabel,
                            })}
                            style={{ minHeight: 48 }}
                          >
                            {t.scheduling.removeGroupUnitAction}
                          </Button>
                        </Group>
                      </Card>
                    );
                  })}
                </Stack>
              ) : null}

              <Group wrap="wrap">
                <Button
                  variant="light"
                  leftSection={<IconPlus size={16} />}
                  onClick={() => addPosition(sectionIndex)}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.addPosition}
                </Button>
                {teams.length > 0 ? (
                  <Button
                    variant="light"
                    leftSection={<IconUsers size={16} />}
                    onClick={() => addGroupAssignment(sectionIndex)}
                    style={{ minHeight: 48 }}
                  >
                    {t.scheduling.addGroupUnit}
                  </Button>
                ) : null}
              </Group>
            </Stack>
          </Card>
        );
      })}

      {!isGroupLeader && departmentOptions.length > 0 ? (
        <Card withBorder radius="md" padding="md">
          <Group align="flex-end" wrap="wrap" gap="sm">
            <Select
              label={t.scheduling.addDepartmentSection}
              placeholder={t.scheduling.departmentSection}
              data={departmentOptions}
              value={null}
              onChange={addSection}
              size="md"
              style={{ minWidth: 220 }}
              styles={{ input: { minHeight: 48 } }}
            />
          </Group>
        </Card>
      ) : null}

      {error ? (
        <Alert
          color={errorCode === 'scheduling.time_conflict' ? 'orange' : 'red'}
          title={errorCode === 'scheduling.time_conflict'
            ? t.scheduling.conflictTitle
            : t.scheduling.scaleSaveError}
        >
          <Text size="sm">{error}</Text>
        </Alert>
      ) : null}

      <style>{`
        .scale-editor-actions {
          position: sticky;
          bottom: 0;
          z-index: 20;
          background: var(--mantine-color-body);
          border-top: 1px solid var(--mantine-color-default-border);
          padding: 12px 0;
          margin-top: 4px;
        }
        .scale-position-row {
          display: grid;
          grid-template-columns:
            minmax(180px, 2fr) minmax(150px, 1fr) 100px auto;
          gap: var(--mantine-spacing-sm);
          align-items: flex-end;
        }
        @media (max-width: 47.99em) {
          .scale-editor-actions {
            bottom: calc(72px + env(safe-area-inset-bottom));
          }
          .scale-position-row {
            grid-template-columns: minmax(0, 1fr) 100px 48px;
          }
          .scale-position-function {
            grid-column: 1 / -1;
          }
          .scale-position-remove {
            justify-self: end;
          }
          .scale-position-remove-label {
            display: none;
          }
        }
      `}</style>
      <Group
        className="scale-editor-actions"
        justify="space-between"
        wrap="nowrap"
        gap="sm"
      >
        <Button
          onClick={() => save()}
          loading={saving}
          leftSection={<IconCheck size={18} aria-hidden="true" />}
          style={{ minHeight: 48, flex: 1 }}
        >
          {scale?.status === 'PUBLISHED'
            ? t.scheduling.saveChangesAction
            : t.scheduling.saveScale}
        </Button>
        {!isPublished ? (
          <Button
            variant="light"
            onClick={openPublishConfirm}
            loading={saving || publishing}
            disabled={!canPublish}
            leftSection={<IconUpload size={18} aria-hidden="true" />}
            style={{ minHeight: 48, flex: 1 }}
          >
            {t.scheduling.publishScale}
          </Button>
        ) : null}
      </Group>

      {savedMessage ? (
        <SchedulingActionToast
          message={savedMessage}
          onClose={() => setSavedMessage('')}
        />
      ) : null}

      <Modal
        opened={removeTarget !== null}
        onClose={() => setRemoveTarget(null)}
        title={
          removeTarget?.type === 'department'
            ? t.scheduling.confirmRemoveDepartmentTitle.replace(
              '{department}', removeTarget.name,
            )
            : removeTarget?.type === 'group'
              ? t.scheduling.confirmRemoveGroupTitle.replace(
                '{group}', removeTarget.name,
              )
              : removeTarget
                ? t.scheduling.confirmRemovePositionTitle.replace(
                  '{function}', removeTarget.name,
                )
                : ''
        }
        size="md"
        closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
      >
        <Stack gap="md">
          <Text size="sm">
            {removeTarget?.type === 'department'
              ? t.scheduling.confirmRemoveDepartmentDescription
              : removeTarget?.type === 'group'
                ? t.scheduling.confirmRemoveGroupDescription
                : t.scheduling.confirmRemovePositionDescription}
          </Text>
          <Group justify="flex-end" gap="sm">
            <Button
              variant="default"
              onClick={() => setRemoveTarget(null)}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.cancelAction}
            </Button>
            <Button
              color="red"
              onClick={() => {
                if (!removeTarget) return;
                if (removeTarget.type === 'department') {
                  setSections((current) => current.filter(
                    (_, index) => index !== removeTarget.sectionIndex,
                  ));
                } else if (removeTarget.type === 'group') {
                  updateSection(
                    removeTarget.sectionIndex,
                    (current) => ({
                      ...current,
                      groupAssignments: current.groupAssignments.filter(
                        (_, index) => index !== removeTarget.groupIndex,
                      ),
                    }),
                  );
                } else {
                  updateSection(
                    removeTarget.sectionIndex,
                    (current) => ({
                      ...current,
                      positions: current.positions.filter(
                        (_, index) => index !== removeTarget.positionIndex,
                      ),
                    }),
                  );
                }
                setRemoveTarget(null);
              }}
              style={{ minHeight: 48 }}
            >
              {removeTarget?.type === 'department'
                ? t.scheduling.removeDepartmentAction
                : removeTarget?.type === 'group'
                  ? t.scheduling.removeGroupUnitAction
                  : t.scheduling.removePositionAction}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={publishOpen}
        onClose={() => setPublishOpen(false)}
        title={t.scheduling.publishConfirmTitle}
      >
        <Stack gap="md">
          <Text size="sm">{t.scheduling.publishConfirmDescription}</Text>
          <Group justify="flex-end" gap="sm">
            <Button
              variant="default"
              onClick={() => setPublishOpen(false)}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.cancelAction}
            </Button>
            <Button
              onClick={publish}
              loading={publishing}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.publishScale}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={copyOpen}
        onClose={() => setCopyOpen(false)}
        title={t.scheduling.copyScaleTitle}
      >
        <Stack gap="md">
          <Text size="sm">{t.scheduling.copyScaleDescription}</Text>
          <Select
            label={t.scheduling.copyPreviousScale}
            data={copyCandidates}
            value={copySourceId}
            onChange={setCopySourceId}
            searchable
            size="md"
            styles={{ input: { minHeight: 48 } }}
          />
          <Group justify="flex-end" gap="sm">
            <Button
              variant="default"
              onClick={() => setCopyOpen(false)}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.cancelAction}
            </Button>
            <Button
              onClick={copyPrevious}
              loading={copying}
              disabled={!copySourceId}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.copyScaleAction}
            </Button>
          </Group>
        </Stack>
      </Modal>

      {collaboratorDepartment ? (
        <CollaboratorFormModal
          opened={Boolean(collaboratorDepartment)}
          onClose={() => setCollaboratorDepartment(null)}
          department={collaboratorDepartment}
          fixedTeamId={collaboratorDepartment.can_manage
            ? null
            : (collaboratorDepartment.managed_team_ids?.[0] ?? null)}
          onSaved={() => {
            const departmentId = collaboratorDepartment.id;
            setCollaboratorDepartment(null);
            setSavedMessage(t.scheduling.collaboratorSaved);
            loadCandidateRows([departmentId]);
          }}
        />
      ) : null}
    </Stack>
  );
}
