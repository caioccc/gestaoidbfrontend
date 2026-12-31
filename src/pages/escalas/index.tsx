import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import {
  Alert,
  Button,
  Container,
  Group,
  Loader,
  SegmentedControl,
  Stack,
  Text,
} from '@mantine/core';
import {
  IconCalendarEvent,
  IconDownload,
  IconList,
  IconPlus,
  IconRefresh,
} from '@tabler/icons-react';
import AuthGuard from '../../components/AuthGuard';
import Layout from '../../components/Layout';
import ActivityCompactRow from '../../components/scheduling/ActivityCompactRow';
import CreateActivityModal from '../../components/scheduling/CreateActivityModal';
import ExportSheet from '../../components/scheduling/ExportSheet';
import MonthStepper from '../../components/scheduling/MonthStepper';
import PresenceConfirmationFeedback from '../../components/scheduling/PresenceConfirmationFeedback';
import SchedulingEmptyState from '../../components/scheduling/SchedulingEmptyState';
import SchedulingModuleNav from '../../components/scheduling/SchedulingModuleNav';
import SchedulingMonthCalendar from '../../components/scheduling/SchedulingMonthCalendar';
import ServiceCard from '../../components/scheduling/ServiceCard';
import usePresenceConfirmation from '../../components/scheduling/usePresenceConfirmation';
import SummaryStrip from '../../components/scheduling/SummaryStrip';
import { resolveActivityStatus } from '../../components/scheduling/statusVisuals';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingCreatedActivity,
  SchedulingDuplicateWarning,
  SchedulingOverview,
} from '../../types/scheduling';
import {
  formatActivityDate,
  formatMonthLabel,
  formatSchedulingTimestamp,
} from '../../utils/schedulingFormat';

