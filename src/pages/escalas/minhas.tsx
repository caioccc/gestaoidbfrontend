import React, { useEffect, useMemo, useState } from 'react';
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
  IconRefresh,
  IconUserX,
} from '@tabler/icons-react';
import AuthGuard from '../../components/AuthGuard';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SchedulingEmptyState from '../../components/scheduling/SchedulingEmptyState';
import SchedulingModuleNav from '../../components/scheduling/SchedulingModuleNav';
import { schedulingApi } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingMyScheduleItem,
  SchedulingParticipationStatus,
} from '../../types/scheduling';
import { formatActivityDate } from '../../utils/schedulingFormat';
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

function buildMyScheduleText(
  items: SchedulingMyScheduleItem[],
  t: ReturnType<typeof useLanguage>['t'],
): string {
  const lines: string[] = [t.scheduling.mySchedulesTitle, ''];
  items.forEach((item) => {
    const when = formatActivityDate(
      item.date,
      item.start_time,
      t.scheduling.weekdayShort,
      { withYear: true },
    );
    const status = participationStatusLabel(
      item, t.scheduling.awaitingLeaderRecordLabel,
    );
    lines.push(`${when} — ${item.activity_title}`);
    lines.push(
      `${item.department_name} · ${item.function_name}`
      + (item.team_name ? ` · ${item.team_name}` : ''),
    );
    lines.push(
      `${t.scheduling.statusLabel}: ${status}`
      + (item.source === 'LEADER' && item.status === 'CONFIRMED'
        ? ` (${t.scheduling.confirmedByLeader})`
        : ''),
    );
    if (item.location) {
      lines.push(`${t.scheduling.myScheduleWhereLabel}: ${item.location}`);
    }
    lines.push('');
  });
  return lines.join('\n').trim();
}

export default function MinhasEscalasPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const memberEntry = router.query.entry === 'member';
  const [items, setItems] = useState<SchedulingMyScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);
  const [copied, setCopied] = useState(false);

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
  const exportText = useMemo(
    () => buildMyScheduleText(sortedItems, t),
    [sortedItems, t],
  );

  const handleCopy = async () => {
    try {
      await copyToClipboard(exportText);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const handleDownload = () => {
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
            <Alert color="blue" variant="light">
              {t.scheduling.mySchedulesReadOnlyHint}
            </Alert>

            {loading ? (
              <Stack align="center" py="xl" gap="sm" role="status">
                <Loader size="lg" />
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
                  onClick={() => {
                    setCopied(false);
                    setExportOpen(true);
                  }}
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
                            {item.source === 'LEADER'
                              && item.status === 'CONFIRMED' ? (
                              <Badge color="teal" variant="light">
                                {t.scheduling.confirmedByLeader}
                              </Badge>
                            ) : null}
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
            size="md"
            closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
          >
            <Stack gap="md">
              <Text size="sm" c="dimmed">
                {t.scheduling.myScheduleExportHint}
              </Text>
              <Textarea
                value={exportText}
                readOnly
                rows={8}
                aria-label={t.scheduling.myScheduleExportTitle}
                styles={{ input: { minHeight: 48 } }}
              />
              {copied ? (
                <Text size="sm" c="teal" role="status" aria-live="polite">
                  {t.scheduling.myScheduleCopied}
                </Text>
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
                  onClick={handleDownload}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.myScheduleDownloadAction}
                </Button>
                <Button
                  leftSection={<IconCopy size={16} aria-hidden="true" />}
                  onClick={handleCopy}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.myScheduleCopyAction}
                </Button>
              </Group>
            </Stack>
          </Modal>
        </Container>
      </Layout>
    </AuthGuard>
  );
}
