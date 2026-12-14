import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Checkbox,
  Drawer,
  FileInput,
  Group,
  Menu,
  Modal,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import {
  IconDownload,
  IconFileText,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTrash,
} from '@tabler/icons-react';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';
import { SkeletonResponsiveTable } from '../../components/LoadingSkeleton';
import { ListPagination } from '../../components/ListPagination';
import { ListCard, ListTable } from '../../components/lists';
import MobileItemCard from '../../components/MobileItemCard';
import MobileListToolbar from '../../components/MobileListToolbar';
import { YearPicker } from '../../components/MonthYearPicker';
import { useCFOList } from '../../components/cfo/useCFOList';
import { cfoApi } from '../../api/cfo';
import { useFeedback } from '../../hooks/useFeedback';
import { useIsCompactList } from '../../hooks/useListBreakpoint';
import { useCFOTranslation } from '../../i18n/cfo';
import { useLanguage } from '../../i18n';
import type { CFOCurso, CFOLesson, CFOMaterial, CFOTurma } from '../../types';

const MAX_SIZE = 20 * 1024 * 1024;

const emptyForm = {
  title: '',
  description: '',
  curso: '' as string | null,
  turma: '' as string | null,
  lesson: '' as string | null,
  is_published: true,
  file: null as File | null,
};

