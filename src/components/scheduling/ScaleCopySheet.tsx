import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Checkbox,
  Group,
  Loader,
  Modal,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { IconArrowLeft, IconCopy } from '@tabler/icons-react';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingCopyCandidate,
  SchedulingCopyDepartmentPreview,
  SchedulingCopyItem,
  SchedulingCopyPreview,
  SchedulingCopyResult,
  SchedulingCopyServiceRolePreview,
  SchedulingCopySkippedEntry,
} from '../../types/scheduling';
import { formatMonthLabel, shiftMonth } from '../../utils/schedulingFormat';

interface ScaleCopySheetProps {
  opened: boolean;
  onClose: () => void;
  activityId: number;
  /** Data ISO (AAAA-MM-DD) do destino; define o mês inicial das origens. */
  activityDate: string;
  /** Na página do departamento copia somente esse departamento. */
  departmentId?: number | null;
  /** Título pelo caminho de entrada: atalho "Repetir" ou "Copiar de outra". */
  mode?: 'repeat' | 'copy';
  /** Origem já escolhida (atalho "Usar esta escala em outra atividade"). */
  initialSourceId?: number | null;
  onCopied: (result: SchedulingCopyResult) => void;
}

type SheetView = 'preview' | 'candidates';

type SkipBucket =
  | 'person_inactive'
  | 'person_conflict'
  | 'function_missing'
  | 'group'
  | 'service_role'
  | 'already_present';

