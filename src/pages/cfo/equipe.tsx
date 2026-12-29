import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Button,
  Checkbox,
  Drawer,
  Group,
  Menu,
  Modal,
  MultiSelect,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import {
  IconAlertCircle,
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
import { useCFOList } from '../../components/cfo/useCFOList';
import { cfoApi } from '../../api/cfo';
import { useFeedback } from '../../hooks/useFeedback';
import { useIsCompactList } from '../../hooks/useListBreakpoint';
import { useCFOTranslation } from '../../i18n/cfo';
import { useLanguage } from '../../i18n';
import type {
  CFOEquipeOptions,
  CFOMembership,
  CFOPolo,
  CFORole,
  CFOTurma,
} from '../../types';

const ROLES: CFORole[] = ['DIRETOR_CFO', 'LIDER_CFO', 'PROFESSOR_CFO', 'ALUNO_CFO'];

const emptyForm = {
  person: null as string | null,
  role: 'PROFESSOR_CFO' as CFORole,
  scope_polos: [] as string[],
  scope_turmas: [] as string[],
  is_active: true,
};

export default function CFOTeamPage() {
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);

  const list = useCFOList<CFOMembership>((p) => cfoApi.equipe.list(p));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [polos, setPolos] = useState<CFOPolo[]>([]);
  const [turmas, setTurmas] = useState<CFOTurma[]>([]);
  const [options, setOptions] = useState<CFOEquipeOptions>({ users: [], members: [] });

  useEffect(() => {
    cfoApi.polos.all().then(setPolos).catch(() => undefined);
    cfoApi.turmas.all().then(setTurmas).catch(() => undefined);
    cfoApi.equipe.options().then(setOptions).catch(() => undefined);
  }, []);

  const roleLabels: Record<CFORole, string> = {
    DIRETOR_CFO: cfo.roleDirector,
    LIDER_CFO: cfo.roleLeader,
    PROFESSOR_CFO: cfo.roleTeacher,
    ALUNO_CFO: cfo.roleStudent,
  };
  const roleOptions = ROLES.map((role) => ({ value: role, label: roleLabels[role] }));
  const poloOptions = useMemo(() => polos.map((p) => ({ value: String(p.id), label: p.name })), [polos]);
  const turmaOptions = useMemo(() => turmas.map((t) => ({ value: String(t.id), label: t.name })), [turmas]);

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<CFOMembership | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [saving, setSaving] = useState(false);

  const memberItems = useMemo(
    () =>
      options.members.map((m) => ({
        value: `member:${m.id}`,
        label: m.user_id != null ? m.name : `${m.name} ⚠`,
      })),
    [options.members],
  );
  const nonMemberUserItems = useMemo(
    () =>
      options.users
        .filter((u) => u.member_id == null)
        .map((u) => ({
          value: `user:${u.id}`,
          label: u.email && u.email !== u.name ? `${u.name} (${u.email})` : u.name,
        })),
    [options.users],
  );
  const personSelectData = useMemo(() => {
    const memberGroup = [...memberItems];
    const userGroup = [...nonMemberUserItems];
    if (form.person) {
      const known =
        memberGroup.some((item) => item.value === form.person) ||
        userGroup.some((item) => item.value === form.person);
      if (!known && editing) {
        if (form.person.startsWith('member:')) {
          memberGroup.push({
            value: form.person,
            label: editing.member_name || editing.user_name || form.person,
          });
        } else {
          userGroup.push({
            value: form.person,
            label: editing.user_name || form.person,
          });
        }
      }
    }
    const groups: { group: string; items: { value: string; label: string }[] }[] = [];
    if (memberGroup.length) groups.push({ group: cfo.membersGroup, items: memberGroup });
    if (userGroup.length) groups.push({ group: cfo.nonMemberUsersGroup, items: userGroup });
    return groups;
  }, [memberItems, nonMemberUserItems, form.person, editing, cfo.membersGroup, cfo.nonMemberUsersGroup]);

  const selectedMember = useMemo(() => {
    if (!form.person || !form.person.startsWith('member:')) return null;
    const id = Number(form.person.slice('member:'.length));
    return options.members.find((item) => item.id === id) ?? null;
  }, [options.members, form.person]);
  const isUserSelection = !!form.person && form.person.startsWith('user:');
  const needsUser =
    selectedMember != null &&
    selectedMember.user_id == null &&
    (form.role === 'PROFESSOR_CFO' || form.role === 'LIDER_CFO' || form.role === 'DIRETOR_CFO');

  const openModal = (item?: CFOMembership) => {
    setEditing(item ?? null);
    cfoApi.equipe.options().then(setOptions).catch(() => undefined);
    setForm(
      item
        ? {
            person:
              item.member != null
                ? `member:${item.member}`
                : item.user != null
                  ? `user:${item.user}`
                  : null,
            role: item.role,
            scope_polos: item.scope_polos.map(String),
            scope_turmas: item.scope_turmas.map(String),
            is_active: item.is_active,
          }
        : { ...emptyForm },
    );
    setModal(true);
  };

  const save = async () => {
    if (!form.person) {
      fb.error(cfo.selectPerson);
      return;
    }
    if (needsUser) {
      fb.error(cfo.memberNeedsUser);
      return;
    }
    const userSelected = form.person.startsWith('user:');
    const selectedId = Number(form.person.slice(form.person.indexOf(':') + 1));
    if (!selectedId) {
      fb.error(cfo.selectPerson);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        member: userSelected ? null : selectedId,
        user: userSelected ? selectedId : null,
        role: form.role,
        scope_polos: form.scope_polos.map(Number),
        scope_turmas: form.scope_turmas.map(Number),
        is_active: form.is_active,
      };
      if (editing) await cfoApi.equipe.update(editing.id, payload);
      else await cfoApi.equipe.create(payload);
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
      await cfoApi.equipe.remove(id);
      fb.success(cfo.success);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const filters = (
    <Select
      placeholder={cfo.role}
      data={roleOptions}
      clearable
      value={(list.filters.role as string) ?? null}
      onChange={(v) => list.setFilter('role', v)}
      w={200}
    />
  );

  const actions = (item: CFOMembership) => (
    <Menu.Dropdown>
      <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => openModal(item)}>{cfo.edit}</Menu.Item>
      <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => remove(item.id)}>{cfo.delete}</Menu.Item>
    </Menu.Dropdown>
  );

  const renderCard = (item: CFOMembership) => (
    <MobileItemCard media={<IconUsersGroup size={22} />} actions={actions(item)}>
      <Group justify="space-between" wrap="nowrap">
        <Text fw={600} size="sm" lineClamp={1}>{item.member_name || item.user_name}</Text>
        <Badge size="xs" variant="light">{item.role_display ?? roleLabels[item.role]}</Badge>
      </Group>
      <Text size="xs" c="dimmed" lineClamp={1}>
        {cfo.scopePolos}: {item.scope_polos.length} · {cfo.scopeTurmas}: {item.scope_turmas.length}
      </Text>
    </MobileItemCard>
  );

  return (
    <>
      <PageHeader title={cfo.team} description={cfo.subtitle} />

      {isCompact ? (
        <>
          <MobileListToolbar
            searchValue={list.search}
            onSearchChange={list.setSearch}
            searchPlaceholder={cfo.search}
            filtersLabel={cfo.filters}
            onOpenFilters={() => setFiltersOpen(true)}
            filterCount={list.activeFilterCount}
            primary={<Button size="sm" leftSection={<IconPlus size={16} />} onClick={() => openModal()}>{cfo.newMember}</Button>}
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
            <TextInput
              value={list.search}
              onChange={(e) => list.setSearch(e.currentTarget.value)}
              placeholder={cfo.search}
              leftSection={<IconSearch size={16} />}
              w={260}
            />
            {filters}
          </Group>
          <Button leftSection={<IconPlus size={16} />} onClick={() => openModal()}>{cfo.newMember}</Button>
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
          <EmptyState variant="panel" icon={<IconUsersGroup size={24} />} title={cfo.noResults} />
        ) : isCompact ? (
          <Stack gap="xs" p="sm">
            {list.items.map((item) => <div key={item.id}>{renderCard(item)}</div>)}
          </Stack>
        ) : (
          <ListTable>
            <ListTable.Thead>
              <ListTable.Tr>
                <ListTable.Th>{cfo.personLabel}</ListTable.Th>
                <ListTable.Th>{cfo.role}</ListTable.Th>
                <ListTable.Th>{cfo.scopePolos}</ListTable.Th>
                <ListTable.Th>{cfo.scopeTurmas}</ListTable.Th>
                <ListTable.Th>{cfo.status}</ListTable.Th>
                <ListTable.Th w={80} />
              </ListTable.Tr>
            </ListTable.Thead>
            <ListTable.Tbody>
              {list.items.map((item) => (
                <ListTable.Tr key={item.id}>
                  <ListTable.Td><Text fw={500} size="sm">{item.member_name || item.user_name}</Text></ListTable.Td>
                  <ListTable.Td><Badge variant="light">{item.role_display ?? roleLabels[item.role]}</Badge></ListTable.Td>
                  <ListTable.Td>{item.scope_polos.length}</ListTable.Td>
                  <ListTable.Td>{item.scope_turmas.length}</ListTable.Td>
                  <ListTable.Td>
                    <Badge color={item.is_active ? 'green' : 'gray'} variant="light">
                      {item.is_active ? cfo.active : cfo.unpublished}
                    </Badge>
                  </ListTable.Td>
                  <ListTable.Td>
                    <Group gap={4} justify="flex-end">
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


      <Modal opened={modal} onClose={() => setModal(false)} title={editing ? cfo.edit : cfo.newMember} fullScreen={isCompact}>
        <Stack gap="sm">
          <Select
            label={cfo.personLabel}
            placeholder={cfo.selectPerson}
            required
            searchable
            data={personSelectData}
            value={form.person}
            onChange={(v) => setForm({ ...form, person: v })}
          />
          {((selectedMember && !needsUser && selectedMember.user_id != null) || isUserSelection) && (
            <Text size="xs" c="green">{cfo.memberHasUser}</Text>
          )}
          {needsUser && (
            <Alert color="orange" icon={<IconAlertCircle size={16} />} variant="light">
              {cfo.memberNeedsUser}
            </Alert>
          )}
          <Select label={cfo.role} data={roleOptions} value={form.role} onChange={(v) => setForm({ ...form, role: (v as CFORole) ?? 'PROFESSOR_CFO' })} allowDeselect={false} />
          <MultiSelect label={cfo.scopePolos} data={poloOptions} value={form.scope_polos} onChange={(v) => setForm({ ...form, scope_polos: v })} searchable />
          <MultiSelect label={cfo.scopeTurmas} data={turmaOptions} value={form.scope_turmas} onChange={(v) => setForm({ ...form, scope_turmas: v })} searchable />
          <Checkbox label={cfo.active} checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.currentTarget.checked })} />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setModal(false)}>{cfo.cancel}</Button>
            <Button loading={saving} onClick={save}>{cfo.save}</Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

