import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  Alert,
  Anchor,
  Badge,
  Button,
  Card,
  Container,
  Group,
  Loader,
  SegmentedControl,
  Select,
  Stack,
  Tabs,
  Text,
  ThemeIcon,
} from '@mantine/core';
import {
  IconArrowLeft,
  IconPlus,
  IconRefresh,
  IconStar,
} from '@tabler/icons-react';
import AuthGuard from '../../../components/AuthGuard';
import Layout from '../../../components/Layout';
import PageHeader from '../../../components/PageHeader';
import ActivityCompactRow from '../../../components/scheduling/ActivityCompactRow';
import AttentionBand from '../../../components/scheduling/AttentionBand';
import CollaboratorFormModal from '../../../components/scheduling/CollaboratorFormModal';
import CreateActivityModal from '../../../components/scheduling/CreateActivityModal';
import DepartmentActivityCard from '../../../components/scheduling/DepartmentActivityCard';
import DepartmentImportModal from '../../../components/scheduling/DepartmentImportModal';
import DepartmentPeopleSection from '../../../components/scheduling/DepartmentPeopleSection';
import DepartmentSettingsCard from '../../../components/scheduling/DepartmentSettingsCard';
import DepartmentStructureCard from '../../../components/scheduling/DepartmentStructureCard';
import PresenceConfirmationFeedback from '../../../components/scheduling/PresenceConfirmationFeedback';
import ScaleCopySheet from '../../../components/scheduling/ScaleCopySheet';
import { copyResultMessage } from '../../../components/scheduling/scaleCopyMessage';
import usePresenceConfirmation from '../../../components/scheduling/usePresenceConfirmation';
import MonthStepper from '../../../components/scheduling/MonthStepper';
import SchedulingEmptyState from '../../../components/scheduling/SchedulingEmptyState';
import SchedulingModuleNav from '../../../components/scheduling/SchedulingModuleNav';
import { schedulingApi, toSchedulingApiError } from '../../../api/scheduling';
import { useLanguage } from '../../../i18n';
import { formatActivityDate } from '../../../utils/schedulingFormat';
import type {
  SchedulingActivity,
  SchedulingCollaborator,
  SchedulingDepartment,
  SchedulingOverview,
} from '../../../types/scheduling';