type CalendarView = 'list' | 'calendar';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function currentMonth(): string {
  const today = new Date();
  return `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
}

export default function EscalasPage() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const queryMonth =
    typeof router.query.month === 'string'
    && /^\d{4}-\d{2}$/.test(router.query.month)
      ? router.query.month
      : null;

  const [month, setMonth] = useState(queryMonth ?? currentMonth());
  const [view, setView] = useState<CalendarView>('list');
  const [activityFilter, setActivityFilter] = useState<'all' | 'attention'>(
    'all',
  );
  const [overview, setOverview] = useState<SchedulingOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [redirecting, setRedirecting] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [duplicateWarning, setDuplicateWarning] =
    useState<SchedulingDuplicateWarning | null>(null);
  const reload = useCallback(
    () => setReloadKey((value) => value + 1),
    [],
  );
  const confirmation = usePresenceConfirmation(reload);

  const loadedMonthRef = useRef<string | null>(null);

  useEffect(() => {
    let active = true;
    const monthChanged = loadedMonthRef.current !== month;
    if (monthChanged) {
      setLoading(true);
      setError(false);
      setOverview(null);
    }
    setRedirecting(false);
    schedulingApi
      .overview({ month })
      .then((data) => {
        if (!active) return;
        setOverview(data);
        loadedMonthRef.current = month;
      })
      .catch((loadError) => {
        if (!active) return;
        if (toSchedulingApiError(loadError).status === 403) {
          // Quem não enxerga a visão da igreja entra direto na própria
          // escala; a autorização continua sendo decidida no backend.
          setRedirecting(true);
          router.replace('/escalas/minhas?entry=member');
        } else if (monthChanged) {
          setError(true);
        }
      })
      .finally(() => {
        if (active && monthChanged) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [month, reloadKey]);

  const departmentScope = overview?.scope.type === 'department';
  const monthLabel = formatMonthLabel(month, t.scheduling.monthNames);
  const subtitle = departmentScope
    ? t.scheduling.overviewDescription
    : t.scheduling.agendaSubtitle.replace(
      '{month}', monthLabel.toLowerCase(),
    );

  const isAttentionStatus = (
    activity: SchedulingOverview['activities'][number],
  ) => (
    !activity.has_occurred
    && !activity.pending_acknowledgment?.active
    && (
      activity.status === 'OPEN_SLOTS'
      || activity.status === 'PENDING_CONFIRMATION'
    )
  );
  const isAcknowledgedPending = (
    activity: SchedulingOverview['activities'][number],
  ) => (
    !activity.has_occurred
    && Boolean(activity.pending_acknowledgment?.active)
    && activity.requires_scale
  );
  const attentionActivities = useMemo(
    () => (overview?.activities ?? []).filter(isAttentionStatus),
    [overview],
  );
  const acknowledgedActivities = useMemo(
    () => (overview?.activities ?? []).filter(
      (activity) => (
        !activity.has_occurred
        && Boolean(activity.pending_acknowledgment?.active)
      ),
    ),
    [overview],
  );
  const attentionItems = useMemo(
    () => attentionActivities.map((activity) => ({
      label: activity.attention?.[0]
        ? `${activity.title} — ${activity.attention[0]}`
        : activity.title,
      href: `/escalas/atividade/${activity.id}`,
      targetId: `service-card-${activity.id}`,
    })),
    [attentionActivities],
  );
  const orderedActivities = useMemo(() => {
    const activities = overview?.activities ?? [];
    return [
      ...activities.filter(isAttentionStatus),
      ...activities.filter((activity) => !isAttentionStatus(activity)),
    ];
  }, [overview]);
  const visibleActivities = activityFilter === 'attention'
    ? orderedActivities.filter(isAttentionStatus)
    : orderedActivities;
  // Na lista compacta (atividades prontas, sem escala ou já realizadas),
  // mostrar as mais recentes primeiro; pendências continuam no topo.
  const compactListActivities = useMemo(
    () => visibleActivities
      .filter((activity) => (
        !isAttentionStatus(activity)
        && !isAcknowledgedPending(activity)
      ))
      .slice()
      .reverse(),
    [visibleActivities],
  );
  const attentionCount = attentionActivities.length;
  const attentionTitle = attentionCount > 0
    ? `${attentionCount} ${
      attentionCount === 1
        ? t.scheduling.attentionOne
        : t.scheduling.attentionMany
    }`
    : t.scheduling.attentionNothing;
  const acknowledgedCount = acknowledgedActivities.length;
  const acknowledgedTitle = acknowledgedCount > 0
    ? `${acknowledgedCount} ${
      acknowledgedCount === 1
        ? t.scheduling.attentionAcknowledgedOne
        : t.scheduling.attentionAcknowledgedMany
    }`
    : '';
  const firstAttention = attentionActivities[0];
  const firstAcknowledged = acknowledgedActivities[0];
  const firstAttentionLabel = attentionItems[0]?.label ?? '';
  const summaryItems = attentionCount > 0
    ? attentionItems.slice(0, 5)
    : [];
  const remainingAttention = Math.max(
    attentionItems.length - summaryItems.length,
    0,
  );
  const summaryMoreLabel = remainingAttention > 0
    ? (
      remainingAttention === 1
        ? t.scheduling.attentionMoreOne
        : t.scheduling.attentionMoreMany
    ).replace('{count}', String(remainingAttention))
    : undefined;

  const defaultActivityDate = useMemo(() => {
    const today = new Date();
    const todayIso = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
    if (todayIso.startsWith(month)) return todayIso;
    const first = overview?.activities.find((activity) =>
      activity.date.startsWith(month),
    );
    return first?.date ?? `${month}-01`;
  }, [overview, month]);

  const handleCreated = (activity: SchedulingCreatedActivity) => {
    setDuplicateWarning(activity.duplicate_warning ?? null);
    setReloadKey((value) => value + 1);
  };

  return (
    <AuthGuard>
      <Layout>
        <Container size="lg" py="md" className="scheduling-surface">
          <div className="sched-page-head">
            <div>
              <h1 className="sched-page-title">{t.scheduling.churchAgenda}</h1>
              <p className="sched-page-sub">{subtitle}</p>
            </div>
            {!redirecting ? (
              <div className="sched-head-actions">
                <MonthStepper value={month} onChange={setMonth} />
                {!departmentScope ? (
                  <Button
                    leftSection={<IconPlus size={18} aria-hidden="true" />}
                    variant="default"
                    style={{ minHeight: 48 }}
                    onClick={() => setCreateOpen(true)}
                  >
                    {t.scheduling.newActivity}
                  </Button>
                ) : null}
                <Button
                  leftSection={<IconDownload size={18} aria-hidden="true" />}
                  variant="default"
                  style={{ minHeight: 48 }}
                  onClick={() => setExportOpen(true)}
                >
                  {t.scheduling.export}
                </Button>
              </div>
            ) : null}
          </div>

          <SchedulingModuleNav />

          <Stack gap="md" mt="md">
            {loading ? (
              <Stack align="center" py="xl" gap="sm" role="status">
                <Loader size="lg" />
                <Text size="sm" c="dimmed">
                  {t.scheduling.loading}
                </Text>
              </Stack>
            ) : null}

            {redirecting ? (
              <Stack align="center" py="xl" gap="sm" role="status">
                <Loader size="lg" />
                <Text size="sm" c="dimmed">
                  {t.scheduling.loading}
                </Text>
              </Stack>
            ) : null}

            {!redirecting && !loading && error ? (
              <Alert color="red" title={t.scheduling.loadError}>
                <Button
                  variant="light"
                  leftSection={<IconRefresh size={16} aria-hidden="true" />}
                  onClick={() => setReloadKey((value) => value + 1)}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.retry}
                </Button>
              </Alert>
            ) : null}

            {!redirecting && !loading && !error && overview ? (
              <>
                <SummaryStrip
                  variant={
                    attentionCount > 0
                      ? 'warn'
                      : acknowledgedCount > 0
                        ? 'info'
                        : 'good'
                  }
                  compact={attentionCount === 0}
                  ariaLabel={
                    attentionCount > 0 ? attentionTitle : acknowledgedTitle
                  }
                  message={attentionCount > 0 ? (
                    <>
                      <strong>{attentionTitle}</strong>
                      {firstAttentionLabel ? `. ${firstAttentionLabel}` : ''}
                    </>
                  ) : acknowledgedCount > 0 ? (
                    <strong>{acknowledgedTitle}</strong>
                  ) : (
                    <>
                      <span>{t.scheduling.attentionNothing}</span>{' '}
                      <span>{t.scheduling.attentionNothingDetail}</span>
                    </>
                  )}
                  link={attentionCount > 0 && firstAttention ? {
                    label: t.scheduling.serviceCardOpen,
                    href: `/escalas/atividade/${firstAttention.id}`,
                  } : attentionCount === 0 && firstAcknowledged ? {
                    label: t.scheduling.serviceCardOpen,
                    href: `/escalas/atividade/${firstAcknowledged.id}`,
                  } : null}
                  items={summaryItems}
                  itemsLabel={t.scheduling.attentionListLabel}
                  moreLabel={summaryMoreLabel}
                  onShowMore={() => setActivityFilter('attention')}
                />

                {duplicateWarning ? (
                  <Alert
                    color="yellow"
                    title={t.scheduling.duplicateWarningTitle}
                    withCloseButton
                    onClose={() => setDuplicateWarning(null)}
                  >
                    {duplicateWarning.detail
                      || t.scheduling.duplicateWarningFallback}
                  </Alert>
                ) : null}

                <div className="sched-filter-bar">
                  <div>
                    <SegmentedControl
                      value={activityFilter}
                      onChange={(value) => setActivityFilter(
                        (value as 'all' | 'attention') ?? 'all',
                      )}
                      data={[
                        {
                          label: (
                            <Group gap={6} wrap="nowrap">
                              <span>{t.scheduling.filterAll}</span>
                              <span className="sched-seg-count">
                                {overview.activities.length}
                              </span>
                            </Group>
                          ),
                          value: 'all',
                        },
                        {
                          label: (
                            <Group gap={6} wrap="nowrap">
                              <span>{t.scheduling.filterAttention}</span>
                              <span className="sched-seg-count">
                                {attentionActivities.length}
                              </span>
                            </Group>
                          ),
                          value: 'attention',
                        },
                      ]}
                      size="sm"
                      styles={{ root: { minHeight: 48 } }}
                      aria-label={t.scheduling.activityFilterLabel}
                    />
                  </div>
                  <SegmentedControl
                    value={view}
                    onChange={(value) => setView(value as CalendarView)}
                    data={[
                      {
                        label: (
                          <Group gap={4} wrap="nowrap" align="center">
                            <IconList size={14} aria-hidden="true" />
                            <span>{t.scheduling.viewList}</span>
                          </Group>
                        ),
                        value: 'list',
                      },
                      {
                        label: (
                          <Group gap={4} wrap="nowrap" align="center">
                            <IconCalendarEvent size={14} aria-hidden="true" />
                            <span>{t.scheduling.viewCalendar}</span>
                          </Group>
                        ),
                        value: 'calendar',
                      },
                    ]}
                    size="sm"
                    styles={{ root: { minHeight: 48 } }}
                    aria-label={t.scheduling.overviewTitle}
                  />
                </div>

                {view === 'calendar' ? (
                  <SchedulingMonthCalendar
                    month={month}
                    activities={overview.activities}
                    onMonthChange={setMonth}
                  />
                ) : overview.activities.length === 0 ? (
                  <SchedulingEmptyState
                    title={t.scheduling.emptyMonthTitle}
                    description={t.scheduling.emptyMonthDescription}
                  />
                ) : visibleActivities.length === 0 ? (
                  <SchedulingEmptyState
                    title={t.scheduling.attentionNothing}
                    description={t.scheduling.attentionNothingDetail}
                  />
                ) : (
                  <Stack gap="md">
                    {visibleActivities
                      .filter(isAttentionStatus)
                      .map((activity, index) => (
                        <ServiceCard
                          key={activity.id}
                          activity={activity}
                          defaultExpanded={index === 0}
                          onConfirmPerson={confirmation.confirmParticipation}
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
                          onPendingAcknowledgmentUpdated={reload}
                        />
                      ))}
                    {visibleActivities
                      .filter(isAcknowledgedPending)
                      .map((activity) => (
                        <ServiceCard
                          key={activity.id}
                          activity={activity}
                          defaultExpanded={false}
                          onConfirmPerson={confirmation.confirmParticipation}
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
                          onPendingAcknowledgmentUpdated={reload}
                        />
                      ))}
                    {compactListActivities.length > 0 ? (
                      <div className="sched-compact-list">
                        {compactListActivities
                          .map((activity) => (
                            <ActivityCompactRow
                              key={activity.id}
                              activity={activity}
                              href={`/escalas/atividade/${activity.id}`}
                              dateLabel={formatActivityDate(
                                activity.date,
                                activity.start_time,
                                t.scheduling.weekdayShort,
                              )}
                              title={activity.title}
                              status={resolveActivityStatus(activity)}
                              subline={
                                !activity.has_occurred
                                && activity.pending_acknowledgment?.active ? (
                                  <>
                                    <span>
                                      {t.scheduling.pendingAckStateLabel}
                                    </span>
                                    <span
                                      className="sched-meta-sep"
                                      aria-hidden="true"
                                    >
                                      ·
                                    </span>
                                    <span>
                                      {`${
                                        activity.pending_acknowledgment
                                          .acknowledged_by_name?.trim()
                                        || t.scheduling
                                          .absenceReceiptUnknownUser
                                      } · ${formatSchedulingTimestamp(
                                        activity.pending_acknowledgment
                                          .acknowledged_at,
                                        locale,
                                      )}`}
                                    </span>
                                  </>
                                ) : activity.has_occurred
                                  ? t.scheduling.activityOccurredNote
                                  : undefined
                              }
                              actionLabel={
                                activity.requires_scale
                                  ? `${t.scheduling.serviceCardOpen}: ${activity.title}`
                                  : undefined
                              }
                            />
                          ))}
                      </div>
                    ) : null}
                  </Stack>
                )}
              </>
            ) : null}
          </Stack>

          <ExportSheet
            opened={exportOpen}
            onClose={() => setExportOpen(false)}
            month={month}
            currentVersion={overview?.version}
            currentUpdatedAt={overview?.updated_at}
            scope={
              overview?.scope.type === 'department'
              && overview.scope.department
                ? `department:${overview.scope.department}`
                : 'church'
            }
            department={
              overview?.scope.type === 'department'
                ? overview.scope.department ?? undefined
                : undefined
            }
          />

          <CreateActivityModal
            opened={createOpen}
            onClose={() => setCreateOpen(false)}
            onCreated={handleCreated}
            defaultDate={defaultActivityDate}
          />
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
