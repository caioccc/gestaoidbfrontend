import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import {
  Alert,
  Badge,
  Button,
  Container,
  Loader,
  Stack,
  Text,
} from '@mantine/core';
import { IconHistory, IconRefresh } from '@tabler/icons-react';
import AuthGuard from '../../components/AuthGuard';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SchedulingEmptyState from '../../components/scheduling/SchedulingEmptyState';
import SchedulingModuleNav from '../../components/scheduling/SchedulingModuleNav';
import {
  schedulingApi,
  schedulingListItems,
  toSchedulingApiError,
} from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type { SchedulingLegacyScale } from '../../types/scheduling';
import { formatActivityDate } from '../../utils/schedulingFormat';

function historyStatusLabel(
  status: string,
  t: ReturnType<typeof useLanguage>['t'],
): string {
  if (status === 'CONFIRMED') return t.scheduling.historyStatusConfirmed;
  if (status === 'PENDING') return t.scheduling.historyStatusPending;
  if (status === 'DECLINED') return t.scheduling.historyStatusDeclined;
  return status;
}

export default function HistoricoEscalasPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const memberEntry = router.query.entry === 'member';
  const [month, setMonth] = useState('');
  const [items, setItems] = useState<SchedulingLegacyScale[]>([]);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setDenied(false);
    setError(false);
    schedulingApi
      .listLegacy(month ? { month } : undefined)
      .then((data) => {
        if (active) setItems(schedulingListItems(data) ?? []);
      })
      .catch((loadError) => {
        if (!active) return;
        if (toSchedulingApiError(loadError).status === 403) {
          setItems([]);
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
  }, [month, reloadKey]);

  return (
    <AuthGuard>
      <Layout>
        <Container size="lg" py="md" className="scheduling-surface">
          <PageHeader
            hideDescriptionOnMobile
            title={t.scheduling.historyTitle}
            description={t.scheduling.historyDescription}
          />
          <SchedulingModuleNav showChurchTab={!memberEntry} />
          <Stack gap="md" mt="md">
            <Alert color="blue" icon={<IconHistory size={18} aria-hidden="true" />}>
              {t.scheduling.historyNotice}
            </Alert>

            <div>
              <label
                className="sched-field-label"
                htmlFor="history-month"
              >
                {t.scheduling.historyMonthLabel}
              </label>
              <input
                id="history-month"
                type="month"
                className="sched-input"
                value={month}
                aria-label={t.scheduling.historyMonthLabel}
                onChange={(event) => setMonth(event.target.value)}
                style={{ minHeight: 48, maxWidth: 220 }}
              />
            </div>

            {loading ? (
              <Stack align="center" py="xl" gap="sm" role="status">
                <Loader size="lg" aria-hidden="true" />
                <Text size="sm" c="dimmed">
                  {t.scheduling.historyLoading}
                </Text>
              </Stack>
            ) : null}

            {!loading && denied ? (
              <Alert color="yellow" title={t.scheduling.historyDeniedTitle}>
                {t.scheduling.historyDeniedDescription}
              </Alert>
            ) : null}

            {!loading && !denied && error ? (
              <Alert color="red" role="alert">
                {t.scheduling.historyError}
                <div style={{ marginTop: 8 }}>
                  <Button
                    variant="light"
                    leftSection={<IconRefresh size={16} aria-hidden="true" />}
                    onClick={() => setReloadKey((value) => value + 1)}
                    style={{ minHeight: 48 }}
                  >
                    {t.scheduling.retry}
                  </Button>
                </div>
              </Alert>
            ) : null}

            {!loading && !denied && !error && items.length === 0 ? (
              <SchedulingEmptyState
                title={t.scheduling.historyEmptyTitle}
                description={t.scheduling.historyEmptyDescription}
                icon={<IconHistory size={26} aria-hidden="true" />}
              />
            ) : null}

            {!loading && !denied && !error && items.length > 0 ? (
              <Stack gap="sm">
                {items.map((legacy) => (
                  <article
                    key={legacy.id}
                    className="sched-card"
                    aria-label={legacy.theme || t.scheduling.historyTitle}
                  >
                    <div className="sched-card-body">
                      <div className="sched-card-head">
                        <div className="sched-ac-titles">
                          <p className="sched-meta" style={{ marginTop: 0 }}>
                            {formatActivityDate(
                              legacy.date,
                              legacy.time,
                              t.scheduling.weekdayShort,
                              { withYear: true },
                            )}
                          </p>
                          <h2 className="sched-card-title">
                            {legacy.theme || t.scheduling.historyTitle}
                          </h2>
                          {legacy.created_by_name ? (
                            <p className="sched-meta">
                              {t.scheduling.historyCreatedBy.replace(
                                '{name}', legacy.created_by_name,
                              )}
                            </p>
                          ) : null}
                        </div>
                        <Badge
                          color={legacy.is_published ? 'teal' : 'gray'}
                          variant="light"
                        >
                          {legacy.is_published
                            ? t.scheduling.historyPublished
                            : t.scheduling.historyDraft}
                        </Badge>
                      </div>

                      {legacy.assignments.length > 0 ? (
                        <ul
                          style={{
                            listStyle: 'none',
                            padding: 0,
                            margin: '8px 0 0',
                            display: 'grid',
                            gap: 6,
                          }}
                        >
                          {legacy.assignments.map((assignment) => (
                            <li
                              key={assignment.id}
                              className="sched-person-row"
                            >
                              <span className="sched-person-info">
                                <span className="sched-person-name">
                                  {assignment.user_name || '—'}
                                </span>
                                <span className="sched-person-note">
                                  {[assignment.ministry_name, assignment.role_name]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </span>
                              </span>
                              <Badge variant="light" color="gray">
                                {historyStatusLabel(assignment.status, t)}
                              </Badge>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  </article>
                ))}
              </Stack>
            ) : null}
          </Stack>
        </Container>
      </Layout>
    </AuthGuard>
  );
}
