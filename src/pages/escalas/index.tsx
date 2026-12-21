import React, { useEffect, useMemo, useState } from 'react';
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
import PageHeader from '../../components/PageHeader';
import AttentionBand from '../../components/scheduling/AttentionBand';
import CreateActivityModal from '../../components/scheduling/CreateActivityModal';
import ExportSheet from '../../components/scheduling/ExportSheet';
import MonthPicker from '../../components/scheduling/MonthPicker';
import SchedulingEmptyState from '../../components/scheduling/SchedulingEmptyState';
import SchedulingModuleNav from '../../components/scheduling/SchedulingModuleNav';
import SchedulingMonthCalendar from '../../components/scheduling/SchedulingMonthCalendar';
import ServiceCard from '../../components/scheduling/ServiceCard';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingCreatedActivity,
  SchedulingDuplicateWarning,
  SchedulingOverview,
} from '../../types/scheduling';

type CalendarView = 'list' | 'calendar';

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function currentMonth(): string {
  const today = new Date();
  return `${today.getFullYear()}-${pad(today.getMonth() + 1)}`;
}

export default function EscalasPage() {
  const { t } = useLanguage();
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

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    setRedirecting(false);
    setOverview(null);
    schedulingApi
      .overview({ month })
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch((loadError) => {
        if (!active) return;
        if (toSchedulingApiError(loadError).status === 403) {
          // Quem não enxerga a visão da igreja entra direto na própria
          // escala; a autorização continua sendo decidida no backend.
          setRedirecting(true);
          router.replace('/escalas/minhas?entry=member');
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
  }, [month, reloadKey]);

  const departmentScope = overview?.scope.type === 'department';
  const scopeTitle = departmentScope && overview?.scope.department_name
    ? `${t.scheduling.exportDepartmentScope} · ${
        overview.scope.department_name
      }`
    : t.scheduling.overviewTitle;

  const isAttentionStatus = (activity: SchedulingOverview['activities'][number]) => (
    activity.status === 'OPEN_SLOTS'
    || activity.status === 'PENDING_CONFIRMATION'
  );
  const attentionActivities = useMemo(
    () => (overview?.activities ?? []).filter(isAttentionStatus),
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
  const sortedActivities = useMemo(() => {
    const activities = overview?.activities ?? [];
    return [
      ...activities.filter(isAttentionStatus),
      ...activities.filter((activity) => !isAttentionStatus(activity)),
    ];
  }, [overview]);
  const hasMixedAttention = attentionActivities.length > 0
    && attentionActivities.length < (overview?.activities.length ?? 0);
  const visibleActivities = activityFilter === 'attention'
    ? sortedActivities.filter(isAttentionStatus)
    : sortedActivities;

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
          <PageHeader
            hideDescriptionOnMobile
            title={scopeTitle}
            description={t.scheduling.overviewDescription}
          >
            {!redirecting ? (
              <Group gap="sm" align="flex-end" wrap="wrap">
                <MonthPicker value={month} onChange={setMonth} />
                {!departmentScope ? (
                  <Button
                    leftSection={<IconPlus size={18} aria-hidden="true" />}
                    variant="light"
                    style={{ minHeight: 48 }}
                    onClick={() => setCreateOpen(true)}
                  >
                    {t.scheduling.newActivity}
                  </Button>
                ) : null}
                <Button
                  leftSection={<IconDownload size={18} aria-hidden="true" />}
                  style={{ minHeight: 48 }}
                  onClick={() => setExportOpen(true)}
                >
                  {t.scheduling.export}
                </Button>
              </Group>
            ) : null}
          </PageHeader>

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
                <AttentionBand
                  summary={overview.summary}
                  attentionItems={attentionItems}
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

                <Group
                  justify="space-between"
                  align="center"
                  wrap="wrap"
                  gap="sm"
                >
                  <div>
                    {hasMixedAttention ? (
                      <SegmentedControl
                        value={activityFilter}
                        onChange={(value) => setActivityFilter(
                          (value as 'all' | 'attention') ?? 'all',
                        )}
                        data={[
                          { label: t.scheduling.filterAll, value: 'all' },
                          {
                            label: t.scheduling.filterAttention,
                            value: 'attention',
                          },
                        ]}
                        size="sm"
                        styles={{ root: { minHeight: 48 } }}
                        aria-label={t.scheduling.activityFilterLabel}
                      />
                    ) : null}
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
                </Group>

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
                ) : (
                  <Stack gap="sm">
                    {visibleActivities.map((activity) => (
                      <ServiceCard
                        key={activity.id}
                        activity={activity}
                      />
                    ))}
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
            allowServiceRoles
          />
        </Container>
      </Layout>
    </AuthGuard>
  );
}
