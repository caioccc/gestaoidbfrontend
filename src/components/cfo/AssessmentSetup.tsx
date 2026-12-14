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
  NumberInput,
  ScrollArea,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import {
  IconBooks,
  IconDotsVertical,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTrash,
  IconUsers,
} from '@tabler/icons-react';
import { cfoApi } from '../../api/cfo';
import { useCFOList } from './useCFOList';
import EmptyState from '../EmptyState';
import { SkeletonResponsiveTable } from '../LoadingSkeleton';
import { ListPagination } from '../ListPagination';
import { ListCard, ListTable } from '../lists';
import MobileItemCard from '../MobileItemCard';
import MobileListToolbar from '../MobileListToolbar';
import { useFeedback } from '../../hooks/useFeedback';
import { useIsCompactList } from '../../hooks/useListBreakpoint';
import { useCFOTranslation } from '../../i18n/cfo';
import { useLanguage } from '../../i18n';
import type {
  CFOCalculationMethod,
  CFOCurso,
  CFODisciplina,
  CFOMembership,
  CFOTurma,
  CFOTurmaDisciplina,
} from '../../types';

const CALCULATION_METHODS: CFOCalculationMethod[] = ['MEDIA_SIMPLES', 'MEDIA_PONDERADA'];

const emptyDisciplina = {
  curso: '' as string | null,
  name: '',
  description: '',
  workload_hours: '',
  is_active: true,
};

const emptyOferta = {
  turma: '' as string | null,
  disciplina: '' as string | null,
  professor: '' as string | null,
  calculation_method: 'MEDIA_SIMPLES' as CFOCalculationMethod,
  passing_grade: 6,
  is_active: true,
};

