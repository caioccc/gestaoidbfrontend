import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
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
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import {
  IconClipboardCheck,
  IconDotsVertical,
  IconEyeOff,
  IconPencil,
  IconPlus,
  IconSearch,
  IconSend,
  IconTrash,
} from '@tabler/icons-react';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';
import { SkeletonResponsiveTable } from '../../components/LoadingSkeleton';
import { ListPagination } from '../../components/ListPagination';
import { ListCard, ListTable } from '../../components/lists';
import MobileItemCard from '../../components/MobileItemCard';
import MobileListToolbar from '../../components/MobileListToolbar';
import { useCFOList } from '../../components/cfo/useCFOList';
import { cfoApi } from '../../api/cfo';
import { useFeedback } from '../../hooks/useFeedback';
import { useIsCompactList } from '../../hooks/useListBreakpoint';
import { useCFOTranslation } from '../../i18n/cfo';
import { useLanguage } from '../../i18n';
import { toISO } from '../../utils/format';
import type {
  CFOAssessmentType,
  CFOAvaliacao,
  CFOGradeRecord,
  CFOTurmaDisciplina,
} from '../../types';

const ASSESSMENT_TYPES: CFOAssessmentType[] = [
  'PROVA',
  'TRABALHO',
  'SEMINARIO',
  'PARTICIPACAO',
  'OUTRO',
];

const emptyForm = {
  turma_disciplina: '' as string | null,
  title: '',
  type: 'PROVA' as CFOAssessmentType,
  date: '',
  weight: 1,
};

