import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Divider,
  Group,
  Indicator,
  Popover,
  ScrollArea,
  Stack,
  Text,
  Tooltip,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconBell,
  IconBellOff,
  IconCake,
  IconCalendarEvent,
  IconCalendarTime,
  IconIdBadge,
  IconPackage,
  IconUserQuestion,
  IconArrowRight,
} from '@tabler/icons-react';
import EmptyState from './EmptyState';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../i18n';
import { useFeedback } from '../hooks/useFeedback';
import { accountsApi } from '../api/accounts';
import { schedulesApi } from '../api/schedules';
import type { AppAlert, ScheduleNotification } from '../types';

const POLL_INTERVAL_MS = 60_000;

function alertKey(alert: AppAlert, churchId: number): string {
  return `${churchId}:${alert.type}:${alert.link_id ?? alert.loan_id ?? alert.member_id ?? 'church'}:${alert.date}`;
}

function seenStorageKey(userId: number, churchId: number): string {
  return `idb_alerts_seen_${userId}_${churchId}`;
}

function loadSeen(userId: number, churchId: number): Set<string> {
  try {
    const raw = localStorage.getItem(seenStorageKey(userId, churchId));
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

function saveSeen(userId: number, churchId: number, keys: Set<string>): void {
  try {
    localStorage.setItem(seenStorageKey(userId, churchId), JSON.stringify([...keys]));
  } catch {
    // armazenamento indisponível: alertas permanecem não-lidos nesta sessão
  }
}

function formatShortDate(iso: string): string {
  const [, m, d] = iso.split('-');
  return `${d}/${m}`;
}

function formatFullDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export default function NotificationBell() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const fb = useFeedback();
  const router = useRouter();

  const [alerts, setAlerts] = useState<AppAlert[]>([]);
  const [scheduleNotifications, setScheduleNotifications] = useState<ScheduleNotification[]>([]);
  const [seen, setSeen] = useState<Set<string>>(new Set());
  const [opened, setOpened] = useState(false);
  const prevUnread = useRef<number | null>(null);

  const church = user?.church ?? null;
  const churchId = church?.id ?? null;
  const userId = user?.id ?? null;

  const fetchAlerts = useCallback(async () => {
    if (!userId || !churchId) return;
    const [alertsResult, schedulesResult] = await Promise.allSettled([
      accountsApi.alerts(),
      schedulesApi.notifications(),
    ]);

    if (alertsResult.status === 'fulfilled') {
      const next = alertsResult.value.alerts ?? [];
      setAlerts(next);

      const known = loadSeen(userId, churchId);
      const unread = next.filter((a) => !known.has(alertKey(a, churchId))).length;

      if (prevUnread.current !== null && unread > prevUnread.current) {
        const diff = unread - prevUnread.current;
        fb.info(t.alertsBell.newAlerts.replace('{count}', String(diff)));
      }
      prevUnread.current = unread;
    }

    if (schedulesResult.status === 'fulfilled') {
      setScheduleNotifications(schedulesResult.value);
    }
  }, [userId, churchId, t]);

  useEffect(() => {
    if (!userId || !churchId) {
      setAlerts([]);
      setScheduleNotifications([]);
      setSeen(new Set());
      prevUnread.current = null;
      return;
    }

    setSeen(loadSeen(userId, churchId));
    fetchAlerts();
    const interval = setInterval(fetchAlerts, POLL_INTERVAL_MS);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') fetchAlerts();
    };
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      prevUnread.current = null;
    };
  }, [userId, churchId, fetchAlerts]);

  if (!userId || !churchId) {
    return null;
  }

  const markAsRead = () => {
    const known = loadSeen(userId, churchId);
    alerts.forEach((a) => known.add(alertKey(a, churchId)));
    saveSeen(userId, churchId, known);
    setSeen(known);
    if (scheduleNotifications.some((n) => !n.is_read)) {
      setScheduleNotifications((current) =>
        current.map((n) =>
          n.is_read
            ? n
            : { ...n, is_read: true, read_at: n.read_at ?? new Date().toISOString() }
        )
      );
      void schedulesApi.markAllNotificationsRead().catch(() => undefined);
    }
    prevUnread.current = 0;
  };

  const openBell = () => {
    if (!opened) {
      markAsRead();
      // Atualiza ao abrir o sino; o polling de 60s pode deixar um alerta
      // recém-criado invisível enquanto a pessoa permanece na listagem.
      void fetchAlerts();
    }
    setOpened((o) => !o);
  };

  const unread =
    alerts.filter((a) => !seen.has(alertKey(a, churchId))).length +
    scheduleNotifications.filter((n) => !n.is_read).length;

  const todayBirthdays = alerts.filter((a) => a.type === 'birthday_today');
  const upcomingBirthdays = alerts.filter((a) => a.type === 'birthday_upcoming');
  const cardAlerts = alerts.filter(
    (a) => a.type === 'card_validity_soon' || a.type === 'card_validity_expired'
  );
  const blockedCardLinks = alerts.filter((a) => a.type === 'card_link_blocked');
  const configChangedAlerts = alerts.filter(
    (a) => a.type === 'card_config_changed'
  );
  const memberChangedAlerts = alerts.filter(
    (a) => a.type === 'card_member_changed'
  );
  const configInfoAlerts = alerts.filter(
    (a) => a.type === 'card_config_info_changed'
  );
  const configChangedTotal = configChangedAlerts.reduce(
    (total, alert) => total + (alert.count ?? 1),
    0
  );
  const configInfoTotal = configInfoAlerts.reduce(
    (total, alert) => total + (alert.count ?? 1),
    0
  );
  const loanAlerts = alerts.filter(
    (a) =>
      a.type === 'loan_return_today' ||
      a.type === 'loan_return_soon' ||
      a.type === 'loan_return_overdue'
  );
  const visitorAlerts = alerts.filter(
    (a) => a.type === 'visitor_sla_critical' || a.type === 'visitor_unassigned'
  );

  const goMembers = () => {
    setOpened(false);
    router.push('/members');
  };

  const goLoans = () => {
    setOpened(false);
    router.push('/inventory');
  };

  const renderRow = (a: AppAlert) => {
    if (a.type === 'birthday_today' || a.type === 'birthday_upcoming') {
      return (
        <Box key={alertKey(a, churchId)}>
          <Group gap="xs" justify="space-between">
            <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
              {a.type === 'birthday_today' ? (
                <IconCake size={16} style={{ color: 'var(--mantine-color-pink-5)' }} />
              ) : (
                <IconCalendarEvent size={16} style={{ color: 'var(--mantine-color-blue-5)' }} />
              )}
              <Text size="sm" truncate style={{ flex: 1, minWidth: 0 }}>
                {a.member_name}
              </Text>
            </Group>
            {a.type === 'birthday_upcoming' && (
              <Badge size="xs" variant="light" color="blue">
                {formatShortDate(a.date)}
              </Badge>
            )}
          </Group>
        </Box>
      );
    }
    if (
      a.type === 'loan_return_today' ||
      a.type === 'loan_return_soon' ||
      a.type === 'loan_return_overdue'
    ) {
      const overdue = a.type === 'loan_return_overdue';
      const today = a.type === 'loan_return_today';
      const color = overdue ? 'red' : today ? 'orange' : 'blue';
      const message =
        (overdue
          ? t.alertsBell.loanOverdue
          : today
            ? t.alertsBell.loanToday
            : t.alertsBell.loanSoon
        )
          .replace('{item}', a.item_name || '')
          .replace('{person}', a.borrower_name || '')
          .replace('{date}', today ? '' : formatShortDate(a.date));
      return (
        <Box key={alertKey(a, churchId)}>
          <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
            <IconPackage size={16} style={{ color: `var(--mantine-color-${color}-5)` }} />
            <Text size="sm" c={overdue ? 'red' : undefined} truncate style={{ flex: 1, minWidth: 0 }}>
              {message}
            </Text>
            {!today && (
              <Badge size="xs" variant="light" color={color}>
                {formatShortDate(a.date)}
              </Badge>
            )}
          </Group>
        </Box>
      );
    }
    const expired = a.type === 'card_validity_expired';
    return (
      <Box key={alertKey(a, churchId)}>
        <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
          <IconIdBadge size={16} style={{ color: `var(--mantine-color-${expired ? 'red' : 'orange'}-5)` }} />
          <Text size="sm" c={expired ? 'red' : undefined} truncate style={{ flex: 1, minWidth: 0 }}>
            {t.alertsBell[expired ? 'cardExpired' : 'cardSoon']
              .replace('{date}', formatFullDate(a.date))}
          </Text>
        </Group>
      </Box>
    );
  };

  const renderVisitorRow = (a: AppAlert) => {
    const unassigned = a.type === 'visitor_unassigned';
    const color = unassigned ? 'orange' : 'red';
    const message = (
      unassigned ? t.alertsBell.visitorUnassigned : t.alertsBell.visitorSlaCritical
    ).replace('{name}', a.member_name || '');
    return (
      <Box key={alertKey(a, churchId)}>
        <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
          <IconUserQuestion size={16} style={{ color: `var(--mantine-color-${color}-5)` }} />
          <Text size="sm" truncate style={{ flex: 1, minWidth: 0 }}>
            {message}
          </Text>
          {!unassigned && (
            <Badge size="xs" variant="light" color={color}>
              {t.alertsBell.visitorDays.replace('{count}', String(a.waiting_days ?? 0))}
            </Badge>
          )}
        </Group>
      </Box>
    );
  };

  const changedFieldLabel = (a: AppAlert): string => {
    const labels = t.membersPage.cardFieldLabels as Record<string, string>;
    return (a.changed_fields ?? [])
      .map((field) => labels[field] || field)
      .join(', ');
  };

  const renderConfigChangedRow = (a: AppAlert) => (
    <Box key={alertKey(a, churchId)}>
      <Group gap="xs" wrap="nowrap" align="flex-start" style={{ minWidth: 0 }}>
        <IconAlertTriangle
          size={16}
          style={{ color: 'var(--mantine-color-orange-6)', flexShrink: 0, marginTop: 2 }}
        />
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          <Text size="sm" style={{ whiteSpace: 'normal' }}>
            {t.alertsBell.cardConfigChanged.replace(
              '{count}',
              String(a.count ?? 0)
            )}
          </Text>
          {changedFieldLabel(a) && (
            <Text size="xs" c="dimmed" style={{ whiteSpace: 'normal' }}>
              {changedFieldLabel(a)}
            </Text>
          )}
          <Button
            size="compact-xs"
            variant="light"
            color="orange"
            onClick={() => {
              setOpened(false);
              router.push('/members?card_resend=1');
            }}
            style={{ alignSelf: 'flex-start' }}
          >
            {t.alertsBell.cardResendView}
          </Button>
        </Stack>
      </Group>
    </Box>
  );

  const renderMemberChangedRow = (a: AppAlert) => (
    <Box key={alertKey(a, churchId)}>
      <Group gap="xs" wrap="nowrap" align="flex-start" style={{ minWidth: 0 }}>
        <IconAlertTriangle
          size={16}
          style={{ color: 'var(--mantine-color-orange-6)', flexShrink: 0, marginTop: 2 }}
        />
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          <Text size="sm" style={{ whiteSpace: 'normal' }}>
            {t.alertsBell.cardMemberChanged
              .replace('{name}', a.member_name || '')
              .replace('{fields}', changedFieldLabel(a))}
          </Text>
          {a.member_id ? (
            <Button
              size="compact-xs"
              variant="light"
              color="orange"
              onClick={() => {
                setOpened(false);
                router.push(`/members?share=${a.member_id}`);
              }}
              style={{ alignSelf: 'flex-start' }}
            >
              {t.alertsBell.cardResendAction}
            </Button>
          ) : null}
        </Stack>
      </Group>
    </Box>
  );

  const renderConfigInfoRow = (a: AppAlert) => (
    <Box key={alertKey(a, churchId)}>
      <Group gap="xs" wrap="nowrap" align="flex-start" style={{ minWidth: 0 }}>
        <IconIdBadge
          size={16}
          style={{ color: 'var(--mantine-color-blue-5)', flexShrink: 0, marginTop: 2 }}
        />
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          <Text size="sm" style={{ whiteSpace: 'normal' }}>
            {t.alertsBell.cardConfigInfoChanged}
          </Text>
          {changedFieldLabel(a) && (
            <Text size="xs" c="dimmed" style={{ whiteSpace: 'normal' }}>
              {changedFieldLabel(a)}
            </Text>
          )}
        </Stack>
      </Group>
    </Box>
  );

  const renderBlockedCardRow = (a: AppAlert) => (
    <Box key={alertKey(a, churchId)}>
      <Group gap="xs" wrap="nowrap" align="flex-start" style={{ minWidth: 0 }}>
        <IconIdBadge
          size={16}
          style={{ color: 'var(--mantine-color-red-5)', flexShrink: 0, marginTop: 2 }}
        />
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          <Text
            size="sm"
            c="red"
            style={{ whiteSpace: 'normal', overflowWrap: 'anywhere' }}
          >
            {t.alertsBell.cardLinkBlocked
              .replace('{name}', a.member_name || '')
              .replace('{phone}', a.recipient_phone_masked || '***')}
          </Text>
          <Text size="xs" c="dimmed" style={{ whiteSpace: 'normal' }}>
            {t.alertsBell.cardLinkResolve}
          </Text>
          {a.member_id ? (
            <Button
              size="compact-xs"
              variant="light"
              color="red"
              onClick={() => {
                setOpened(false);
                router.push(`/members?share=${a.member_id}`);
              }}
              data-testid={`card-link-regenerate-${a.member_id}`}
              style={{ alignSelf: 'flex-start' }}
            >
              {t.alertsBell.cardLinkRegenerate}
            </Button>
          ) : null}
        </Stack>
      </Group>
    </Box>
  );

  const goSchedules = () => {
    setOpened(false);
    router.push('/schedules');
  };

  const scheduleNotificationLabel = (notification: ScheduleNotification): string => {
    const labels: Record<string, string> = {
      SCHEDULE_PUBLISHED: t.schedules.notificationPublished,
      SCHEDULE_UPDATED: t.schedules.notificationUpdated,
      SWAP_REQUESTED: t.schedules.notificationSwapRequested,
      SWAP_AWAITING_APPROVAL: t.schedules.notificationSwapAwaitingApproval,
      SWAP_APPROVED: t.schedules.notificationSwapApproved,
      SWAP_DECLINED: t.schedules.notificationSwapDeclined,
      SWAP_CANCELLED: t.schedules.notificationSwapCancelled,
      CONFIRMATION_DECLINED: t.schedules.notificationConfirmationDeclined,
    };
    return labels[notification.notification_type] ?? notification.notification_type;
  };

  const formatScheduleWhen = (iso?: string | null): string => {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleString([], {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const renderScheduleRow = (notification: ScheduleNotification) => {
    const payload = notification.payload || {};
    return (
      <Box
        key={`schedule-${notification.id}`}
        onClick={goSchedules}
        style={{ cursor: 'pointer' }}
      >
        <Group gap="xs" wrap="nowrap" align="flex-start" style={{ minWidth: 0 }}>
          <IconCalendarTime
            size={16}
            style={{
              color: 'var(--mantine-color-violet-5)',
              flexShrink: 0,
              marginTop: 2,
            }}
          />
          <Stack gap={2} style={{ flex: 1, minWidth: 0 }}>
            <Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>
              <Text
                size="sm"
                fw={notification.is_read ? 400 : 600}
                truncate
                style={{ flex: 1, minWidth: 0 }}
              >
                {scheduleNotificationLabel(notification)}
              </Text>
              {!notification.is_read && (
                <Box
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    background: 'var(--mantine-color-violet-5)',
                    flexShrink: 0,
                  }}
                />
              )}
            </Group>
            <Text size="xs" c="dimmed" style={{ whiteSpace: 'normal' }}>
              {[payload.activity_title, formatScheduleWhen(payload.activity_start_at)]
                .filter(Boolean)
                .join(' · ')}
            </Text>
          </Stack>
        </Group>
      </Box>
    );
  };

  return (
    <Popover
      opened={opened}
      onChange={setOpened}
      position="bottom-end"
      width={360}
      shadow="md"
      closeOnClickOutside
    >
      <Popover.Target>
        <Tooltip label={t.alertsBell.bell}>
          <Indicator
            inline
            label={unread > 99 ? '99+' : unread}
            size={16}
            color="red"
            disabled={unread === 0}
          >
            <ActionIcon variant="subtle" aria-label="Alertas" onClick={openBell} size="lg">
              <IconBell size={18} />
            </ActionIcon>
          </Indicator>
        </Tooltip>
      </Popover.Target>
      <Popover.Dropdown>
        <Stack gap="sm">
          <Group justify="space-between">
            <Text fw={700} size="sm">
              {t.alertsBell.title}
            </Text>
            {unread > 0 && (
              <Badge size="xs" color="red" variant="light">
                {unread}
              </Badge>
            )}
          </Group>
          <Divider />

          {alerts.length === 0 && scheduleNotifications.length === 0 ? (
            <EmptyState
              variant="compact"
              icon={<IconBellOff size={24} />}
              title={t.alertsBell.empty}
            />
          ) : (
            <ScrollArea.Autosize mah={420}>
              <Stack gap="xs">
                {scheduleNotifications.length > 0 && (
                  <>
                    <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                      {t.schedules.notificationsTitle} ({scheduleNotifications.length})
                    </Text>
                    {scheduleNotifications.slice(0, 6).map(renderScheduleRow)}
                    {alerts.length > 0 && <Divider />}
                  </>
                )}
                {visitorAlerts.length > 0 && (
                  <>
                    <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                      {t.alertsBell.visitorTitle} ({visitorAlerts.length})
                    </Text>
                    {visitorAlerts.map(renderVisitorRow)}
                  </>
                )}
                {loanAlerts.length > 0 && (
                  <>
                    {visitorAlerts.length > 0 && <Divider />}
                    <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                      {t.alertsBell.loanTitle} ({loanAlerts.length})
                    </Text>
                    {loanAlerts.map(renderRow)}
                  </>
                )}
                {todayBirthdays.length > 0 && (
                  <>
                    {loanAlerts.length + visitorAlerts.length > 0 && <Divider />}
                    <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                      {t.alertsBell.todayTitle} ({todayBirthdays.length})
                    </Text>
                    {todayBirthdays.map(renderRow)}
                  </>
                )}
                {upcomingBirthdays.length > 0 && (
                  <>
                    {loanAlerts.length + visitorAlerts.length + todayBirthdays.length > 0 && (
                      <Divider />
                    )}
                    <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                      {t.alertsBell.upcomingTitle} ({upcomingBirthdays.length})
                    </Text>
                    {upcomingBirthdays.map(renderRow)}
                  </>
                )}
                {blockedCardLinks.length > 0 && (
                  <>
                    {loanAlerts.length +
                      visitorAlerts.length +
                      todayBirthdays.length +
                      upcomingBirthdays.length >
                      0 && <Divider />}
                    <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                      {t.alertsBell.cardLinkTitle} ({blockedCardLinks.length})
                    </Text>
                    {blockedCardLinks.map(renderBlockedCardRow)}
                  </>
                )}
                {configChangedAlerts.length > 0 && (
                  <>
                    {loanAlerts.length +
                      visitorAlerts.length +
                      todayBirthdays.length +
                      upcomingBirthdays.length +
                      blockedCardLinks.length >
                      0 && <Divider />}
                    <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                      {t.alertsBell.cardConfigChangedTitle} ({configChangedTotal})
                    </Text>
                    {configChangedAlerts.map(renderConfigChangedRow)}
                  </>
                )}
                {memberChangedAlerts.length > 0 && (
                  <>
                    {loanAlerts.length +
                      visitorAlerts.length +
                      todayBirthdays.length +
                      upcomingBirthdays.length +
                      blockedCardLinks.length +
                      configChangedAlerts.length >
                      0 && <Divider />}
                    <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                      {t.alertsBell.cardMemberChangedTitle} ({memberChangedAlerts.length})
                    </Text>
                    {memberChangedAlerts.map(renderMemberChangedRow)}
                  </>
                )}
                {configInfoAlerts.length > 0 && (
                  <>
                    {loanAlerts.length +
                      visitorAlerts.length +
                      todayBirthdays.length +
                      upcomingBirthdays.length +
                      blockedCardLinks.length +
                      configChangedAlerts.length +
                      memberChangedAlerts.length >
                      0 && <Divider />}
                    <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                      {t.alertsBell.cardConfigInfoTitle} ({configInfoTotal})
                    </Text>
                    {configInfoAlerts.map(renderConfigInfoRow)}
                  </>
                )}
                {cardAlerts.length > 0 && (
                  <>
                    {loanAlerts.length +
                      visitorAlerts.length +
                      todayBirthdays.length +
                      upcomingBirthdays.length +
                      blockedCardLinks.length +
                      configChangedAlerts.length +
                      memberChangedAlerts.length +
                      configInfoAlerts.length >
                      0 && <Divider />}
                    <Text size="xs" fw={700} c="dimmed" tt="uppercase">
                      {t.alertsBell.cardTitle}
                    </Text>
                    {cardAlerts.map(renderRow)}
                  </>
                )}
              </Stack>
            </ScrollArea.Autosize>
          )}

          <Divider />
          <Group justify="space-between">
            {(alerts.length > 0 || scheduleNotifications.length > 0) && (
              <Text size="xs" c="dimmed">
                {t.alertsBell.scope}
              </Text>
            )}
            <Group gap="xs" style={{ marginLeft: 'auto' }}>
              {scheduleNotifications.length > 0 && (
                <ActionIcon
                  variant="subtle"
                  color="violet"
                  onClick={goSchedules}
                  aria-label={t.schedules.openSchedules}
                >
                  <IconCalendarTime size={18} />
                </ActionIcon>
              )}
              {loanAlerts.length > 0 && (
                <ActionIcon
                  variant="subtle"
                  color="teal"
                  onClick={goLoans}
                  aria-label={t.alertsBell.openLoans}
                >
                  <IconPackage size={18} />
                </ActionIcon>
              )}
              {alerts.length > 0 && (
                <ActionIcon
                  variant="subtle"
                  color="blue"
                  onClick={goMembers}
                  aria-label={t.alertsBell.openMembers}
                >
                  <IconArrowRight size={18} />
                </ActionIcon>
              )}
            </Group>
          </Group>
        </Stack>
      </Popover.Dropdown>
    </Popover>
  );
}