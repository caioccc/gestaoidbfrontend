import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Card,
  Drawer,
  Group,
  Menu,
  Modal,
  Select,
  SimpleGrid,
  Stack,
  Stepper,
  Switch,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import {
  IconCalendarEvent,
  IconCheck,
  IconDotsVertical,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTrash,
  IconUsersGroup,
} from '@tabler/icons-react';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';
import { SkeletonResponsiveTable } from '../../components/LoadingSkeleton';
import { ListPagination } from '../../components/ListPagination';
import { ListCard, ListTable } from '../../components/lists';
import MobileItemCard from '../../components/MobileItemCard';
import MobileListToolbar from '../../components/MobileListToolbar';
import { MonthYearPicker } from '../../components/MonthYearPicker';
import Time24Input from '../../components/Time24Input';
import { useCFOList } from '../../components/cfo/useCFOList';
import { cfoApi } from '../../api/cfo';
import { useFeedback } from '../../hooks/useFeedback';
import { useIsCompactList } from '../../hooks/useListBreakpoint';
import { useCFOTranslation } from '../../i18n/cfo';
import { useLanguage } from '../../i18n';
import { formatDate, toISO } from '../../utils/format';
import type { CFOAttendanceRecord, CFOAttendanceStatus, CFOLesson, CFOTurma } from '../../types';

const ABSENCE_OPTIONS: { value: CFOAttendanceStatus; labelKey: string }[] = [
  { value: 'FALTA', labelKey: 'absent' },
  { value: 'FALTA_JUSTIFICADA', labelKey: 'justified' },
  { value: 'ATRASO', labelKey: 'late' },
];

const emptyLessonForm = () => ({
  title: '',
  topic: '',
  description: '',
  date: toISO(new Date()) ?? '',
  start_time: '',
  end_time: '',
});

