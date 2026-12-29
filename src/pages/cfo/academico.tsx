import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Checkbox,
  Drawer,
  Group,
  Menu,
  Modal,
  MultiSelect,
  NumberInput,
  ScrollArea,
  Select,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import {
  IconBooks,
  IconDotsVertical,
  IconMapPin,
  IconPencil,
  IconPlus,
  IconSchool,
  IconSearch,
  IconTrash,
  IconUsers,
  IconWand,
} from '@tabler/icons-react';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';
import { SkeletonResponsiveTable } from '../../components/LoadingSkeleton';
import { ListPagination } from '../../components/ListPagination';
import { ListCard, ListTable } from '../../components/lists';
import MaskedTextInput from '../../components/MaskedTextInput';
import MobileItemCard from '../../components/MobileItemCard';
import MobileListToolbar from '../../components/MobileListToolbar';
import Time24Input from '../../components/Time24Input';
import { DisciplinasPanel, OfertasPanel } from '../../components/cfo/AssessmentSetup';
import { useCFOList } from '../../components/cfo/useCFOList';
import { cfoApi } from '../../api/cfo';
import { useFeedback } from '../../hooks/useFeedback';
import { useIsCompactList } from '../../hooks/useListBreakpoint';
import { useCFOTranslation } from '../../i18n/cfo';
import { useLanguage } from '../../i18n';
import { toISO } from '../../utils/format';
import { lookupCep } from '../../utils/cep';
import type { CFOCurso, CFOCursoLevel, CFOPolo, CFOTurma, CFOTurmaStatus } from '../../types';

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6];
const LEVELS: CFOCursoLevel[] = ['BASICO', 'EDUCACAO_CRISTA', 'MINISTERIO_CRISTAO', 'GRADUACAO_LIVRE', 'OUTRO'];
const TURMA_STATUS: CFOTurmaStatus[] = ['PLANEJADA', 'ABERTA', 'EM_ANDAMENTO', 'CONCLUIDA', 'CANCELADA'];

const emptyPolo = { name: '', cep: '', street: '', number: '', neighborhood: '', city: '', state: '', phone: '', notes: '', is_active: true };
const emptyCurso = { name: '', level: 'BASICO' as CFOCursoLevel, description: '', duration_months: '', workload_hours: '', is_active: true };
const emptyTurma = {
  polo: '' as string | null,
  curso: '' as string | null,
  name: '',
  start_date: '',
  end_date: '',
  weekdays: [] as string[],
  start_time: '',
  end_time: '',
  min_attendance_percent: 75,
  status: 'PLANEJADA' as CFOTurmaStatus,
  notes: '',
};

