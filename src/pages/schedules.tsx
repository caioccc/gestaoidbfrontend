import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Group,
  Modal,
  MultiSelect,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
  TextInput,
  Textarea,
  Title,
  Tooltip,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import {
  IconArrowsExchange,
  IconBrandWhatsapp,
  IconCalendarTime,
  IconCheck,
  IconHistory,
  IconPlus,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import AuthGuard from '../components/AuthGuard';
import Layout from '../components/Layout';
import { useLanguage } from '../i18n';
import { useFeedback } from '../hooks/useFeedback';
import { useAuth, useRoleHelpers } from '../contexts/AuthContext';
import { schedulesApi } from '../api/schedules';
import { accountsApi } from '../api/accounts';
import type { Member } from '../types';
import type {
  DepartmentMember,
  Schedule,
  ScheduleActivity,
  ScheduleAllocation,
  ScheduleAttendanceReport,
  ScheduleAttendanceStatus,
  ScheduleConfirmationStatus,
  ScheduleDepartment,
  ScheduleRecurrenceReport,
  ScheduleRole,
  ScheduleRevision,
  ScheduleStatus,
  ScheduleSwap,
  ScheduleSwapState,
  ScheduleWhatsappLink,
  Unavailability,
} from '../types';

const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
];

const STATUS_COLORS: Record<ScheduleStatus, string> = {
  DRAFT: 'yellow',
  PUBLISHED: 'green',
  ARCHIVED: 'gray',
};

const CONFIRMATION_COLORS: Record<ScheduleConfirmationStatus, string> = {
  PENDING: 'yellow',
  CONFIRMED: 'green',
  DECLINED: 'red',
};

const ATTENDANCE_COLORS: Record<ScheduleAttendanceStatus, string> = {
  PENDING: 'gray',
  PRESENT: 'green',
  ABSENT: 'red',
  EXCUSED: 'blue',
};

const SWAP_COLORS: Record<ScheduleSwapState, string> = {
  PENDING: 'yellow',
  AWAITING_SUBSTITUTE: 'yellow',
  AWAITING_APPROVAL: 'orange',
  APPROVED: 'green',
  DECLINED: 'red',
  CANCELLED: 'gray',
  EXPIRED: 'gray',
};

function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function formatDate(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso.length <= 10 ? `${iso}T00:00:00` : iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString();
}

function formatDateTime(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString([], {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
  });
}

function toIso(date: string | null, time: string): string | null {
  if (!date) return null;
  const [hours, minutes] = (time || '00:00').split(':');
  const parsed = new Date(
    `${date}T${(hours || '00').padStart(2, '0')}:${(minutes || '00').padStart(2, '0')}:00`,
  );
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString();
}