export default function CFOMaterialsPage() {
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);

  const currentYear = new Date().getFullYear();
  const list = useCFOList<CFOMaterial>((p) => cfoApi.materiais.list(p), {
    year: currentYear,
  });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [cursos, setCursos] = useState<CFOCurso[]>([]);
  const [turmas, setTurmas] = useState<CFOTurma[]>([]);
  const [lessons, setLessons] = useState<CFOLesson[]>([]);

  useEffect(() => {
    cfoApi.cursos.all().then(setCursos).catch(() => undefined);
    cfoApi.turmas.all().then(setTurmas).catch(() => undefined);
  }, []);

  const cursoFilter = (list.filters.curso as string) ?? null;
  useEffect(() => {
    if (!cursoFilter) {
      setLessons([]);
      return;
    }
    cfoApi.aulas.all({ turma__curso: cursoFilter }).then(setLessons).catch(() => undefined);
  }, [cursoFilter]);

  const cursoOptions = useMemo(() => cursos.map((c) => ({ value: String(c.id), label: c.name })), [cursos]);
  const turmaOptions = useMemo(() => turmas.map((t) => ({ value: String(t.id), label: t.name })), [turmas]);
  const lessonOptions = useMemo(() => lessons.map((l) => ({ value: String(l.id), label: l.title })), [lessons]);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<CFOMaterial | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);

  const openModal = (item?: CFOMaterial) => {
    setEditing(item ?? null);
    setForm(
      item
        ? {
            title: item.title,
            description: item.description,
            curso: item.curso == null ? '' : String(item.curso),
            turma: item.turma == null ? '' : String(item.turma),
            lesson: item.lesson == null ? '' : String(item.lesson),
            is_published: item.is_published,
            file: null,
          }
        : { ...emptyForm },
    );
    setModal(true);
  };

  const save = async () => {
    if (!form.title || (!editing && !form.file)) {
      fb.error(cfo.required);
      return;
    }
    if (form.file && form.file.size > MAX_SIZE) {
      fb.error(cfo.pdfOnly);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title,
        description: form.description,
        curso: form.curso ? Number(form.curso) : null,
        turma: form.turma ? Number(form.turma) : null,
        lesson: form.lesson ? Number(form.lesson) : null,
        is_published: form.is_published,
        ...(form.file ? { file: form.file } : {}),
      };
      if (editing) await cfoApi.materiais.update(editing.id, payload);
      else await cfoApi.materiais.create(payload);
      fb.success(cfo.success);
      setModal(false);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id: number) => {
    if (!window.confirm(cfo.confirmDelete)) return;
    try {
      await cfoApi.materiais.remove(id);
      fb.success(cfo.success);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const sizeLabel = (bytes: number) => {
    if (!bytes) return '-';
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? `${mb.toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
  };

  const filters = (
    <Group gap="xs" wrap="wrap">
      <YearPicker
        year={Number(list.filters.year ?? currentYear)}
        onChange={(value) => list.setFilter('year', value)}
      />
      <Select placeholder={cfo.filterCurso} data={cursoOptions} clearable value={cursoFilter} onChange={(v) => list.setFilter('curso', v)} w={170} />
      <Select placeholder={cfo.filterTurma} data={turmaOptions} clearable value={(list.filters.turma as string) ?? null} onChange={(v) => list.setFilter('turma', v)} w={170} />
      <Select
        placeholder={cfo.status}
        data={[{ value: 'true', label: cfo.published }, { value: 'false', label: cfo.unpublished }]}
        clearable
        value={(list.filters.is_published as string) ?? null}
        onChange={(v) => list.setFilter('is_published', v)}
        w={170}
      />
    </Group>
  );

  const actions = (item: CFOMaterial) => (
    <Menu.Dropdown>
      {item.file_url && (
        <Menu.Item component="a" href={item.file_url} target="_blank" rel="noopener noreferrer" leftSection={<IconDownload size={16} />}>
          {cfo.download}
        </Menu.Item>
      )}
      <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => openModal(item)}>{cfo.edit}</Menu.Item>
      <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => remove(item.id)}>{cfo.delete}</Menu.Item>
    </Menu.Dropdown>
  );

  const renderCard = (item: CFOMaterial) => (
    <MobileItemCard
      media={<IconFileText size={22} />}
      actions={actions(item)}
      primaryAction={
        item.file_url ? (
          <ActionIcon component="a" href={item.file_url} target="_blank" rel="noopener noreferrer" variant="light" aria-label={cfo.download}>
            <IconDownload size={18} />
          </ActionIcon>
        ) : undefined
      }
    >
      <Text fw={600} size="sm" lineClamp={1}>{item.title}</Text>
      <Text size="xs" c="dimmed" lineClamp={1}>{item.curso_name || cfo.all} · {item.turma_name || cfo.all}</Text>
      <Group gap={6} mt={4}>
        <Badge size="xs" variant="light">{sizeLabel(item.file_size)}</Badge>
        <Badge size="xs" color={item.is_published ? 'green' : 'gray'} variant="light">
          {item.is_published ? cfo.published : cfo.unpublished}
        </Badge>
      </Group>
    </MobileItemCard>
  );

  return (
    <>
      <PageHeader title={cfo.materials} description={cfo.subtitle} />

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
              <Button size="sm" px="xs" onClick={() => openModal()} aria-label={cfo.uploadMaterial}>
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
        <Group justify="space-between" wrap="wrap" gap="sm" mb="sm">
          <Group gap="sm" wrap="wrap">
            {filters}
            <TextInput
              value={list.search}
              onChange={(e) => list.setSearch(e.currentTarget.value)}
              placeholder={cfo.search}
              leftSection={<IconSearch size={16} />}
              w={260}
            />
          </Group>
          <Button leftSection={<IconPlus size={16} />} onClick={() => openModal()}>{cfo.uploadMaterial}</Button>
        </Group>
      )}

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
          <SkeletonResponsiveTable rows={6} columns={6} breakpoint="lg" inCard={false} />
        ) : list.items.length === 0 ? (
          <EmptyState variant="panel" icon={<IconFileText size={24} />} title={cfo.noResults} />
        ) : isCompact ? (
          <Stack gap="xs" p="sm">
            {list.items.map((item) => <div key={item.id}>{renderCard(item)}</div>)}
          </Stack>
        ) : (
          <ListTable>
            <ListTable.Thead>
              <ListTable.Tr>
                <ListTable.Th>{cfo.materialTitle}</ListTable.Th>
                <ListTable.Th>{cfo.filterCurso}</ListTable.Th>
                <ListTable.Th>{cfo.filterTurma}</ListTable.Th>
                <ListTable.Th>{cfo.file}</ListTable.Th>
                <ListTable.Th>{cfo.status}</ListTable.Th>
                <ListTable.Th w={100} />
              </ListTable.Tr>
            </ListTable.Thead>
            <ListTable.Tbody>
              {list.items.map((item) => (
                <ListTable.Tr key={item.id}>
                  <ListTable.Td><Text fw={500} size="sm">{item.title}</Text></ListTable.Td>
                  <ListTable.Td>{item.curso_name || cfo.all}</ListTable.Td>
                  <ListTable.Td>{item.turma_name || cfo.all}</ListTable.Td>
                  <ListTable.Td>{sizeLabel(item.file_size)}</ListTable.Td>
                  <ListTable.Td>
                    <Badge color={item.is_published ? 'green' : 'gray'} variant="light">
                      {item.is_published ? cfo.published : cfo.unpublished}
                    </Badge>
                  </ListTable.Td>
                  <ListTable.Td>
                    <Group gap={4} justify="flex-end">
                      {item.file_url && (
                        <ActionIcon component="a" href={item.file_url} target="_blank" rel="noopener noreferrer" variant="subtle" aria-label={cfo.download}>
                          <IconDownload size={16} />
                        </ActionIcon>
                      )}
                      <ActionIcon variant="subtle" onClick={() => openModal(item)} aria-label={cfo.edit}><IconPencil size={16} /></ActionIcon>
                      <ActionIcon variant="subtle" color="red" onClick={() => remove(item.id)} aria-label={cfo.delete}><IconTrash size={16} /></ActionIcon>
                    </Group>
                  </ListTable.Td>
                </ListTable.Tr>
              ))}
            </ListTable.Tbody>
          </ListTable>
        )}
      </ListCard>


      <Modal opened={modal} onClose={() => setModal(false)} title={editing ? cfo.edit : cfo.uploadMaterial} fullScreen={isCompact}>
        <Stack gap="sm">
          <TextInput label={cfo.materialTitle} required value={form.title} onChange={(e) => setForm({ ...form, title: e.currentTarget.value })} />
          <Textarea label={cfo.description} value={form.description} onChange={(e) => setForm({ ...form, description: e.currentTarget.value })} />
          <Select label={cfo.linkCourse} data={cursoOptions} clearable value={form.curso} onChange={(v) => { setForm({ ...form, curso: v, turma: null, lesson: null }); if (v) cfoApi.aulas.all({ turma__curso: v }).then(setLessons).catch(() => undefined); }} />
          <Select label={cfo.linkTurma} data={turmaOptions} clearable value={form.turma} onChange={(v) => setForm({ ...form, turma: v })} />
          <Select label={cfo.linkLesson} data={lessonOptions} clearable value={form.lesson} onChange={(v) => setForm({ ...form, lesson: v })} searchable />
          <FileInput
            label={cfo.file}
            placeholder={cfo.pdfOnly}
            accept="application/pdf"
            required={!editing}
            value={form.file}
            onChange={(file) => setForm({ ...form, file })}
            clearable
          />
          <Checkbox label={cfo.published} checked={form.is_published} onChange={(e) => setForm({ ...form, is_published: e.currentTarget.checked })} />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setModal(false)}>{cfo.cancel}</Button>
            <Button loading={saving} onClick={save}>{cfo.save}</Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

