import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Accordion,
  ActionIcon,
  Avatar,
  Badge,
  Box,
  Button,
  Checkbox,
  Group,
  Grid,
  Menu,
  Modal,
  Paper,
  Progress,
  ScrollArea,
  SegmentedControl,
  Select,
  SimpleGrid,
  Stack,
  Switch,
  Table,
  Tabs,
  Text,
  TextInput,
  Tooltip,
  UnstyledButton,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import {
  IconArrowDownRight,
  IconArrowUpRight,
  IconBrandWhatsapp,
  IconCalendarEvent,
  IconChecklist,
  IconClipboardCheck,
  IconDeviceFloppy,
  IconDotsVertical,
  IconFileSpreadsheet,
  IconMinus,
  IconPencil,
  IconPhone,
  IconPlus,
  IconReportAnalytics,
  IconSearch,
  IconSchool,
  IconTrash,
  IconTrendingDown,
  IconTrendingUp,
  IconUser,
  IconUsers,
} from '@tabler/icons-react';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import AuthGuard from '../components/AuthGuard';
import FilterDrawer from '../components/FilterDrawer';
import { MonthYearPicker } from '../components/MonthYearPicker';
import Layout from '../components/Layout';
import MobileListToolbar from '../components/MobileListToolbar';
import SundaySchoolSessionModal from '../components/SundaySchoolSessionModal';
import {
  SkeletonAccordionRows,
  SkeletonEntityCards,
  SkeletonTableOnly,
} from '../components/LoadingSkeleton';
import { useIsCompactList } from '../hooks/useListBreakpoint';
import { useLanguage } from '../i18n';
import { accountsApi } from '../api/accounts';
import { saveBlob } from '../api/finance';
import { formatBRL, maskPhone, toUpperCamelWords } from '../utils/format';
import type {
  SundaySchoolCategory,
  SundaySchoolClass,
  SundaySchoolClassPayload,
  SundaySchoolClassReport,
  SundaySchoolEnrollment,
  SundaySchoolMonthlyReport,
  SundaySchoolSession,
  SundaySchoolWhatsAppRow,
} from '../types';
import { useFeedback } from '../hooks/useFeedback';

function nextSundayKey(): string {
  const d = new Date();
  const dow = d.getDay();
  const diff = dow === 0 ? 7 : 7 - dow;
  const n = new Date(d);
  n.setDate(n.getDate() + diff);
  const mm = String(n.getMonth() + 1).padStart(2, '0');
  const dd = String(n.getDate()).padStart(2, '0');
  return `${n.getFullYear()}-${mm}-${dd}`;
}

function formatKey(value: string): string {
  if (!value) return value;
  const [y, m, d] = value.split('-');
  if (!y || !m || !d) return value;
  return `${d}/${m}/${y}`;
}

const CATEGORY_OPTIONS: { value: SundaySchoolCategory; key: string }[] = [
  { value: 'CHILDREN', key: 'categoryChildren' },
  { value: 'TEENS', key: 'categoryTeens' },
  { value: 'YOUTH', key: 'categoryYouth' },
  { value: 'ADULTS', key: 'categoryAdults' },
  { value: 'COUPLES', key: 'categoryCouples' },
  { value: 'DISCIPLESHIP', key: 'categoryDiscipleship' },
];

const CATEGORY_COLORS: Record<SundaySchoolCategory, string> = {
  CHILDREN: 'pink',
  TEENS: 'violet',
  YOUTH: 'cyan',
  ADULTS: 'blue',
  COUPLES: 'grape',
  DISCIPLESHIP: 'teal',
};

function frequencyTone(percent: number) {
  if (percent >= 80) return { color: 'teal', label: 'high', Icon: IconTrendingUp };
  if (percent >= 60) return { color: 'blue', label: 'good', Icon: IconArrowUpRight };
  if (percent >= 40) return { color: 'yellow', label: 'mid', Icon: IconMinus };
  if (percent >= 20) return { color: 'orange', label: 'low', Icon: IconArrowDownRight };
  return { color: 'red', label: 'verylow', Icon: IconTrendingDown };
}

