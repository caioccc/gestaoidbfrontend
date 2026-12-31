import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  Alert,
  Button,
  Container,
  Loader,
  Stack,
  Text,
} from '@mantine/core';
import {
  IconRefresh,
  IconSpeakerphone,
} from '@tabler/icons-react';
import AuthGuard from '../../components/AuthGuard';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SchedulingEmptyState from '../../components/scheduling/SchedulingEmptyState';
import SchedulingModuleNav from '../../components/scheduling/SchedulingModuleNav';
import ReasonDialog from '../../components/scheduling/ReasonDialog';
import {
  schedulingApi,
  schedulingListItems,
  toSchedulingApiError,
} from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type { SchedulingAbsenceNotice } from '../../types/scheduling';
import {
  formatActivityDate,
  formatSchedulingTimestamp,
} from '../../utils/schedulingFormat';

function noticeStatusLabel(
  notice: SchedulingAbsenceNotice,
  t: ReturnType<typeof useLanguage>['t'],
): string {
  if (notice.status === 'OPEN') return t.scheduling.noticeStatusOpen;
  if (notice.status === 'ACKNOWLEDGED') {
    return t.scheduling.noticeStatusAcknowledged;
  }
  if (notice.status === 'CLOSED') return t.scheduling.noticeStatusClosed;
  return notice.status_label;
}