export default function CFOAttendancePage() {
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);

  const current = useMemo(() => new Date(), []);
  const currentYear = current.getFullYear();
  const currentMonth = current.getMonth() + 1;

  const [turmas, setTurmas] = useState<CFOTurma[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const list = useCFOList<CFOLesson>(
    (params) =>
      params.turma
        ? cfoApi.aulas.list(params)
        : Promise.resolve({ count: 0, next: null, previous: null, results: [] as CFOLesson[] }),
    { year: currentYear, month: currentMonth },
  );

  const turmaId = (list.filters.turma as string | undefined) ?? null;
  const year = Number(list.filters.year ?? currentYear);
  const month = Number(list.filters.month ?? currentMonth);
  const ordering = (list.filters.ordering as string | undefined) ?? 'date_desc';

  const [lessonModal, setLessonModal] = useState(false);
  const [lessonToDelete, setLessonToDelete] = useState<CFOLesson | null>(null);
  const [editing, setEditing] = useState<CFOLesson | null>(null);
  const [step, setStep] = useState(0);
  const [lessonForm, setLessonForm] = useState(() => emptyLessonForm());
  const [records, setRecords] = useState<CFOAttendanceRecord[]>([]);
  const [rosterLoading, setRosterLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    cfoApi.turmas.all().then(setTurmas).catch((err) => fb.fromError(err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const turmaOptions = useMemo(
    () => turmas.map((turma) => ({ value: String(turma.id), label: `${turma.name} - ${turma.polo_name}` })),
    [turmas],
  );
  const orderingOptions = useMemo(
    () => [
      { value: 'date_desc', label: cfo.sortDateDesc },
      { value: 'date_asc', label: cfo.sortDateAsc },
      { value: 'title_asc', label: cfo.sortTitleAsc },
      { value: 'title_desc', label: cfo.sortTitleDesc },
      { value: 'attendance_desc', label: cfo.sortAttendanceDesc },
    ],
    [cfo],
  );

  const timeRange = (lesson: CFOLesson) => {
    const start = lesson.start_time?.slice(0, 5);
    const end = lesson.end_time?.slice(0, 5);
    return [start, end].filter(Boolean).join(' - ') || '-';
  };

  const updateRecord = (enrollment: number, patch: Partial<CFOAttendanceRecord>) =>
    setRecords((prev) => prev.map((r) => (r.enrollment === enrollment ? { ...r, ...patch } : r)));

  const markAllPresent = () =>
    setRecords((prev) => prev.map((r) => ({ ...r, status: 'PRESENTE' })));

  const loadRecords = async (lesson: CFOLesson | null) => {
    const targetTurma = lesson ? lesson.turma : turmaId ? Number(turmaId) : null;
    if (!targetTurma) return;
    setRosterLoading(true);
    try {
      const data = lesson
        ? await cfoApi.aulas.attendance(lesson.id)
        : await cfoApi.aulas.roster(targetTurma);
      setRecords(data.records);
    } catch (err) {
      fb.fromError(err);
    } finally {
      setRosterLoading(false);
    }
  };

  const openLesson = (lesson?: CFOLesson, startStep = 0) => {
    setEditing(lesson ?? null);
    setRecords([]);
    setLessonForm(
      lesson
        ? {
            title: lesson.title,
            topic: lesson.topic,
            description: lesson.description,
            date: lesson.date,
            start_time: lesson.start_time?.slice(0, 5) ?? '',
            end_time: lesson.end_time?.slice(0, 5) ?? '',
          }
        : emptyLessonForm(),
    );
    setStep(startStep);
    setLessonModal(true);
    if (lesson && startStep === 1) {
      void loadRecords(lesson);
    }
  };

  const closeModal = () => {
    setLessonModal(false);
    setEditing(null);
    setRecords([]);
    setStep(0);
  };

  const goToStep = (nextStep: number) => {
    if (nextStep > 0) {
      if (!lessonForm.title.trim() || !lessonForm.date) {
        fb.error(cfo.required);
        setStep(0);
        return;
      }
      void loadRecords(editing);
    }
    setStep(Math.min(1, Math.max(0, nextStep)));
  };

  const saveLesson = async () => {
    if (!lessonForm.title.trim() || !lessonForm.date) {
      fb.error(cfo.required);
      setStep(0);
      return;
    }
    if (!editing && !turmaId) {
      fb.error(cfo.required);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        turma: editing ? editing.turma : Number(turmaId),
        title: lessonForm.title,
        topic: lessonForm.topic,
        description: lessonForm.description,
        date: lessonForm.date,
        start_time: lessonForm.start_time || null,
        end_time: lessonForm.end_time || null,
      };
      const saved = editing
        ? await cfoApi.aulas.update(editing.id, payload)
        : await cfoApi.aulas.create(payload);
      if (!editing) setEditing(saved);
      if (records.length > 0) {
        await cfoApi.aulas.saveAttendance(saved.id, records);
      }
      fb.success(cfo.success);
      closeModal();
      const lessonDate = new Date(`${saved.date}T00:00:00`);
      if (lessonDate.getFullYear() !== year || lessonDate.getMonth() + 1 !== month) {
        list.setFilter('year', lessonDate.getFullYear());
        list.setFilter('month', lessonDate.getMonth() + 1);
      } else {
        list.reload();
      }
    } catch (err) {
      fb.fromError(err);
    } finally {
      setSaving(false);
    }
  };

  const removeLesson = async (id: number) => {
    try {
      await cfoApi.aulas.remove(id);
      setLessonToDelete(null);
      fb.success(cfo.success);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const filters = (
    <Group gap="xs" wrap="wrap">
      <MonthYearPicker
        label={cfo.monthYear}
        year={year}
        month={month}
        onChange={(nextYear, nextMonth) => {
          list.setFilter('year', nextYear);
          list.setFilter('month', nextMonth);
        }}
      />
      <Select
        label={cfo.filterTurma}
        placeholder={cfo.selectTurma}
        data={turmaOptions}
        value={turmaId}
        onChange={(value) => list.setFilter('turma', value)}
        searchable
        clearable
        w={220}
      />
      <Select
        label={cfo.lessonSort}
        data={orderingOptions}
        value={list.filters.ordering ? ordering : null}
        onChange={(value) => list.setFilter('ordering', value)}
        clearable
        w={190}
      />
    </Group>
  );

  const actionsMenu = (lesson: CFOLesson) => (
    <Menu.Dropdown>
      <Menu.Item leftSection={<IconUsersGroup size={16} />} onClick={() => openLesson(lesson, 1)}>
        {cfo.attendance}
      </Menu.Item>
      <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => openLesson(lesson)}>
        {cfo.edit}
      </Menu.Item>
      <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => setLessonToDelete(lesson)}>
        {cfo.delete}
      </Menu.Item>
    </Menu.Dropdown>
  );

  const renderCard = (lesson: CFOLesson) => (
    <MobileItemCard
      media={<IconCalendarEvent size={22} />}
      actions={actionsMenu(lesson)}
      primaryAction={
        <ActionIcon variant="light" onClick={() => openLesson(lesson, 1)} aria-label={cfo.attendance}>
          <IconUsersGroup size={18} />
        </ActionIcon>
      }
    >
      <Group justify="space-between" wrap="nowrap" gap="xs">
        <Text fw={600} size="sm" lineClamp={1}>{lesson.title}</Text>
        <Badge size="xs" color={lesson.is_cancelled ? 'red' : 'green'} variant="light">
          {lesson.is_cancelled ? cfo.cancelled : cfo.active}
        </Badge>
      </Group>
      <Text size="xs" c="dimmed" lineClamp={1}>{lesson.topic || lesson.turma_name}</Text>
      <Text size="xs" c="dimmed">{formatDate(lesson.date)} - {timeRange(lesson)}</Text>
      <Group gap={6} mt={4}>
        <Badge size="xs" variant="light">{lesson.turma_name}</Badge>
        <Badge size="xs" variant="light">{lesson.attendance_count ?? 0} {cfo.attendanceCount}</Badge>
      </Group>
    </MobileItemCard>
  );

  const listContent = (
    <ListCard
      mt="sm"
      pagination={
        <ListPagination
          page={list.pagination.page}
          onPageChange={list.pagination.setPage}
          pageSize={list.pagination.pageSize}
          onPageSizeChange={list.pagination.changePageSize}
          total={list.pagination.total}
          totalPages={list.pagination.totalPages}
          rangeStart={list.pagination.rangeStart}
          rangeEnd={list.pagination.rangeEnd}
        />
      }
    >
      {list.loading ? (
        <SkeletonResponsiveTable rows={6} columns={7} breakpoint="lg" inCard={false} />
      ) : list.items.length === 0 ? (
        <EmptyState variant="panel" icon={<IconSearch size={24} />} title={cfo.noResults} />
      ) : isCompact ? (
        <Stack gap="xs" p="sm">
          {list.items.map((lesson) => <div key={lesson.id}>{renderCard(lesson)}</div>)}
        </Stack>
      ) : (
        <ListTable>
          <ListTable.Thead>
            <ListTable.Tr>
              <ListTable.Th>{cfo.lessonDate}</ListTable.Th>
              <ListTable.Th>{cfo.statsLessons}</ListTable.Th>
              <ListTable.Th>{cfo.filterTurma}</ListTable.Th>
              <ListTable.Th>{cfo.schedule}</ListTable.Th>
              <ListTable.Th>{cfo.attendanceCount}</ListTable.Th>
              <ListTable.Th>{cfo.status}</ListTable.Th>
              <ListTable.Th w={60} />
            </ListTable.Tr>
          </ListTable.Thead>
          <ListTable.Tbody>
            {list.items.map((lesson) => (
              <ListTable.Tr key={lesson.id}>
                <ListTable.Td>{formatDate(lesson.date)}</ListTable.Td>
                <ListTable.Td>
                  <Text fw={600} size="sm">{lesson.title}</Text>
                  {lesson.topic && <Text size="xs" c="dimmed">{lesson.topic}</Text>}
                </ListTable.Td>
                <ListTable.Td>{lesson.turma_name}</ListTable.Td>
                <ListTable.Td>{timeRange(lesson)}</ListTable.Td>
                <ListTable.Td>{lesson.attendance_count ?? 0}</ListTable.Td>
                <ListTable.Td>
                  <Badge color={lesson.is_cancelled ? 'red' : 'green'} variant="light">
                    {lesson.is_cancelled ? cfo.cancelled : cfo.active}
                  </Badge>
                </ListTable.Td>
                <ListTable.Td>
                  <Menu position="bottom-end" withinPortal>
                    <Menu.Target>
                      <ActionIcon variant="subtle" aria-label={cfo.actions}><IconDotsVertical size={16} /></ActionIcon>
                    </Menu.Target>
                    {actionsMenu(lesson)}
                  </Menu>
                </ListTable.Td>
              </ListTable.Tr>
            ))}
          </ListTable.Tbody>
        </ListTable>
      )}
    </ListCard>
  );

  return (
    <>
      <PageHeader title={cfo.attendance} description={cfo.subtitle} />

      {isCompact ? (
        <>
          <MobileListToolbar
            searchValue={list.search}
            onSearchChange={list.setSearch}
            searchPlaceholder={cfo.search}
            filtersLabel={cfo.filters}
            onOpenFilters={() => setFiltersOpen(true)}
            filterCount={list.activeFilterCount}
            primary={
              <Button size="sm" px="xs" onClick={() => openLesson()} disabled={!turmaId} aria-label={cfo.newLesson}>
                <IconPlus size={16} />
              </Button>
            }
          />
          <Drawer opened={filtersOpen} onClose={() => setFiltersOpen(false)} position="bottom" title={cfo.filters} size="auto">
            <Stack gap="sm">
              {filters}
              <Button variant="default" onClick={() => { list.resetFilters(); setFiltersOpen(false); }}>{cfo.clear}</Button>
            </Stack>
          </Drawer>
        </>
      ) : (
        <Group justify="space-between" wrap="wrap" gap="sm" mb="sm" align="flex-end">
          <Group gap="sm" wrap="wrap" align="flex-end">
            {filters}
            <TextInput
              value={list.search}
              onChange={(e) => list.setSearch(e.currentTarget.value)}
              placeholder={cfo.search}
              leftSection={<IconSearch size={16} />}
              w={260}
            />
          </Group>
          <Button leftSection={<IconPlus size={16} />} onClick={() => openLesson()} disabled={!turmaId}>
            {cfo.newLesson}
          </Button>
        </Group>
      )}

      {!turmaId ? (
        <EmptyState icon={<IconCalendarEvent size={24} />} title={cfo.selectTurma} />
      ) : (
        listContent
      )}

      <Modal
        opened={lessonModal}
        onClose={closeModal}
        title={editing ? cfo.editLesson : cfo.newLesson}
        size="xl"
        fullScreen={isCompact}
      >
        <Stepper active={step} onStepClick={goToStep} allowNextStepsSelect size="sm">
          <Stepper.Step label={cfo.stepLessonData}>
            <Stack gap="sm" mt="md">
              <Select
                label={cfo.filterTurma}
                data={turmaOptions}
                value={editing ? String(editing.turma) : turmaId}
                disabled
              />
              <TextInput
                label={cfo.lessonTitle}
                required
                value={lessonForm.title}
                onChange={(e) => setLessonForm({ ...lessonForm, title: e.currentTarget.value })}
              />
              <TextInput
                label={cfo.lessonTopic}
                value={lessonForm.topic}
                onChange={(e) => setLessonForm({ ...lessonForm, topic: e.currentTarget.value })}
              />
              <SimpleGrid cols={{ base: 1, sm: 3 }}>
                <DateInput
                  label={cfo.lessonDate}
                  required
                  valueFormat="DD/MM/YYYY"
                  locale={locale}
                  value={lessonForm.date ? new Date(`${lessonForm.date}T00:00:00`) : null}
                  onChange={(value) => setLessonForm({ ...lessonForm, date: toISO(value) ?? '' })}
                />
                <Time24Input
                  label={cfo.startTime}
                  value={lessonForm.start_time}
                  onChange={(value) => setLessonForm({ ...lessonForm, start_time: value })}
                />
                <Time24Input
                  label={cfo.endTime}
                  value={lessonForm.end_time}
                  onChange={(value) => setLessonForm({ ...lessonForm, end_time: value })}
                />
              </SimpleGrid>
              <Textarea
                label={cfo.description}
                value={lessonForm.description}
                onChange={(e) => setLessonForm({ ...lessonForm, description: e.currentTarget.value })}
              />
            </Stack>
          </Stepper.Step>

          <Stepper.Step label={cfo.stepAttendance}>
            <Stack gap="sm" mt="md">
              <Group justify="space-between" wrap="wrap">
                <Group gap="sm">
                  <Text fw={600}>{lessonForm.title}</Text>
                  <Text size="sm" c="dimmed">{formatDate(lessonForm.date)}</Text>
                  <Badge variant="light">{records.length} {cfo.attendanceCount}</Badge>
                </Group>
                <Button variant="default" leftSection={<IconCheck size={16} />} onClick={markAllPresent} disabled={rosterLoading}>
                  {cfo.markAllPresent}
                </Button>
              </Group>

              {rosterLoading ? (
                <Text size="sm" c="dimmed">{cfo.loading}</Text>
              ) : records.length === 0 ? (
                <EmptyState icon={<IconUsersGroup size={24} />} title={cfo.noEnrollments} />
              ) : (
                <Stack gap="xs">
                  {records.map((record) => (
                    <Card key={record.enrollment} withBorder radius="md" padding="sm">
                      <Group justify="space-between" align="flex-start" wrap="wrap" gap="sm">
                        <Stack gap={2} style={{ minWidth: 0, flex: 1 }}>
                          <Text fw={600} size="sm" lineClamp={1}>{record.enrollment_name}</Text>
                          {record.phone && <Text size="xs" c="dimmed">{record.phone}</Text>}
                        </Stack>
                        <Group gap="sm" wrap="wrap" align="flex-end">
                          <Switch
                            checked={record.status === 'PRESENTE'}
                            onChange={(event) =>
                              updateRecord(record.enrollment, {
                                status: event.currentTarget.checked ? 'PRESENTE' : 'FALTA',
                                justification: '',
                              })
                            }
                            onLabel="P"
                            offLabel="F"
                            color="teal"
                            size="md"
                            aria-label={`${record.enrollment_name} ${cfo.attendance}`}
                          />
                          {record.status !== 'PRESENTE' && (
                            <Select
                              size="xs"
                              w={170}
                              aria-label={cfo.status}
                              data={ABSENCE_OPTIONS.map((option) => ({
                                value: option.value,
                                label: (cfo as Record<string, string>)[option.labelKey],
                              }))}
                              value={record.status}
                              onChange={(value) =>
                                value &&
                                updateRecord(record.enrollment, {
                                  status: value as CFOAttendanceStatus,
                                  ...(value === 'FALTA' ? { justification: '' } : {}),
                                })
                              }
                            />
                          )}
                        </Group>
                      </Group>
                      {(record.status === 'FALTA_JUSTIFICADA' || record.status === 'ATRASO') && (
                        <TextInput
                          mt="xs"
                          size="xs"
                          label={cfo.justification}
                          value={record.justification ?? ''}
                          onChange={(e) => updateRecord(record.enrollment, { justification: e.currentTarget.value })}
                        />
                      )}
                    </Card>
                  ))}
                </Stack>
              )}
            </Stack>
          </Stepper.Step>
        </Stepper>

        <Group justify="space-between" mt="xl">
          <Button variant="default" onClick={closeModal}>{cfo.cancel}</Button>
          <Group gap="xs">
            {step > 0 && <Button variant="default" onClick={() => setStep(0)}>{cfo.back}</Button>}
            {step === 0 ? (
              <Button onClick={() => goToStep(1)}>{cfo.next}</Button>
            ) : (
              <Button loading={saving} disabled={rosterLoading} onClick={saveLesson}>{cfo.save}</Button>
            )}
          </Group>
        </Group>
      </Modal>

      <Modal
        opened={!!lessonToDelete}
        onClose={() => setLessonToDelete(null)}
        title={cfo.delete}
        centered
      >
        <Stack gap="md">
          <Text size="sm">{cfo.confirmDelete}</Text>
          {lessonToDelete && (
            <Text size="sm" fw={600}>
              {formatDate(lessonToDelete.date)} - {lessonToDelete.title}
            </Text>
          )}
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setLessonToDelete(null)}>
              {cfo.cancel}
            </Button>
            <Button
              color="red"
              onClick={() => lessonToDelete && removeLesson(lessonToDelete.id)}
            >
              {cfo.delete}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}