export default function SundaySchoolPage() {
  const { t } = useLanguage();
  const [tab, setTab] = useState<string | null>('classes');
  const [enrollClassId, setEnrollClassId] = useState<number | null>(null);

  return (
    <AuthGuard roles={['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'PROFESSOR_EBD', 'LIDER']}>
      <Layout>
        <PageHeader title={t.sundaySchool.title} description={t.sundaySchool.subtitle} />
        <Tabs value={tab} onChange={(v) => {
          setEnrollClassId(null);
          setTab(v);
        }} variant="default" mb="lg">
          <Tabs.List style={{ flexWrap: 'nowrap', overflowX: 'auto', overflowY: 'hidden' }}>
            <Tabs.Tab value="classes" style={{ flexShrink: 0, whiteSpace: 'nowrap' }} leftSection={<IconChecklist size={16} />}>
              {t.sundaySchool.tabClasses}
            </Tabs.Tab>
            <Tabs.Tab value="students" style={{ flexShrink: 0, whiteSpace: 'nowrap' }} leftSection={<IconUsers size={16} />}>
              {t.sundaySchool.tabStudents}
            </Tabs.Tab>
            <Tabs.Tab value="calls" style={{ flexShrink: 0, whiteSpace: 'nowrap' }} leftSection={<IconClipboardCheck size={16} />}>
              {t.sundaySchool.tabCalls}
            </Tabs.Tab>
            <Tabs.Tab value="report" style={{ flexShrink: 0, whiteSpace: 'nowrap' }} leftSection={<IconReportAnalytics size={16} />}>
              {t.sundaySchool.tabReport}
            </Tabs.Tab>
          </Tabs.List>
        </Tabs>
        {tab === 'classes' ? <ClassesTab
          onEnroll={(id) => {
            setEnrollClassId(id);
            setTab('students');
          }}
        /> : null}
        {tab === 'calls' ? <CallsTab /> : null}
        {tab === 'report' ? <ReportTab /> : null}
        {tab === 'students' ? <StudentsTab enrollClassId={enrollClassId} /> : null}
      </Layout>
    </AuthGuard>
  );
}

function ClassesTab({ onEnroll }: { onEnroll: (classId: number) => void }) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [classes, setClasses] = useState<SundaySchoolClass[]>([]);
  const [loading, setLoading] = useState(true);
  const [classSearch, setClassSearch] = useState('');
  const [classCategoryFilter, setClassCategoryFilter] = useState<string>('ALL');
  const [activeOnly, setActiveOnly] = useState(false);
  const [classFiltersOpen, setClassFiltersOpen] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<SundaySchoolClass | null>(null);
  const [deleting, setDeleting] = useState<SundaySchoolClass | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [callRollFor, setCallRollFor] = useState<SundaySchoolClass | null>(null);
  const [callRollDate, setCallRollDate] = useState<string | null>(nextSundayKey());
  const [sessionClass, setSessionClass] = useState<SundaySchoolClass | null>(null);
  const [sessionDate, setSessionDate] = useState('');
  const [announceFor, setAnnounceFor] = useState<SundaySchoolClass | null>(null);
  const [summary, setSummary] = useState<{ active_classes: number; enrolled_total: number; present_today: number } | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      accountsApi.sundaySchoolClasses({ year, month }),
      accountsApi.sundaySchoolSummary({ year, month }).catch(() => null),
    ])
      .then(([cls, sum]) => {
        setClasses(cls);
        setSummary(sum);
      })
      .catch(() => fb.error(t.sundaySchool.noReportData))
      .finally(() => setLoading(false));
  }, [t.sundaySchool.noReportData, year, month]);

  useEffect(() => {
    load();
  }, [load]);

  const filteredClasses = useMemo(() => {
    const q = classSearch.trim().toLowerCase();
    return classes.filter((c) => {
      if (classCategoryFilter !== 'ALL' && c.category !== classCategoryFilter)
        return false;
      if (activeOnly && !c.is_active) return false;
      if (!q) return true;
      return (
        (c.name || '').toLowerCase().includes(q) ||
        (c.teacher_name || '').toLowerCase().includes(q) ||
        (c.room_location || '').toLowerCase().includes(q)
      );
    });
  }, [classes, classSearch, classCategoryFilter, activeOnly]);

  const classFilterCount =
    (classCategoryFilter !== 'ALL' ? 1 : 0) + (activeOnly ? 1 : 0);

  const categoryLabel = (cat: SundaySchoolCategory) => {
    switch (cat) {
      case 'CHILDREN':
        return t.sundaySchool.categoryChildren;
      case 'TEENS':
        return t.sundaySchool.categoryTeens;
      case 'YOUTH':
        return t.sundaySchool.categoryYouth;
      case 'ADULTS':
        return t.sundaySchool.categoryAdults;
      case 'COUPLES':
        return t.sundaySchool.categoryCouples;
      case 'DISCIPLESHIP':
        return t.sundaySchool.categoryDiscipleship;
    }
  };

  const activeCount = summary?.active_classes ?? classes.filter((c) => c.is_active).length;
  const enrolledCount = summary?.enrolled_total ?? classes.reduce((acc, c) => acc + (c.enrollment_count || 0), 0);
  const classesWithFreq = classes.filter((c) => (c.month_sessions_count ?? 0) > 0);
  const avgFrequency = classesWithFreq.length
    ? Math.round(classesWithFreq.reduce((acc, c) => acc + (c.month_presence_percent || 0), 0) / classesWithFreq.length)
    : null;
  const tone = avgFrequency === null ? null : frequencyTone(avgFrequency);

  return (
    <Stack gap="md">
      <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="sm">
        <Paper withBorder p="sm" radius="md">
          <Group justify="space-between" align="flex-start" wrap="nowrap">
            <Box>
              <Text size="xs" c="dimmed" tt="uppercase" fw={700}>{t.sundaySchool.avgFrequency}</Text>
              <Text fw={700} size="xl" c={tone?.color ?? 'dimmed'}>{avgFrequency === null ? '—' : `${avgFrequency}%`}</Text>
              <Text size="xs" c="dimmed">
                {avgFrequency === null ? t.sundaySchool.noSessionsMonth : `${classesWithFreq.length}/${classes.length || 0}`}
              </Text>
            </Box>
            {tone ? (
              <ActionIcon variant="light" color={tone.color} size="xl" radius="xl" aria-hidden>
                <tone.Icon size={22} />
              </ActionIcon>
            ) : (
              <ActionIcon variant="light" color="gray" size="xl" radius="xl" aria-hidden>
                <IconMinus size={22} />
              </ActionIcon>
            )}
          </Group>
          <Progress value={avgFrequency ?? 0} size="sm" radius="xl" mt="sm" color={tone?.color ?? 'gray'} />
        </Paper>
        <Paper withBorder p="sm" radius="md">
          <Text size="xs" c="dimmed" tt="uppercase" fw={700}>{t.sundaySchool.activeClasses}</Text>
          <Text fw={700} size="xl" c="blue">{activeCount}</Text>
        </Paper>
        <Paper withBorder p="sm" radius="md">
          <Text size="xs" c="dimmed" tt="uppercase" fw={700}>{t.sundaySchool.enrolledStudents}</Text>
          <Text fw={700} size="xl" c="grape">{enrolledCount}</Text>
        </Paper>
      </SimpleGrid>

      {isCompact ? (
        <>
          <MonthYearPicker
            label={`${t.common.month}/${t.common.year}`}
            year={year}
            month={month}
            onChange={(y, m) => { setYear(y); setMonth(m); }}
          />
          <MobileListToolbar
            searchValue={classSearch}
            onSearchChange={setClassSearch}
            searchPlaceholder={t.sundaySchool.searchClass}
            filtersLabel={t.sundaySchool.filtersClasses}
            onOpenFilters={() => setClassFiltersOpen(true)}
            filterCount={classFilterCount}
            primary={
              <Tooltip label={t.sundaySchool.newClass} withArrow>
                <ActionIcon
                  variant="filled"
                  size="lg"
                  onClick={() => { setEditing(null); setFormOpen(true); }}
                  aria-label={t.sundaySchool.newClass}
                  data-testid="new-class"
                >
                  <IconPlus size={18} />
                </ActionIcon>
              </Tooltip>
            }
            testId="ebd-classes-toolbar"
          />
        </>
      ) : (
        <Group justify="space-between" mb="md" wrap="wrap" gap="sm" align="flex-end">
          <Group gap="sm" wrap="wrap" align="flex-end">
            <MonthYearPicker
              label={`${t.common.month}/${t.common.year}`}
              year={year}
              month={month}
              onChange={(y, m) => { setYear(y); setMonth(m); }}
              w={200}
            />
            <TextInput
              placeholder={t.sundaySchool.searchClass}
              value={classSearch}
              onChange={(e) => setClassSearch(e.currentTarget.value)}
              leftSection={<IconSearch size={16} />}
              w={280}
            />
          </Group>
          <Button
            leftSection={<IconPlus size={16} />}
            variant="filled"
            color="blue"
            onClick={() => { setEditing(null); setFormOpen(true); }}
            data-testid="new-class"
          >
            {t.sundaySchool.newClass}
          </Button>
        </Group>
      )}

        {loading ? (
          <SkeletonEntityCards
            count={6}
            cols={{ base: 1, sm: 2, md: 3 }}
            withIcon={false}
            height={64}
          />
        ) : classes.length === 0 ? (
        <EmptyState
          variant="panel"
          icon={<IconSchool size={24} />}
          title={t.sundaySchool.noClasses}
          hint={t.sundaySchool.noClassesHint}
        />
      ) : filteredClasses.length === 0 ? (
        <EmptyState
          variant="panel"
          icon={<IconSearch size={24} />}
          title={t.sundaySchool.noResultsForFilters}
          action={
            <Button
              size="xs"
              variant="subtle"
              onClick={() => {
                setClassSearch('');
                setClassCategoryFilter('ALL');
                setActiveOnly(false);
              }}
            >
              {t.common.clearFilters}
            </Button>
          }
        />
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="md">
          {filteredClasses.map((c) => (
            <Paper
              key={c.id}
              withBorder
              p="sm"
              radius="md"
              shadow="xs"
              style={{ display: 'flex', flexDirection: 'column' }}
            >
              <Group justify="space-between" align="flex-start" mb={6} wrap="nowrap" gap="xs">
                <Box style={{ flex: 1, minWidth: 0 }}>
                  <Badge size="sm" variant="light" color={CATEGORY_COLORS[c.category] || 'gray'} mb={4}>
                    {c.category_display}
                  </Badge>
                  <Text fw={700} size="md" truncate>
                    {c.name}
                  </Text>
                </Box>
                <Menu position="bottom-end" shadow="md">
                  <Menu.Target>
                    <ActionIcon
                      variant="subtle"
                      color="gray"
                      size="lg"
                      style={{ flexShrink: 0 }}
                      aria-label={t.sundaySchool.editClass}
                    >
                      <IconDotsVertical size={18} />
                    </ActionIcon>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item
                      leftSection={<IconPencil size={14} />}
                      onClick={() => {
                        setEditing(c);
                        setFormOpen(true);
                      }}
                    >
                      {t.common.edit}
                    </Menu.Item>
                    <Menu.Item
                      leftSection={<IconTrash size={14} />}
                      color="red"
                      onClick={() => setDeleting(c)}
                    >
                      {t.common.delete}
                    </Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              </Group>

              <Group gap={6} c="dimmed" wrap="nowrap" mb="xs">
                <IconUser size={14} style={{ flexShrink: 0 }} />
                <Text size="xs" c="dimmed" truncate style={{ minWidth: 0 }}>
                  {c.teacher_name || '-'}
                </Text>
                <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>•</Text>
                <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>
                  {t.sundaySchool.studentsCount.replace('{count}', String(c.enrollment_count))}
                </Text>
                {c.room_location ? (
                  <>
                    <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>•</Text>
                    <Text size="xs" c="dimmed" truncate style={{ minWidth: 0 }}>
                      {c.room_location}
                    </Text>
                  </>
                ) : null}
              </Group>

              <Box mb="xs">
                <Group justify="space-between" mb={4}>
                  <Text size="xs" c="dimmed">{t.sundaySchool.classFrequency}</Text>
                  <Text size="xs" fw={600}>{c.month_sessions_count ? `${c.month_presence_percent}%` : t.sundaySchool.noSessionsMonth}</Text>
                </Group>
                <Progress value={c.month_presence_percent || 0} size="sm" radius="xl" color={c.month_presence_percent >= 75 ? 'teal' : c.month_presence_percent >= 50 ? 'yellow' : 'red'} />
              </Box>

              {c.enrollment_count === 0 ? (
                <Paper p="xs" radius="md" bg="var(--mantine-color-default-hover)">
                  <Text size="xs" c="dimmed" mb={6}>
                    {t.sundaySchool.emptyClassHint}
                  </Text>
                  <Button
                    size="xs"
                    variant="default"
                    leftSection={<IconPlus size={14} />}
                    onClick={() => onEnroll(c.id)}
                  >
                    {t.sundaySchool.enrollStudent}
                  </Button>
                </Paper>
              ) : null}

              <Box style={{ flex: 1 }} />

              <Group gap="xs" mt="xs" wrap="nowrap">
                <Button
                  variant="filled"
                  color="blue"
                  leftSection={<IconClipboardCheck size={16} />}
                  disabled={!c.is_active}
                  onClick={() => {
                    setCallRollFor(c);
                    setCallRollDate(nextSundayKey());
                  }}
                  data-testid={`call-roll-${c.id}`}
                  style={{ flex: 1 }}
                >
                  {t.sundaySchool.registerCallShort}
                </Button>
                <Tooltip label={t.sundaySchool.announceWhatsAppHint}>
                  <ActionIcon
                    color="teal"
                    variant="light"
                    size="input-height"
                    disabled={!c.is_active}
                    onClick={() => setAnnounceFor(c)}
                    aria-label={t.sundaySchool.announceWhatsAppHint}
                    data-testid={`announce-${c.id}`}
                  >
                    <IconBrandWhatsapp size={18} />
                  </ActionIcon>
                </Tooltip>
              </Group>
            </Paper>
          ))}
          <UnstyledButton
            onClick={() => { setEditing(null); setFormOpen(true); }}
            style={{ width: '100%' }}
            data-testid="new-class-card"
          >
            <Paper
              withBorder
              p="md"
              radius="md"
              style={{ borderStyle: 'dashed', minHeight: 180, display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <Stack gap={6} align="center">
                <ActionIcon variant="light" size="xl" radius="xl" aria-hidden>
                  <IconPlus size={20} />
                </ActionIcon>
                <Text fw={600}>{t.sundaySchool.newClass}</Text>
              </Stack>
            </Paper>
          </UnstyledButton>
        </SimpleGrid>
      )}

      <ClassFormModal
        opened={formOpen}
        onClose={() => setFormOpen(false)}
        onSaved={() => {
          setFormOpen(false);
          load();
        }}
        editing={editing}
      />

      <Modal
        opened={!!callRollFor}
        onClose={() => setCallRollFor(null)}
        title={t.sundaySchool.registerCall}
        centered
      >
        {callRollFor ? (
          <Stack gap="md">
            <Text size="sm" fw={600}>
              {callRollFor.name}
            </Text>
            <DateInput
              value={callRollDate}
              onChange={setCallRollDate}
              label={t.sundaySchool.selectSunday}
              valueFormat="DD/MM/YYYY"
              clearable={false}
              firstDayOfWeek={0}
            />
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setCallRollFor(null)}>
                {t.sundaySchool.back}
              </Button>
              <Button
                leftSection={<IconCalendarEvent size={16} />}
                disabled={!callRollDate}
                onClick={() => {
                  if (!callRollDate) return;
                  setSessionDate(callRollDate);
                  setSessionClass(callRollFor);
                  setCallRollFor(null);
                }}
                data-testid="open-call-roll"
              >
                {t.sundaySchool.registerCall}
              </Button>
            </Group>
          </Stack>
        ) : null}
      </Modal>

      {sessionClass ? (
        <SundaySchoolSessionModal
          opened={!!sessionClass}
          onClose={() => setSessionClass(null)}
          classId={sessionClass.id}
          className={sessionClass.name}
          date={sessionDate}
          onSaved={load}
        />
      ) : null}

      <AnnounceModal
        sundayClass={announceFor}
        onClose={() => setAnnounceFor(null)}
      />

      <Modal
        opened={!!deleting}
        onClose={() => setDeleting(null)}
        title={t.sundaySchool.deleteClassTitle}
        centered
      >
        <Stack gap="md">
          <Text size="sm">{t.sundaySchool.deleteClassBody}</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setDeleting(null)}>
              {t.common.cancel}
            </Button>
            <Button
              color="red"
              loading={deletingBusy}
              onClick={async () => {
                if (!deleting) return;
                setDeletingBusy(true);
                try {
                  await accountsApi.deleteSundaySchoolClass(deleting.id);
                  fb.success(t.sundaySchool.classDeleted);
                  setDeleting(null);
                  load();
                } catch {
                  fb.error(t.sundaySchool.noReportData);
                } finally {
                  setDeletingBusy(false);
                }
              }}
            >
              {t.common.delete}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <FilterDrawer
        opened={classFiltersOpen}
        onClose={() => setClassFiltersOpen(false)}
        title={t.sundaySchool.filtersClasses}
        clearLabel={t.common.clearFilters}
        clearDisabled={classFilterCount === 0}
        onClear={() => {
          setClassCategoryFilter('ALL');
          setActiveOnly(false);
        }}
        testId="ebd-classes-filters"
      >
        <Select
          label={t.sundaySchool.category}
          data={[
            { value: 'ALL', label: t.sundaySchool.allCategories },
            ...CATEGORY_OPTIONS.map((o) => ({
              value: o.value,
              label: categoryLabel(o.value),
            })),
          ]}
          value={classCategoryFilter}
          onChange={(v) => setClassCategoryFilter(v ?? 'ALL')}
          allowDeselect={false}
        />
        <Switch
          label={t.sundaySchool.activeOnly}
          checked={activeOnly}
          onChange={(e) => setActiveOnly(e.currentTarget.checked)}
        />
      </FilterDrawer>
    </Stack>
  );
}