export default function CFOAssessmentPage() {
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);

  const list = useCFOList<CFOAvaliacao>((params) => cfoApi.avaliacoes.list(params));
  const [ofertas, setOfertas] = useState<CFOTurmaDisciplina[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CFOAvaliacao | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CFOAvaliacao | null>(null);

  const [gradesTarget, setGradesTarget] = useState<CFOAvaliacao | null>(null);
  const [gradesLoading, setGradesLoading] = useState(false);
  const [gradesSaving, setGradesSaving] = useState(false);
  const [gradeRecords, setGradeRecords] = useState<CFOGradeRecord[]>([]);
  const [gradeValues, setGradeValues] = useState<Record<number, string>>({});

  useEffect(() => {
    cfoApi.ofertas.all({ is_active: 'true' }).then(setOfertas).catch(() => undefined);
  }, []);

  const offeringOptions = useMemo(
    () =>
      ofertas.map((item) => ({
        value: String(item.id),
        label: [item.disciplina_name, item.turma_name, item.professor_name]
          .filter(Boolean)
          .join(' · '),
      })),
    [ofertas],
  );
  const typeOptions = useMemo(
    () =>
      ASSESSMENT_TYPES.map((value) => ({
        value,
        label: assessmentTypeLabel(value, cfo),
      })),
    [cfo],
  );

  const openModal = (item?: CFOAvaliacao) => {
    setEditing(item ?? null);
    setForm(
      item
        ? {
            turma_disciplina: String(item.turma_disciplina),
            title: item.title,
            type: item.type,
            date: item.date ?? '',
            weight: Number(item.weight),
          }
        : { ...emptyForm },
    );
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.turma_disciplina || !form.title.trim()) {
      fb.error(cfo.required);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        turma_disciplina: Number(form.turma_disciplina),
        title: form.title.trim(),
        type: form.type,
        date: form.date || null,
        weight: form.weight,
      };
      if (editing) await cfoApi.avaliacoes.update(editing.id, payload);
      else await cfoApi.avaliacoes.create(payload);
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
      await cfoApi.avaliacoes.remove(deleteTarget.id);
      fb.success(cfo.success);
      setDeleteTarget(null);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const togglePublished = async (item: CFOAvaliacao) => {
    try {
      if (item.is_published) await cfoApi.avaliacoes.unpublish(item.id);
      else await cfoApi.avaliacoes.publish(item.id);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const openGrades = async (item: CFOAvaliacao) => {
    setGradesTarget(item);
    setGradesLoading(true);
    setGradeRecords([]);
    setGradeValues({});
    try {
      const data = await cfoApi.avaliacoes.grades(item.id);
      setGradeRecords(data.records);
      setGradeValues(
        Object.fromEntries(
          data.records.map((record) => [
            record.enrollment,
            record.value == null ? '' : String(Number(record.value)),
          ]),
        ),
      );
    } catch (err) {
      fb.fromError(err);
      setGradesTarget(null);
    } finally {
      setGradesLoading(false);
    }
  };

  const saveGrades = async () => {
    if (!gradesTarget) return;
    setGradesSaving(true);
    try {
      await cfoApi.avaliacoes.saveGrades(
        gradesTarget.id,
        gradeRecords.map((record) => ({
          enrollment: record.enrollment,
          value: gradeValues[record.enrollment] === '' ? null : gradeValues[record.enrollment],
        })),
      );
      fb.success(cfo.gradesSaved);
      setGradesTarget(null);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    } finally {
      setGradesSaving(false);
    }
  };

  const filters = (
    <Group gap="xs" wrap="wrap">
      <Select
        placeholder={cfo.ofertas}
        data={offeringOptions}
        clearable
        searchable
        value={(list.filters.turma_disciplina as string) ?? null}
        onChange={(value) => list.setFilter('turma_disciplina', value)}
        w={isCompact ? '100%' : 320}
      />
      <Select
        placeholder={cfo.status}
        data={[
          { value: 'true', label: cfo.assessmentPublished },
          { value: 'false', label: cfo.assessmentDraft },
        ]}
        clearable
        value={(list.filters.is_published as string) ?? null}
        onChange={(value) => list.setFilter('is_published', value)}
        w={isCompact ? '100%' : 180}
      />
    </Group>
  );

  const actions = (item: CFOAvaliacao) => (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        <ActionIcon variant="subtle" aria-label={cfo.actions}>
          <IconDotsVertical size={16} />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Item leftSection={<IconClipboardCheck size={16} />} onClick={() => openGrades(item)}>
          {cfo.grades}
        </Menu.Item>
        <Menu.Item
          leftSection={item.is_published ? <IconEyeOff size={16} /> : <IconSend size={16} />}
          onClick={() => togglePublished(item)}
        >
          {item.is_published ? cfo.unpublish : cfo.publish}
        </Menu.Item>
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
    <>
      <PageHeader title={cfo.avaliacoes} description={cfo.subtitle} />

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
                <Button px="xs" onClick={() => openModal()} aria-label={cfo.newAssessment}>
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
              {cfo.newAssessment}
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
            <EmptyState variant="panel" icon={<IconClipboardCheck size={24} />} title={cfo.noAssessments} />
          ) : isCompact ? (
            <Stack gap="xs" p="sm">
              {list.items.map((item) => (
                <MobileItemCard
                  key={item.id}
                  media={<IconClipboardCheck size={22} />}
                  actions={actions(item)}
                >
                  <Group justify="space-between" wrap="nowrap">
                    <Text fw={600} size="sm" lineClamp={1}>{item.title}</Text>
                    <Badge
                      size="xs"
                      color={item.is_published ? 'green' : 'gray'}
                      variant="light"
                    >
                      {item.is_published ? cfo.assessmentPublished : cfo.assessmentDraft}
                    </Badge>
                  </Group>
                  <Text size="xs" c="dimmed" lineClamp={1}>
                    {item.disciplina_name} · {item.turma_name}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {assessmentTypeLabel(item.type, cfo)} · {cfo.weight} {Number(item.weight).toFixed(2)} · {item.grade_count ?? 0} {cfo.grades}
                  </Text>
                </MobileItemCard>
              ))}
            </Stack>
          ) : (
            <ScrollArea>
              <ListTable striped highlightOnHover>
                <ListTable.Thead>
                  <ListTable.Tr>
                    <ListTable.Th>{cfo.assessmentTitle}</ListTable.Th>
                    <ListTable.Th>{cfo.disciplinas}</ListTable.Th>
                    <ListTable.Th>{cfo.filterTurma}</ListTable.Th>
                    <ListTable.Th>{cfo.assessmentType}</ListTable.Th>
                    <ListTable.Th>{cfo.assessmentDate}</ListTable.Th>
                    <ListTable.Th>{cfo.weight}</ListTable.Th>
                    <ListTable.Th>{cfo.grades}</ListTable.Th>
                    <ListTable.Th>{cfo.status}</ListTable.Th>
                    <ListTable.Th w={80} />
                  </ListTable.Tr>
                </ListTable.Thead>
                <ListTable.Tbody>
                  {list.items.map((item) => (
                    <ListTable.Tr key={item.id}>
                      <ListTable.Td>
                        <Text fw={500} size="sm">{item.title}</Text>
                      </ListTable.Td>
                      <ListTable.Td>{item.disciplina_name}</ListTable.Td>
                      <ListTable.Td>{item.turma_name}</ListTable.Td>
                      <ListTable.Td>{assessmentTypeLabel(item.type, cfo)}</ListTable.Td>
                      <ListTable.Td>
                        {item.date ? new Date(`${item.date}T00:00:00`).toLocaleDateString() : '-'}
                      </ListTable.Td>
                      <ListTable.Td>{Number(item.weight).toFixed(2)}</ListTable.Td>
                      <ListTable.Td>{item.grade_count ?? 0}</ListTable.Td>
                      <ListTable.Td>
                        <Badge
                          color={item.is_published ? 'green' : 'gray'}
                          variant="light"
                        >
                          {item.is_published ? cfo.assessmentPublished : cfo.assessmentDraft}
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
      </Stack>

      <Modal
        opened={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? cfo.edit : cfo.newAssessment}
        fullScreen={isCompact}
      >
        <Stack gap="sm">
          <Select
            label={cfo.ofertas}
            data={offeringOptions}
            searchable
            value={form.turma_disciplina}
            onChange={(value) => setForm((prev) => ({ ...prev, turma_disciplina: value }))}
            required
          />
          <TextInput
            label={cfo.assessmentTitle}
            value={form.title}
            onChange={(event) => { const value = event.currentTarget?.value ?? ''; setForm((prev) => ({ ...prev, title: value })); }}
            required
          />
          <Select
            label={cfo.assessmentType}
            data={typeOptions}
            value={form.type}
            onChange={(value) =>
              setForm((prev) => ({
                ...prev,
                type: (value as CFOAssessmentType) ?? 'PROVA',
              }))
            }
            allowDeselect={false}
          />
          <DateInput
            label={cfo.assessmentDate}
            valueFormat="DD/MM/YYYY"
            locale={locale}
            value={form.date ? new Date(`${form.date}T00:00:00`) : null}
            onChange={(value) => setForm((prev) => ({ ...prev, date: toISO(value) ?? '' }))}
          />
          <NumberInput
            label={cfo.weight}
            value={form.weight}
            onChange={(value) => setForm((prev) => ({ ...prev, weight: Number(value ?? 1) }))}
            min={0.01}
            decimalScale={2}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setModalOpen(false)}>{cfo.cancel}</Button>
            <Button loading={saving} onClick={save}>{cfo.save}</Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={gradesTarget !== null}
        onClose={() => setGradesTarget(null)}
        title={`${cfo.gradeEntry} · ${gradesTarget?.title ?? ''}`}
        fullScreen={isCompact}
        size="lg"
      >
        {gradesLoading ? (
          <Text size="sm" c="dimmed">{cfo.loading}</Text>
        ) : gradeRecords.length === 0 ? (
          <EmptyState icon={<IconClipboardCheck size={24} />} title={cfo.noResults} />
        ) : (
          <>
            <Stack gap="xs">
              {gradeRecords.map((record) => (
                <Group key={record.enrollment} justify="space-between" wrap="nowrap">
                  <Text size="sm" lineClamp={1} style={{ flex: 1 }}>
                    {record.enrollment_name}
                  </Text>
                  <NumberInput
                    value={gradeValues[record.enrollment] ?? ''}
                    onChange={(value) =>
                      setGradeValues((prev) => ({
                        ...prev,
                        [record.enrollment]: value === '' ? '' : String(value),
                      }))
                    }
                    min={0}
                    max={10}
                    decimalScale={2}
                    clampBehavior="strict"
                    w={120}
                    placeholder={cfo.grade}
                  />
                </Group>
              ))}
            </Stack>
            <Group justify="flex-end" mt="md">
              <Button variant="default" onClick={() => setGradesTarget(null)}>{cfo.cancel}</Button>
              <Button loading={gradesSaving} onClick={saveGrades}>{cfo.saveGrades}</Button>
            </Group>
          </>
        )}
      </Modal>

      <Modal
        opened={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title={cfo.delete}
      >
        <Text size="sm">{cfo.confirmDelete}</Text>
        <Text fw={600} size="sm" mt="xs">{deleteTarget?.title}</Text>
        <Group justify="flex-end" mt="md">
          <Button variant="default" onClick={() => setDeleteTarget(null)}>{cfo.cancel}</Button>
          <Button color="red" onClick={remove}>{cfo.delete}</Button>
        </Group>
      </Modal>
    </>
  );
}

function assessmentTypeLabel(value: CFOAssessmentType, cfo: Record<string, string>) {
  const labels: Record<CFOAssessmentType, string> = {
    PROVA: cfo.assessmentTypeProva,
    TRABALHO: cfo.assessmentTypeTrabalho,
    SEMINARIO: cfo.assessmentTypeSeminario,
    PARTICIPACAO: cfo.assessmentTypeParticipacao,
    OUTRO: cfo.assessmentTypeOutro,
  };
  return labels[value] ?? value;
}
