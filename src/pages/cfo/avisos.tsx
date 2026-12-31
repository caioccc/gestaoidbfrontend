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
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import {
  IconBell,
  IconDotsVertical,
  IconEye,
  IconPencil,
  IconPin,
  IconPlus,
  IconSearch,
  IconSpeakerphone,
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
import { useAuth, useRoleHelpers } from '../../contexts/AuthContext';
import { toISO } from '../../utils/format';
import type { CFONotice, CFONoticeAudience, CFONoticePriority, CFOPolo, CFOTurma } from '../../types';

const AUDIENCES: CFONoticeAudience[] = ['GERAL', 'POLO', 'TURMA', 'EQUIPE'];
const PRIORITIES: CFONoticePriority[] = ['NORMAL', 'IMPORTANTE', 'URGENTE'];

const emptyForm = {
  title: '',
  body: '',
  audience: 'GERAL' as CFONoticeAudience,
  priority: 'NORMAL' as CFONoticePriority,
  polo: '' as string | null,
  turma: '' as string | null,
  is_pinned: false,
  expires_at: '',
};

export default function CFONoticesPage() {
  const { user } = useAuth();
  const { canManageCfo } = useRoleHelpers(user);
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);

  const currentYear = new Date().getFullYear();
  const list = useCFOList<CFONotice>((p) => cfoApi.avisos.list(p), {
    year: currentYear,
  });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [polos, setPolos] = useState<CFOPolo[]>([]);
  const [turmas, setTurmas] = useState<CFOTurma[]>([]);

  useEffect(() => {
    cfoApi.polos.all().then(setPolos).catch(() => undefined);
    cfoApi.turmas.all().then(setTurmas).catch(() => undefined);
  }, []);

  const poloOptions = useMemo(() => polos.map((p) => ({ value: String(p.id), label: p.name })), [polos]);
  const turmaOptions = useMemo(() => turmas.map((t) => ({ value: String(t.id), label: t.name })), [turmas]);
  const audienceOptions = AUDIENCES.map((value) => ({ value, label: (cfo as Record<string, string>)[`audience${value.charAt(0)}${value.slice(1).toLowerCase()}`] ?? value }));
  const priorityOptions = PRIORITIES.map((value) => ({ value, label: (cfo as Record<string, string>)[value.toLowerCase()] ?? value }));

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<CFONotice | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);
  const [readsModal, setReadsModal] = useState<CFONotice | null>(null);
  const [reads, setReads] = useState<Array<{ id: number; user_name: string; read_at: string }>>([]);
  const [deleteTarget, setDeleteTarget] = useState<CFONotice | null>(null);

  const openModal = (item?: CFONotice) => {
    setEditing(item ?? null);
    setForm(
      item
        ? {
            title: item.title,
            body: item.body,
            audience: item.audience,
            priority: item.priority,
            polo: item.polo == null ? '' : String(item.polo),
            turma: item.turma == null ? '' : String(item.turma),
            is_pinned: item.is_pinned,
            expires_at: item.expires_at ? item.expires_at.slice(0, 10) : '',
          }
        : { ...emptyForm },
    );
    setModal(true);
  };

  const save = async () => {
    if (!form.title || !form.body) {
      fb.error(cfo.required);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        title: form.title,
        body: form.body,
        audience: form.audience,
        priority: form.priority,
        polo: form.audience === 'POLO' && form.polo ? Number(form.polo) : null,
        turma: form.audience === 'TURMA' && form.turma ? Number(form.turma) : null,
        is_pinned: form.is_pinned,
        expires_at: form.expires_at || null,
      };
      if (editing) await cfoApi.avisos.update(editing.id, payload);
      else await cfoApi.avisos.create(payload);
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
    try {
      await cfoApi.avisos.remove(id);
      fb.success(cfo.success);
      setDeleteTarget(null);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const markRead = async (id: number) => {
    try {
      await cfoApi.avisos.markRead(id);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const openReads = async (item: CFONotice) => {
    setReadsModal(item);
    setReads([]);
    try {
      setReads(await cfoApi.avisos.reads(item.id));
    } catch (err) {
      fb.fromError(err);
    }
  };

  const priorityColor = (priority: CFONoticePriority) =>
    priority === 'URGENTE' ? 'red' : priority === 'IMPORTANTE' ? 'orange' : 'blue';

  const filters = (
    <Group gap="xs" wrap="wrap">
      <YearPicker
        year={Number(list.filters.year ?? currentYear)}
        onChange={(value) => list.setFilter('year', value)}
      />
      <Select
        placeholder={cfo.filterAudience}
        data={AUDIENCES.map((value) => ({ value, label: value }))}
        clearable
        value={(list.filters.audience as string) ?? null}
        onChange={(v) => list.setFilter('audience', v)}
        w={170}
      />
      <Select
        placeholder={cfo.filterPriority}
        data={PRIORITIES.map((value) => ({ value, label: value }))}
        clearable
        value={(list.filters.priority as string) ?? null}
        onChange={(v) => list.setFilter('priority', v)}
        w={170}
      />
    </Group>
  );

  const actions = (item: CFONotice) => (
    <Menu.Dropdown>
      {!item.is_read && <Menu.Item leftSection={<IconEye size={16} />} onClick={() => markRead(item.id)}>{cfo.markRead}</Menu.Item>}
      {canManageCfo && (
        <>
          <Menu.Item leftSection={<IconBell size={16} />} onClick={() => openReads(item)}>{cfo.reads} ({item.reads_count ?? 0})</Menu.Item>
          <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => openModal(item)}>{cfo.edit}</Menu.Item>
          <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => remove(item.id)}>{cfo.delete}</Menu.Item>
        </>
      )}
    </Menu.Dropdown>
  );

  const renderCard = (item: CFONotice) => (
    <MobileItemCard
      media={<IconSpeakerphone size={22} />}
      actions={actions(item)}
      primaryAction={item.is_pinned ? <IconPin size={18} color="var(--mantine-color-blue-6)" /> : undefined}
    >
      <Group justify="space-between" wrap="nowrap">
        <Text fw={item.is_read ? 500 : 700} size="sm" lineClamp={1}>{item.title}</Text>
        <Badge size="xs" color={priorityColor(item.priority)} variant="light">{item.priority}</Badge>
      </Group>
      <Text size="xs" c="dimmed" lineClamp={2}>{item.body}</Text>
      <Text size="xs" c="dimmed" mt={4}>
        {new Date(item.published_at).toLocaleDateString()} · {item.audience_display ?? item.audience}
        {!item.is_read ? ` · ${cfo.unread}` : ''}
      </Text>
    </MobileItemCard>
  );

  return (
    <>
      <PageHeader title={cfo.notices} description={cfo.subtitle} />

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
              canManageCfo ? (
                <Button size="sm" px="xs" onClick={() => openModal()} aria-label={cfo.newNotice}>
                  <IconPlus size={16} />
                </Button>
              ) : undefined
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
          {canManageCfo && <Button leftSection={<IconPlus size={16} />} onClick={() => openModal()}>{cfo.newNotice}</Button>}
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
          <EmptyState variant="panel" icon={<IconSpeakerphone size={24} />} title={cfo.noResults} />
        ) : isCompact ? (
          <Stack gap="xs" p="sm">
            {list.items.map((item) => <div key={item.id}>{renderCard(item)}</div>)}
          </Stack>
        ) : (
          <ListTable>
            <ListTable.Thead>
              <ListTable.Tr>
                <ListTable.Th>{cfo.noticeTitle}</ListTable.Th>
                <ListTable.Th>{cfo.filterAudience}</ListTable.Th>
                <ListTable.Th>{cfo.filterPriority}</ListTable.Th>
                <ListTable.Th>{cfo.reads}</ListTable.Th>
                <ListTable.Th>{cfo.status}</ListTable.Th>
                <ListTable.Th w={100} />
              </ListTable.Tr>
            </ListTable.Thead>
            <ListTable.Tbody>
              {list.items.map((item) => (
                <ListTable.Tr key={item.id}>
                  <ListTable.Td>
                    <Group gap={6} wrap="nowrap">
                      {item.is_pinned && <IconPin size={14} />}
                      <Text fw={item.is_read ? 500 : 700} size="sm">{item.title}</Text>
                    </Group>
                  </ListTable.Td>
                  <ListTable.Td>{item.audience_display ?? item.audience}</ListTable.Td>
                  <ListTable.Td><Badge color={priorityColor(item.priority)} variant="light">{item.priority}</Badge></ListTable.Td>
                  <ListTable.Td>{item.reads_count ?? 0}</ListTable.Td>
                  <ListTable.Td>{item.is_read ? cfo.read : cfo.unread}</ListTable.Td>
                  <ListTable.Td>
                    <Menu position="bottom-end" withinPortal>
                      <Menu.Target>
                        <ActionIcon variant="subtle" aria-label={cfo.actions}><IconDotsVertical size={16} /></ActionIcon>
                      </Menu.Target>
                      <Menu.Dropdown>
                        {canManageCfo && <Menu.Item leftSection={<IconBell size={16} />} onClick={() => openReads(item)}>{cfo.reads}</Menu.Item>}
                        {!item.is_read && <Menu.Item leftSection={<IconEye size={16} />} onClick={() => markRead(item.id)}>{cfo.markRead}</Menu.Item>}
                        {canManageCfo && <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => openModal(item)}>{cfo.edit}</Menu.Item>}
                        {canManageCfo && <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => setDeleteTarget(item)}>{cfo.delete}</Menu.Item>}
                      </Menu.Dropdown>
                    </Menu>
                  </ListTable.Td>
                </ListTable.Tr>
              ))}
            </ListTable.Tbody>
          </ListTable>
        )}
      </ListCard>


      <Modal opened={modal} onClose={() => setModal(false)} title={editing ? cfo.edit : cfo.newNotice} fullScreen={isCompact}>
        <Stack gap="sm">
          <TextInput label={cfo.noticeTitle} required value={form.title} onChange={(e) => setForm({ ...form, title: e.currentTarget.value })} />
          <Textarea label={cfo.body} required minRows={4} value={form.body} onChange={(e) => setForm({ ...form, body: e.currentTarget.value })} />
          <Select label={cfo.audience} data={audienceOptions} value={form.audience} onChange={(v) => setForm({ ...form, audience: (v as CFONoticeAudience) ?? 'GERAL' })} allowDeselect={false} />
          {form.audience === 'POLO' && <Select label={cfo.filterPolo} data={poloOptions} value={form.polo} onChange={(v) => setForm({ ...form, polo: v })} searchable />}
          {form.audience === 'TURMA' && <Select label={cfo.filterTurma} data={turmaOptions} value={form.turma} onChange={(v) => setForm({ ...form, turma: v })} searchable />}
          <Select label={cfo.priority} data={priorityOptions} value={form.priority} onChange={(v) => setForm({ ...form, priority: (v as CFONoticePriority) ?? 'NORMAL' })} allowDeselect={false} />
          <DateInput
            label={cfo.expiresAt}
            valueFormat="DD/MM/YYYY"
            locale={locale}
            value={form.expires_at ? new Date(`${form.expires_at}T00:00:00`) : null}
            onChange={(value) => setForm({ ...form, expires_at: toISO(value) ?? '' })}
          />
          <Checkbox label={cfo.pinned} checked={form.is_pinned} onChange={(e) => setForm({ ...form, is_pinned: e.currentTarget.checked })} />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setModal(false)}>{cfo.cancel}</Button>
            <Button loading={saving} onClick={save}>{cfo.save}</Button>
          </Group>
        </Stack>
      </Modal>

      <Modal opened={!!readsModal} onClose={() => setReadsModal(null)} title={`${cfo.reads} · ${readsModal?.title ?? ''}`} fullScreen={isCompact}>
        {reads.length === 0 ? (
          <EmptyState variant="center" icon={<IconBell size={24} />} title={cfo.noResults} />
        ) : (
          <Stack gap="xs">
            {reads.map((read) => (
              <Group key={read.id} justify="space-between">
                <Text size="sm">{read.user_name}</Text>
                <Text size="xs" c="dimmed">{new Date(read.read_at).toLocaleString()}</Text>
              </Group>
            ))}
          </Stack>
        )}
      </Modal>

      <Modal opened={!!deleteTarget} onClose={() => setDeleteTarget(null)} title={cfo.delete} centered>
        <Stack gap="md">
          <Text size="sm">{cfo.confirmDelete}</Text>
          {deleteTarget && <Text fw={600}>{deleteTarget.title}</Text>}
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setDeleteTarget(null)}>{cfo.cancel}</Button>
            <Button color="red" onClick={() => deleteTarget && remove(deleteTarget.id)}>{cfo.delete}</Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}