export default function CFOAcademicPage() {
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);

  const [tab, setTab] = useState<string | null>('polos');
  const [polos, setPolos] = useState<CFOPolo[]>([]);
  const [cursos, setCursos] = useState<CFOCurso[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const polosList = useCFOList<CFOPolo>((p) => cfoApi.polos.list(p), { is_active: 'true' });
  const cursosList = useCFOList<CFOCurso>((p) => cfoApi.cursos.list(p));
  const turmasList = useCFOList<CFOTurma>((p) => cfoApi.turmas.list(p));

  const reloadRefs = () => {
    cfoApi.polos.all().then(setPolos).catch(() => undefined);
    cfoApi.cursos.all().then(setCursos).catch(() => undefined);
  };

  useEffect(() => {
    reloadRefs();
  }, []);

  const poloOptions = useMemo(() => polos.map((p) => ({ value: String(p.id), label: p.name })), [polos]);
  const cursoOptions = useMemo(() => cursos.map((c) => ({ value: String(c.id), label: c.name })), [cursos]);
  const levelOptions = LEVELS.map((value) => ({ value, label: value.replaceAll('_', ' ') }));
  const statusOptions = TURMA_STATUS.map((value) => ({ value, label: value.replaceAll('_', ' ') }));
  const weekdayOptions = WEEKDAYS.map((d) => ({ value: String(d), label: (cfo as Record<string, string>)[`weekday${d}`] }));

  const [poloModal, setPoloModal] = useState(false);
  const [poloForm, setPoloForm] = useState({ ...emptyPolo });
  const [editPolo, setEditPolo] = useState<CFOPolo | null>(null);
  const [saving, setSaving] = useState(false);

  const [cursoModal, setCursoModal] = useState(false);
  const [cursoForm, setCursoForm] = useState({ ...emptyCurso });
  const [editCurso, setEditCurso] = useState<CFOCurso | null>(null);

  const [turmaModal, setTurmaModal] = useState(false);
  const [turmaForm, setTurmaForm] = useState({ ...emptyTurma });
  const [editTurma, setEditTurma] = useState<CFOTurma | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{
    kind: 'polo' | 'curso' | 'turma';
    id: number;
    label: string;
  } | null>(null);

  const openPolo = (item?: CFOPolo) => {
    setEditPolo(item ?? null);
    setPoloForm(item ? { ...emptyPolo, ...item } : { ...emptyPolo });
    setPoloModal(true);
  };
  const openCurso = (item?: CFOCurso) => {
    setEditCurso(item ?? null);
    setCursoForm(
      item
        ? {
            ...emptyCurso,
            ...item,
            duration_months: item.duration_months == null ? '' : String(item.duration_months),
            workload_hours: item.workload_hours == null ? '' : String(item.workload_hours),
          }
        : { ...emptyCurso },
    );
    setCursoModal(true);
  };
  const openTurma = (item?: CFOTurma) => {
    setEditTurma(item ?? null);
    setTurmaForm(
      item
        ? {
            polo: String(item.polo),
            curso: String(item.curso),
            name: item.name,
            start_date: item.start_date ?? '',
            end_date: item.end_date ?? '',
            weekdays: item.weekdays.map(String),
            start_time: item.start_time ?? '',
            end_time: item.end_time ?? '',
            min_attendance_percent: item.min_attendance_percent,
            status: item.status,
            notes: item.notes,
          }
        : { ...emptyTurma },
    );
    setTurmaModal(true);
  };

  const handlePoloCepBlur = async () => {
    if (!poloForm.cep) return;
    try {
      const address = await lookupCep(poloForm.cep);
      if (!address) {
        fb.error(cfo.invalidCep);
        return;
      }
      setPoloForm((prev) => ({
        ...prev,
        street: address.street || prev.street,
        neighborhood: address.neighborhood || prev.neighborhood,
        city: address.city || prev.city,
        state: address.state || prev.state,
      }));
    } catch {
      fb.error(cfo.invalidCep);
    }
  };

  const savePolo = async () => {
    setSaving(true);
    try {
      if (editPolo) await cfoApi.polos.update(editPolo.id, poloForm);
      else await cfoApi.polos.create(poloForm);
      fb.success(cfo.success);
      setPoloModal(false);
      polosList.reload();
      reloadRefs();
    } catch (err) {
      fb.fromError(err);
    } finally {
      setSaving(false);
    }
  };

  const saveCurso = async () => {
    setSaving(true);
    try {
      const payload = {
        ...cursoForm,
        duration_months: cursoForm.duration_months === '' ? null : Number(cursoForm.duration_months),
        workload_hours: cursoForm.workload_hours === '' ? null : Number(cursoForm.workload_hours),
      };
      if (editCurso) await cfoApi.cursos.update(editCurso.id, payload);
      else await cfoApi.cursos.create(payload);
      fb.success(cfo.success);
      setCursoModal(false);
      cursosList.reload();
      reloadRefs();
    } catch (err) {
      fb.fromError(err);
    } finally {
      setSaving(false);
    }
  };

  const saveTurma = async () => {
    if (!turmaForm.polo || !turmaForm.curso || !turmaForm.name) {
      fb.error(cfo.required);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        polo: Number(turmaForm.polo),
        curso: Number(turmaForm.curso),
        name: turmaForm.name,
        start_date: turmaForm.start_date || null,
        end_date: turmaForm.end_date || null,
        weekdays: turmaForm.weekdays.map(Number),
        start_time: turmaForm.start_time || null,
        end_time: turmaForm.end_time || null,
        min_attendance_percent: turmaForm.min_attendance_percent,
        status: turmaForm.status,
        notes: turmaForm.notes,
      };
      if (editTurma) await cfoApi.turmas.update(editTurma.id, payload);
      else await cfoApi.turmas.create(payload);
      fb.success(cfo.success);
      setTurmaModal(false);
      turmasList.reload();
    } catch (err) {
      fb.fromError(err);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (kind: 'polo' | 'curso' | 'turma', id: number) => {
    try {
      if (kind === 'polo') await cfoApi.polos.remove(id);
      if (kind === 'curso') await cfoApi.cursos.remove(id);
      if (kind === 'turma') await cfoApi.turmas.remove(id);
      fb.success(cfo.success);
      setDeleteTarget(null);
      if (kind === 'polo') polosList.reload();
      if (kind === 'curso') cursosList.reload();
      if (kind === 'turma') turmasList.reload();
      reloadRefs();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const seed = async () => {
    try {
      const result = await cfoApi.cursos.seedDefaults();
      fb.success(`${result.created} ${cfo.cursos}`);
      cursosList.reload();
      reloadRefs();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const renderPolo = (p: CFOPolo) => (
    <MobileItemCard
      media={<IconMapPin size={22} />}
      actions={
        <Menu.Dropdown>
          <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => openPolo(p)}>
            {cfo.edit}
          </Menu.Item>
          <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => setDeleteTarget({ kind: 'polo', id: p.id, label: p.name })}>
            {cfo.delete}
          </Menu.Item>
        </Menu.Dropdown>
      }
    >
      <Text fw={600} size="sm" lineClamp={1}>{p.name}</Text>
      <Text size="xs" c="dimmed" lineClamp={1}>
        {[p.city, p.state].filter(Boolean).join(' / ') || [p.street, p.number].filter(Boolean).join(', ')} · {p.turma_count ?? 0} {cfo.turmas}
      </Text>
      <Badge size="xs" mt={4} color={p.is_active ? 'green' : 'gray'} variant="light">
        {p.is_active ? cfo.active : cfo.unpublished}
      </Badge>
    </MobileItemCard>
  );

  const renderCurso = (c: CFOCurso) => (
    <MobileItemCard
      media={<IconBooks size={22} />}
      actions={
        <Menu.Dropdown>
          <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => openCurso(c)}>
            {cfo.edit}
          </Menu.Item>
          <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => setDeleteTarget({ kind: 'curso', id: c.id, label: c.name })}>
            {cfo.delete}
          </Menu.Item>
        </Menu.Dropdown>
      }
    >
      <Text fw={600} size="sm" lineClamp={1}>{c.name}</Text>
      <Text size="xs" c="dimmed" lineClamp={1}>
        {c.level_display ?? c.level} · {c.workload_hours ?? '-'}h · {c.duration_months ?? '-'} {cfo.durationMonths}
      </Text>
    </MobileItemCard>
  );

  const renderTurma = (t: CFOTurma) => (
    <MobileItemCard
      media={<IconSchool size={22} />}
      actions={
        <Menu.Dropdown>
          <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => openTurma(t)}>
            {cfo.edit}
          </Menu.Item>
          <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => setDeleteTarget({ kind: 'turma', id: t.id, label: t.name })}>
            {cfo.delete}
          </Menu.Item>
        </Menu.Dropdown>
      }
    >
      <Group justify="space-between" wrap="nowrap">
        <Text fw={600} size="sm" lineClamp={1}>{t.name}</Text>
        <Badge size="xs" variant="light">{t.status_display ?? t.status}</Badge>
      </Group>
      <Text size="xs" c="dimmed" lineClamp={1}>
        {t.polo_name} · {t.curso_name} · {t.schedule_label || cfo.schedule}
      </Text>
      <Text size="xs" c="dimmed">
        {t.enrollment_count ?? 0} {cfo.statsAlunos} · {t.lesson_count ?? 0} {cfo.statsLessons}
      </Text>
    </MobileItemCard>
  );

  const tabBody = (
    list: ReturnType<typeof useCFOList<CFOPolo>>,
    header: React.ReactNode,
    filters: React.ReactNode,
    renderCard: (item: never) => React.ReactNode,
    table: React.ReactNode,
  ) => (
    <Stack gap="sm">
      {isCompact ? (
        <>
          <MobileListToolbar
            searchValue={list.search}
            onSearchChange={list.setSearch}
            searchPlaceholder={cfo.search}
            filtersLabel={cfo.filters}
            onOpenFilters={() => setFiltersOpen(true)}
            filterCount={list.activeFilterCount}
            primary={header}
          />
          <Drawer opened={filtersOpen} onClose={() => setFiltersOpen(false)} position="bottom" title={cfo.filters} size="auto">
            <Stack gap="sm">
              {filters}
              <Button variant="default" onClick={() => { list.resetFilters(); setFiltersOpen(false); }}>
                {cfo.clear}
              </Button>
            </Stack>
          </Drawer>
        </>
      ) : (
        <Group justify="space-between" wrap="wrap" gap="sm">
          <Group gap="sm" wrap="wrap">
            <TextInput
              value={list.search}
              onChange={(e) => list.setSearch(e.currentTarget.value)}
              placeholder={cfo.search}
              leftSection={<IconSearch size={16} />}
              w={260}
            />
            {filters}
          </Group>
          {header}
        </Group>
      )}
      <ListCard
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
          <SkeletonResponsiveTable rows={6} columns={5} breakpoint="lg" inCard={false} />
        ) : list.items.length === 0 ? (
          <EmptyState variant="panel" icon={<IconSearch size={24} />} title={cfo.noResults} />
        ) : isCompact ? (
          <Stack gap="xs" p="sm">
            {(list.items as never[]).map((item) => (
              <div key={(item as { id: number }).id}>{renderCard(item as never)}</div>
            ))}
          </Stack>
        ) : (
          <ScrollArea>{table}</ScrollArea>
        )}
      </ListCard>
    </Stack>
  );

  return (
    <>
      <PageHeader title={cfo.academic} description={cfo.subtitle} />
      <Tabs value={tab} onChange={setTab} keepMounted={false}>
        <Tabs.List mb="md">
          <Tabs.Tab value="polos" leftSection={<IconMapPin size={16} />}>{cfo.polos}</Tabs.Tab>
          <Tabs.Tab value="cursos" leftSection={<IconBooks size={16} />}>{cfo.cursos}</Tabs.Tab>
          <Tabs.Tab value="turmas" leftSection={<IconSchool size={16} />}>{cfo.turmas}</Tabs.Tab>
          <Tabs.Tab value="disciplinas" leftSection={<IconBooks size={16} />}>{cfo.disciplinas}</Tabs.Tab>
          <Tabs.Tab value="ofertas" leftSection={<IconUsers size={16} />}>{cfo.ofertas}</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="polos">
          {tabBody(
            polosList as never,
            <Button
              px={isCompact ? 'xs' : undefined}
              leftSection={isCompact ? undefined : <IconPlus size={16} />}
              onClick={() => openPolo()}
              aria-label={cfo.newPolo}
            >
              {isCompact ? <IconPlus size={16} /> : cfo.newPolo}
            </Button>,
            <Select
              placeholder={cfo.filterActive}
              data={[{ value: 'true', label: cfo.active }, { value: 'false', label: cfo.unpublished }]}
              clearable
              value={(polosList.filters.is_active as string) ?? null}
              onChange={(v) => polosList.setFilter('is_active', v)}
              w={160}
            />,
            renderPolo as never,
            <ListTable striped highlightOnHover>
              <ListTable.Thead>
                <ListTable.Tr>
                  <ListTable.Th>{cfo.poloName}</ListTable.Th>
                  <ListTable.Th>{cfo.city}</ListTable.Th>
                  <ListTable.Th>{cfo.phone}</ListTable.Th>
                  <ListTable.Th>{cfo.status}</ListTable.Th>
                  <ListTable.Th w={80} />
                </ListTable.Tr>
              </ListTable.Thead>
              <ListTable.Tbody>
                {polosList.items.map((p) => (
                  <ListTable.Tr key={p.id}>
                    <ListTable.Td><Text fw={500} size="sm">{p.name}</Text></ListTable.Td>
                    <ListTable.Td>{[p.city, p.state].filter(Boolean).join(' / ')}</ListTable.Td>
                    <ListTable.Td>{p.phone || '-'}</ListTable.Td>
                    <ListTable.Td>
                      <Badge color={p.is_active ? 'green' : 'gray'} variant="light">{p.is_active ? cfo.active : cfo.unpublished}</Badge>
                    </ListTable.Td>
                    <ListTable.Td>
                      <Menu position="bottom-end" withinPortal>
                        <Menu.Target>
                          <ActionIcon variant="subtle" aria-label={cfo.actions}><IconDotsVertical size={16} /></ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => openPolo(p)}>{cfo.edit}</Menu.Item>
                          <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => setDeleteTarget({ kind: 'polo', id: p.id, label: p.name })}>{cfo.delete}</Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    </ListTable.Td>
                  </ListTable.Tr>
                ))}
              </ListTable.Tbody>
            </ListTable>,
          )}
        </Tabs.Panel>

        <Tabs.Panel value="cursos">
          {tabBody(
            cursosList as never,
            <Group gap="xs">
              <Button
                variant="light"
                px={isCompact ? 'xs' : undefined}
                leftSection={isCompact ? undefined : <IconWand size={16} />}
                onClick={seed}
                aria-label={cfo.seedCourses}
              >
                {isCompact ? <IconWand size={16} /> : cfo.seedCourses}
              </Button>
              <Button
                px={isCompact ? 'xs' : undefined}
                leftSection={isCompact ? undefined : <IconPlus size={16} />}
                onClick={() => openCurso()}
                aria-label={cfo.newCurso}
              >
                {isCompact ? <IconPlus size={16} /> : cfo.newCurso}
              </Button>
            </Group>,
            <Select
              placeholder={cfo.level}
              data={levelOptions}
              clearable
              value={(cursosList.filters.level as string) ?? null}
              onChange={(v) => cursosList.setFilter('level', v)}
              w={200}
            />,
            renderCurso as never,
            <ListTable striped highlightOnHover>
              <ListTable.Thead>
                <ListTable.Tr>
                  <ListTable.Th>{cfo.cursoName}</ListTable.Th>
                  <ListTable.Th>{cfo.level}</ListTable.Th>
                  <ListTable.Th>{cfo.workloadHours}</ListTable.Th>
                  <ListTable.Th>{cfo.durationMonths}</ListTable.Th>
                  <ListTable.Th w={80} />
                </ListTable.Tr>
              </ListTable.Thead>
              <ListTable.Tbody>
                {cursosList.items.map((c) => (
                  <ListTable.Tr key={c.id}>
                    <ListTable.Td><Text fw={500} size="sm">{c.name}</Text></ListTable.Td>
                    <ListTable.Td>{c.level_display ?? c.level}</ListTable.Td>
                    <ListTable.Td>{c.workload_hours ?? '-'}</ListTable.Td>
                    <ListTable.Td>{c.duration_months ?? '-'}</ListTable.Td>
                    <ListTable.Td>
                      <Menu position="bottom-end" withinPortal>
                        <Menu.Target>
                          <ActionIcon variant="subtle" aria-label={cfo.actions}><IconDotsVertical size={16} /></ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => openCurso(c)}>{cfo.edit}</Menu.Item>
                          <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => setDeleteTarget({ kind: 'curso', id: c.id, label: c.name })}>{cfo.delete}</Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    </ListTable.Td>
                  </ListTable.Tr>
                ))}
              </ListTable.Tbody>
            </ListTable>,
          )}
        </Tabs.Panel>

        <Tabs.Panel value="turmas">
          {tabBody(
            turmasList as never,
            <Button
              px={isCompact ? 'xs' : undefined}
              leftSection={isCompact ? undefined : <IconPlus size={16} />}
              onClick={() => openTurma()}
              aria-label={cfo.newTurma}
            >
              {isCompact ? <IconPlus size={16} /> : cfo.newTurma}
            </Button>,
            <Group gap="xs" wrap="wrap">
              <Select
                placeholder={cfo.filterPolo}
                data={poloOptions}
                clearable
                value={(turmasList.filters.polo as string) ?? null}
                onChange={(v) => turmasList.setFilter('polo', v)}
                w={180}
              />
              <Select
                placeholder={cfo.filterCurso}
                data={cursoOptions}
                clearable
                value={(turmasList.filters.curso as string) ?? null}
                onChange={(v) => turmasList.setFilter('curso', v)}
                w={180}
              />
              <Select
                placeholder={cfo.filterStatus}
                data={statusOptions}
                clearable
                value={(turmasList.filters.status as string) ?? null}
                onChange={(v) => turmasList.setFilter('status', v)}
                w={180}
              />
            </Group>,
            renderTurma as never,
            <ListTable striped highlightOnHover>
              <ListTable.Thead>
                <ListTable.Tr>
                  <ListTable.Th>{cfo.turmaName}</ListTable.Th>
                  <ListTable.Th>{cfo.filterPolo}</ListTable.Th>
                  <ListTable.Th>{cfo.filterCurso}</ListTable.Th>
                  <ListTable.Th>{cfo.schedule}</ListTable.Th>
                  <ListTable.Th>{cfo.status}</ListTable.Th>
                  <ListTable.Th w={80} />
                </ListTable.Tr>
              </ListTable.Thead>
              <ListTable.Tbody>
                {turmasList.items.map((t) => (
                  <ListTable.Tr key={t.id}>
                    <ListTable.Td><Text fw={500} size="sm">{t.name}</Text></ListTable.Td>
                    <ListTable.Td>{t.polo_name}</ListTable.Td>
                    <ListTable.Td>{t.curso_name}</ListTable.Td>
                    <ListTable.Td>{t.schedule_label || cfo.schedule}</ListTable.Td>
                    <ListTable.Td><Badge variant="light">{t.status_display ?? t.status}</Badge></ListTable.Td>
                    <ListTable.Td>
                      <Menu position="bottom-end" withinPortal>
                        <Menu.Target>
                          <ActionIcon variant="subtle" aria-label={cfo.actions}><IconDotsVertical size={16} /></ActionIcon>
                        </Menu.Target>
                        <Menu.Dropdown>
                          <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => openTurma(t)}>{cfo.edit}</Menu.Item>
                          <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => setDeleteTarget({ kind: 'turma', id: t.id, label: t.name })}>{cfo.delete}</Menu.Item>
                        </Menu.Dropdown>
                      </Menu>
                    </ListTable.Td>
                  </ListTable.Tr>
                ))}
              </ListTable.Tbody>
            </ListTable>,
          )}
        </Tabs.Panel>

        <Tabs.Panel value="disciplinas">
          <DisciplinasPanel />
        </Tabs.Panel>

        <Tabs.Panel value="ofertas">
          <OfertasPanel />
        </Tabs.Panel>
      </Tabs>

      <Modal opened={poloModal} onClose={() => setPoloModal(false)} title={editPolo ? cfo.edit : cfo.newPolo} fullScreen={isCompact}>
        <Stack gap="sm">
          <TextInput label={cfo.poloName} required value={poloForm.name} onChange={(e) => setPoloForm({ ...poloForm, name: e.currentTarget.value })} />
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <MaskedTextInput
              label={cfo.cep}
              mask="00000-000"
              value={poloForm.cep}
              onAccept={(value) => setPoloForm({ ...poloForm, cep: value })}
              onBlur={handlePoloCepBlur}
            />
            <MaskedTextInput
              label={cfo.phone}
              mask="(00) 00000-0000"
              value={poloForm.phone}
              onAccept={(value) => setPoloForm({ ...poloForm, phone: value })}
            />
            <TextInput label={cfo.address} value={poloForm.street} onChange={(e) => setPoloForm({ ...poloForm, street: e.currentTarget.value })} />
            <TextInput label={cfo.number} value={poloForm.number} onChange={(e) => setPoloForm({ ...poloForm, number: e.currentTarget.value })} />
            <TextInput label={cfo.neighborhood} value={poloForm.neighborhood} onChange={(e) => setPoloForm({ ...poloForm, neighborhood: e.currentTarget.value })} />
            <TextInput label={cfo.city} value={poloForm.city} onChange={(e) => setPoloForm({ ...poloForm, city: e.currentTarget.value })} />
            <TextInput label={cfo.state} maxLength={2} value={poloForm.state} onChange={(e) => setPoloForm({ ...poloForm, state: e.currentTarget.value.toUpperCase() })} />
          </SimpleGrid>
          <Textarea label={cfo.notes} value={poloForm.notes} onChange={(e) => setPoloForm({ ...poloForm, notes: e.currentTarget.value })} />
          <Checkbox label={cfo.active} checked={poloForm.is_active} onChange={(e) => setPoloForm({ ...poloForm, is_active: e.currentTarget.checked })} />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setPoloModal(false)}>{cfo.cancel}</Button>
            <Button loading={saving} onClick={savePolo}>{cfo.save}</Button>
          </Group>
        </Stack>
      </Modal>

      <Modal opened={cursoModal} onClose={() => setCursoModal(false)} title={editCurso ? cfo.edit : cfo.newCurso} fullScreen={isCompact}>
        <Stack gap="sm">
          <TextInput label={cfo.cursoName} required value={cursoForm.name} onChange={(e) => setCursoForm({ ...cursoForm, name: e.currentTarget.value })} />
          <Select label={cfo.level} data={levelOptions} value={cursoForm.level} onChange={(v) => setCursoForm({ ...cursoForm, level: (v as CFOCursoLevel) ?? 'BASICO' })} allowDeselect={false} />
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <NumberInput label={cfo.durationMonths} value={cursoForm.duration_months === '' ? '' : Number(cursoForm.duration_months)} onChange={(v) => setCursoForm({ ...cursoForm, duration_months: v === '' ? '' : String(v) })} min={0} />
            <NumberInput label={cfo.workloadHours} value={cursoForm.workload_hours === '' ? '' : Number(cursoForm.workload_hours)} onChange={(v) => setCursoForm({ ...cursoForm, workload_hours: v === '' ? '' : String(v) })} min={0} />
          </SimpleGrid>
          <Textarea label={cfo.description} value={cursoForm.description} onChange={(e) => setCursoForm({ ...cursoForm, description: e.currentTarget.value })} />
          <Checkbox label={cfo.active} checked={cursoForm.is_active} onChange={(e) => setCursoForm({ ...cursoForm, is_active: e.currentTarget.checked })} />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setCursoModal(false)}>{cfo.cancel}</Button>
            <Button loading={saving} onClick={saveCurso}>{cfo.save}</Button>
          </Group>
        </Stack>
      </Modal>

      <Modal opened={turmaModal} onClose={() => setTurmaModal(false)} title={editTurma ? cfo.edit : cfo.newTurma} fullScreen={isCompact}>
        <Stack gap="sm">
          <TextInput label={cfo.turmaName} required value={turmaForm.name} onChange={(e) => setTurmaForm({ ...turmaForm, name: e.currentTarget.value })} />
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <Select label={cfo.filterPolo} required data={poloOptions} value={turmaForm.polo} onChange={(v) => setTurmaForm({ ...turmaForm, polo: v })} searchable />
            <Select label={cfo.filterCurso} required data={cursoOptions} value={turmaForm.curso} onChange={(v) => setTurmaForm({ ...turmaForm, curso: v })} searchable />
          </SimpleGrid>
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <DateInput
              label={cfo.startDate}
              valueFormat="DD/MM/YYYY"
              locale={locale}
              value={turmaForm.start_date ? new Date(`${turmaForm.start_date}T00:00:00`) : null}
              onChange={(value) => setTurmaForm({ ...turmaForm, start_date: toISO(value) ?? '' })}
            />
            <DateInput
              label={cfo.endDate}
              valueFormat="DD/MM/YYYY"
              locale={locale}
              value={turmaForm.end_date ? new Date(`${turmaForm.end_date}T00:00:00`) : null}
              onChange={(value) => setTurmaForm({ ...turmaForm, end_date: toISO(value) ?? '' })}
            />
            <Time24Input label={cfo.startTime} value={turmaForm.start_time} onChange={(value) => setTurmaForm({ ...turmaForm, start_time: value })} />
            <Time24Input label={cfo.endTime} value={turmaForm.end_time} onChange={(value) => setTurmaForm({ ...turmaForm, end_time: value })} />
          </SimpleGrid>
          <MultiSelect label={cfo.weekdays} data={weekdayOptions} value={turmaForm.weekdays} onChange={(v) => setTurmaForm({ ...turmaForm, weekdays: v })} />
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <NumberInput label={cfo.minAttendance} value={turmaForm.min_attendance_percent} onChange={(v) => setTurmaForm({ ...turmaForm, min_attendance_percent: Number(v) || 0 })} min={0} max={100} />
            <Select label={cfo.status} data={statusOptions} value={turmaForm.status} onChange={(v) => setTurmaForm({ ...turmaForm, status: (v as CFOTurmaStatus) ?? 'PLANEJADA' })} allowDeselect={false} />
          </SimpleGrid>
          <Textarea label={cfo.notes} value={turmaForm.notes} onChange={(e) => setTurmaForm({ ...turmaForm, notes: e.currentTarget.value })} />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setTurmaModal(false)}>{cfo.cancel}</Button>
            <Button loading={saving} onClick={saveTurma}>{cfo.save}</Button>
          </Group>
        </Stack>
      </Modal>

      <Modal opened={!!deleteTarget} onClose={() => setDeleteTarget(null)} title={cfo.delete} centered>
        <Stack gap="md">
          <Text size="sm">{cfo.confirmDelete}</Text>
          {deleteTarget && <Text fw={600}>{deleteTarget.label}</Text>}
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setDeleteTarget(null)}>{cfo.cancel}</Button>
            <Button color="red" onClick={() => deleteTarget && remove(deleteTarget.kind, deleteTarget.id)}>{cfo.delete}</Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}