export function DisciplinasPanel() {
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);

  const list = useCFOList<CFODisciplina>((params) => cfoApi.disciplinas.list(params));
  const [cursos, setCursos] = useState<CFOCurso[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CFODisciplina | null>(null);
  const [form, setForm] = useState({ ...emptyDisciplina });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CFODisciplina | null>(null);

  useEffect(() => {
    cfoApi.cursos.all({ is_active: 'true' }).then(setCursos).catch(() => undefined);
  }, []);

  const cursoOptions = useMemo(
    () => cursos.map((item) => ({ value: String(item.id), label: item.name })),
    [cursos],
  );

  const openModal = (item?: CFODisciplina) => {
    setEditing(item ?? null);
    setForm(
      item
        ? {
            curso: String(item.curso),
            name: item.name,
            description: item.description,
            workload_hours: item.workload_hours == null ? '' : String(item.workload_hours),
            is_active: item.is_active,
          }
        : { ...emptyDisciplina },
    );
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.curso || !form.name.trim()) {
      fb.error(cfo.required);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        curso: Number(form.curso),
        name: form.name.trim(),
        description: form.description,
        workload_hours: form.workload_hours === '' ? null : Number(form.workload_hours),
        is_active: form.is_active,
      };
      if (editing) await cfoApi.disciplinas.update(editing.id, payload);
      else await cfoApi.disciplinas.create(payload);
      fb.success(cfo.success);
      setModalOpen(false);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleteTarget) return;
    try {
      await cfoApi.disciplinas.remove(deleteTarget.id);
      fb.success(cfo.success);
      setDeleteTarget(null);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const filters = (
    <Select
      placeholder={cfo.filterCurso}
      data={cursoOptions}
      clearable
      value={(list.filters.curso as string) ?? null}
      onChange={(value) => list.setFilter('curso', value)}
      w={isCompact ? '100%' : 220}
    />
  );

  const actions = (item: CFODisciplina) => (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <ActionIcon variant="subtle" aria-label={cfo.actions}>
          <IconDotsVertical size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => openModal(item)}>
          {cfo.edit}
        </Menu.Item>
        <Menu.Item
          color="red"
          leftSection={<IconTrash size={16} />}
          onClick={() => setDeleteTarget(item)}
        >
          {cfo.delete}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );

  return (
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
            primary={
              <Button
                px="xs"
                onClick={() => openModal()}
                aria-label={cfo.newDisciplina}
              >
                <IconPlus size={16} />
              </Button>
            }
          />
          <Drawer
            opened={filtersOpen}
            onClose={() => setFiltersOpen(false)}
            position="bottom"
            title={cfo.filters}
            size="auto"
          >
            <Stack gap="sm">
              {filters}
              <Button
                variant="default"
                onClick={() => {
                  list.resetFilters();
                  setFiltersOpen(false);
                }}
              >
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
              onChange={(event) => list.setSearch(event.currentTarget?.value ?? '')}
              placeholder={cfo.search}
              leftSection={<IconSearch size={16} />}
              w={260}
            />
            {filters}
          </Group>
          <Button leftSection={<IconPlus size={16} />} onClick={() => openModal()}>
            {cfo.newDisciplina}
          </Button>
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
          <SkeletonResponsiveTable rows={6} columns={4} breakpoint="lg" inCard={false} />
        ) : list.items.length === 0 ? (
          <EmptyState variant="panel" icon={<IconBooks size={24} />} title={cfo.noDisciplines} />
        ) : isCompact ? (
          <Stack gap="xs" p="sm">
            {list.items.map((item) => (
              <MobileItemCard
                key={item.id}
                media={<IconBooks size={22} />}
                actions={actions(item)}
              >
                <Group justify="space-between" wrap="nowrap">
                  <Text fw={600} size="sm" lineClamp={1}>{item.name}</Text>
                  <Badge size="xs" color={item.is_active ? 'green' : 'gray'} variant="light">
                    {item.is_active ? cfo.active : cfo.unpublished}
                  </Badge>
                </Group>
                <Text size="xs" c="dimmed" lineClamp={1}>{item.curso_name}</Text>
                <Text size="xs" c="dimmed">
                  {item.workload_hours ?? '-'}h · {item.offering_count ?? 0} {cfo.ofertas}
                </Text>
              </MobileItemCard>
            ))}
          </Stack>
        ) : (
          <ScrollArea>
            <ListTable striped highlightOnHover>
              <ListTable.Thead>
                <ListTable.Tr>
                  <ListTable.Th>{cfo.disciplinaName}</ListTable.Th>
                  <ListTable.Th>{cfo.filterCurso}</ListTable.Th>
                  <ListTable.Th>{cfo.workloadHours}</ListTable.Th>
                  <ListTable.Th>{cfo.ofertas}</ListTable.Th>
                  <ListTable.Th>{cfo.status}</ListTable.Th>
                  <ListTable.Th w={80} />
                </ListTable.Tr>
              </ListTable.Thead>
              <ListTable.Tbody>
                {list.items.map((item) => (
                  <ListTable.Tr key={item.id}>
                    <ListTable.Td>
                      <Text fw={500} size="sm">{item.name}</Text>
                    </ListTable.Td>
                    <ListTable.Td>{item.curso_name}</ListTable.Td>
                    <ListTable.Td>{item.workload_hours ?? '-'}</ListTable.Td>
                    <ListTable.Td>{item.offering_count ?? 0}</ListTable.Td>
                    <ListTable.Td>
                      <Badge color={item.is_active ? 'green' : 'gray'} variant="light">
                        {item.is_active ? cfo.active : cfo.unpublished}
                      </Badge>
                    </ListTable.Td>
                    <ListTable.Td>{actions(item)}</ListTable.Td>
                  </ListTable.Tr>
                ))}
              </ListTable.Tbody>
            </ListTable>
          </ScrollArea>
        )}
      </ListCard>

      <Modal
        opened={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? cfo.edit : cfo.newDisciplina}
      >
        <Stack gap="sm">
          <Select
            label={cfo.filterCurso}
            data={cursoOptions}
            value={form.curso}
            onChange={(value) => setForm((prev) => ({ ...prev, curso: value }))}
            required
          />
          <TextInput
            label={cfo.disciplinaName}
            value={form.name}
            onChange={(event) => { const value = event.currentTarget?.value ?? ''; setForm((prev) => ({ ...prev, name: value })); }}
            required
          />
          <Textarea
            label={cfo.description}
            value={form.description}
            onChange={(event) => { const value = event.currentTarget?.value ?? ''; setForm((prev) => ({ ...prev, description: value })); }}
            minRows={2}
          />
          <NumberInput
            label={cfo.workloadHours}
            value={form.workload_hours}
            onChange={(value) => setForm((prev) => ({ ...prev, workload_hours: String(value ?? '') }))}
            min={1}
          />
          <Checkbox
            label={cfo.active}
            checked={form.is_active}
            onChange={(event) => { const checked = event.currentTarget.checked; setForm((prev) => ({ ...prev, is_active: checked })); }}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setModalOpen(false)}>{cfo.cancel}</Button>
            <Button loading={saving} onClick={save}>{cfo.save}</Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title={cfo.delete}
      >
        <Text size="sm">{cfo.confirmDelete}</Text>
        <Text fw={600} size="sm" mt="xs">{deleteTarget?.name}</Text>
        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={() => setDeleteTarget(null)}>{cfo.cancel}</Button>
          <Button color="red" onClick={remove}>{cfo.delete}</Button>
        </Group>
      </Modal>
    </Stack>
  );
}