function dayMonth(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}`;
}

function sourceLabel(source: { date: string; title: string }): string {
  return `${dayMonth(source.date)} · ${source.title}`;
}

function itemKey(
  departmentId: number,
  item: SchedulingCopyItem,
): string {
  if (item.kind === 'team') return `team:${item.team}`;
  if (item.kind === 'unassigned') return `unassigned:${departmentId}`;
  return `department_assignment:${departmentId}`;
}

function isRoleSelectable(
  role: SchedulingCopyServiceRolePreview,
  includePeople: boolean,
): boolean {
  return role.available !== false
    && !role.already_present
    && (includePeople || !role.people_only);
}

function initialSelection(
  preview: SchedulingCopyPreview,
  departmentId: number | null,
  includePeople: boolean,
): { keys: Set<string>; roles: Set<string> } {
  const keys = new Set<string>();
  preview.departments
    .filter((department) => (
      departmentId == null || department.id === departmentId
    ))
    .forEach((department) => {
      department.items.forEach((item) => {
        if (!item.already_present) {
          keys.add(itemKey(department.id, item));
        }
      });
    });
  const roles = new Set<string>();
  if (departmentId == null) {
    preview.service_roles.forEach((role) => {
      if (isRoleSelectable(role, includePeople)) roles.add(role.name);
    });
  }
  return { keys, roles };
}

function skipBucket(type: SchedulingCopySkippedEntry['type']): SkipBucket {
  if (type === 'person_inactive') return 'person_inactive';
  if (type === 'person_conflict') return 'person_conflict';
  if (type === 'function_missing') return 'function_missing';
  if (type === 'group_inactive' || type === 'department_inactive') {
    return 'group';
  }
  if (
    type === 'service_role_people_only'
    || type === 'service_role_unavailable'
  ) {
    return 'service_role';
  }
  return 'already_present';
}

type SchedulingCopyTranslations = ReturnType<
typeof useLanguage
>['t']['scheduling'];

function skipDetail(
  entry: SchedulingCopySkippedEntry,
  t: SchedulingCopyTranslations,
): string {
  switch (entry.reason_code) {
    case 'inactive':
      return t.copySkipDetailInactive;
    case 'removed':
      return t.copySkipDetailRemoved;
    case 'already_in_target':
      return t.copySkipDetailAlreadyInTarget;
    case 'time_conflict':
      return t.copySkipDetailTimeConflict;
    case 'group_inactive':
      return t.copySkipDetailGroupInactive;
    case 'group_removed':
      return t.copySkipDetailGroupRemoved;
    case 'department_inactive':
      return t.copySkipDetailDepartmentInactive;
    case 'people_only':
      return t.copySkipDetailPeopleOnly;
    case 'service_role_unavailable':
      return t.copySkipDetailServiceRoleUnavailable;
    case 'already_present':
      return t.copySkipDetailAlreadyPresent;
    default:
      return entry.detail;
  }
}

function buildSkipLines(
  entries: SchedulingCopySkippedEntry[],
  t: SchedulingCopyTranslations,
): string[] {
  const buckets = new Map<SkipBucket, SchedulingCopySkippedEntry[]>();
  entries.forEach((entry) => {
    const bucket = skipBucket(entry.type);
    const list = buckets.get(bucket) ?? [];
    list.push(entry);
    buckets.set(bucket, list);
  });
  const order: SkipBucket[] = [
    'person_inactive',
    'person_conflict',
    'function_missing',
    'group',
    'service_role',
    'already_present',
  ];
  const lines: string[] = [];
  order.forEach((bucket) => {
    const list = buckets.get(bucket);
    if (!list || list.length === 0) return;
    const count = list.length;
    const one = count === 1;
    if (bucket === 'person_inactive' || bucket === 'person_conflict') {
      const names = list
        .map((entry) => `${entry.name} (${skipDetail(entry, t)})`)
        .join(', ');
      lines.push(
        (one
          ? t.copySkippedPersonOne
          : t.copySkippedPersonOther
        ).replace('{count}', String(count)).replace('{names}', names),
      );
      return;
    }
    if (bucket === 'function_missing') {
      const names = list
        .map((entry) => `“${entry.name}”`)
        .join(', ');
      lines.push(
        (one
          ? t.copySkippedFunctionOne
          : t.copySkippedFunctionOther
        ).replace('{count}', String(count)).replace('{names}', names),
      );
      return;
    }
    if (bucket === 'group') {
      const names = list
        .map((entry) => `“${entry.name}” (${skipDetail(entry, t)})`)
        .join(', ');
      lines.push(
        (one
          ? t.copySkippedGroupOne
          : t.copySkippedGroupOther
        ).replace('{count}', String(count)).replace('{names}', names),
      );
      return;
    }
    if (bucket === 'service_role') {
      const names = list
        .map((entry) => `“${entry.name}” (${skipDetail(entry, t)})`)
        .join(', ');
      lines.push(
        (one
          ? t.copySkippedServiceRoleOne
          : t.copySkippedServiceRoleOther
        ).replace('{count}', String(count)).replace('{names}', names),
      );
      return;
    }
    const names = list
      .map((entry) => `“${entry.name}” (${skipDetail(entry, t)})`)
      .join(', ');
    lines.push(
      (one
        ? t.copySkippedPresentOne
        : t.copySkippedPresentOther
      ).replace('{count}', String(count)).replace('{names}', names),
    );
  });
  return lines;
}

export default function ScaleCopySheet({
  opened,
  onClose,
  activityId,
  activityDate,
  departmentId,
  mode = 'repeat',
  initialSourceId = null,
  onCopied,
}: ScaleCopySheetProps) {
  const { t } = useLanguage();
  const titleRef = useRef<HTMLSpanElement | null>(null);
  const [view, setView] = useState<SheetView>('preview');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [preview, setPreview] = useState<SchedulingCopyPreview | null>(null);
  const [sourceId, setSourceId] = useState<number | null>(null);
  const [includePeople, setIncludePeople] = useState(true);
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [selectedRoles, setSelectedRoles] = useState<Set<string>>(new Set());
  const [copying, setCopying] = useState(false);
  const [copyError, setCopyError] = useState('');
  const [candidates, setCandidates] = useState<SchedulingCopyCandidate[]>([]);
  const [candidatesLoading, setCandidatesLoading] = useState(false);
  const [listMonth, setListMonth] = useState(activityDate.slice(0, 7));
  const [showAllMonths, setShowAllMonths] = useState(false);
  const [candidateSearch, setCandidateSearch] = useState('');

  const loadPreview = (
    source: 'latest' | number,
    people: boolean,
  ) => {
    setLoading(true);
    setLoadError(false);
    setCopyError('');
    schedulingApi
      .copyPreview(activityId, source, true)
      .then((data) => {
        setPreview(data);
        setSourceId(data.source?.id ?? null);
        const selection = initialSelection(
          data, departmentId ?? null, people,
        );
        setSelectedKeys(selection.keys);
        setSelectedRoles(selection.roles);
      })
      .catch(() => {
        setPreview(null);
        setSourceId(null);
        setLoadError(true);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    if (!opened) return;
    setView('preview');
    setIncludePeople(true);
    setPreview(null);
    setSourceId(null);
    setSelectedKeys(new Set());
    setSelectedRoles(new Set());
    setCopyError('');
    setLoadError(false);
    setCandidates([]);
    setListMonth(activityDate.slice(0, 7));
    setShowAllMonths(false);
    setCandidateSearch('');
    loadPreview(initialSourceId ?? 'latest', true);
    // Recarrega somente ao abrir ou trocar de destino.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, activityId, activityDate, initialSourceId]);

  useEffect(() => {
    if (!opened || view !== 'candidates') return undefined;
    let active = true;
    setCandidatesLoading(true);
    schedulingApi
      .copyCandidates(activityId, showAllMonths ? undefined : listMonth)
      .then((data) => {
        if (active) setCandidates(data.results ?? []);
      })
      .catch(() => {
        if (active) setCandidates([]);
      })
      .finally(() => {
        if (active) setCandidatesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [opened, view, activityId, listMonth, showAllMonths]);

  useEffect(() => {
    if (!opened || loading || view !== 'preview') return undefined;
    // Depois que o foco inicial do modal é aplicado, o título recebe o foco.
    const timer = window.setTimeout(() => titleRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [opened, loading, view, preview]);

  const visibleDepartments = useMemo(
    () => (preview?.departments ?? []).filter(
      (department) => (
        departmentId == null || department.id === departmentId
      ),
    ),
    [preview, departmentId],
  );
  const visibleServiceRoles = useMemo(
    () => (
      departmentId == null ? (preview?.service_roles ?? []) : []
    ),
    [preview, departmentId],
  );

  const selectableItemsOf = (department: SchedulingCopyDepartmentPreview) => (
    department.items
      .filter((item) => !item.already_present)
      .map((item) => itemKey(department.id, item))
  );

  const toggleKey = (key: string) => {
    setSelectedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleDepartment = (department: SchedulingCopyDepartmentPreview) => {
    const keys = selectableItemsOf(department);
    const allSelected = keys.length > 0
      && keys.every((key) => selectedKeys.has(key));
    setSelectedKeys((current) => {
      const next = new Set(current);
      keys.forEach((key) => {
        if (allSelected) next.delete(key);
        else next.add(key);
      });
      return next;
    });
  };

  const toggleRole = (role: SchedulingCopyServiceRolePreview) => {
    if (!isRoleSelectable(role, includePeople)) return;
    setSelectedRoles((current) => {
      const next = new Set(current);
      if (next.has(role.name)) next.delete(role.name);
      else next.add(role.name);
      return next;
    });
  };

  const toggleIncludePeople = (checked: boolean) => {
    setIncludePeople(checked);
    if (!checked) {
      setSelectedRoles((current) => new Set(
        [...current].filter((name) => {
          const role = visibleServiceRoles.find((item) => item.name === name);
          return role ? !role.people_only : false;
        }),
      ));
    }
  };

  const openCandidates = () => {
    setCopyError('');
    setListMonth(activityDate.slice(0, 7));
    setShowAllMonths(false);
    setCandidateSearch('');
    setView('candidates');
  };

  const chooseSource = (candidateId: number) => {
    setView('preview');
    loadPreview(candidateId, includePeople);
  };

  const selectedCount = selectedKeys.size + selectedRoles.size;
  const hasCopyable = Boolean(preview?.has_copyable);
  const canCopy = Boolean(sourceId)
    && !loading
    && !copying
    && hasCopyable
    && selectedCount > 0;

  const confirmCopy = () => {
    if (!sourceId || !canCopy) return;
    const selection = {
      team_ids: [] as number[],
      unassigned_department_ids: [] as number[],
      department_assignment_ids: [] as number[],
      service_role_names: [...selectedRoles],
    };
    selectedKeys.forEach((key) => {
      const [prefix, rawId] = key.split(':');
      const numericId = Number(rawId);
      if (prefix === 'team') selection.team_ids.push(numericId);
      else if (prefix === 'unassigned') {
        selection.unassigned_department_ids.push(numericId);
      } else if (prefix === 'department_assignment') {
        selection.department_assignment_ids.push(numericId);
      }
    });
    setCopying(true);
    setCopyError('');
    schedulingApi
      .copyScale(activityId, sourceId, {
        include_people: includePeople,
        selection,
      })
      .then((result) => {
        onCopied(result);
        onClose();
      })
      .catch((error) => {
        const normalized = toSchedulingApiError(error);
        setCopyError(
          normalized.code === 'scheduling.activity_already_occurred'
            ? normalized.detail
            : t.scheduling.copyGenericError,
        );
      })
      .finally(() => setCopying(false));
  };

  const displaySkipped = useMemo(() => {
    const entries = (preview?.skipped ?? []).filter((entry) => (
      (includePeople || !entry.type.startsWith('person_'))
      && (
        entry.department == null
        || departmentId == null
        || entry.department === departmentId
      )
    ));
    if (!includePeople) {
      visibleServiceRoles.forEach((role) => {
        if (
          role.people_only
          && !role.already_present
          && role.available !== false
        ) {
          entries.push({
            type: 'service_role_people_only',
            name: role.name,
            detail: '',
            reason_code: 'people_only',
          });
        }
      });
    }
    return buildSkipLines(entries, t.scheduling);
  }, [preview, includePeople, departmentId, visibleServiceRoles, t]);

  const formatVacancies = (count: number) => (
    count === 1
      ? t.scheduling.copyVacanciesOne
      : t.scheduling.copyVacanciesOther.replace('{count}', String(count))
  );
  const formatPeople = (count: number) => (
    count === 1
      ? t.scheduling.copyPeopleOne
      : t.scheduling.copyPeopleOther.replace('{count}', String(count))
  );
  const itemCounts = (item: SchedulingCopyItem) => (
    includePeople
      ? `${formatVacancies(item.positions_count)} · ${
        formatPeople(item.people_count)
      }`
      : formatVacancies(item.positions_count)
  );
  const itemName = (item: SchedulingCopyItem) => {
    if (item.kind === 'team') return item.name;
    if (item.kind === 'unassigned') {
      return t.scheduling.copyUnassignedLabel;
    }
    return t.scheduling.copyDepartmentAssignmentLabel;
  };

  const previewAvailable = Boolean(
    preview && preview.has_previous && preview.source,
  );
  const normalizedSearch = candidateSearch.trim().toLocaleLowerCase();
  const visibleCandidates = useMemo(
    () => (
      normalizedSearch
        ? candidates.filter((candidate) => (
          candidate.title.toLocaleLowerCase().includes(normalizedSearch)
        ))
        : candidates
    ),
    [candidates, normalizedSearch],
  );
  const candidatesEmptySearch = Boolean(
    normalizedSearch && candidates.length > 0
      && visibleCandidates.length === 0,
  );
  const noPrevious = Boolean(
    preview && (
      preview.code === 'no_previous_scale'
      || !preview.has_previous
      || !preview.source
    ),
  );

  const titleText = view === 'candidates'
    ? t.scheduling.chooseOtherActivityAction
    : mode === 'copy'
      ? t.scheduling.copyFromAnotherActivityAction
      : t.scheduling.repeatLastScaleAction;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size="lg"
      classNames={{
        content: 'scheduling-surface sched-modal-content',
        header: 'sched-modal-header',
        title: 'sched-modal-title',
        body: 'sched-modal-body',
        close: 'sched-modal-close',
      }}
      closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
      title={(
        <span
          ref={titleRef}
          tabIndex={-1}
          className="sched-modal-title-text"
        >
          {titleText}
        </span>
      )}
    >
      <Stack gap="md">
        {view === 'candidates' ? (
          <>
            <Group justify="space-between" wrap="wrap" gap="xs">
              <Button
                variant="subtle"
                leftSection={<IconArrowLeft size={16} aria-hidden="true" />}
                onClick={() => setView('preview')}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.copyBackToPreviewAction}
              </Button>
              <Text size="sm" fw={600} role="status">
                {showAllMonths
                  ? t.scheduling.copyAllMonthsLabel
                  : formatMonthLabel(listMonth, t.scheduling.monthNames)}
              </Text>
              <Group gap="xs">
                {!showAllMonths ? (
                  <>
                    <Button
                      variant="default"
                      onClick={() => setListMonth(shiftMonth(listMonth, -1))}
                      style={{ minHeight: 48 }}
                    >
                      {t.scheduling.calendarPreviousMonth}
                    </Button>
                    <Button
                      variant="default"
                      onClick={() => setListMonth(shiftMonth(listMonth, 1))}
                      style={{ minHeight: 48 }}
                    >
                      {t.scheduling.calendarNextMonth}
                    </Button>
                  </>
                ) : null}
                <Button
                  variant="default"
                  onClick={() => setShowAllMonths((current) => !current)}
                  style={{ minHeight: 48 }}
                >
                  {showAllMonths
                    ? t.scheduling.copyMonthOnlyAction
                    : t.scheduling.copyAllMonthsAction}
                </Button>
              </Group>
            </Group>
            <TextInput
              value={candidateSearch}
              onChange={(event) => setCandidateSearch(event.currentTarget.value)}
              placeholder={t.scheduling.copySearchPlaceholder}
              aria-label={t.scheduling.copySearchPlaceholder}
              size="md"
            />
            {candidatesLoading ? (
              <Group gap="sm" role="status">
                <Loader size="sm" />
                <Text size="sm">{t.scheduling.loading}</Text>
              </Group>
            ) : candidates.length === 0 ? (
              <Stack gap="sm">
                {showAllMonths ? (
                  <Text size="sm">
                    {t.scheduling.copyCandidatesEmptyGeneral}
                  </Text>
                ) : (
                  <>
                    <Text size="sm">
                      {t.scheduling.copyCandidatesEmptyMonth}
                    </Text>
                    <Group gap="xs" wrap="wrap">
                      <Button
                        variant="default"
                        onClick={() => setListMonth(shiftMonth(listMonth, -1))}
                        style={{ minHeight: 48 }}
                      >
                        {t.scheduling.copyPreviousMonthAction}
                      </Button>
                    </Group>
                  </>
                )}
              </Stack>
            ) : visibleCandidates.length === 0 ? (
              <Text size="sm" role="status">
                {t.scheduling.copyCandidatesEmptySearch}
              </Text>
            ) : (
              <Stack gap="xs">
                {visibleCandidates.map((candidate) => (
                  <Button
                    key={candidate.id}
                    variant="default"
                    justify="space-between"
                    onClick={() => chooseSource(candidate.id)}
                    style={{ minHeight: 48, height: 'auto', padding: 12 }}
                  >
                    <span>
                      {`${dayMonth(candidate.date)} · ${candidate.title}`}
                      {' · '}
                      {formatVacancies(candidate.positions)}
                      {' · '}
                      {formatPeople(candidate.people)}
                    </span>
                    {candidate.is_latest ? (
                      <Badge variant="light">
                        {t.scheduling.copyLatestOriginBadge}
                      </Badge>
                    ) : null}
                  </Button>
                ))}
              </Stack>
            )}
            <Group justify="flex-end">
              <Button
                variant="default"
                onClick={onClose}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.cancelAction}
              </Button>
            </Group>
          </>
        ) : loading ? (
          <Group gap="sm" role="status">
            <Loader size="sm" />
            <Text size="sm">{t.scheduling.loading}</Text>
          </Group>
        ) : loadError ? (
          <Stack gap="sm">
            <Alert color="red" role="alert">
              {t.scheduling.copyGenericError}
            </Alert>
            <Group justify="flex-end">
              <Button
                variant="default"
                onClick={onClose}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.cancelAction}
              </Button>
            </Group>
          </Stack>
        ) : noPrevious ? (
          <Stack gap="md">
            <Text size="sm">
              {departmentId != null
                ? t.scheduling.copyNoPreviousScaleDepartment
                : t.scheduling.copyNoPreviousScale}
            </Text>
            <Group justify="flex-end">
              <Button
                variant="default"
                onClick={onClose}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.cancelAction}
              </Button>
            </Group>
          </Stack>
        ) : previewAvailable && preview ? (
          <>
            <Group justify="space-between" wrap="wrap" gap="xs">
              <Text size="sm" fw={600} data-testid="copy-origin-label">
                {sourceLabel(preview.source!)}
              </Text>
              <Button
                variant="subtle"
                onClick={openCandidates}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.chooseOtherActivityAction}
              </Button>
            </Group>
            <Text size="sm" c="dimmed">{t.scheduling.copyPreviewHelp}</Text>

            {!preview.has_copyable ? (
              <Text size="sm" data-testid="copy-everything-present">
                {t.scheduling.copyEverythingPresent.replace(
                  '{date}', dayMonth(preview.source!.date),
                )}
              </Text>
            ) : (
              <>
                <Stack gap="sm">
                  {visibleDepartments.map((department) => {
                    const keys = selectableItemsOf(department);
                    const selectedInDept = keys.filter(
                      (key) => selectedKeys.has(key),
                    ).length;
                    return (
                      <div
                        key={department.id}
                        data-testid={`copy-department-${department.id}`}
                      >
                        <Checkbox
                          checked={keys.length > 0
                            && selectedInDept === keys.length}
                          indeterminate={
                            selectedInDept > 0
                            && selectedInDept < keys.length
                          }
                          disabled={keys.length === 0}
                          onChange={() => toggleDepartment(department)}
                          label={department.name}
                          style={{ minHeight: 48 }}
                          styles={{
                            label: {
                              minHeight: 48,
                              display: 'flex',
                              alignItems: 'center',
                            },
                          }}
                        />
                        <Stack gap={0} pl="lg">
                          {department.items.map((item) => {
                            const key = itemKey(department.id, item);
                            return (
                              <Checkbox
                                key={key}
                                checked={
                                  !item.already_present
                                  && selectedKeys.has(key)
                                }
                                disabled={item.already_present}
                                onChange={() => toggleKey(key)}
                                style={{ minHeight: 48 }}
                                styles={{
                                  label: {
                                    minHeight: 48,
                                    display: 'flex',
                                    alignItems: 'center',
                                  },
                                }}
                                label={(
                                  <span>
                                    {item.kind === 'team'
                                      ? item.name
                                      : itemName(item)}
                                    {' '}
                                    {itemCounts(item)}
                                    {item.already_present ? (
                                      <>
                                        {' '}
                                        <Badge variant="light" size="sm">
                                          {t.scheduling.copyAlreadyInScale}
                                        </Badge>
                                      </>
                                    ) : null}
                                  </span>
                                )}
                              />
                            );
                          })}
                        </Stack>
                      </div>
                    );
                  })}
                </Stack>

                {visibleServiceRoles.length > 0 ? (
                  <Stack gap="xs">
                    <Text size="sm" fw={600}>
                      {t.scheduling.copyServiceRolesSection}
                    </Text>
                    {visibleServiceRoles.map((role) => {
                      const selectable = isRoleSelectable(
                        role, includePeople,
                      );
                      const disabled = role.already_present || !selectable;
                      return (
                        <Checkbox
                          key={role.name}
                          checked={
                            selectable && selectedRoles.has(role.name)
                          }
                          disabled={disabled}
                          onChange={() => toggleRole(role)}
                          style={{ minHeight: 48 }}
                          styles={{
                            label: {
                              minHeight: 48,
                              display: 'flex',
                              alignItems: 'center',
                            },
                          }}
                          label={(
                            <span>
                              {role.name}
                              {role.already_present ? (
                                <>
                                  {' '}
                                  <Badge variant="light" size="sm">
                                    {t.scheduling.copyAlreadyInScale}
                                  </Badge>
                                </>
                              ) : null}
                            </span>
                          )}
                        />
                      );
                    })}
                  </Stack>
                ) : null}
              </>
            )}

            {displaySkipped.length > 0 ? (
              <Stack gap={4}>
                <Text size="sm" fw={600}>
                  {t.scheduling.copySkippedTitle}
                </Text>
                <ul
                  style={{ margin: 0, paddingLeft: 20 }}
                  data-testid="copy-skipped-list"
                >
                  {displaySkipped.map((line) => (
                    <li key={line}>
                      <Text size="sm">{line}</Text>
                    </li>
                  ))}
                </ul>
              </Stack>
            ) : null}

            <Text size="sm" c="dimmed">
              {t.scheduling.copySkippedNote}
            </Text>

            <Checkbox
              checked={!includePeople}
              onChange={(event) => toggleIncludePeople(
                !event.currentTarget.checked,
              )}
              style={{ minHeight: 48 }}
              styles={{
                label: {
                  minHeight: 48,
                  display: 'flex',
                  alignItems: 'center',
                },
              }}
              label={(
                <span>
                  <strong>{t.scheduling.copyStructureOnlyLabel}</strong>
                  <br />
                  <Text size="sm" c="dimmed" component="span">
                    {t.scheduling.copyStructureOnlyHelp}
                  </Text>
                </span>
              )}
            />

            {copyError ? (
              <Alert color="red" role="alert">
                {copyError}
              </Alert>
            ) : null}
            {preview.has_copyable && selectedCount === 0 ? (
              <Text size="sm" c="dimmed" role="status">
                {t.scheduling.copyNothingSelected}
              </Text>
            ) : null}

            <Group justify="flex-end" gap="sm" wrap="wrap">
              <Button
                variant="default"
                onClick={onClose}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.cancelAction}
              </Button>
              <Button
                onClick={confirmCopy}
                loading={copying}
                disabled={!canCopy}
                leftSection={<IconCopy size={16} aria-hidden="true" />}
                style={{ minHeight: 48 }}
              >
                {copying
                  ? t.scheduling.copyCopyingAction
                  : t.scheduling.copyScaleAction}
              </Button>
            </Group>
          </>
        ) : null}
      </Stack>
    </Modal>
  );
}
