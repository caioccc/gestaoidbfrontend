import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import {
  Alert,
  Badge,
  Button,
  Card,
  Container,
  Group,
  Loader,
  Stack,
  Text,
  ThemeIcon,
} from '@mantine/core';
import {
  IconBan,
  IconCalendarEvent,
  IconCheck,
  IconClock,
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

export default function MinhasEscalasPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const memberEntry = router.query.entry === 'member';
  const [items, setItems] = useState<SchedulingMyScheduleItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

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

            {!loading && !error && items.length > 0 ? (
              <Stack gap="sm">
                {items.map((item) => {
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
                            <Badge
                              color={visual.color}
                              variant="light"
                              leftSection={visual.icon}
                            >
                              {item.status === 'PENDING'
                                ? t.scheduling.awaitingLeaderRecordLabel
                                : item.status_label}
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
        </Container>
      </Layout>
    </AuthGuard>
  );
}
