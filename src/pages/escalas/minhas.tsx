import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import {
  Alert,
  Badge,
  Button,
  Card,
  Container,
  Group,
  Loader,
  Modal,
  Stack,
  Text,
  Textarea,
  ThemeIcon,
} from '@mantine/core';
import {
  IconBan,
  IconCalendarEvent,
  IconCheck,
  IconClock,
  IconCopy,
  IconDownload,
  IconFileTypePdf,
  IconRefresh,
  IconUserX,
} from '@tabler/icons-react';
import { toPng } from 'html-to-image';
import { jsPDF } from 'jspdf';
import AuthGuard from '../../components/AuthGuard';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SchedulingEmptyState from '../../components/scheduling/SchedulingEmptyState';
import SchedulingModuleNav from '../../components/scheduling/SchedulingModuleNav';
import { schedulingApi } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingMyScheduleExport,
  SchedulingMyScheduleItem,
  SchedulingParticipationStatus,
} from '../../types/scheduling';
import {
  formatActivityDate,
  formatSchedulingTimestamp,
} from '../../utils/schedulingFormat';
import { copyToClipboard } from '../../utils/share';

const STATUS_VISUAL: Record<
  SchedulingParticipationStatus,
  { color: string; icon: React.ReactNode }
> = {
  PENDING: {
    color: 'yellow',
    icon: <IconClock size={12} aria-hidden="true" />,
  },
  CONFIRMED: {
    color: 'green',
    icon: <IconCheck size={12} aria-hidden="true" />,
  },
  DECLINED: {
    color: 'red',
    icon: <IconBan size={12} aria-hidden="true" />,
  },
  ABSENCE_NOTICED: {
    color: 'orange',
    icon: <IconUserX size={12} aria-hidden="true" />,
  },
  SUBSTITUTED: {
    color: 'gray',
    icon: <IconCalendarEvent size={12} aria-hidden="true" />,
  },
};

function localIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function participationStatusLabel(
  item: SchedulingMyScheduleItem,
  awaitingLabel: string,
): string {
  return item.status === 'PENDING' ? awaitingLabel : item.status_label;
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

export default function MinhasEscalasPage() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const memberEntry = router.query.entry === 'member';
  const [items, setItems] = useState<SchedulingMyScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportLoading, setExportLoading] = useState(false);
  const [exportError, setExportError] = useState(false);
  const [exportData, setExportData] = useState<SchedulingMyScheduleExport | null>(
    null,
  );
  const [fileError, setFileError] = useState('');
  const [copied, setCopied] = useState(false);
  const paperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    schedulingApi
      .mySchedule()
      .then((data) => {
        if (active) setItems(data ?? []);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const sortedItems = useMemo(
    () => [...items].sort((a, b) => (
      a.date.localeCompare(b.date)
      || (a.start_time ?? '').localeCompare(b.start_time ?? '')
      || a.participation - b.participation
    )),
    [items],
  );
  const nextParticipationId = useMemo(() => {
    const today = localIsoDate(new Date());
    return sortedItems.find((item) => item.date >= today)?.participation;
  }, [sortedItems]);

  const loadExport = () => {
    setExportLoading(true);
    setExportError(false);
    setExportData(null);
    setCopied(false);
    setFileError('');
    schedulingApi
      .myScheduleExport()
      .then((data) => setExportData(data))
      .catch(() => setExportError(true))
      .finally(() => setExportLoading(false));
  };

  const openExport = () => {
    setExportOpen(true);
    loadExport();
  };

  const exportText = exportData?.text ?? '';

  const handleCopy = async () => {
    try {
      await copyToClipboard(exportText);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadText = () => {
    const blob = new Blob([exportText], {
      type: 'text/plain;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'minhas-escalas.txt';
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportPaperPng = async () => {
    if (!paperRef.current) return null;
    return toPng(paperRef.current, {
      pixelRatio: 2,
      cacheBust: true,
      backgroundColor: '#ffffff',
    });
  };

  const handleDownloadImage = async () => {
    setFileError('');
    try {
      const dataUrl = await exportPaperPng();
      if (!dataUrl) return;
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = 'minha-escala.png';
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch {
      setFileError(t.scheduling.myScheduleExportError);
    }
  };

  const handleDownloadPdf = async () => {
    setFileError('');
    try {
      const dataUrl = await exportPaperPng();
      if (!dataUrl) return;
      const node = paperRef.current;
      const imgW = node?.offsetWidth || 380;
      const imgH = node?.offsetHeight || 600;
      const pageW = 190;
      const pageH = 277;
      const ratio = Math.min(pageW / imgW, pageH / imgH);
      const width = imgW * ratio;
      const height = imgH * ratio;
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      pdf.addImage(dataUrl, 'PNG', 10, 10, width, height);
      pdf.save('minha-escala.pdf');
    } catch {
      setFileError(t.scheduling.myScheduleExportError);
    }
  };

  return (
    <AuthGuard>
      <Layout>
        <Container size="lg" py="md" className="scheduling-surface">
          <PageHeader
            hideDescriptionOnMobile
            title={t.scheduling.mySchedulesTitle}
            description={t.scheduling.mySchedulesDescription}
          />
          <SchedulingModuleNav showChurchTab={!memberEntry} />

          <Stack gap="md" mt="md">
            {loading ? (
              <Stack align="center" py="xl" gap="sm" role="status">
                <Loader size="lg" aria-hidden="true" />
                <Text size="sm" c="dimmed">
                  {t.scheduling.myScheduleLoading}
                </Text>
              </Stack>
            ) : null}

            {!loading && error ? (
              <Alert color="red" title={t.scheduling.myScheduleError}>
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

            {!loading && !error && items.length === 0 ? (
              <SchedulingEmptyState
                title={t.scheduling.myScheduleEmptyTitle}
                description={t.scheduling.myScheduleEmptyDescription}
                icon={<IconCalendarEvent size={26} aria-hidden="true" />}
              />
            ) : null}

            {!loading && !error && sortedItems.length > 0 ? (
              <Group justify="flex-end">
                <Button
                  variant="light"
                  leftSection={<IconDownload size={16} aria-hidden="true" />}
                  aria-label={t.scheduling.myScheduleExportAria}
                  onClick={openExport}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.myScheduleExportAction}
                </Button>
              </Group>
            ) : null}

            {!loading && !error && sortedItems.length > 0 ? (
              <Stack gap="sm">
                {sortedItems.map((item) => {
                  const visual = STATUS_VISUAL[item.status];
                  const when = formatActivityDate(
                    item.date,
                    item.start_time,
                    t.scheduling.weekdayShort,
                    { withYear: true },
                  );
                  return (
                    <Card
                      key={item.participation}
                      component="article"
                      withBorder
                      radius="md"
                      padding="md"
                      aria-label={item.activity_title}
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
                              size={38}
                              radius="md"
                              aria-hidden="true"
                            >
                              <IconCalendarEvent size={20} />
                            </ThemeIcon>
                            <Stack gap={2} style={{ minWidth: 0 }}>
                              <Text size="sm" fw={600}>
                                {when}
                              </Text>
                              <Text component="h3" fw={700} size="md">
                                {item.activity_title}
                              </Text>
                            </Stack>
                          </Group>
                          <Group gap={6} wrap="wrap">
                            {item.participation === nextParticipationId ? (
                              <Badge color="blue" variant="light">
                                {t.scheduling.myScheduleNextLabel}
                              </Badge>
                            ) : null}
                            <Badge
                              color={visual.color}
                              variant="light"
                              leftSection={visual.icon}
                            >
                              {participationStatusLabel(
                                item,
                                t.scheduling.awaitingLeaderRecordLabel,
                              )}
                            </Badge>
                          </Group>
                        </Group>

                        <Stack gap={4}>
                          <Text size="sm">
                            <Text span fw={600}>
                              {t.scheduling.myScheduleRoleLabel}:
                            </Text>{' '}
                            {item.department_name} · {item.function_name}
                            {item.team_name ? ` · ${item.team_name}` : ''}
                          </Text>
                          {item.location ? (
                            <Text size="sm" c="dimmed">
                              <Text span fw={600} c="dimmed">
                                {t.scheduling.myScheduleWhereLabel}:
                              </Text>{' '}
                              {item.location}
                            </Text>
                          ) : null}
                        </Stack>
                      </Stack>
                    </Card>
                  );
                })}
              </Stack>
            ) : null}
          </Stack>

          <Modal
            opened={exportOpen}
            onClose={() => setExportOpen(false)}
            title={t.scheduling.myScheduleExportTitle}
            size="lg"
            closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
            classNames={{ content: 'scheduling-surface' }}
          >
            <Stack gap="md">
              {exportLoading ? (
                <Stack align="center" py="md" gap="sm" role="status">
                  <Loader size="md" aria-hidden="true" />
                  <Text size="sm" c="dimmed">
                    {t.scheduling.myScheduleExportLoading}
                  </Text>
                </Stack>
              ) : null}

              {!exportLoading && exportError ? (
                <Alert color="red" role="alert">
                  {t.scheduling.myScheduleExportError}
                  <div style={{ marginTop: 8 }}>
                    <Button
                      variant="light"
                      leftSection={
                        <IconRefresh size={16} aria-hidden="true" />
                      }
                      onClick={loadExport}
                      style={{ minHeight: 48 }}
                    >
                      {t.scheduling.retry}
                    </Button>
                  </div>
                </Alert>
              ) : null}

              {!exportLoading && !exportError && exportData ? (
                <>
                  <Stack gap={4}>
                    <Text size="sm" fw={600}>
                      {t.scheduling.myScheduleVersionLabel.replace(
                        '{version}', String(exportData.version),
                      )}
                    </Text>
                    <Text size="sm" c="dimmed">
                      {t.scheduling.myScheduleUpdatedLabel.replace(
                        '{date}',
                        formatSchedulingTimestamp(
                          exportData.updated_at, locale,
                        ),
                      )}
                    </Text>
                    <Text size="sm" c="dimmed">
                      {t.scheduling.mySchedulePrivacyNote}
                    </Text>
                  </Stack>

                  <Textarea
                    value={exportText}
                    readOnly
                    rows={6}
                    aria-label={t.scheduling.myScheduleExportTitle}
                    styles={{ input: { minHeight: 48 } }}
                  />

                  {copied ? (
                    <Text size="sm" c="teal" role="status" aria-live="polite">
                      {t.scheduling.myScheduleCopied}
                    </Text>
                  ) : null}

                  {fileError ? (
                    <Alert color="red" role="alert">
                      {fileError}
                    </Alert>
                  ) : null}

                  <Group justify="flex-end" gap="sm" wrap="wrap">
                    <Button
                      variant="default"
                      onClick={() => setExportOpen(false)}
                      style={{ minHeight: 48 }}
                    >
                      {t.scheduling.exportClose}
                    </Button>
                    <Button
                      variant="light"
                      leftSection={<IconDownload size={16} aria-hidden="true" />}
                      onClick={handleDownloadText}
                      style={{ minHeight: 48 }}
                    >
                      {t.scheduling.myScheduleDownloadAction}
                    </Button>
                    <Button
                      variant="light"
                      leftSection={<IconDownload size={16} aria-hidden="true" />}
                      onClick={handleDownloadImage}
                      style={{ minHeight: 48 }}
                    >
                      {t.scheduling.myScheduleDownloadImage}
                    </Button>
                    <Button
                      variant="light"
                      leftSection={
                        <IconFileTypePdf size={16} aria-hidden="true" />
                      }
                      onClick={handleDownloadPdf}
                      style={{ minHeight: 48 }}
                    >
                      {t.scheduling.myScheduleDownloadPdf}
                    </Button>
                    <Button
                      leftSection={<IconCopy size={16} aria-hidden="true" />}
                      onClick={handleCopy}
                      style={{ minHeight: 48 }}
                    >
                      {t.scheduling.myScheduleCopyAction}
                    </Button>
                  </Group>

                  <div
                    ref={paperRef}
                    data-testid="my-schedule-export-paper"
                    className="sched-export-paper"
                    style={{
                      backgroundColor: '#ffffff',
                      color: '#16212E',
                      border: '1px solid #dce2df',
                      borderRadius: 14,
                      padding: 16,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 12,
                        marginBottom: 12,
                      }}
                    >
                      {exportData.logo_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={exportData.logo_url}
                          alt={exportData.church_name}
                          style={{
                            width: 44,
                            height: 44,
                            objectFit: 'contain',
                            borderRadius: 8,
                          }}
                        />
                      ) : (
                        <div
                          aria-hidden="true"
                          style={{
                            width: 44,
                            height: 44,
                            borderRadius: 10,
                            backgroundColor: '#1F4468',
                            color: '#ffffff',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                          }}
                        >
                          {initials(exportData.church_name)}
                        </div>
                      )}
                      <div style={{ minWidth: 0 }}>
                        <p style={{ margin: 0, fontWeight: 700 }}>
                          {exportData.church_name}
                        </p>
                        <p style={{ margin: 0, fontSize: 13, color: '#566270' }}>
                          {t.scheduling.mySchedulesTitle}
                          {' · '}
                          {t.scheduling.myScheduleVersionLabel.replace(
                            '{version}', String(exportData.version),
                          )}
                        </p>
                        <p style={{ margin: 0, fontSize: 12, color: '#566270' }}>
                          {t.scheduling.myScheduleUpdatedLabel.replace(
                            '{date}',
                            formatSchedulingTimestamp(
                              exportData.updated_at, locale,
                            ),
                          )}
                        </p>
                      </div>
                    </div>
                    <ul
                      style={{
                        listStyle: 'none',
                        padding: 0,
                        margin: 0,
                        display: 'grid',
                        gap: 10,
                      }}
                    >
                      {exportData.participations.map((item) => (
                        <li
                          key={item.participation}
                          style={{
                            borderTop: '1px solid #e5e7eb',
                            paddingTop: 8,
                          }}
                        >
                          <p style={{ margin: 0, fontWeight: 600 }}>
                            {formatActivityDate(
                              item.date,
                              item.start_time,
                              t.scheduling.weekdayShort,
                              { withYear: true },
                            )}
                            {' — '}
                            {item.activity_title}
                          </p>
                          <p style={{ margin: 0, fontSize: 13 }}>
                            {item.department_name} · {item.function_name}
                            {item.team_name ? ` · ${item.team_name}` : ''}
                          </p>
                          <p style={{ margin: 0, fontSize: 13, color: '#566270' }}>
                            {participationStatusLabel(
                              item,
                              t.scheduling.awaitingLeaderRecordLabel,
                            )}
                          </p>
                        </li>
                      ))}
                    </ul>
                    <p
                      style={{
                        margin: '12px 0 0',
                        fontSize: 12,
                        color: '#566270',
                        overflowWrap: 'anywhere',
                      }}
                    >
                      {exportData.official_url}
                    </p>
                  </div>
                </>
              ) : null}
            </Stack>
          </Modal>
        </Container>
      </Layout>
    </AuthGuard>
  );
}