export default function AvisosEscalasPage() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const memberEntry = router.query.entry === 'member';
  const [notices, setNotices] = useState<SchedulingAbsenceNotice[]>([]);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [reasonTarget, setReasonTarget] = useState<{
    id: number;
    name: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setDenied(false);
    setError(false);
    schedulingApi
      .listAbsenceNotices()
      .then((data) => {
        if (active) setNotices(schedulingListItems(data) ?? []);
      })
      .catch((loadError) => {
        if (!active) return;
        if (toSchedulingApiError(loadError).status === 403) {
          setNotices([]);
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
  }, [reloadKey]);

  return (
    <AuthGuard>
      <Layout>
        <Container size="lg" py="md" className="scheduling-surface">
          <PageHeader
            hideDescriptionOnMobile
            title={t.scheduling.noticesTitle}
            description={t.scheduling.noticesDescription}
          />
          <SchedulingModuleNav showChurchTab={!memberEntry} />
          <Stack gap="md" mt="md">
            {loading ? (
              <Stack align="center" py="xl" gap="sm" role="status">
                <Loader size="lg" />
                <Text size="sm" c="dimmed">
                  {t.scheduling.loading}
                </Text>
              </Stack>
            ) : null}

            {!loading && denied ? (
              <Alert color="yellow" title={t.scheduling.noticesDeniedTitle}>
                {t.scheduling.noticesDeniedDescription}
              </Alert>
            ) : null}

            {!loading && !denied && error ? (
              <Alert color="red" title={t.scheduling.noticesLoadError}>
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

            {!loading && !denied && !error && notices.length === 0 ? (
              <SchedulingEmptyState
                title={t.scheduling.noticesEmptyTitle}
                description={t.scheduling.noticesEmptyDescription}
                icon={<IconSpeakerphone size={26} aria-hidden="true" />}
              />
            ) : null}

            {!loading && !denied && !error && notices.length > 0 ? (
              <ul className="sched-notices-list">
                {notices.map((notice) => {
                  const isGroup = notice.target_type === 'GROUP_ASSIGNMENT';
                  const targetLabel = isGroup
                    ? `${t.scheduling.groupWhole} · ${notice.target_name}`
                    : notice.target_name;
                  const contextParts = [
                    notice.department_name,
                    notice.function_name ?? '',
                    isGroup ? '' : (notice.team_name ?? ''),
                  ].filter(
                    (part, index, list) => (
                      Boolean(part)
                      && part !== notice.target_name
                      && list.indexOf(part) === index
                    ),
                  );
                  const responsible = notice.owner_name
                    || notice.requested_by_name
                    || t.scheduling.absenceReceiptUnknownUser;
                  const activityHref = `/escalas/atividade/${notice.activity}`;
                  const replaceHref = notice.position_id != null
                    ? `${activityHref}?edit=1&slot=${notice.position_id}`
                      + `&replace=${notice.target_id}`
                    : activityHref;
                  return (
                    <li key={notice.id}>
                      <article
                        className="sched-card"
                        aria-label={`${notice.activity_title} — ${targetLabel}`}
                      >
                        <div className="sched-card-head">
                          <div className="sched-ac-titles">
                            <p
                              className="sched-meta"
                              style={{ marginTop: 0 }}
                            >
                              {formatActivityDate(
                                notice.activity_date,
                                notice.activity_start_time ?? null,
                                t.scheduling.weekdayShort,
                                { withYear: true },
                              )}
                            </p>
                            <h2 className="sched-card-title">
                              {notice.activity_title}
                            </h2>
                          </div>
                          <span
                            className={`sched-pill sched-notice-status sched-notice-status--${notice.status.toLowerCase()}`}
                          >
                            {noticeStatusLabel(notice, t)}
                          </span>
                        </div>
                        <div className="sched-card-body">
                          <p className="sched-notice-target">
                            <strong>{targetLabel}</strong>
                          </p>
                          {contextParts.length > 0 ? (
                            <p className="sched-meta">
                              {contextParts.map((part, index) => (
                                <React.Fragment key={`${part}-${index}`}>
                                  {index > 0 ? (
                                    <span
                                      className="sched-meta-sep"
                                      aria-hidden="true"
                                    >
                                      ·
                                    </span>
                                  ) : null}
                                  <span>{part}</span>
                                </React.Fragment>
                              ))}
                            </p>
                          ) : null}
                          <p className="sched-meta">
                            {`${t.scheduling.recordedByLabel}: ${responsible}`
                              + ` · ${formatSchedulingTimestamp(
                                notice.created_at,
                                locale,
                              )}`}
                          </p>
                        </div>
                        <div className="sched-card-foot">
                          <span className="sched-card-foot-note" />
                          <div className="sched-head-actions">
                            {notice.has_reason ? (
                              <button
                                type="button"
                                className="sched-btn sched-btn--ghost sched-btn--sm"
                                aria-label={
                                  `${t.scheduling.reasonAction}: ${targetLabel}`
                                }
                                onClick={() => setReasonTarget({
                                  id: notice.id,
                                  name: targetLabel,
                                })}
                                style={{ minHeight: 48 }}
                              >
                                {t.scheduling.reasonAction}
                              </button>
                            ) : null}
                            {notice.next_step === 'CHOOSE_SUBSTITUTE' ? (
                              <Link
                                href={replaceHref}
                                className="sched-btn sched-btn--primary sched-btn--sm"
                                aria-label={
                                  `${t.scheduling.scheduleSubstituteAction}: ${notice.target_name}`
                                }
                                style={{
                                  minHeight: 48,
                                  textDecoration: 'none',
                                }}
                              >
                                {t.scheduling.scheduleSubstituteAction}
                              </Link>
                            ) : null}
                            {notice.next_step === 'REGISTER_ACKNOWLEDGMENT' ? (
                              <Link
                                href={activityHref}
                                className="sched-btn sched-btn--secondary sched-btn--sm"
                                aria-label={
                                  `${t.scheduling.noticeRegisterAcknowledgmentAction}: ${notice.target_name}`
                                }
                                style={{
                                  minHeight: 48,
                                  textDecoration: 'none',
                                }}
                              >
                                {t.scheduling.noticeRegisterAcknowledgmentAction}
                              </Link>
                            ) : null}
                            <Link
                              href={activityHref}
                              className="sched-btn sched-btn--ghost sched-btn--sm"
                              aria-label={
                                `${t.scheduling.noticeOpenActivityAction}: ${notice.activity_title}`
                              }
                              style={{
                                minHeight: 48,
                                textDecoration: 'none',
                              }}
                            >
                              {t.scheduling.noticeOpenActivityAction}
                            </Link>
                          </div>
                        </div>
                      </article>
                    </li>
                  );
                })}
              </ul>
            ) : null}
          </Stack>

          <ReasonDialog
            opened={reasonTarget !== null}
            noticeId={reasonTarget?.id ?? null}
            targetName={reasonTarget?.name}
            onClose={() => setReasonTarget(null)}
          />
        </Container>
      </Layout>
    </AuthGuard>
  );
}