export default function SchedulesPage() {
  const { t } = useLanguage();
  const fb = useFeedback();
  const { user } = useAuth();
  const { canManageSchedules } = useRoleHelpers(user);

  const [departments, setDepartments] = useState<ScheduleDepartment[]>([]);
  const [departmentId, setDepartmentId] = useState<number | null>(null);
  const [month, setMonth] = useState(() => monthKey(new Date()));
  const [members, setMembers] = useState<DepartmentMember[]>([]);
  const [roles, setRoles] = useState<ScheduleRole[]>([]);
  const [activities, setActivities] = useState<ScheduleActivity[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [swaps, setSwaps] = useState<ScheduleSwap[]>([]);
  const [unavailabilities, setUnavailabilities] = useState<Unavailability[]>([]);
  const [report, setReport] = useState<ScheduleAttendanceReport | null>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [churchMembers, setChurchMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);

  const [tab, setTab] = useState<string>('schedules');
  const [departmentModal, setDepartmentModal] = useState(false);
  const [activityModal, setActivityModal] = useState(false);
  const [memberModal, setMemberModal] = useState(false);
  const [scheduleModal, setScheduleModal] = useState(false);
  const [allocationFor, setAllocationFor] = useState<Schedule | null>(null);
  const [swapFor, setSwapFor] = useState<ScheduleAllocation | null>(null);
  const [historyFor, setHistoryFor] = useState<Schedule | null>(null);
  const [revisions, setRevisions] = useState<ScheduleRevision[]>([]);
  const [unavailabilityModal, setUnavailabilityModal] = useState(false);
  const [recurrenceModal, setRecurrenceModal] = useState(false);
  const [whatsappFor, setWhatsappFor] = useState<Schedule | null>(null);
  const [whatsappLinks, setWhatsappLinks] = useState<ScheduleWhatsappLink[]>([]);

  const department = useMemo(
    () => departments.find((item) => item.id === departmentId) ?? null,
    [departments, departmentId],
  );

  const myDepartmentMember = useMemo(
    () => members.find((item) => item.member_email === user?.email) ?? null,
    [members, user?.email],
  );

  const isDeptManager =
    canManageSchedules
    || (myDepartmentMember?.status === 'ACTIVE'
      && (myDepartmentMember.level === 'LEADER'
        || myDepartmentMember.level === 'COORDINATOR'));

  const loadDepartments = useCallback(async () => {
    try {
      const list = await schedulesApi.departments();
      setDepartments(list);
      setDepartmentId((prev) => prev ?? list[0]?.id ?? null);
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  }, []);

  useEffect(() => {
    void loadDepartments();
  }, [loadDepartments]);

  useEffect(() => {
    if (departmentId == null) {
      setMembers([]);
      setRoles([]);
      setActivities([]);
      setSchedules([]);
      setSwaps([]);
      setUnavailabilities([]);
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    (async () => {
      try {
        const [
          membersData,
          rolesData,
          activitiesData,
          schedulesData,
          swapsData,
          unavailabilitiesData,
        ] = await Promise.all([
          schedulesApi.members({ department: departmentId }),
          schedulesApi.roles({ department: departmentId }),
          schedulesApi.activities({ department: departmentId }),
          schedulesApi.schedules({ department: departmentId, month }),
          schedulesApi.swaps({ department: departmentId }),
          schedulesApi.unavailabilities({ department: departmentId }),
        ]);
        if (cancelled) return;
        setMembers(membersData);
        setRoles(rolesData);
        setActivities(activitiesData);
        setSchedules(schedulesData);
        setSwaps(swapsData);
        setUnavailabilities(unavailabilitiesData);
      } catch (err) {
        if (!cancelled) fb.fromError(err, t.schedules.error);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [departmentId, month]);

  useEffect(() => {
    if (!isDeptManager) return;
    void accountsApi.members().then(setChurchMembers).catch(() => setChurchMembers([]));
  }, [isDeptManager]);

  useEffect(() => {
    if (tab !== 'reports' || departmentId == null) return undefined;
    let cancelled = false;
    setReportLoading(true);
    schedulesApi
      .attendanceReport({ department: departmentId, month })
      .then((data) => {
        if (!cancelled) setReport(data);
      })
      .catch((err) => {
        if (!cancelled) fb.fromError(err, t.schedules.error);
      })
      .finally(() => {
        if (!cancelled) setReportLoading(false);
      });
    return () => { cancelled = true; };
  }, [tab, departmentId, month]);

  const monthOptions = useMemo(() => {
    const now = new Date();
    const options: { value: string; label: string }[] = [];
    for (let i = 2; i >= -6; i -= 1) {
      const date = new Date(now.getFullYear(), now.getMonth() + i, 1);
      options.push({
        value: monthKey(date),
        label: `${MONTHS[date.getMonth()]} ${date.getFullYear()}`,
      });
    }
    return options;
  }, []);

  const departmentOptions = departments.map((item) => ({
    value: String(item.id),
    label: item.name,
  }));

  const activeMembers = members.filter((item) => item.status === 'ACTIVE');
  const memberOptions = activeMembers.map((item) => ({
    value: String(item.id),
    label: item.member_name,
  }));
  const roleOptions = roles.map((item) => ({
    value: String(item.id),
    label: item.name,
  }));
  const activityOptions = activities.map((item) => ({
    value: String(item.id),
    label: `${item.title} — ${formatDateTime(item.start_at)}`,
  }));

  const handleCreateDepartment = async (payload: { name: string; color: string }) => {
    try {
      const created = await schedulesApi.createDepartment(payload);
      setDepartmentModal(false);
      await loadDepartments();
      setDepartmentId(created.id);
      fb.success(t.schedules.saved);
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleCreateActivity = async (payload: {
    title: string;
    start_at: string;
    end_at: string | null;
    location: string;
  }) => {
    if (departmentId == null) return;
    try {
      await schedulesApi.createActivity({ department: departmentId, ...payload });
      setActivityModal(false);
      const data = await schedulesApi.activities({ department: departmentId });
      setActivities(data);
      fb.success(t.schedules.saved);
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleCreateMember = async (payload: { member: number; level: string }) => {
    if (departmentId == null) return;
    try {
      await schedulesApi.createMember({ department: departmentId, ...payload });
      setMemberModal(false);
      const data = await schedulesApi.members({ department: departmentId });
      setMembers(data);
      fb.success(t.schedules.saved);
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleCreateSchedule = async (payload: {
    activity: number;
    period_start: string;
    period_end: string;
  }) => {
    if (departmentId == null) return;
    try {
      await schedulesApi.createSchedule({ department: departmentId, ...payload });
      setScheduleModal(false);
      const data = await schedulesApi.schedules({ department: departmentId, month });
      setSchedules(data);
      fb.success(t.schedules.saved);
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleCreateAllocation = async (payload: {
    department_member: number;
    role: number;
  }) => {
    if (!allocationFor) return;
    try {
      await schedulesApi.createAllocation({
        schedule: allocationFor.id,
        ...payload,
      });
      setAllocationFor(null);
      const data = await schedulesApi.schedules({ department: departmentId!, month });
      setSchedules(data);
      fb.success(t.schedules.saved);
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const refreshSchedules = async () => {
    if (departmentId == null) return;
    const [schedulesData, swapsData] = await Promise.all([
      schedulesApi.schedules({ department: departmentId, month }),
      schedulesApi.swaps({ department: departmentId }),
    ]);
    setSchedules(schedulesData);
    setSwaps(swapsData);
  };

  const handleConfirm = async (
    allocation: ScheduleAllocation,
    status: 'CONFIRMED' | 'DECLINED',
  ) => {
    try {
      await schedulesApi.confirmAllocation(allocation.id, status);
      await refreshSchedules();
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleAttendance = async (
    allocation: ScheduleAllocation,
    status: ScheduleAttendanceStatus,
  ) => {
    try {
      await schedulesApi.setAttendance(allocation.id, status);
      await refreshSchedules();
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handlePublish = async (schedule: Schedule) => {
    try {
      await schedulesApi.publishSchedule(schedule.id);
      await refreshSchedules();
      fb.success(t.schedules.published);
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const openWhatsapp = async (schedule: Schedule) => {
    setWhatsappFor(schedule);
    setWhatsappLinks([]);
    try {
      const data = await schedulesApi.whatsappLinks(schedule.id);
      setWhatsappLinks(data.links);
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const openHistory = async (schedule: Schedule) => {
    setHistoryFor(schedule);
    setRevisions([]);
    try {
      setRevisions(await schedulesApi.revisions({ schedule: schedule.id }));
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleDeleteSchedule = async (schedule: Schedule) => {
    try {
      await schedulesApi.deleteSchedule(schedule.id);
      await refreshSchedules();
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleDeleteAllocation = async (allocation: ScheduleAllocation) => {
    try {
      await schedulesApi.deleteAllocation(allocation.id);
      await refreshSchedules();
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleCreateUnavailability = async (payload: {
    department_member: number;
    start_at: string;
    end_at: string;
    reason: string;
  }) => {
    if (departmentId == null) return;
    try {
      await schedulesApi.createUnavailability(payload);
      setUnavailabilityModal(false);
      setUnavailabilities(
        await schedulesApi.unavailabilities({ department: departmentId }),
      );
      fb.success(t.schedules.saved);
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleDeleteUnavailability = async (item: Unavailability) => {
    try {
      await schedulesApi.deleteUnavailability(item.id);
      setUnavailabilities((prev) => prev.filter((entry) => entry.id !== item.id));
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleGenerateRecurrence = async (payload: {
    title: string;
    start_date: string;
    end_date: string;
    weekdays: number[];
    start_time: string;
    duration_minutes: number;
    location: string;
  }) => {
    if (departmentId == null) return;
    try {
      const result = await schedulesApi.generateRecurrence({
        department: departmentId,
        ...payload,
      });
      setRecurrenceModal(false);
      const [activitiesData, schedulesData] = await Promise.all([
        schedulesApi.activities({ department: departmentId }),
        schedulesApi.schedules({ department: departmentId, month }),
      ]);
      setActivities(activitiesData);
      setSchedules(schedulesData);
      fb.success(`${result.created} ${t.schedules.recurrenceCreated}`);
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleExportReport = async (format: 'csv' | 'pdf') => {
    if (departmentId == null) return;
    try {
      const blob = await schedulesApi.attendanceReportExport({
        department: departmentId,
        month,
        format,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `presenca-${departmentId}-${month}.${format}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleCreateRole = async (name: string) => {
    if (departmentId == null) return;
    try {
      await schedulesApi.createRole({ department: departmentId, name });
      const data = await schedulesApi.roles({ department: departmentId });
      setRoles(data);
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleDeleteRole = async (role: ScheduleRole) => {
    try {
      await schedulesApi.deleteRole(role.id);
      const data = await schedulesApi.roles({ department: departmentId! });
      setRoles(data);
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleCreateSwap = async (payload: {
    substitute: number | null;
    reason: string;
  }) => {
    if (!swapFor) return;
    try {
      await schedulesApi.createSwap({
        allocation: swapFor.id,
        substitute: payload.substitute,
        reason: payload.reason,
      });
      setSwapFor(null);
      await refreshSchedules();
      setTab('swaps');
      fb.success(t.schedules.saved);
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const handleSwapAction = async (
    swap: ScheduleSwap,
    action: 'accept' | 'decline' | 'approve' | 'cancel',
  ) => {
    try {
      if (action === 'accept') await schedulesApi.acceptSwap(swap.id);
      else if (action === 'decline') await schedulesApi.declineSwap(swap.id);
      else if (action === 'approve') await schedulesApi.approveSwap(swap.id);
      else await schedulesApi.cancelSwap(swap.id);
      await refreshSchedules();
    } catch (err) {
      fb.fromError(err, t.schedules.error);
    }
  };

  const renderAllocationActions = (allocation: ScheduleAllocation) => {
    const isMine = myDepartmentMember?.id === allocation.department_member;
    const canSwap = isMine || isDeptManager;
    return (
      <Group gap={4} wrap="nowrap">
        {isMine && allocation.confirmation_status === 'PENDING' ? (
          <>
            <Tooltip label={t.schedules.confirmYes}>
              <ActionIcon
                color="green"
                variant="light"
                size="sm"
                onClick={() => handleConfirm(allocation, 'CONFIRMED')}
              >
                <IconCheck size={14} />
              </ActionIcon>
            </Tooltip>
            <Tooltip label={t.schedules.confirmNo}>
              <ActionIcon
                color="red"
                variant="light"
                size="sm"
                onClick={() => handleConfirm(allocation, 'DECLINED')}
              >
                <IconX size={14} />
              </ActionIcon>
            </Tooltip>
          </>
        ) : null}
        {canSwap ? (
          <Tooltip label={t.schedules.requestSwap}>
            <ActionIcon
              color="violet"
              variant="light"
              size="sm"
              onClick={() => setSwapFor(allocation)}
            >
              <IconArrowsExchange size={14} />
            </ActionIcon>
          </Tooltip>
        ) : null}
        {isDeptManager ? (
          <Tooltip label={t.common.delete}>
            <ActionIcon
              color="gray"
              variant="subtle"
              size="sm"
              onClick={() => handleDeleteAllocation(allocation)}
            >
              <IconTrash size={14} />
            </ActionIcon>
          </Tooltip>
        ) : null}
      </Group>
    );
  };

  return (
    <AuthGuard roles={['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'LOUVOR', 'MUSICO']}>
      <Layout>
        <PageHeader title={t.schedules.title} description={t.schedules.subtitle}>
          <Group gap="sm">
            <Select
              value={departmentId ? String(departmentId) : null}
              onChange={(value) => setDepartmentId(value ? Number(value) : null)}
              data={departmentOptions}
              placeholder={t.schedules.selectDepartment}
              w={220}
              size="sm"
              searchable
            />
            <Select
              value={month}
              onChange={(value) => value && setMonth(value)}
              data={monthOptions}
              w={200}
              size="sm"
            />
            {isDeptManager ? (
              <>
                <Button
                  variant="light"
                  leftSection={<IconCalendarTime size={16} />}
                  onClick={() => setActivityModal(true)}
                  size="sm"
                  disabled={departmentId == null}
                >
                  {t.schedules.newActivity}
                </Button>
                <Button
                  variant="light"
                  leftSection={<IconCalendarTime size={16} />}
                  onClick={() => setRecurrenceModal(true)}
                  size="sm"
                  disabled={departmentId == null}
                >
                  {t.schedules.recurrence}
                </Button>
                <Button
                  leftSection={<IconPlus size={16} />}
                  onClick={() => setScheduleModal(true)}
                  size="sm"
                  disabled={departmentId == null}
                >
                  {t.schedules.newSchedule}
                </Button>
              </>
            ) : null}
          </Group>
        </PageHeader>

        {departments.length === 0 ? (
          <Card withBorder p="xl">
            <EmptyState
              variant="center"
              icon={<IconCalendarTime size={24} />}
              title={t.schedules.noDepartments}
            />
            {canManageSchedules ? (
              <Group justify="center" mt="md">
                <Button onClick={() => setDepartmentModal(true)}>
                  {t.schedules.newDepartment}
                </Button>
              </Group>
            ) : null}
          </Card>
        ) : (
          <Tabs value={tab} onChange={(value) => setTab(value || 'schedules')}>
            <Tabs.List mb="md">
              <Tabs.Tab value="schedules">{t.schedules.schedulesTab}</Tabs.Tab>
              <Tabs.Tab value="activities">{t.schedules.activitiesTab}</Tabs.Tab>
              <Tabs.Tab value="team">{t.schedules.teamTab}</Tabs.Tab>
              <Tabs.Tab value="swaps">{t.schedules.swapsTab}</Tabs.Tab>
              <Tabs.Tab value="unavailabilities">
                {t.schedules.unavailabilitiesTab}
              </Tabs.Tab>
              {isDeptManager ? (
                <Tabs.Tab value="settings">{t.schedules.settingsTab}</Tabs.Tab>
              ) : null}
              {isDeptManager ? (
                <Tabs.Tab value="reports">{t.schedules.reportsTab}</Tabs.Tab>
              ) : null}
            </Tabs.List>

            <Tabs.Panel value="schedules">
              {loading ? (
                <Text c="dimmed">{t.common.loading}</Text>
              ) : schedules.length === 0 ? (
                <Card withBorder p="xl">
                  <EmptyState
                    variant="center"
                    icon={<IconCalendarTime size={24} />}
                    title={t.schedules.emptySchedules}
                  />
                </Card>
              ) : (
                <SimpleGrid cols={{ base: 1, lg: 2 }}>
                  {schedules.map((schedule) => (
                    <Card key={schedule.id} withBorder p="md">
                      <Group justify="space-between" mb="xs">
                        <Stack gap={2}>
                          <Title order={5}>{schedule.activity_title}</Title>
                          <Text size="xs" c="dimmed">
                            {formatDate(schedule.period_start)}
                            {' — '}
                            {formatDate(schedule.period_end)}
                          </Text>
                        </Stack>
                        <Group gap={4}>
                          <Badge color={STATUS_COLORS[schedule.status]} variant="light">
                            {schedule.status}
                          </Badge>
                          {schedule.revision_count > 0 ? (
                            <Tooltip label={t.schedules.revisions}>
                              <Badge
                                color="violet"
                                variant="dot"
                                size="xs"
                                style={{ cursor: 'pointer' }}
                                onClick={() => { void openHistory(schedule); }}
                              >
                                v{schedule.revision_count}
                              </Badge>
                            </Tooltip>
                          ) : null}
                          {isDeptManager && schedule.status === 'DRAFT' ? (
                            <Button
                              size="compact-xs"
                              variant="light"
                              onClick={() => handlePublish(schedule)}
                            >
                              {t.schedules.publish}
                            </Button>
                          ) : null}
                          {isDeptManager ? (
                            <Tooltip label={t.schedules.whatsapp}>
                              <ActionIcon
                                variant="subtle"
                                color="green"
                                size="sm"
                                onClick={() => { void openWhatsapp(schedule); }}
                              >
                                <IconBrandWhatsapp size={16} />
                              </ActionIcon>
                            </Tooltip>
                          ) : null}
                          {isDeptManager ? (
                            <Tooltip label={t.common.delete}>
                              <ActionIcon
                                variant="subtle"
                                color="gray"
                                size="sm"
                                onClick={() => handleDeleteSchedule(schedule)}
                              >
                                <IconTrash size={14} />
                              </ActionIcon>
                            </Tooltip>
                          ) : null}
                        </Group>
                      </Group>

                      {schedule.allocations.length === 0 ? (
                        <Text size="sm" c="dimmed">{t.schedules.emptyTeam}</Text>
                      ) : (
                        <Table verticalSpacing={4} horizontalSpacing={4}>
                          <Table.Tbody>
                            {schedule.allocations.map((allocation) => (
                              <Table.Tr key={allocation.id}>
                                <Table.Td>
                                  <Text size="sm" fw={500}>
                                    {allocation.member_name}
                                  </Text>
                                  <Text size="xs" c="dimmed">
                                    {allocation.role_name}
                                  </Text>
                                </Table.Td>
                                <Table.Td>
                                  <Group gap={4}>
                                    <Badge
                                      size="xs"
                                      variant="light"
                                      color={CONFIRMATION_COLORS[allocation.confirmation_status]}
                                    >
                                      {allocation.confirmation_status_display}
                                    </Badge>
                                    <Badge
                                      size="xs"
                                      variant="dot"
                                      color={ATTENDANCE_COLORS[allocation.attendance_status]}
                                    >
                                      {allocation.attendance_status_display}
                                    </Badge>
                                  </Group>
                                </Table.Td>
                                <Table.Td>
                                  {renderAllocationActions(allocation)}
                                </Table.Td>
                              </Table.Tr>
                            ))}
                          </Table.Tbody>
                        </Table>
                      )}

                      {isDeptManager ? (
                        <Group justify="space-between" mt="sm">
                          <Button
                            size="compact-sm"
                            variant="subtle"
                            color="gray"
                            leftSection={<IconHistory size={14} />}
                            onClick={() => { void openHistory(schedule); }}
                          >
                            {t.schedules.revisions}
                          </Button>
                          <Button
                            size="compact-sm"
                            variant="light"
                            leftSection={<IconPlus size={14} />}
                            onClick={() => setAllocationFor(schedule)}
                          >
                            {t.schedules.addAllocation}
                          </Button>
                        </Group>
                      ) : null}
                    </Card>
                  ))}
                </SimpleGrid>
              )}
            </Tabs.Panel>

            <Tabs.Panel value="activities">
              {activities.length === 0 ? (
                <Card withBorder p="xl">
                  <EmptyState
                    variant="center"
                    icon={<IconCalendarTime size={24} />}
                    title={t.schedules.emptyActivities}
                  />
                </Card>
              ) : (
                <Stack gap="sm">
                  {activities.map((activity) => (
                    <Card key={activity.id} withBorder p="md">
                      <Group justify="space-between">
                        <Stack gap={2}>
                          <Text fw={600}>{activity.title}</Text>
                          <Text size="xs" c="dimmed">
                            {formatDateTime(activity.start_at)}
                            {activity.end_at ? ` — ${formatDateTime(activity.end_at)}` : ''}
                            {activity.location ? ` · ${activity.location}` : ''}
                          </Text>
                        </Stack>
                        {isDeptManager ? (
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            size="sm"
                            onClick={() => {
                              void schedulesApi.deleteActivity(activity.id)
                                .then(() => schedulesApi.activities({ department: departmentId! }))
                                .then(setActivities)
                                .catch((err) => fb.fromError(err, t.schedules.error));
                            }}
                          >
                            <IconTrash size={14} />
                          </ActionIcon>
                        ) : null}
                      </Group>
                    </Card>
                  ))}
                </Stack>
              )}
            </Tabs.Panel>

            <Tabs.Panel value="team">
              <Group justify="flex-end" mb="sm">
                {isDeptManager ? (
                  <Button
                    size="sm"
                    leftSection={<IconPlus size={16} />}
                    onClick={() => setMemberModal(true)}
                  >
                    {t.schedules.addMember}
                  </Button>
                ) : null}
              </Group>
              {members.length === 0 ? (
                <Card withBorder p="xl">
                  <EmptyState
                    variant="center"
                    icon={<IconCalendarTime size={24} />}
                    title={t.schedules.emptyTeam}
                  />
                </Card>
              ) : (
                <Table striped highlightOnHover>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>{t.schedules.member}</Table.Th>
                      <Table.Th>{t.schedules.role}</Table.Th>
                      <Table.Th>{t.schedules.level}</Table.Th>
                      <Table.Th>{t.schedules.status}</Table.Th>
                      <Table.Th />
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {members.map((item) => (
                      <Table.Tr key={item.id}>
                        <Table.Td>
                          <Text size="sm">{item.member_name}</Text>
                          <Text size="xs" c="dimmed">{item.member_email}</Text>
                        </Table.Td>
                        <Table.Td>
                          <Text size="sm">
                            {item.teams.length ? item.teams.join(', ') : '—'}
                          </Text>
                        </Table.Td>
                        <Table.Td>
                          <Badge size="xs" variant="light">{item.level_display}</Badge>
                        </Table.Td>
                        <Table.Td>
                          <Badge
                            size="xs"
                            variant="light"
                            color={item.status === 'ACTIVE' ? 'green' : 'gray'}
                          >
                            {item.status_display}
                          </Badge>
                        </Table.Td>
                        <Table.Td>
                          {isDeptManager ? (
                            <ActionIcon
                              variant="subtle"
                              color="gray"
                              size="sm"
                              onClick={() => {
                                void schedulesApi.deleteMember(item.id)
                                  .then(() => schedulesApi.members({ department: departmentId! }))
                                  .then(setMembers)
                                  .catch((err) => fb.fromError(err, t.schedules.error));
                              }}
                            >
                              <IconTrash size={14} />
                            </ActionIcon>
                          ) : null}
                        </Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              )}
            </Tabs.Panel>

            <Tabs.Panel value="swaps">
              {swaps.length === 0 ? (
                <Card withBorder p="xl">
                  <EmptyState
                    variant="center"
                    icon={<IconArrowsExchange size={24} />}
                    title={t.schedules.emptySwaps}
                  />
                </Card>
              ) : (
                <Stack gap="sm">
                  {swaps.map((swap) => {
                    const isSubstitute = myDepartmentMember?.id === swap.substitute;
                    const isRequester = swap.requested_by === user?.id;
                    const open = ['PENDING', 'AWAITING_SUBSTITUTE', 'AWAITING_APPROVAL']
                      .includes(swap.state);
                    return (
                      <Card key={swap.id} withBorder p="md">
                        <Group justify="space-between" align="flex-start">
                          <Stack gap={2}>
                            <Text fw={600}>
                              {swap.allocation_member_name}
                              {swap.substitute_name ? ` → ${swap.substitute_name}` : ''}
                            </Text>
                            <Text size="xs" c="dimmed">
                              {formatDateTime(swap.requested_at)}
                              {swap.reason ? ` · ${swap.reason}` : ''}
                            </Text>
                          </Stack>
                          <Badge color={SWAP_COLORS[swap.state]} variant="light">
                            {swap.state_display}
                          </Badge>
                        </Group>
                        {open ? (
                          <Group justify="flex-end" mt="sm" gap="xs">
                            {(isSubstitute || isDeptManager) ? (
                              <>
                                <Button
                                  size="compact-sm"
                                  variant="light"
                                  color="green"
                                  onClick={() => handleSwapAction(swap, 'accept')}
                                >
                                  {t.schedules.acceptSwap}
                                </Button>
                                <Button
                                  size="compact-sm"
                                  variant="light"
                                  color="red"
                                  onClick={() => handleSwapAction(swap, 'decline')}
                                >
                                  {t.schedules.declineSwap}
                                </Button>
                              </>
                            ) : null}
                            {isDeptManager ? (
                              <Button
                                size="compact-sm"
                                onClick={() => handleSwapAction(swap, 'approve')}
                              >
                                {t.schedules.approveSwap}
                              </Button>
                            ) : null}
                            {(isRequester || isDeptManager) ? (
                              <Button
                                size="compact-sm"
                                variant="subtle"
                                color="gray"
                                onClick={() => handleSwapAction(swap, 'cancel')}
                              >
                                {t.schedules.cancelSwap}
                              </Button>
                            ) : null}
                          </Group>
                        ) : null}
                      </Card>
                    );
                  })}
                </Stack>
              )}
            </Tabs.Panel>

            <Tabs.Panel value="unavailabilities">
              <Group justify="flex-end" mb="sm">
                <Button
                  size="compact-sm"
                  variant="light"
                  leftSection={<IconPlus size={14} />}
                  disabled={!isDeptManager && !myDepartmentMember}
                  onClick={() => setUnavailabilityModal(true)}
                >
                  {t.schedules.addUnavailability}
                </Button>
              </Group>
              {unavailabilities.length === 0 ? (
                <Card withBorder p="xl">
                  <EmptyState
                    variant="center"
                    icon={<IconCalendarTime size={24} />}
                    title={t.schedules.emptyUnavailabilities}
                  />
                </Card>
              ) : (
                <Stack gap="sm">
                  {unavailabilities.map((item) => {
                    const canDelete =
                      isDeptManager || item.department_member === myDepartmentMember?.id;
                    return (
                      <Card key={item.id} withBorder p="md">
                        <Group justify="space-between" align="flex-start">
                          <Stack gap={2}>
                            <Text fw={600}>{item.member_name}</Text>
                            <Text size="xs" c="dimmed">
                              {formatDateTime(item.start_at)}
                              {' — '}
                              {formatDateTime(item.end_at)}
                            </Text>
                            {item.reason ? (
                              <Text size="sm">{item.reason}</Text>
                            ) : null}
                          </Stack>
                          {canDelete ? (
                            <Tooltip label={t.common.delete}>
                              <ActionIcon
                                variant="subtle"
                                color="gray"
                                size="sm"
                                onClick={() => { void handleDeleteUnavailability(item); }}
                              >
                                <IconTrash size={14} />
                              </ActionIcon>
                            </Tooltip>
                          ) : null}
                        </Group>
                      </Card>
                    );
                  })}
                </Stack>
              )}
            </Tabs.Panel>

            {isDeptManager ? (
              <Tabs.Panel value="settings">
                <SimpleGrid cols={{ base: 1, md: 2 }}>
                  <Card withBorder p="md">
                    <Title order={6} mb="sm">{t.schedules.roles}</Title>
                    <Stack gap="xs">
                      {roles.map((role) => (
                        <Group key={role.id} justify="space-between">
                          <Text size="sm">{role.name}</Text>
                          <ActionIcon
                            variant="subtle"
                            color="gray"
                            size="sm"
                            onClick={() => handleDeleteRole(role)}
                          >
                            <IconTrash size={14} />
                          </ActionIcon>
                        </Group>
                      ))}
                      <RoleForm onSubmit={handleCreateRole} label={t.schedules.newRole} />
                    </Stack>
                  </Card>
                  <Card withBorder p="md">
                    <Title order={6} mb="sm">{t.schedules.departments}</Title>
                    <Stack gap={4}>
                      <Text size="sm">
                        {department?.name}
                      </Text>
                      <Text size="xs" c="dimmed">
                        {t.schedules.newDepartment}: {department?.color}
                      </Text>
                      <Group mt="sm">
                        <Button
                          size="xs"
                          variant="light"
                          onClick={() => setDepartmentModal(true)}
                        >
                          {t.schedules.newDepartment}
                        </Button>
                      </Group>
                    </Stack>
                  </Card>
                </SimpleGrid>
              </Tabs.Panel>
            ) : null}

            {isDeptManager ? (
              <Tabs.Panel value="reports">
                <Group justify="space-between" mb="sm">
                  <Title order={5}>{t.schedules.attendanceReport}</Title>
                  <Group gap="xs">
                    <Button
                      size="compact-sm"
                      variant="light"
                      onClick={() => { void handleExportReport('csv'); }}
                    >
                      {t.schedules.exportCsv}
                    </Button>
                    <Button
                      size="compact-sm"
                      variant="light"
                      onClick={() => { void handleExportReport('pdf'); }}
                    >
                      {t.schedules.exportPdf}
                    </Button>
                  </Group>
                </Group>
                {reportLoading || !report ? (
                  <Text size="sm" c="dimmed">{t.common.loading}</Text>
                ) : (
                  <Stack gap="md">
                    <SimpleGrid cols={{ base: 2, md: 4 }}>
                      <Card withBorder p="sm">
                        <Text size="xs" c="dimmed">
                          {t.schedules.reportAllocations}
                        </Text>
                        <Title order={4}>{report.totals.allocations}</Title>
                      </Card>
                      <Card withBorder p="sm">
                        <Text size="xs" c="dimmed">
                          {t.schedules.reportConfirmed}
                        </Text>
                        <Title order={4}>{report.totals.confirmed}</Title>
                      </Card>
                      <Card withBorder p="sm">
                        <Text size="xs" c="dimmed">
                          {t.schedules.reportPresent}
                        </Text>
                        <Title order={4}>{report.totals.present}</Title>
                      </Card>
                      <Card withBorder p="sm">
                        <Text size="xs" c="dimmed">
                          {t.schedules.reportAbsent}
                        </Text>
                        <Title order={4}>{report.totals.absent}</Title>
                      </Card>
                    </SimpleGrid>
                    {report.rows.length === 0 ? (
                      <Card withBorder p="xl">
                        <EmptyState
                          variant="center"
                          icon={<IconCalendarTime size={24} />}
                          title={t.schedules.emptyReport}
                        />
                      </Card>
                    ) : (
                      <Table.ScrollContainer minWidth={600}>
                        <Table verticalSpacing={4} horizontalSpacing={4}>
                          <Table.Thead>
                            <Table.Tr>
                              <Table.Th>{t.schedules.member}</Table.Th>
                              <Table.Th>{t.schedules.level}</Table.Th>
                              <Table.Th>{t.schedules.reportTotal}</Table.Th>
                              <Table.Th>{t.schedules.reportConfirmed}</Table.Th>
                              <Table.Th>{t.schedules.reportPresent}</Table.Th>
                              <Table.Th>{t.schedules.reportAbsent}</Table.Th>
                              <Table.Th>{t.schedules.reportPending}</Table.Th>
                            </Table.Tr>
                          </Table.Thead>
                          <Table.Tbody>
                            {report.rows.map((row) => (
                              <Table.Tr key={row.department_member_id}>
                                <Table.Td>{row.member_name}</Table.Td>
                                <Table.Td>{row.level}</Table.Td>
                                <Table.Td>{row.total}</Table.Td>
                                <Table.Td>{row.confirmed}</Table.Td>
                                <Table.Td>{row.present}</Table.Td>
                                <Table.Td>{row.absent}</Table.Td>
                                <Table.Td>{row.attendance_pending}</Table.Td>
                              </Table.Tr>
                            ))}
                          </Table.Tbody>
                        </Table>
                      </Table.ScrollContainer>
                    )}
                  </Stack>
                )}
              </Tabs.Panel>
            ) : null}
          </Tabs>
        )}

        <DepartmentModal
          opened={departmentModal}
          onClose={() => setDepartmentModal(false)}
          onSubmit={handleCreateDepartment}
        />
        <ActivityModal
          opened={activityModal}
          onClose={() => setActivityModal(false)}
          onSubmit={handleCreateActivity}
        />
        <RecurrenceModal
          opened={recurrenceModal}
          onClose={() => setRecurrenceModal(false)}
          onSubmit={handleGenerateRecurrence}
        />
        <MemberModal
          opened={memberModal}
          onClose={() => setMemberModal(false)}
          members={churchMembers}
          onSubmit={handleCreateMember}
        />
        <ScheduleModal
          opened={scheduleModal}
          onClose={() => setScheduleModal(false)}
          activities={activityOptions}
          onSubmit={handleCreateSchedule}
        />
        <AllocationModal
          opened={allocationFor !== null}
          onClose={() => setAllocationFor(null)}
          memberOptions={memberOptions}
          roleOptions={roleOptions}
          onSubmit={handleCreateAllocation}
        />
        <SwapModal
          opened={swapFor !== null}
          onClose={() => setSwapFor(null)}
          memberOptions={memberOptions.filter(
            (option) => Number(option.value) !== swapFor?.department_member,
          )}
          onSubmit={handleCreateSwap}
        />

        <UnavailabilityModal
          opened={unavailabilityModal}
          onClose={() => setUnavailabilityModal(false)}
          memberOptions={memberOptions}
          lockedMemberId={isDeptManager ? null : myDepartmentMember?.id ?? null}
          onSubmit={handleCreateUnavailability}
        />

        <Modal
          opened={whatsappFor != null}
          onClose={() => {
            setWhatsappFor(null);
            setWhatsappLinks([]);
          }}
          title={t.schedules.whatsappTitle}
          centered
          size="lg"
        >
          <Stack gap="sm">
            {whatsappFor ? (
              <Text size="sm" c="dimmed">{whatsappFor.activity_title}</Text>
            ) : null}
            {whatsappLinks.length === 0 ? (
              <Text size="sm" c="dimmed">{t.schedules.whatsappEmpty}</Text>
            ) : (
              whatsappLinks.map((link) => (
                <Group key={link.allocation_id} justify="space-between">
                  <Text size="sm">{link.member_name}</Text>
                  {link.url ? (
                    <Button
                      size="compact-sm"
                      color="green"
                      leftSection={<IconBrandWhatsapp size={14} />}
                      onClick={() => window.open(link.url ?? '', '_blank', 'noopener')}
                    >
                      {t.schedules.whatsappOpen}
                    </Button>
                  ) : (
                    <Text size="xs" c="dimmed">{t.schedules.whatsappNoPhone}</Text>
                  )}
                </Group>
              ))
            )}
          </Stack>
        </Modal>

        <Modal
          opened={historyFor != null}
          onClose={() => {
            setHistoryFor(null);
            setRevisions([]);
          }}
          title={t.schedules.revisions}
          centered
          size="lg"
        >
          <Stack gap="sm">
            {historyFor ? (
              <Text size="sm" c="dimmed">{historyFor.activity_title}</Text>
            ) : null}
            {revisions.length === 0 ? (
              <Text size="sm" c="dimmed">{t.schedules.noRevisions}</Text>
            ) : (
              <Table>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{t.schedules.version}</Table.Th>
                    <Table.Th>{t.common.date}</Table.Th>
                    <Table.Th>{t.schedules.reason}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {revisions.map((revision) => (
                    <Table.Tr key={revision.id}>
                      <Table.Td>v{revision.version}</Table.Td>
                      <Table.Td>{formatDateTime(revision.created_at)}</Table.Td>
                      <Table.Td>{revision.reason || '—'}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            )}
          </Stack>
        </Modal>
      </Layout>
    </AuthGuard>
  );
}

function RoleForm({
  onSubmit,
  label,
}: {
  onSubmit: (name: string) => void;
  label: string;
}) {
  const [name, setName] = useState('');
  return (
    <Group gap="xs" align="flex-end">
      <TextInput
        label={label}
        value={name}
        onChange={(event) => setName(event.currentTarget.value)}
        size="xs"
        style={{ flex: 1 }}
      />
      <Button
        size="xs"
        variant="light"
        disabled={!name.trim()}
        onClick={() => {
          onSubmit(name.trim());
          setName('');
        }}
      >
        <IconPlus size={14} />
      </Button>
    </Group>
  );
}

function DepartmentModal({
  opened,
  onClose,
  onSubmit,
}: {
  opened: boolean;
  onClose: () => void;
  onSubmit: (payload: { name: string; color: string }) => void;
}) {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [color, setColor] = useState('#7c3aed');
  return (
    <Modal opened={opened} onClose={onClose} title={t.schedules.newDepartment} centered>
      <Stack gap="md">
        <TextInput
          label={t.schedules.departmentName}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
        />
        <TextInput
          label={t.schedules.departments}
          value={color}
          onChange={(event) => setColor(event.currentTarget.value)}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>{t.common.cancel}</Button>
          <Button
            disabled={!name.trim()}
            onClick={() => { onSubmit({ name: name.trim(), color }); setName(''); }}
          >
            {t.common.save}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function ActivityModal({
  opened,
  onClose,
  onSubmit,
}: {
  opened: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    start_at: string;
    end_at: string | null;
    location: string;
  }) => void;
}) {
  const { t } = useLanguage();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState<string | null>(new Date().toISOString().slice(0, 10));
  const [startTime, setStartTime] = useState('19:00');
  const [endTime, setEndTime] = useState('21:00');
  const [location, setLocation] = useState('');
  const startAt = toIso(date, startTime);
  const endAt = toIso(date, endTime);
  return (
    <Modal opened={opened} onClose={onClose} title={t.schedules.newActivity} centered size="lg">
      <Stack gap="md">
        <TextInput
          label={t.schedules.activityTitle}
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
        />
        <Group grow>
          <DateInput label={t.schedules.startAt} value={date} onChange={setDate} valueFormat="DD/MM/YYYY" />
          <TextInput label={t.schedules.startAt} value={startTime} onChange={(event) => setStartTime(event.currentTarget.value)} placeholder="HH:MM" />
          <TextInput label={t.schedules.endAt} value={endTime} onChange={(event) => setEndTime(event.currentTarget.value)} placeholder="HH:MM" />
        </Group>
        <TextInput
          label={t.schedules.location}
          value={location}
          onChange={(event) => setLocation(event.currentTarget.value)}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>{t.common.cancel}</Button>
          <Button
            disabled={!title.trim() || !startAt}
            onClick={() => {
              if (!startAt) return;
              onSubmit({ title: title.trim(), start_at: startAt, end_at: endAt, location });
              setTitle('');
            }}
          >
            {t.common.save}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function MemberModal({
  opened,
  onClose,
  members,
  onSubmit,
}: {
  opened: boolean;
  onClose: () => void;
  members: Member[];
  onSubmit: (payload: { member: number; level: string }) => void;
}) {
  const { t } = useLanguage();
  const [memberId, setMemberId] = useState<string | null>(null);
  const [level, setLevel] = useState('COLLABORATOR');
  const options = members.map((item) => ({
    value: String(item.id),
    label: item.name || item.email || String(item.id),
  }));
  return (
    <Modal opened={opened} onClose={onClose} title={t.schedules.addMember} centered>
      <Stack gap="md">
        <Select
          label={t.schedules.selectMember}
          data={options}
          value={memberId}
          onChange={setMemberId}
          searchable
        />
        <Select
          label={t.schedules.level}
          data={[
            { value: 'COLLABORATOR', label: 'Colaborador' },
            { value: 'COORDINATOR', label: 'Coordenador(a)' },
            { value: 'LEADER', label: 'Líder' },
          ]}
          value={level}
          onChange={(value) => setLevel(value || 'COLLABORATOR')}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>{t.common.cancel}</Button>
          <Button
            disabled={!memberId}
            onClick={() => {
              if (!memberId) return;
              onSubmit({ member: Number(memberId), level });
              setMemberId(null);
            }}
          >
            {t.common.save}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function ScheduleModal({
  opened,
  onClose,
  activities,
  onSubmit,
}: {
  opened: boolean;
  onClose: () => void;
  activities: { value: string; label: string }[];
  onSubmit: (payload: { activity: number; period_start: string; period_end: string }) => void;
}) {
  const { t } = useLanguage();
  const [activityId, setActivityId] = useState<string | null>(null);
  const [periodStart, setPeriodStart] = useState<string | null>(new Date().toISOString().slice(0, 10));
  const [periodEnd, setPeriodEnd] = useState<string | null>(new Date().toISOString().slice(0, 10));
  return (
    <Modal opened={opened} onClose={onClose} title={t.schedules.newSchedule} centered>
      <Stack gap="md">
        <Select
          label={t.schedules.selectActivity}
          data={activities}
          value={activityId}
          onChange={setActivityId}
          searchable
        />
        <Group grow>
          <DateInput label={t.schedules.periodStart} value={periodStart} onChange={setPeriodStart} valueFormat="DD/MM/YYYY" />
          <DateInput label={t.schedules.periodEnd} value={periodEnd} onChange={setPeriodEnd} valueFormat="DD/MM/YYYY" />
        </Group>
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>{t.common.cancel}</Button>
          <Button
            disabled={!activityId || !periodStart || !periodEnd}
            onClick={() => {
              if (!activityId || !periodStart || !periodEnd) return;
              onSubmit({
                activity: Number(activityId),
                period_start: periodStart,
                period_end: periodEnd,
              });
              setActivityId(null);
            }}
          >
            {t.common.save}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function AllocationModal({
  opened,
  onClose,
  memberOptions,
  roleOptions,
  onSubmit,
}: {
  opened: boolean;
  onClose: () => void;
  memberOptions: { value: string; label: string }[];
  roleOptions: { value: string; label: string }[];
  onSubmit: (payload: { department_member: number; role: number }) => void;
}) {
  const { t } = useLanguage();
  const [memberId, setMemberId] = useState<string | null>(null);
  const [roleId, setRoleId] = useState<string | null>(null);
  return (
    <Modal opened={opened} onClose={onClose} title={t.schedules.addAllocation} centered>
      <Stack gap="md">
        <Select
          label={t.schedules.selectMember}
          data={memberOptions}
          value={memberId}
          onChange={setMemberId}
          searchable
        />
        <Select
          label={t.schedules.selectRole}
          data={roleOptions}
          value={roleId}
          onChange={setRoleId}
          searchable
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>{t.common.cancel}</Button>
          <Button
            disabled={!memberId || !roleId}
            onClick={() => {
              if (!memberId || !roleId) return;
              onSubmit({ department_member: Number(memberId), role: Number(roleId) });
              setMemberId(null);
              setRoleId(null);
            }}
          >
            {t.common.save}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function SwapModal({
  opened,
  onClose,
  memberOptions,
  onSubmit,
}: {
  opened: boolean;
  onClose: () => void;
  memberOptions: { value: string; label: string }[];
  onSubmit: (payload: { substitute: number | null; reason: string }) => void;
}) {
  const { t } = useLanguage();
  const [substitute, setSubstitute] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  return (
    <Modal opened={opened} onClose={onClose} title={t.schedules.requestSwap} centered>
      <Stack gap="md">
        <Select
          label={t.schedules.substitute}
          data={memberOptions}
          value={substitute}
          onChange={setSubstitute}
          searchable
          clearable
        />
        <Textarea
          label={t.schedules.reason}
          value={reason}
          onChange={(event) => setReason(event.currentTarget.value)}
          autosize
          minRows={2}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>{t.common.cancel}</Button>
          <Button
            onClick={() => {
              onSubmit({
                substitute: substitute ? Number(substitute) : null,
                reason: reason.trim(),
              });
              setSubstitute(null);
              setReason('');
            }}
          >
            {t.common.save}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function UnavailabilityModal({
  opened,
  onClose,
  memberOptions,
  lockedMemberId,
  onSubmit,
}: {
  opened: boolean;
  onClose: () => void;
  memberOptions: { value: string; label: string }[];
  lockedMemberId: number | null;
  onSubmit: (payload: {
    department_member: number;
    start_at: string;
    end_at: string;
    reason: string;
  }) => void;
}) {
  const { t } = useLanguage();
  const today = new Date().toISOString().slice(0, 10);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState<string | null>(today);
  const [startTime, setStartTime] = useState('00:00');
  const [endDate, setEndDate] = useState<string | null>(today);
  const [endTime, setEndTime] = useState('23:59');
  const [reason, setReason] = useState('');
  const effectiveMember = lockedMemberId != null ? String(lockedMemberId) : memberId;
  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t.schedules.addUnavailability}
      centered
    >
      <Stack gap="md">
        {lockedMemberId == null ? (
          <Select
            label={t.schedules.selectMember}
            data={memberOptions}
            value={memberId}
            onChange={setMemberId}
            searchable
          />
        ) : null}
        <Group grow>
          <DateInput
            label={t.schedules.unavailabilityStart}
            value={startDate}
            onChange={setStartDate}
            valueFormat="DD/MM/YYYY"
          />
          <TextInput
            label={t.schedules.unavailabilityTime}
            value={startTime}
            onChange={(event) => setStartTime(event.currentTarget.value)}
            placeholder="00:00"
          />
        </Group>
        <Group grow>
          <DateInput
            label={t.schedules.unavailabilityEnd}
            value={endDate}
            onChange={setEndDate}
            valueFormat="DD/MM/YYYY"
          />
          <TextInput
            label={t.schedules.unavailabilityTime}
            value={endTime}
            onChange={(event) => setEndTime(event.currentTarget.value)}
            placeholder="23:59"
          />
        </Group>
        <Textarea
          label={t.schedules.reason}
          value={reason}
          onChange={(event) => setReason(event.currentTarget.value)}
          autosize
          minRows={2}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>{t.common.cancel}</Button>
          <Button
            disabled={!effectiveMember || !startDate || !endDate}
            onClick={() => {
              const startAt = toIso(startDate, startTime);
              const endAt = toIso(endDate, endTime);
              if (!effectiveMember || !startAt || !endAt) return;
              onSubmit({
                department_member: Number(effectiveMember),
                start_at: startAt,
                end_at: endAt,
                reason: reason.trim(),
              });
              setMemberId(null);
              setReason('');
            }}
          >
            {t.common.save}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

const WEEKDAY_OPTIONS = [
  { value: '0', label: 'Seg' },
  { value: '1', label: 'Ter' },
  { value: '2', label: 'Qua' },
  { value: '3', label: 'Qui' },
  { value: '4', label: 'Sex' },
  { value: '5', label: 'Sab' },
  { value: '6', label: 'Dom' },
];

function RecurrenceModal({
  opened,
  onClose,
  onSubmit,
}: {
  opened: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    title: string;
    start_date: string;
    end_date: string;
    weekdays: number[];
    start_time: string;
    duration_minutes: number;
    location: string;
  }) => void;
}) {
  const { t } = useLanguage();
  const today = new Date().toISOString().slice(0, 10);
  const [title, setTitle] = useState('');
  const [startDate, setStartDate] = useState<string | null>(today);
  const [endDate, setEndDate] = useState<string | null>(today);
  const [weekdays, setWeekdays] = useState<string[]>([]);
  const [startTime, setStartTime] = useState('10:00');
  const [duration, setDuration] = useState('60');
  const [location, setLocation] = useState('');
  return (
    <Modal opened={opened} onClose={onClose} title={t.schedules.recurrence} centered size="lg">
      <Stack gap="md">
        <TextInput
          label={t.schedules.recurrenceTitle}
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
        />
        <Group grow>
          <DateInput
            label={t.schedules.periodStart}
            value={startDate}
            onChange={setStartDate}
            valueFormat="DD/MM/YYYY"
          />
          <DateInput
            label={t.schedules.periodEnd}
            value={endDate}
            onChange={setEndDate}
            valueFormat="DD/MM/YYYY"
          />
        </Group>
        <MultiSelect
          label={t.schedules.recurrenceWeekdays}
          data={WEEKDAY_OPTIONS}
          value={weekdays}
          onChange={setWeekdays}
          clearable
        />
        <Group grow>
          <TextInput
            label={t.schedules.recurrenceTime}
            value={startTime}
            onChange={(event) => setStartTime(event.currentTarget.value)}
            placeholder="10:00"
          />
          <TextInput
            label={t.schedules.recurrenceDuration}
            value={duration}
            onChange={(event) => setDuration(event.currentTarget.value)}
            type="number"
          />
        </Group>
        <TextInput
          label={t.schedules.location}
          value={location}
          onChange={(event) => setLocation(event.currentTarget.value)}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>{t.common.cancel}</Button>
          <Button
            disabled={!title || !startDate || !endDate || weekdays.length === 0}
            onClick={() => {
              if (!title || !startDate || !endDate || weekdays.length === 0) return;
              onSubmit({
                title: title.trim(),
                start_date: startDate,
                end_date: endDate,
                weekdays: weekdays.map((value) => Number(value)),
                start_time: startTime,
                duration_minutes: Number(duration) || 0,
                location: location.trim(),
              });
              setTitle('');
              setWeekdays([]);
            }}
          >
            {t.common.save}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