type DepartmentTab = 'schedule' | 'structure' | 'people' | 'settings';
type TabValue = DepartmentTab;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function currentMonth(): string {
  const today = new Date();
  return `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
}

export default function EscalaDepartamentoPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const departmentId =
    typeof router.query.id === 'string' ? Number(router.query.id) : NaN;

  const [department, setDepartment] = useState<SchedulingDepartment | null>(
    null,
  );
  const [overview, setOverview] = useState<SchedulingOverview | null>(null);
  const [month, setMonth] = useState(currentMonth());
  const [tab, setTab] = useState<DepartmentTab>('schedule');
  const [activityFilter, setActivityFilter] = useState<'all' | 'attention'>(
    'all',
  );
  const [loading, setLoading] = useState(true);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [collaboratorModalOpen, setCollaboratorModalOpen] = useState(false);
  const [editingCollaborator, setEditingCollaborator] =
    useState<SchedulingCollaborator | null>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [copyActivity, setCopyActivity] = useState<SchedulingActivity | null>(
    null,
  );
  const [copyNotice, setCopyNotice] = useState('');
  const [copiedActivityId, setCopiedActivityId] = useState<number | null>(
    null,
  );
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const returnToQuery =
    typeof router.query.returnTo === 'string'
    && router.query.returnTo.startsWith('/escalas/atividade/')
      ? router.query.returnTo
      : null;

  useEffect(() => {
    const tabQuery = router.query.tab;
    if (
      tabQuery === 'schedule'
      || tabQuery === 'structure'
      || tabQuery === 'people'
      || tabQuery === 'settings'
    ) {
      setTab(tabQuery);
    }
  }, [router.query.tab]);

  useEffect(() => {
    if (!Number.isFinite(departmentId) || departmentId <= 0) {
      setLoading(false);
      setError(true);
      return undefined;
    }
    let active = true;
    if (reloadKey === 0) setLoading(true);
    setError(false);
    setDenied(false);
    schedulingApi
      .getDepartment(departmentId)
      .then((data) => {
        if (active) setDepartment(data);
      })
      .catch((loadError) => {
        if (!active) return;
        if (toSchedulingApiError(loadError).status === 403) {
          setDenied(true);
        } else {
          setError(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [departmentId, reloadKey]);

  const overviewMonthRef = useRef<string | null>(null);

  useEffect(() => {
    if (!Number.isFinite(departmentId) || departmentId <= 0 || denied) {
      setOverviewLoading(false);
      return undefined;
    }
    let active = true;
    const viewKey = `${departmentId}:${month}`;
    const monthChanged = overviewMonthRef.current !== viewKey;
    if (monthChanged) {
      setOverviewLoading(true);
    }
    schedulingApi
      .overview({
        month,
        scope: `department:${departmentId}`,
        department: departmentId,
      })
      .then((data) => {
        if (!active) return;
        setOverview(data);
        overviewMonthRef.current = viewKey;
      })
      .catch(() => {
        if (active && monthChanged) setOverview(null);
      })
      .finally(() => {
        if (active && monthChanged) setOverviewLoading(false);
      });
    return () => {
      active = false;
    };
  }, [departmentId, month, denied, reloadKey]);

  const reload = () => setReloadKey((value) => value + 1);
  const confirmation = usePresenceConfirmation(reload);

  const teams = useMemo(() => department?.teams ?? [], [department]);
  const managedTeamIds = department?.managed_team_ids ?? [];
  const isFullManager = Boolean(department?.can_manage);
  const managedTeams = teams.filter(
    (team) => managedTeamIds.includes(team.id),
  );
  const isGroupLeader = !isFullManager && managedTeams.length > 0;
  const canManagePeople = isFullManager || isGroupLeader;

  useEffect(() => {
    if (!isGroupLeader) {
      if (selectedGroupId !== null) setSelectedGroupId(null);
      return;
    }
    if (
      !selectedGroupId
      || !managedTeamIds.includes(Number(selectedGroupId))
    ) {
      setSelectedGroupId(String(managedTeams[0].id));
    }
  }, [isGroupLeader, selectedGroupId, managedTeamIds, managedTeams]);

  const activeGroup = isGroupLeader
    ? managedTeams.find(
      (team) => String(team.id) === selectedGroupId,
    ) ?? managedTeams[0]
    : null;
  const fixedTeamId = isGroupLeader ? activeGroup?.id ?? null : null;

  const scopedStatus = (activity: SchedulingActivity) => (
    activity.departments.find((item) => item.id === departmentId)?.status
      ?? activity.status
  );
  const scopedAttention = (activity: SchedulingActivity) => (
    !activity.has_occurred
    && !activity.pending_acknowledgment?.active
    && (
      scopedStatus(activity) === 'OPEN_SLOTS'
      || scopedStatus(activity) === 'PENDING_CONFIRMATION'
    )
  );
  const scopedActivities = overview?.activities ?? [];
  const scopedAttentionCount = scopedActivities.filter(scopedAttention).length;
  const scopedSummary = useMemo(() => ({
    activities: scopedActivities.length,
    attention: scopedAttentionCount,
    ready: scopedActivities.filter(
      (activity) => scopedStatus(activity) === 'READY',
    ).length,
  }), [overview, departmentId]);
  const attentionItems = useMemo(
    () => scopedActivities
      .filter(scopedAttention)
      .map((activity) => {
        const departmentRow = activity.departments.find(
          (item) => item.id === departmentId,
        );
        const detail = departmentRow?.attention_details?.[0]
          ?? activity.attention?.[0]
          ?? '';
        return {
          label: detail ? `${activity.title} — ${detail}` : activity.title,
          href: `/escalas/atividade/${activity.id}?from=department:${departmentId}`,
          targetId: `department-activity-${activity.id}`,
        };
      }),
    [overview, departmentId],
  );
  const hasMixedAttention = scopedAttentionCount > 0
    && scopedAttentionCount < scopedActivities.length;

  const collaborators = department?.collaborators ?? [];
  const visibleActivities = scopedActivities.filter(
    (activity) => activityFilter === 'all' || scopedAttention(activity),
  );
  const activeVisibleActivities = visibleActivities.filter(
    (activity) => !activity.has_occurred,
  );
  const occurredVisibleActivities = visibleActivities.filter(
    (activity) => Boolean(activity.has_occurred),
  );
  const defaultActivityDate = (() => {
    const today = new Date();
    const todayIso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${
      pad(today.getDate())
    }`;
    return todayIso.startsWith(month) ? todayIso : `${month}-01`;
  })();

  const tabs = [
    { value: 'schedule' as const, label: t.scheduling.tabSchedule },
    { value: 'structure' as const, label: t.scheduling.tabStructure },
    { value: 'people' as const, label: t.scheduling.tabPeople },
    ...(!isGroupLeader
      ? [{ value: 'settings' as const, label: t.scheduling.tabSettings }]
      : []),
  ];

  const handleEditCollaborator = (collaborator: SchedulingCollaborator) => {
    setEditingCollaborator(collaborator);
    setCollaboratorModalOpen(true);
  };

  return (
    <AuthGuard>
      <Layout>
        <Container size="lg" py="md" className="scheduling-surface">
          <PageHeader
            hideDescriptionOnMobile
            title={department?.name ?? t.scheduling.departmentTitle}
            description={t.scheduling.departmentDescription}
            breadcrumb={(
              <Group gap={6} wrap="wrap" align="center">
                <Anchor
                  component={Link}
                  href="/escalas"
                  size="sm"
                  style={{
                    minHeight: 48,
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  {t.scheduling.breadcrumbSchedules}
                </Anchor>
                <Text size="sm" c="dimmed" aria-hidden="true">/</Text>
                <Anchor
                  component={Link}
                  href="/escalas/departamentos"
                  size="sm"
                  style={{
                    minHeight: 48,
                    display: 'inline-flex',
                    alignItems: 'center',
                  }}
                >
                  {t.scheduling.departmentsTitle}
                </Anchor>
                {department ? (
                  <>
                    <Text size="sm" c="dimmed" aria-hidden="true">/</Text>
                    <Text size="sm" c="dimmed">{department.name}</Text>
                  </>
                ) : null}
              </Group>
            )}
          />

          <SchedulingModuleNav
            departmentId={
              Number.isFinite(departmentId) ? String(departmentId) : undefined
            }
          />

          <Stack gap="md" mt="md">
            {loading ? (
              <Stack align="center" py="xl" gap="sm" role="status">
                <Loader size="lg" />
                <Text size="sm" c="dimmed">
                  {t.scheduling.departmentLoading}
                </Text>
              </Stack>
            ) : null}

            {!loading && denied ? (
              <Alert color="yellow" title={t.scheduling.departmentDeniedTitle}>
                {t.scheduling.departmentDeniedDescription}
              </Alert>
            ) : null}

            {!loading && !denied && error ? (
              <Alert color="red" title={t.scheduling.departmentLoadError}>
                <Button
                  variant="light"
                  leftSection={<IconRefresh size={16} aria-hidden="true" />}
                  onClick={reload}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.retry}
                </Button>
              </Alert>
            ) : null}

            {!loading && !denied && !error && department ? (
              <>
                {returnToQuery ? (
                  <div className="sched-context-bar">
                    <Link
                      href={returnToQuery}
                      className="sched-btn sched-btn--secondary"
                      style={{ minHeight: 48 }}
                    >
                      <IconArrowLeft size={16} aria-hidden="true" />
                      {t.scheduling.returnToActivityEditing}
                    </Link>
                  </div>
                ) : null}
                {isGroupLeader && activeGroup ? (
                  <div className="sched-context-bar">
                    <span className="sched-context-icon" aria-hidden="true">
                      <IconStar size={16} />
                    </span>
                    <p>
                      <strong>
                        {t.scheduling.groupLeaderBannerTitle.replace(
                          '{group}', activeGroup.name,
                        )}
                      </strong>{' '}
                      {t.scheduling.groupLeaderBannerDescription}
                    </p>
                    {managedTeams.length > 1 ? (
                      <Select
                        aria-label={t.scheduling.groupNameLabel}
                        data={managedTeams.map((team) => ({
                          value: String(team.id),
                          label: team.name,
                        }))}
                        value={selectedGroupId}
                        onChange={setSelectedGroupId}
                        allowDeselect={false}
                        size="md"
                        style={{ minWidth: 180 }}
                        styles={{ input: { minHeight: 48 } }}
                      />
                    ) : null}
                  </div>
                ) : null}


                <Tabs
                  value={tab}
                  onChange={(value) => setTab(
                    (value as TabValue) ?? 'schedule',
                  )}
                  keepMounted={false}
                  className="scheduling-subtabs"
                >
                  <style>{`
                    .scheduling-subtabs [role="tablist"] {
                      border-bottom: 1px solid var(--mantine-color-default-border);
                      gap: 2px;
                      flex-wrap: wrap;
                    }
                    .scheduling-subtabs [role="tab"] {
                      min-height: 48px;
                      padding: 8px 12px;
                      border-radius: 0;
                      border-bottom: 2px solid transparent;
                      color: var(--mantine-color-dimmed);
                      font-weight: 400;
                    }
                    .scheduling-subtabs [role="tab"]:hover {
                      color: var(--mantine-color-text);
                      background-color: transparent;
                    }
                    .scheduling-subtabs [role="tab"][data-active] {
                      background-color: transparent;
                      color: var(--mantine-primary-color-filled);
                      font-weight: 600;
                      border-bottom: 2px solid var(--mantine-primary-color-filled);
                    }
                    @media (max-width: 47.99em) {
                      .scheduling-subtabs [role="tablist"] {
                        flex-wrap: nowrap;
                        overflow-x: auto;
                        -webkit-overflow-scrolling: touch;
                        padding-bottom: 2px;
                        scrollbar-width: thin;
                        scroll-snap-type: x proximity;
                      }
                      .scheduling-subtabs [role="tab"] {
                        flex: 0 0 auto;
                        padding: 8px 10px;
                        scroll-snap-align: start;
                      }
                    }
                  `}</style>
                  <Tabs.List aria-label={t.scheduling.departmentTabsLabel}>
                    {tabs.map((item) => (
                      <Tabs.Tab key={item.value} value={item.value}>
                        {item.label}
                      </Tabs.Tab>
                    ))}
                  </Tabs.List>

                  <Tabs.Panel value="schedule" pt="md">
                    <Stack gap="md">
                      {copyNotice ? (
                        <div
                          className="sched-context-bar"
                          role="status"
                          data-testid="copy-context-band"
                        >
                          <p>{copyNotice}</p>
                          {copiedActivityId != null ? (
                            <Link
                              href={
                                `/escalas/atividade/${copiedActivityId}`
                                + `?from=department:${departmentId}`
                              }
                              className="sched-btn sched-btn--secondary sched-btn--sm"
                              style={{
                                minHeight: 48,
                                textDecoration: 'none',
                              }}
                            >
                              {t.scheduling.copyOpenActivityAction}
                            </Link>
                          ) : null}
                        </div>
                      ) : null}
                      {!denied && department ? (
                        <Group
                          justify="space-between"
                          align="flex-end"
                          wrap="wrap"
                          gap="sm"
                        >
                          <MonthStepper value={month} onChange={setMonth} />
                          {isFullManager ? (
                            <Button
                              leftSection={
                                <IconPlus size={18} aria-hidden="true" />
                              }
                              variant="light"
                              onClick={() => setCreateOpen(true)}
                              style={{ minHeight: 48 }}
                            >
                              {t.scheduling.newActivity}
                            </Button>
                          ) : null}
                        </Group>
                      ) : null}
                      {overviewLoading ? (
                        <Group gap="sm" role="status">
                          <Loader size="sm" />
                          <Text size="sm">{t.scheduling.loading}</Text>
                        </Group>
                      ) : overview ? (
                        <>
                          <AttentionBand
                            summary={scopedSummary}
                            attentionItems={attentionItems}
                            onShowMore={() => setActivityFilter('attention')}
                          />
                          {hasMixedAttention ? (
                            <SegmentedControl
                              value={activityFilter}
                              onChange={(value) => setActivityFilter(
                                (value as 'all' | 'attention') ?? 'all',
                              )}
                              data={[
                                {
                                  value: 'all',
                                  label: t.scheduling.filterAll,
                                },
                                {
                                  value: 'attention',
                                  label: t.scheduling.filterAttention,
                                },
                              ]}
                              fullWidth
                              size="md"
                              styles={{ root: { minHeight: 48 } }}
                              aria-label={t.scheduling.tabSchedule}
                            />
                          ) : null}
                          {overview.activities.length === 0
                            || visibleActivities.length === 0 ? (
                            <SchedulingEmptyState
                              title={t.scheduling.emptyMonthTitle}
                              description={
                                t.scheduling.noDepartmentActivities
                              }
                            />
                          ) : (
                            <Stack gap="sm">
                              {activeVisibleActivities.map((activity) => (
                                <DepartmentActivityCard
                                  key={activity.id}
                                  activity={activity}
                                  departmentId={departmentId}
                                  canManage={
                                    isFullManager || isGroupLeader
                                  }
                                  editLabel={isGroupLeader
                                    ? t.scheduling.editGroupScaleAction
                                    : undefined}
                                  onRepeatLast={() => {
                                    setCopyNotice('');
                                    setCopiedActivityId(null);
                                    setCopyActivity(activity);
                                  }}
                                  onConfirmPerson={
                                    confirmation.confirmParticipation
                                  }
                                  confirmBusyParticipation={
                                    confirmation.busyParticipation
                                  }
                                  onConfirmGroupAssignment={
                                    confirmation.confirmGroupAssignment
                                  }
                                  confirmBusyGroupAssignment={
                                    confirmation.busyGroupAssignment
                                  }
                                  onConfirmDepartmentAssignment={
                                    confirmation.confirmDepartmentAssignment
                                  }
                                  confirmBusyDepartmentAssignment={
                                    confirmation.busyDepartmentAssignment
                                  }
                                />
                              ))}
                              {occurredVisibleActivities.length > 0 ? (
                                <div className="sched-compact-list">
                                  {occurredVisibleActivities.map(
                                    (activity) => (
                                      <ActivityCompactRow
                                        key={activity.id}
                                        href={
                                          `/escalas/atividade/${activity.id}`
                                          + `?from=department:${departmentId}`
                                        }
                                        dateLabel={formatActivityDate(
                                          activity.date,
                                          activity.start_time,
                                          t.scheduling.weekdayShort,
                                        )}
                                        title={activity.title}
                                        status={scopedStatus(activity)}
                                        subline={
                                          t.scheduling.activityOccurredNote
                                        }
                                        actionLabel={
                                          activity.requires_scale
                                            ? `${t.scheduling.serviceCardOpen}: ${activity.title}`
                                            : undefined
                                        }
                                      />
                                    ),
                                  )}
                                </div>
                              ) : null}
                            </Stack>
                          )}
                        </>
                      ) : (
                        <Text size="sm" c="dimmed">
                          {t.scheduling.noDepartmentActivities}
                        </Text>
                      )}
                    </Stack>
                  </Tabs.Panel>

                  <Tabs.Panel value="structure" pt="md">
                    {canManagePeople ? (
                      <DepartmentStructureCard
                        department={department}
                        onChanged={reload}
                      />
                    ) : (
                      <Alert color="yellow">
                        {t.scheduling.departmentDeniedDescription}
                      </Alert>
                    )}
                  </Tabs.Panel>

                  <Tabs.Panel value="people" pt="md">
                    <DepartmentPeopleSection
                      department={department}
                      canManage={canManagePeople}
                      canDeletePermanently={isFullManager}
                      isGroupLeader={isGroupLeader}
                      managedTeamIds={managedTeamIds}
                      onAdd={() => {
                        setEditingCollaborator(null);
                        setCollaboratorModalOpen(true);
                      }}
                      onImport={() => setImportOpen(true)}
                      onEdit={handleEditCollaborator}
                      onChanged={reload}
                    />
                    {!canManagePeople && collaborators.length === 0 ? (
                      <Text size="sm" c="dimmed" mt="sm">
                        {t.scheduling.departmentDeniedDescription}
                      </Text>
                    ) : null}
                  </Tabs.Panel>

                  {!isGroupLeader ? (
                    <Tabs.Panel value="settings" pt="md">
                      {isFullManager ? (
                        <DepartmentSettingsCard
                          department={department}
                          onChanged={reload}
                        />
                      ) : (
                        <Alert color="yellow">
                          {t.scheduling.departmentDeniedDescription}
                        </Alert>
                      )}
                    </Tabs.Panel>
                  ) : null}
                </Tabs>
              </>
            ) : null}
          </Stack>

          {department ? (
            <>
              <CollaboratorFormModal
                opened={collaboratorModalOpen}
                onClose={() => setCollaboratorModalOpen(false)}
                department={department}
                collaborator={editingCollaborator}
                fixedTeamId={fixedTeamId}
                onSaved={() => {
                  setCollaboratorModalOpen(false);
                  setEditingCollaborator(null);
                  reload();
                }}
              />
              <DepartmentImportModal
                opened={importOpen}
                onClose={() => setImportOpen(false)}
                departmentId={department.id}
                functions={department.functions}
                teams={department.teams}
                fixedTeamId={fixedTeamId}
                onImported={reload}
              />
              {isFullManager ? (
                <CreateActivityModal
                  opened={createOpen}
                  onClose={() => setCreateOpen(false)}
                  onCreated={() => reload()}
                  defaultDate={defaultActivityDate}
                  departments={[department.id]}
                />
              ) : null}
              <ScaleCopySheet
                opened={copyActivity !== null}
                activityId={copyActivity?.id ?? 0}
                activityDate={copyActivity?.date ?? ''}
                departmentId={departmentId}
                onClose={() => setCopyActivity(null)}
                onCopied={(result) => {
                  setCopyNotice(copyResultMessage(result, {
                    draft: t.scheduling.copySuccessDraft,
                    merge: t.scheduling.copySuccessMerge,
                  }));
                  setCopiedActivityId(result.activity ?? null);
                  setCopyActivity(null);
                  reload();
                }}
              />
            </>
          ) : null}
          <PresenceConfirmationFeedback
            notice={confirmation.notice}
            undoTarget={confirmation.undoTarget}
            undoing={confirmation.undoing}
            error={confirmation.error}
            onUndo={confirmation.undo}
            onCloseNotice={confirmation.clearNotice}
            onCloseError={confirmation.clearError}
          />
        </Container>
      </Layout>
    </AuthGuard>
  );
}