export function OfertasPanel() {
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);

  const list = useCFOList<CFOTurmaDisciplina>((params) => cfoApi.ofertas.list(params));
  const [turmas, setTurmas] = useState<CFOTurma[]>([]);
  const [disciplinas, setDisciplinas] = useState<CFODisciplina[]>([]);
  const [professores, setProfessores] = useState<CFOMembership[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CFOTurmaDisciplina | null>(null);
  const [form, setForm] = useState({ ...emptyOferta });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CFOTurmaDisciplina | null>(null);

  const reloadRefs = () => {
    cfoApi.turmas.all().then(setTurmas).catch(() => undefined);
    cfoApi.disciplinas.all({ is_active: 'true' }).then(setDisciplinas).catch(() => undefined);
    cfoApi.equipe
      .all({ role: 'PROFESSOR_CFO', is_active: 'true' })
      .then(setProfessores)
      .catch(() => undefined);
  };

  useEffect(() => {
    reloadRefs();
  }, []);

  const turmaOptions = useMemo(
    () => turmas.map((item) => ({
      value: String(item.id),
      label: [item.name, item.curso_name].filter(Boolean).join(' · '),
    })),
    [turmas],
  );
  const disciplinaOptions = useMemo(
    () => disciplinas.map((item) => ({
      value: String(item.id),
      label: [item.name, item.curso_name].filter(Boolean).join(' · '),
    })),
    [disciplinas],
  );
  const professorOptions = useMemo(
    () => professores.map((item) => ({
      value: String(item.id),
      label: item.member_name || item.user_name || `#${item.id}`,
    })),
    [professores],
  );
  const cursoFilterOptions = useMemo(
    () =>
      Array.from(new Map(turmas.map((item) => [item.curso, item.curso_name])).entries())
        .filter(([value]) => value != null)
        .map(([value, label]) => ({ value: String(value), label: label ?? '' })),
    [turmas],
  );
  const methodOptions = CALCULATION_METHODS.map((value) => ({
    value,
    label: value === 'MEDIA_PONDERADA' ? cfo.mediaPonderada : cfo.mediaSimples,
  }));

  const openModal = (item?: CFOTurmaDisciplina) => {
    setEditing(item ?? null);
    setForm(
      item
        ? {
            turma: String(item.turma),
            disciplina: String(item.disciplina),
            professor: item.professor == null ? null : String(item.professor),
            calculation_method: item.calculation_method,
            passing_grade: Number(item.passing_grade),
            is_active: item.is_active,
          }
        : { ...emptyOferta },
    );
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.turma || !form.disciplina) {
      fb.error(cfo.required);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        turma: Number(form.turma),
        disciplina: Number(form.disciplina),
        professor: form.professor ? Number(form.professor) : null,
        calculation_method: form.calculation_method,
        passing_grade: form.passing_grade,
        is_active: form.is_active,
      };
      if (editing) await cfoApi.ofertas.update(editing.id, payload);
      else await cfoApi.ofertas.create(payload);
      fb.success(cfo.success);
      setModalOpen(false);
      list.reload();
      reloadRefs();
    } catch (err) {
      fb.fromError(err);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!deleteTarget) return;
    try {
      await cfoApi.ofertas.remove(deleteTarget.id);
      fb.success(cfo.success);
      setDeleteTarget(null);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const filters = (
    <Group gap="xs" wrap="wrap">
      <Select
        placeholder={cfo.filterTurma}
        data={turmaOptions}
        clearable
        searchable
        value={(list.filters.turma as string) ?? null}
        onChange={(value) => list.setFilter('turma', value)}
        w={isCompact ? '100%' : 220}
      />
      <Select
        placeholder={cfo.filterCurso}
        data={cursoFilterOptions}
        clearable
        value={(list.filters.curso as string) ?? null}
        onChange={(value) => list.setFilter('curso', value)}
        w={isCompact ? '100%' : 200}
      />
    </Group>
  );

  const actions = (item: CFOTurmaDisciplina) => (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <ActionIcon variant="subtle" aria-label={cfo.actions}>
          <IconDotsVertical size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => openModal(item)}>
          {cfo.edit}
        </Menu.Item>
        <Menu.Item
          color="red"
          leftSection={<IconTrash size={16} />}
          onClick={() => setDeleteTarget(item)}
        >
          {cfo.delete}
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );

  const methodLabel = (item: CFOTurmaDisciplina) =>
    item.calculation_method === 'MEDIA_PONDERADA' ? cfo.mediaPonderada : cfo.mediaSimples;

  return (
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
            primary={
              <Button px="xs" onClick={() => openModal()} aria-label={cfo.newOferta}>
                <IconPlus size={16} />
              </Button>
            }
          />
          <Drawer
            opened={filtersOpen}
            onClose={() => setFiltersOpen(false)}
            position="bottom"
            title={cfo.filters}
            size="auto"
          >
            <Stack gap="sm">
              {filters}
              <Button
                variant="default"
                onClick={() => {
                  list.resetFilters();
                  setFiltersOpen(false);
                }}
              >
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
              onChange={(event) => list.setSearch(event.currentTarget?.value ?? '')}
              placeholder={cfo.search}
              leftSection={<IconSearch size={16} />}
              w={260}
            />
            {filters}
          </Group>
          <Button leftSection={<IconPlus size={16} />} onClick={() => openModal()}>
            {cfo.newOferta}
          </Button>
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
          <EmptyState variant="panel" icon={<IconUsers size={24} />} title={cfo.noOfferings} />
        ) : isCompact ? (
          <Stack gap="xs" p="sm">
            {list.items.map((item) => (
              <MobileItemCard
                key={item.id}
                media={<IconUsers size={22} />}
                actions={actions(item)}
              >
                <Group justify="space-between" wrap="nowrap">
                  <Text fw={600} size="sm" lineClamp={1}>{item.disciplina_name}</Text>
                  <Badge size="xs" color={item.is_active ? 'green' : 'gray'} variant="light">
                    {item.is_active ? cfo.active : cfo.unpublished}
                  </Badge>
                </Group>
                <Text size="xs" c="dimmed" lineClamp={1}>
                  {item.turma_name} · {item.polo_name}
                </Text>
                <Text size="xs" c="dimmed" lineClamp={1}>
                  {item.professor_name || cfo.none} · {methodLabel(item)} · {cfo.passingGrade} {Number(item.passing_grade).toFixed(1)}
                </Text>
                <Text size="xs" c="dimmed">
                  {item.assessment_count ?? 0} {cfo.assessments}
                </Text>
              </MobileItemCard>
            ))}
          </Stack>
        ) : (
          <ScrollArea>
            <ListTable striped highlightOnHover>
              <ListTable.Thead>
                <ListTable.Tr>
                  <ListTable.Th>{cfo.disciplinas}</ListTable.Th>
                  <ListTable.Th>{cfo.filterTurma}</ListTable.Th>
                  <ListTable.Th>{cfo.professorResponsavel}</ListTable.Th>
                  <ListTable.Th>{cfo.calculationMethod}</ListTable.Th>
                  <ListTable.Th>{cfo.passingGrade}</ListTable.Th>
                  <ListTable.Th>{cfo.assessments}</ListTable.Th>
                  <ListTable.Th w={80} />
                </ListTable.Tr>
              </ListTable.Thead>
              <ListTable.Tbody>
                {list.items.map((item) => (
                  <ListTable.Tr key={item.id}>
                    <ListTable.Td>
                      <Text fw={500} size="sm">{item.disciplina_name}</Text>
                      <Text size="xs" c="dimmed">{item.curso_name}</Text>
                    </ListTable.Td>
                    <ListTable.Td>
                      <Text size="sm">{item.turma_name}</Text>
                      <Text size="xs" c="dimmed">{item.polo_name}</Text>
                    </ListTable.Td>
                    <ListTable.Td>{item.professor_name || '-'}</ListTable.Td>
                    <ListTable.Td>{methodLabel(item)}</ListTable.Td>
                    <ListTable.Td>{Number(item.passing_grade).toFixed(1)}</ListTable.Td>
                    <ListTable.Td>{item.assessment_count ?? 0}</ListTable.Td>
                    <ListTable.Td>{actions(item)}</ListTable.Td>
                  </ListTable.Tr>
                ))}
              </ListTable.Tbody>
            </ListTable>
          </ScrollArea>
        )}
      </ListCard>

      <Modal
        opened={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? cfo.edit : cfo.newOferta}
      >
        <Stack gap="sm">
          <Select
            label={cfo.filterTurma}
            data={turmaOptions}
            searchable
            value={form.turma}
            onChange={(value) => setForm((prev) => ({ ...prev, turma: value }))}
            required
          />
          <Select
            label={cfo.disciplinas}
            data={disciplinaOptions}
            searchable
            value={form.disciplina}
            onChange={(value) => setForm((prev) => ({ ...prev, disciplina: value }))}
            required
          />
          <Select
            label={cfo.professorResponsavel}
            data={professorOptions}
            searchable
            clearable
            value={form.professor}
            onChange={(value) => setForm((prev) => ({ ...prev, professor: value }))}
          />
          <Select
            label={cfo.calculationMethod}
            data={methodOptions}
            value={form.calculation_method}
            onChange={(value) =>
              setForm((prev) => ({
                ...prev,
                calculation_method: (value as CFOCalculationMethod) ?? 'MEDIA_SIMPLES',
              }))
            }
          />
          <NumberInput
            label={cfo.passingGrade}
            value={form.passing_grade}
            onChange={(value) => setForm((prev) => ({ ...prev, passing_grade: Number(value ?? 6) }))}
            min={0}
            max={10}
            decimalScale={2}
          />
          <Checkbox
            label={cfo.active}
            checked={form.is_active}
            onChange={(event) => { const checked = event.currentTarget.checked; setForm((prev) => ({ ...prev, is_active: checked })); }}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setModalOpen(false)}>{cfo.cancel}</Button>
            <Button loading={saving} onClick={save}>{cfo.save}</Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title={cfo.delete}
      >
        <Text size="sm">{cfo.confirmDelete}</Text>
        <Text fw={600} size="sm" mt="xs">
          {deleteTarget?.disciplina_name} · {deleteTarget?.turma_name}
        </Text>
        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={() => setDeleteTarget(null)}>{cfo.cancel}</Button>
          <Button color="red" onClick={remove}>{cfo.delete}</Button>
        </Group>
      </Modal>
    </Stack>
  );
}