function ClassFormModal({
  opened,
  onClose,
  onSaved,
  editing,
}: {
  opened: boolean;
  onClose: () => void;
  onSaved: () => void;
  editing: SundaySchoolClass | null;
}) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SundaySchoolCategory | null>('ADULTS');
  const [teacherName, setTeacherName] = useState('');
  const [coTeacherName, setCoTeacherName] = useState('');
  const [roomLocation, setRoomLocation] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!opened) return;
    setName(editing?.name ?? '');
    setCategory(editing?.category ?? 'ADULTS');
    setTeacherName(editing?.teacher_name ?? '');
    setCoTeacherName(editing?.co_teacher_name ?? '');
    setRoomLocation(editing?.room_location ?? '');
    setIsActive(editing?.is_active ?? true);
  }, [opened, editing]);

  const save = async () => {
    if (!name.trim() || !teacherName.trim()) return;
    setSaving(true);
    const payload: SundaySchoolClassPayload = {
      name: toUpperCamelWords(name),
      category: category ?? 'ADULTS',
      teacher_name: toUpperCamelWords(teacherName),
      co_teacher_name: coTeacherName.trim() ? toUpperCamelWords(coTeacherName) : undefined,
      room_location: roomLocation.trim() ? toUpperCamelWords(roomLocation) : undefined,
      is_active: isActive,
    };
    try {
      if (editing) {
        await accountsApi.updateSundaySchoolClass(editing.id, payload);
      } else {
        await accountsApi.createSundaySchoolClass(payload);
      }
      fb.success(t.sundaySchool.classSaved);
      onSaved();
    } catch (err) {
      fb.fromError(err, t.common.toast.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={editing ? t.sundaySchool.editClass : t.sundaySchool.newClass}
      centered
    >
      <Stack gap="sm">
        <TextInput
          label={t.sundaySchool.className}
          placeholder={t.sundaySchool.classNamePlaceholder}
          value={name}
          onChange={(e) => setName(e.currentTarget.value)}
          required
        />
        <Select
          label={t.sundaySchool.category}
          data={CATEGORY_OPTIONS.map((o) => ({
            value: o.value,
            label: t.sundaySchool[o.key as keyof typeof t.sundaySchool],
          }))}
          value={category}
          onChange={(v) => setCategory((v as SundaySchoolCategory) ?? 'ADULTS')}
        />
        <TextInput
          label={t.sundaySchool.teacherName}
          value={teacherName}
          onChange={(e) => setTeacherName(e.currentTarget.value)}
          required
        />
        <TextInput
          label={t.sundaySchool.coTeacherName}
          placeholder={t.sundaySchool.coTeacherName}
          value={coTeacherName}
          onChange={(e) => setCoTeacherName(e.currentTarget.value)}
        />
        <TextInput
          label={t.sundaySchool.roomLocation}
          placeholder={t.sundaySchool.roomLocationPlaceholder}
          value={roomLocation}
          onChange={(e) => setRoomLocation(e.currentTarget.value)}
        />
        <Switch
          label={t.sundaySchool.active}
          checked={isActive}
          onChange={(e) => setIsActive(e.currentTarget.checked)}
          labelPosition="left"
        />
        <Group justify="flex-end" mt="xs">
          <Button variant="default" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button
            leftSection={<IconDeviceFloppy size={16} />}
            loading={saving}
            onClick={save}
          >
            {t.common.save}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function AnnounceModal({
  sundayClass,
  onClose,
}: {
  sundayClass: SundaySchoolClass | null;
  onClose: () => void;
}) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const [topic, setTopic] = useState('');
  const [rows, setRows] = useState<SundaySchoolWhatsAppRow[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [preparedName, setPreparedName] = useState('');

  useEffect(() => {
    if (!sundayClass) return;
    setRows([]);
    setTopic('');
    setPreparedName('');
  }, [sundayClass]);

  const prepare = async () => {
    if (!sundayClass) return;
    setPreparing(true);
    try {
      const data = await accountsApi.prepareSundaySchoolWhatsApp(sundayClass.id, {
        kind: 'EBD_CLASS_ANNOUNCEMENT',
        topic: topic.trim() || undefined,
      });
      setRows(data.rows);
      setPreparedName(data.class_name);
    } catch (err) {
      fb.fromError(err, t.common.toast.saveFailed);
    } finally {
      setPreparing(false);
    }
  };

  return (
    <Modal
      opened={!!sundayClass}
      onClose={onClose}
      title={t.sundaySchool.announceClass}
      centered
      size="lg"
    >
      {sundayClass ? (
        <Stack gap="md">
          <Text size="sm" fw={600}>
            {sundayClass.name}
          </Text>
          <TextInput
            label={t.sundaySchool.topicLabel}
            placeholder={t.sundaySchool.topicPlaceholder}
            value={topic}
            onChange={(e) => setTopic(e.currentTarget.value)}
          />
          <Button
            leftSection={<IconBrandWhatsapp size={16} />}
            color="green"
            loading={preparing}
            onClick={prepare}
            data-testid="prepare-whatsapp"
          >
            {t.sundaySchool.announceClass}
          </Button>

          {rows.length > 0 ? (
            <>
              <Badge color="green" variant="light" style={{ width: 'fit-content' }}>
                {t.sundaySchool.announceDone}
              </Badge>
              <ScrollArea.Autosize mah={320} type="auto">
                <Stack gap="xs">
                  {rows.map((row) => (
                    <Group key={row.enrollment_id} justify="space-between" wrap="wrap" gap="xs">
                      <Text size="sm" truncate style={{ flex: 1, minWidth: 140 }}>
                        {row.student_name}
                      </Text>
                      <Button
                        component="a"
                        href={row.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        size="xs"
                        variant="light"
                        color="green"
                        leftSection={<IconBrandWhatsapp size={14} />}
                      >
                        {t.sundaySchool.openWhatsApp}
                      </Button>
                    </Group>
                  ))}
                </Stack>
              </ScrollArea.Autosize>
            </>
          ) : rows.length === 0 && preparedName ? (
            <Text size="sm" c="dimmed">
              {t.sundaySchool.noStudents}
            </Text>
          ) : null}
        </Stack>
      ) : null}
    </Modal>
  );
}

function StudentsTab({ enrollClassId }: { enrollClassId: number | null }) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const [classes, setClasses] = useState<SundaySchoolClass[]>([]);
  const [classId, setClassId] = useState<string | null>(
    enrollClassId ? String(enrollClassId) : null,
  );
  const [formOpen, setFormOpen] = useState(!!enrollClassId);
  const [selected, setSelected] = useState<number[]>([]);
  const [removing, setRemoving] = useState<SundaySchoolEnrollment | null>(null);
  const [search, setSearch] = useState('');
  const [students, setStudents] = useState<SundaySchoolEnrollment[]>([]);
  const [loading, setLoading] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState<SundaySchoolEnrollment | null>(null);
  const [activeOnly, setActiveOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  useEffect(() => {
    accountsApi
      .sundaySchoolClasses()
      .then((data) => {
        setClasses(data);
        if (data.length > 0) setClassId((prev) => prev ?? String(data[0].id));
      })
      .catch(() => null);
  }, []);

  const load = useCallback(() => {
    if (!classId) return;
    setLoading(true);
    accountsApi
      .sundaySchoolStudents(Number(classId), search.trim() || undefined)
      .then(setStudents)
      .catch(() => fb.error(t.sundaySchool.noReportData))
      .finally(() => setLoading(false));
  }, [classId, search, t.sundaySchool.noReportData]);

  useEffect(() => {
    const h = window.setTimeout(load, 250);
    return () => window.clearTimeout(h);
  }, [load]);

  const filteredStudents = useMemo(() => {
    if (!isCompact || !activeOnly) return students;
    return students.filter((s) => s.is_active);
  }, [students, activeOnly, isCompact]);

  useEffect(() => {
    setSelected([]);
  }, [classId]);

  const selectedCount = filteredStudents.filter((s) => selected.includes(s.id)).length;
  const toggleSelected = (id: number) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const removeStudent = async () => {
    if (!removing) return;
    try {
      await accountsApi.deleteSundaySchoolStudent(removing.sunday_school_class, removing.id);
      fb.success(t.sundaySchool.studentRemoved);
      setRemoving(null);
      load();
    } catch {
      fb.error(t.sundaySchool.noReportData);
    }
  };

  const selectBox = (s: SundaySchoolEnrollment) => (
    <Checkbox
      checked={selected.includes(s.id)}
      onChange={() => toggleSelected(s.id)}
      aria-label={`${t.sundaySchool.selectStudent} ${s.student_name}`}
    />
  );

  const actions = (s: SundaySchoolEnrollment) => {
    const size = isCompact ? 'xl' : 'md';
    return (
      <Group gap={isCompact ? 'xs' : 4} justify="flex-end" wrap="nowrap">
        {s.whatsapp_url ? (
          <ActionIcon
            component="a"
            href={s.whatsapp_url}
            target="_blank"
            rel="noopener noreferrer"
            variant="subtle"
            color="teal"
            size={size}
            aria-label={t.sundaySchool.whatsappAbsence}
          >
            <IconBrandWhatsapp size={18} />
          </ActionIcon>
        ) : null}
        <ActionIcon
          variant="subtle"
          color="blue"
          size={size}
          onClick={() => setEditing(s)}
          aria-label={t.sundaySchool.editStudent}
          data-testid={`edit-student-${s.id}`}
        >
          <IconPencil size={18} />
        </ActionIcon>
        <ActionIcon
          variant="subtle"
          color="red"
          size={size}
          onClick={() => setRemoving(s)}
          aria-label={t.common.delete}
          data-testid={`remove-student-${s.id}`}
        >
          <IconTrash size={18} />
        </ActionIcon>
      </Group>
    );
  };

  const addStudent = async () => {
    if (!classId || !newName.trim()) return;
    setAdding(true);
    try {
      await accountsApi.createSundaySchoolStudent(Number(classId), {
        student_name: toUpperCamelWords(newName),
        phone: newPhone.trim() || undefined,
      });
      fb.success(t.sundaySchool.studentAdded);
      setNewName('');
      setNewPhone('');
      load();
    } catch {
      fb.error(t.sundaySchool.noReportData);
    } finally {
      setAdding(false);
    }
  };

  return (
    <Stack gap="md">
      {isCompact ? (
        <MobileListToolbar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder={t.sundaySchool.searchStudent}
          filtersLabel={t.sundaySchool.filtersStudents}
          onOpenFilters={() => setFiltersOpen(true)}
          filterCount={activeOnly ? 1 : 0}
          testId="ebd-students-toolbar"
        />
      ) : null}

      {classes.length > 0 ? (
        <SegmentedControl
          size="sm"
          radius="md"
          mb="md"
          value={classId ?? (classes[0] ? String(classes[0].id) : '')}
          onChange={(v) => setClassId(v)}
          data={classes.map((c) => ({ value: String(c.id), label: c.name }))}
          style={{ overflowX: 'auto' }}
        />
      ) : null}

      <Group justify="space-between" align="center" wrap="wrap">
        <Text size="sm" c="dimmed" fw={600}>{t.sundaySchool.totalStudents}: {filteredStudents.length}</Text>
        <Button
          leftSection={<IconPlus size={16} />}
          onClick={() => setFormOpen(true)}
          disabled={!classId}
          fullWidth={isCompact}
          data-testid="open-add-student"
        >
          {t.sundaySchool.enrollStudent}
        </Button>
      </Group>

      <Modal
        opened={formOpen}
        onClose={() => setFormOpen(false)}
        title={t.sundaySchool.enrollStudent}
        centered
      >
        <Grid align="flex-end">
          <Grid.Col span={12}>
            <TextInput
              label={t.sundaySchool.studentName}
              placeholder={t.sundaySchool.studentName}
              leftSection={<IconUser size={15} />}
              value={newName}
              onChange={(e) => setNewName(e.currentTarget.value)}
            />
          </Grid.Col>
          <Grid.Col span={12}>
            <TextInput
              label={t.sundaySchool.studentPhone}
              placeholder="(11) 99999-9999"
              leftSection={<IconPhone size={15} />}
              value={newPhone}
              onChange={(e) => setNewPhone(maskPhone(e.currentTarget.value))}
            />
          </Grid.Col>
          <Grid.Col span={12}>
            <Button
              fullWidth
              variant="filled"
              color="blue"
              leftSection={<IconPlus size={16} />}
              loading={adding}
              onClick={addStudent}
              data-testid="add-student"
            >
              {t.sundaySchool.addStudent}
            </Button>
          </Grid.Col>
        </Grid>
      </Modal>

      <Box>
        {selectedCount > 0 ? (
          <Group justify="space-between" mb="sm">
            <Text size="sm" fw={600}>
              {t.sundaySchool.selectedCount.replace('{count}', String(selectedCount))}
            </Text>
            <Button size="xs" variant="subtle" onClick={() => setSelected([])}>
              {t.sundaySchool.clearSelection}
            </Button>
          </Group>
        ) : null}
        {!isCompact ? (
          <Paper withBorder radius="md" p="sm" mb="sm">
            <Group justify="space-between" wrap="wrap" gap="sm">
              <TextInput
                placeholder={t.sundaySchool.searchStudent}
                value={search}
                onChange={(e) => setSearch(e.currentTarget.value)}
                leftSection={<IconSearch size={16} />}
                maw={320}
              />
            </Group>
          </Paper>
        ) : null}

          {loading ? (
            <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
              <Table.ScrollContainer minWidth={760}>
                <SkeletonTableOnly rows={8} columns={6} rowHeight={44} />
              </Table.ScrollContainer>
            </Paper>
          ) : students.length === 0 ? (
          <EmptyState
            variant="center"
            icon={<IconUsers size={24} />}
            title={t.sundaySchool.noStudents}
          />
        ) : isCompact ? (
          <Stack gap="xs">
            {filteredStudents.map((s) => (
              <Paper key={s.id} withBorder radius="md" p="sm">
                <Group gap="sm" wrap="nowrap" align="flex-start">
                  {selectBox(s)}
                  <Avatar radius="xl" size="sm" color="blue">{s.student_name?.slice(0,1)?.toUpperCase()}</Avatar>
                  <Box style={{ minWidth: 0, flex: 1 }}>
                    <Text fw={600} size="sm">{s.student_name}</Text>
                    <Text size="xs" c="dimmed">{s.class_name || '-'} • {s.phone || '-'}</Text>
                    <Text size="xs" c="dimmed">{t.sundaySchool.frequency}: {s.presence_percent ?? 0}% • {t.sundaySchool.lastPresence}: {s.last_presence_date ? formatKey(s.last_presence_date) : '-'}</Text>
                  </Box>
                </Group>
                {actions(s)}
              </Paper>
            ))}
          </Stack>
        ) : (
          <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
            <Table.ScrollContainer minWidth={760}>
              <Table highlightOnHover striped>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th w={40} />
                    <Table.Th>{t.sundaySchool.studentName}</Table.Th>
                    <Table.Th>{t.sundaySchool.classColumn}</Table.Th>
                    <Table.Th>{t.sundaySchool.frequency}</Table.Th>
                    <Table.Th>{t.sundaySchool.lastPresence}</Table.Th>
                    <Table.Th>{t.sundaySchool.studentPhone}</Table.Th>
                    <Table.Th ta="right">{t.sundaySchool.actionsColumn}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {filteredStudents.map((s) => (
                    <Table.Tr key={s.id}>
                      <Table.Td>{selectBox(s)}</Table.Td>
                      <Table.Td>
                        <Group gap="sm" wrap="nowrap">
                          <Avatar radius="xl" size="sm" color="blue">{s.student_name?.slice(0,1)?.toUpperCase()}</Avatar>
                          <Box>
                            <Text fw={600} size="sm">{s.student_name}</Text>
                            {s.member_name ? (
                              <Badge color="blue" variant="light" size="xs">{s.member_name}</Badge>
                            ) : null}
                          </Box>
                        </Group>
                      </Table.Td>
                      <Table.Td><Text size="sm">{s.class_name || '-'}</Text></Table.Td>
                      <Table.Td><Text size="sm">{s.presence_percent ?? 0}%</Text></Table.Td>
                      <Table.Td><Text size="sm" c="dimmed">{s.last_presence_date ? formatKey(s.last_presence_date) : '-'}</Text></Table.Td>
                      <Table.Td><Text size="sm" c="dimmed">{s.phone || '-'}</Text></Table.Td>
                      <Table.Td>{actions(s)}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            </Table.ScrollContainer>
          </Paper>
        )}
      </Box>
      <Modal
        opened={!!removing}
        onClose={() => setRemoving(null)}
        title={t.sundaySchool.removeStudentTitle}
        centered
      >
        <Text size="sm" mb="md">
          <b>{removing?.student_name}</b>: {t.sundaySchool.removeStudentBody}
        </Text>
        <Group justify="flex-end">
          <Button variant="default" onClick={() => setRemoving(null)}>
            {t.common.cancel}
          </Button>
          <Button color="red" onClick={removeStudent} data-testid="confirm-remove-student">
            {t.common.delete}
          </Button>
        </Group>
      </Modal>
      <EditStudentModal
        opened={!!editing}
        onClose={() => setEditing(null)}
        classId={Number(classId)}
        enrollment={editing}
        onSaved={load}
      />

      <FilterDrawer
        opened={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title={t.sundaySchool.filtersStudents}
        clearLabel={t.common.clearFilters}
        clearDisabled={!activeOnly}
        onClear={() => setActiveOnly(false)}
        testId="ebd-students-filters"
      >
        <Switch
          label={t.sundaySchool.activeOnlyStudents}
          checked={activeOnly}
          onChange={(e) => setActiveOnly(e.currentTarget.checked)}
        />
      </FilterDrawer>
    </Stack>
  );
}

interface EditStudentModalProps {
  opened: boolean;
  onClose: () => void;
  classId: number;
  enrollment: SundaySchoolEnrollment | null;
  onSaved: () => void;
}

function EditStudentModal({ opened, onClose, classId, enrollment, onSaved }: EditStudentModalProps) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const [studentName, setStudentName] = useState('');
  const [studentPhone, setStudentPhone] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!enrollment) return;
    setStudentName(enrollment.student_name);
    setStudentPhone(enrollment.phone || '');
  }, [enrollment]);

  const save = async () => {
    if (!studentName.trim()) return;
    setSaving(true);
    try {
      await accountsApi.updateSundaySchoolStudent(classId, enrollment!.id, {
        student_name: toUpperCamelWords(studentName),
        phone: studentPhone.trim() || undefined,
      });
      fb.success(t.sundaySchool.studentUpdated);
      onSaved();
      onClose();
    } catch {
      fb.error(t.sundaySchool.noReportData);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal opened={opened} onClose={onClose} title={t.sundaySchool.editStudent} centered>
      <Stack gap="sm">
        <TextInput
          label={t.sundaySchool.studentName}
          value={studentName}
          onChange={(e) => setStudentName(e.currentTarget.value)}
          required
        />
        <TextInput
          label={t.sundaySchool.studentPhone}
          placeholder="(11) 99999-9999"
          value={studentPhone}
          onChange={(e) => setStudentPhone(maskPhone(e.currentTarget.value))}
        />
        <Group justify="flex-end">
          <Button variant="default" onClick={onClose}>
            {t.common.cancel}
          </Button>
          <Button
            leftSection={<IconDeviceFloppy size={16} />}
            loading={saving}
            onClick={save}
            data-testid="save-edit-student"
          >
            {t.common.save}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}

function CallsTab() {
  const { t } = useLanguage();
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [classes, setClasses] = useState<SundaySchoolClass[]>([]);
  const [classId, setClassId] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SundaySchoolSession[]>([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<SundaySchoolSession | null>(null);
  const [deleting, setDeleting] = useState<SundaySchoolSession | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);

  useEffect(() => {
    accountsApi.sundaySchoolClasses().then((data) => {
      setClasses(data);
      if (data.length > 0) setClassId((prev) => prev ?? String(data[0].id));
    }).catch(() => null);
  }, []);

  const load = useCallback(() => {
    if (!classId) return;
    setLoading(true);
    accountsApi.sundaySchoolSessions({ class_id: Number(classId), year, month })
      .then((rows) => setSessions([...rows].sort((a, b) => String(b.date).localeCompare(String(a.date)))))
      .catch(() => fb.error(t.sundaySchool.noReportData))
      .finally(() => setLoading(false));
  }, [classId, t.sundaySchool.noReportData, year, month]);

  useEffect(() => { load(); }, [load]);

  const remove = async () => {
    if (!deleting) return;
    setDeletingBusy(true);
    try {
      await accountsApi.deleteSundaySchoolSession(deleting.id);
      fb.success(t.sundaySchool.callDeleted);
      setDeleting(null);
      load();
    } catch {
      fb.error(t.sundaySchool.noReportData);
    } finally {
      setDeletingBusy(false);
    }
  };

  return (
    <Stack gap="md">
      <Group align="flex-end" wrap="wrap" gap="sm">
        <MonthYearPicker
          label={`${t.common.month}/${t.common.year}`}
          year={year}
          month={month}
          onChange={(y, m) => { setYear(y); setMonth(m); }}
          w={200}
        />
      </Group>
      {classes.length > 0 ? (
        <SegmentedControl
          size="sm"
          radius="md"
          value={classId ?? (classes[0] ? String(classes[0].id) : '')}
          onChange={setClassId}
          data={classes.map((c) => ({ value: String(c.id), label: c.name }))}
          style={{ overflowX: 'auto' }}
        />
      ) : null}

      {loading ? (
        <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
          <Table.ScrollContainer minWidth={640}>
            <SkeletonTableOnly rows={6} columns={5} rowHeight={44} />
          </Table.ScrollContainer>
        </Paper>
      ) : sessions.length === 0 ? (
        <EmptyState variant="panel" icon={<IconClipboardCheck size={24} />} title={t.sundaySchool.noCallsFound} />
      ) : isCompact ? (
        <Stack gap="xs">
          {sessions.map((s) => (
            <Paper key={s.id} withBorder radius="md" p="sm">
              <Group justify="space-between" align="flex-start" wrap="nowrap">
                <Box style={{ minWidth: 0 }}>
                  <Text fw={600} size="sm">{formatKey(s.date)}</Text>
                  <Text size="xs" c="dimmed" lineClamp={1}>{s.topic || '-'}</Text>
                  <Text size="xs" c="dimmed">{t.sundaySchool.present}: {s.present_count ?? 0} • {t.sundaySchool.visitors}: {s.visitors_count} • {t.sundaySchool.offering}: {formatBRL(Number(s.offering_amount || 0))}</Text>
                </Box>
                <Group gap={4} wrap="nowrap">
                  <ActionIcon variant="subtle" color="blue" aria-label={t.sundaySchool.editCall} onClick={() => setEditing(s)}><IconPencil size={18} /></ActionIcon>
                  <ActionIcon variant="subtle" color="red" aria-label={t.common.delete} onClick={() => setDeleting(s)}><IconTrash size={18} /></ActionIcon>
                </Group>
              </Group>
            </Paper>
          ))}
        </Stack>
      ) : (
        <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
          <Table.ScrollContainer minWidth={760}>
            <Table highlightOnHover striped>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t.sundaySchool.sessionDate}</Table.Th>
                  <Table.Th>{t.sundaySchool.topicLabel}</Table.Th>
                  <Table.Th ta="center">{t.sundaySchool.present}</Table.Th>
                  <Table.Th ta="center">{t.sundaySchool.visitors}</Table.Th>
                  <Table.Th ta="right">{t.sundaySchool.offering}</Table.Th>
                  <Table.Th ta="right">{t.sundaySchool.actionsColumn}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>
                {sessions.map((s) => (
                  <Table.Tr key={s.id}>
                    <Table.Td><Text size="sm" fw={600}>{formatKey(s.date)}</Text></Table.Td>
                    <Table.Td><Text size="sm" lineClamp={1}>{s.topic || '-'}</Text></Table.Td>
                    <Table.Td ta="center"><Badge color="teal" variant="light">{s.present_count ?? 0}</Badge></Table.Td>
                    <Table.Td ta="center"><Text size="sm">{s.visitors_count}</Text></Table.Td>
                    <Table.Td ta="right"><Text size="sm">{formatBRL(Number(s.offering_amount || 0))}</Text></Table.Td>
                    <Table.Td>
                      <Group gap={4} justify="flex-end" wrap="nowrap">
                        <ActionIcon variant="subtle" color="blue" aria-label={t.sundaySchool.editCall} onClick={() => setEditing(s)}><IconPencil size={18} /></ActionIcon>
                        <ActionIcon variant="subtle" color="red" aria-label={t.common.delete} onClick={() => setDeleting(s)}><IconTrash size={18} /></ActionIcon>
                      </Group>
                    </Table.Td>
                  </Table.Tr>
                ))}
              </Table.Tbody>
            </Table>
          </Table.ScrollContainer>
        </Paper>
      )}

      {editing ? (
        <SundaySchoolSessionModal
          opened={!!editing}
          onClose={() => setEditing(null)}
          classId={editing.sunday_school_class}
          className={editing.class_name || classes.find((c) => c.id === editing.sunday_school_class)?.name || ''}
          date={editing.date}
          onSaved={load}
        />
      ) : null}

      <Modal opened={!!deleting} onClose={() => setDeleting(null)} title={t.sundaySchool.deleteCallTitle} centered>
        <Stack gap="md">
          <Text size="sm">{t.sundaySchool.deleteCallBody}</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setDeleting(null)}>{t.common.cancel}</Button>
            <Button color="red" loading={deletingBusy} onClick={remove}>{t.common.delete}</Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}

function ReportTab() {
  const { t } = useLanguage();
  const fb = useFeedback();
  const now = new Date();
  const isCompact = useIsCompactList();
  const initialYear = String(now.getFullYear());
  const initialMonth = String(now.getMonth() + 1);
  const [year, setYear] = useState<string>(initialYear);
  const [month, setMonth] = useState<string>(initialMonth);
  const [classes, setClasses] = useState<SundaySchoolClass[]>([]);
  const [classId, setClassId] = useState<string | null>(null);
  const [report, setReport] = useState<SundaySchoolMonthlyReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const reportFilterCount = [
    year !== initialYear,
    month !== initialMonth,
    !!classId,
  ].filter(Boolean).length;

  useEffect(() => {
    accountsApi
      .sundaySchoolClasses()
      .then(setClasses)
      .catch(() => null);
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    accountsApi
      .sundaySchoolMonthlyReport({
        year: Number(year),
        month: Number(month),
        ...(classId ? { class_id: Number(classId) } : {}),
      })
      .then(setReport)
      .catch(() => setReport(null))
      .finally(() => setLoading(false));
  }, [year, month, classId]);

  useEffect(() => {
    load();
  }, [load]);

  const exportPdf = async () => {
    setExporting(true);
    try {
      const blob = await accountsApi.printSundaySchoolReport({
        year: Number(year),
        month: Number(month),
        ...(classId ? { class_id: Number(classId) } : {}),
      });
      saveBlob(
        blob,
        `relatorio-ebd-${year}-${String(month).padStart(2, '0')}.pdf`
      );
    } catch {
      fb.error(t.sundaySchool.noReportData);
    } finally {
      setExporting(false);
    }
  };

  return (
    <Stack gap="md">
      {isCompact ? (
        <MobileListToolbar
          filtersLabel={t.sundaySchool.filtersReport}
          onOpenFilters={() => setFiltersOpen(true)}
          filterCount={reportFilterCount}
          primary={
            <Button
              size="sm"
              px="xs"
              leftSection={<IconFileSpreadsheet size={14} />}
              loading={exporting}
              onClick={exportPdf}
              data-testid="export-report-pdf"
            >
              {t.sundaySchool.exportPdfShort}
            </Button>
          }
          testId="ebd-report-toolbar"
        />
      ) : null}

      {isCompact ? null : (
        <Paper withBorder p="sm" radius="md" mb="md">
        <Group justify="space-between" wrap="wrap" gap="sm">
          <Group align="flex-end" wrap="wrap" gap="sm">
            <MonthYearPicker
              data-testid="ebd-report-period"
              label={`${t.common.month}/${t.common.year}`}
              year={Number(year)}
              month={Number(month)}
              onChange={(nextYear, nextMonth) => {
                setYear(String(nextYear));
                setMonth(String(nextMonth));
              }}
              w={200}
            />
            <Select
              label={t.sundaySchool.selectClass}
              data={[
                { value: '__all__', label: t.sundaySchool.allClasses },
                ...classes.map((c) => ({ value: String(c.id), label: c.name })),
              ]}
              value={classId ?? '__all__'}
              onChange={(v) => setClassId(v && v !== '__all__' ? v : null)}
              allowDeselect={false}
              w={220}
            />
          </Group>
          <Button
            leftSection={<IconFileSpreadsheet size={16} />}
            variant="default"
            size="sm"
            loading={exporting}
            onClick={exportPdf}
            data-testid="export-report-pdf"
          >
            {t.sundaySchool.exportPdf}
          </Button>
        </Group>
          </Paper>
        )}

        {loading ? (
          <SkeletonAccordionRows items={3} panelRows={4} panelColumns={5} />
        ) : !report || report.classes.length === 0 ? (
        <EmptyState
          variant="panel"
          icon={<IconCalendarEvent size={24} />}
          title={t.sundaySchool.noReportData}
          hint={t.sundaySchool.noReportDataHint}
        />
      ) : (
        <Accordion variant="separated">
          {report.classes.map((c) => {
            const avgFreq =
              c.students.length > 0
                ? Math.round(
                    c.students.reduce((acc, s) => acc + s.presence_percent, 0) /
                      c.students.length
                  )
                : 0;
            const noCalls =
              c.students.length > 0 && c.students.every((s) => s.total_sessions === 0);
            const kpis = [
              {
                label: t.sundaySchool.avgFrequency,
                value: noCalls || !c.students.length ? '—' : `${avgFreq}%`,
                alert: !noCalls && c.students.length > 0 && avgFreq < 50,
              },
              { label: t.sundaySchool.avgBibles, value: String(c.avg_bibles) },
              { label: t.sundaySchool.offeringTotal, value: formatBRL(Number(c.offering_total)) },
              {
                label: t.sundaySchool.retention,
                value: noCalls ? '—' : `${retentionCount(c)}/${c.students.length}`,
              },
            ];
            return (
              <Accordion.Item key={c.class_id} value={String(c.class_id)}>
                <Accordion.Control>
                  <Text fw={600} size="md" mb="xs">
                    {c.class_name}
                  </Text>
                  <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="xs">
                    {kpis.map((k) => (
                      <Paper key={k.label} withBorder radius="sm" p="xs">
                        <Text size="xs" c="dimmed">
                          {k.label}
                        </Text>
                        <Text size="sm" fw={700} c={k.alert ? 'red' : undefined}>
                          {k.value}
                        </Text>
                      </Paper>
                    ))}
                  </SimpleGrid>
                </Accordion.Control>
                <Accordion.Panel>
                  {noCalls || c.students.length === 0 ? (
                    <EmptyState
                      variant="center"
                      icon={<IconCalendarEvent size={24} />}
                      title={noCalls ? t.sundaySchool.noCalls : t.sundaySchool.noStudents}
                      hint={noCalls ? t.sundaySchool.noCallsHint : undefined}
                    />
                  ) : (
                    <>
                  <Text size="xs" c="dimmed" mb="xs">
                    {t.sundaySchool.retentionHint}
                  </Text>
                  <Text size="xs" c="dimmed" mb="sm">
                    {t.sundaySchool.evasionLegend}
                  </Text>

                  <Box visibleFrom="sm">
                    <Table.ScrollContainer minWidth={700}>
                      <Table highlightOnHover verticalSpacing="xs" horizontalSpacing="sm">
                        <Table.Thead>
                          <Table.Tr>
                            <Table.Th>{t.sundaySchool.studentName}</Table.Th>
                            {c.columns.map((col, idx) => (
                              <Table.Th key={col.date} ta="center">
                                <Stack gap={2} align="center">
                                  <Text size="xs" fw={600}>
                                    D{idx + 1}
                                  </Text>
                                  <Text size="xs" c="dimmed">
                                    {formatKey(col.date)}
                                  </Text>
                                </Stack>
                              </Table.Th>
                            ))}
                            <Table.Th ta="center">{t.sundaySchool.presencePercent}</Table.Th>
                            <Table.Th ta="center">{t.sundaySchool.consecutiveAbsences}</Table.Th>
                            <Table.Th ta="center">{t.sundaySchool.riskEvasion}</Table.Th>
                          </Table.Tr>
                        </Table.Thead>
                        <Table.Tbody>
                          {c.students.map((s) => (
                            <Table.Tr key={s.enrollment_id}>
                              <Table.Td>
                                <Text size="sm" fw={500}>
                                  {s.student_name}
                                </Text>
                              </Table.Td>
                              {s.attendance.map((value, idx) => (
                                <Table.Td key={idx} ta="center">
                                  {value === null ? (
                                    <Text size="xs" c="dimmed">
                                      —
                                    </Text>
                                  ) : value ? (
                                    <Badge
                                      color="teal"
                                      variant="light"
                                      size="xs"
                                      radius="xl"
                                      title={t.sundaySchool.present}
                                    >
                                      P
                                    </Badge>
                                  ) : (
                                    <Badge
                                      color="red"
                                      variant="light"
                                      size="xs"
                                      radius="xl"
                                      title={t.sundaySchool.absent}
                                    >
                                      F
                                    </Badge>
                                  )}
                                </Table.Td>
                              ))}
                              <Table.Td ta="center">
                                <Group gap={6} justify="center" wrap="nowrap">
                                  <Progress
                                    size="sm"
                                    radius="xl"
                                    value={s.presence_percent}
                                    color={
                                      s.presence_percent >= 75
                                        ? 'teal'
                                        : s.presence_percent >= 50
                                          ? 'yellow'
                                          : 'red'
                                    }
                                    w={90}
                                  />
                                  <Text size="sm" fw={600}>
                                    {s.presence_percent}%
                                  </Text>
                                </Group>
                              </Table.Td>
                              <Table.Td ta="center">
                                <Text size="sm">{s.consecutive_absences}</Text>
                              </Table.Td>
                              <Table.Td ta="center">
                                {s.risk_evasion ? (
                                  <Group gap={4} justify="center" wrap="nowrap">
                                    <Badge color="red" variant="filled" size="sm">
                                      {t.sundaySchool.riskEvasion}
                                    </Badge>
                                    {s.whatsapp_url ? (
                                      <Tooltip label={t.sundaySchool.absentWhatsAppTooltip}>
                                        <ActionIcon
                                          component="a"
                                          href={s.whatsapp_url}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          variant="light"
                                          color="green"
                                          size="sm"
                                        >
                                          <IconBrandWhatsapp size={14} />
                                        </ActionIcon>
                                      </Tooltip>
                                    ) : null}
                                  </Group>
                                ) : (
                                  <Text size="xs" c="dimmed">
                                    —
                                  </Text>
                                )}
                              </Table.Td>
                            </Table.Tr>
                          ))}
                        </Table.Tbody>
                      </Table>
                    </Table.ScrollContainer>
                  </Box>

                  <Stack hiddenFrom="sm" gap="xs">
                    {c.students.map((s) => (
                      <Paper key={s.enrollment_id} withBorder p="xs" radius="md">
                        <Group justify="space-between" wrap="wrap" gap="xs">
                          <Text fw={600} size="sm" truncate style={{ flex: 1, minWidth: 140 }}>
                            {s.student_name}
                          </Text>
                          <Group gap={4}>
                            <Progress
                              size="sm"
                              radius="xl"
                              value={s.presence_percent}
                              color={
                                s.presence_percent >= 75
                                  ? 'teal'
                                  : s.presence_percent >= 50
                                    ? 'yellow'
                                    : 'red'
                              }
                              w={60}
                            />
                            <Text size="sm" fw={600}>
                              {s.presence_percent}%
                            </Text>
                            {s.risk_evasion ? (
                              <>
                                <Badge color="red" variant="filled" size="sm">
                                  {t.sundaySchool.riskEvasion}
                                </Badge>
                                {s.whatsapp_url ? (
                                  <ActionIcon
                                    component="a"
                                    href={s.whatsapp_url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    variant="light"
                                    color="green"
                                    size="sm"
                                  >
                                    <IconBrandWhatsapp size={14} />
                                  </ActionIcon>
                                ) : null}
                              </>
                            ) : null}
                          </Group>
                        </Group>
                        <Text size="xs" c="dimmed" mt={4}>
                          {t.sundaySchool.consecutiveAbsences}: {s.consecutive_absences}
                        </Text>
                        <Group gap={4} mt={4} wrap="wrap">
                          {s.attendance.map((value, idx) => (
                            <Badge
                              key={idx}
                              color={value === null ? 'gray' : value ? 'teal' : 'red'}
                              variant="light"
                              size="xs"
                              radius="xl"
                            >
                              {value === null ? '—' : value ? 'P' : 'F'}
                            </Badge>
                          ))}
                        </Group>
                      </Paper>
                    ))}
                  </Stack>
                    </>
                  )}
                </Accordion.Panel>
              </Accordion.Item>
            );
          })}
        </Accordion>
      )}

      <FilterDrawer
        opened={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title={t.sundaySchool.filtersReport}
        clearLabel={t.common.clearFilters}
        clearDisabled={reportFilterCount === 0}
        onClear={() => {
          setYear(initialYear);
          setMonth(initialMonth);
          setClassId(null);
        }}
        testId="ebd-report-filters"
      >
        <MonthYearPicker
          data-testid="ebd-report-period-mobile"
          label={`${t.common.month}/${t.common.year}`}
          year={Number(year)}
          month={Number(month)}
          onChange={(nextYear, nextMonth) => {
            setYear(String(nextYear));
            setMonth(String(nextMonth));
          }}
        />
        <Select
          label={t.sundaySchool.selectClass}
          data={[
            { value: '__all__', label: t.sundaySchool.allClasses },
            ...classes.map((c) => ({ value: String(c.id), label: c.name })),
          ]}
          value={classId ?? '__all__'}
          onChange={(v) => setClassId(v && v !== '__all__' ? v : null)}
          allowDeselect={false}
        />
      </FilterDrawer>
    </Stack>
  );
}

function retentionCount(c: SundaySchoolClassReport): number {
  return c.students.filter(
    (s) =>
      s.total_sessions > 0 && s.present_count >= s.total_sessions,
  ).length;
}


