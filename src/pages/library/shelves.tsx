import React, { useCallback, useEffect, useState } from 'react';
import { Box, Button, Group, Modal, Stack, Switch, Text, TextInput, Textarea } from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconBuildingWarehouse, IconPencil, IconPlus, IconSearch, IconTrash } from '@tabler/icons-react';
import AuthGuard from '../../components/AuthGuard';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';
import MobileItemCard from '../../components/MobileItemCard';
import { SkeletonResponsiveTable } from '../../components/LoadingSkeleton';
import { ListPagination, useServerPagination } from '../../components/ListPagination';
import { ListCard, ListTable } from '../../components/lists';
import { libraryApi } from '../../api/library';
import { useLanguage } from '../../i18n';
import { useFeedback } from '../../hooks/useFeedback';
import { toUpperCamelWords } from '../../utils/format';
import type { Shelf } from '../../types';

export default function LibraryShelvesPage() {
  const { t } = useLanguage();
  const fb = useFeedback();
  const [items, setItems] = useState<Shelf[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dbSearch, setDbSearch] = useState('');
  const [opened, setOpened] = useState(false);
  const [editing, setEditing] = useState<Shelf | null>(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<Shelf | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { page, setPage, pageSize, changePageSize, total, setTotal, totalPages, rangeStart, rangeEnd } = useServerPagination();

  useEffect(() => {
    const handle = window.setTimeout(() => { setDbSearch(search); setPage(1); }, 300);
    return () => window.clearTimeout(handle);
  }, [search, setPage]);

  const load = useCallback(() => {
    setLoading(true);
    libraryApi.shelves({ page, page_size: pageSize, search: dbSearch || undefined })
      .then((data) => {
        setItems(data.results);
        setTotal(data.count);
        if (data.results.length === 0 && data.count > 0 && page > 1) setPage(page - 1);
      })
      .catch((error) => { setItems([]); setTotal(0); fb.fromError(error, t.common.toast.loadFailed); })
      .finally(() => setLoading(false));
  }, [page, pageSize, dbSearch, setPage, setTotal, fb, t.common.toast.loadFailed]);

  useEffect(() => { load(); }, [load]);

  const form = useForm({
    initialValues: { name: '', code: '', room: '', bookcase: '', shelf: '', notes: '', is_active: true },
    validate: {
      name: (v) => (v.trim() ? null : t.library.shelfName),
      code: (v) => (v.trim() ? null : t.library.shelfCode),
    },
  });

  const openCreate = () => { setEditing(null); form.setValues({ name: '', code: '', room: '', bookcase: '', shelf: '', notes: '', is_active: true }); form.resetDirty(); setOpened(true); };
  const openEdit = (s: Shelf) => {
    setEditing(s);
    form.setValues({
      name: s.name,
      code: s.code,
      room: s.room || '',
      bookcase: s.bookcase || '',
      shelf: s.shelf || '',
      notes: s.notes || '',
      is_active: s.is_active,
    });
    form.resetDirty();
    setOpened(true);
  };

  const handleSave = async () => {
    const v = form.validate(); if (v.hasErrors) return;
    setSaving(true);
    try {
      const payload = {
        name: toUpperCamelWords(form.values.name),
        code: form.values.code.trim(),
        room: form.values.room.trim(),
        bookcase: form.values.bookcase.trim(),
        shelf: form.values.shelf.trim(),
        notes: form.values.notes.trim(),
        is_active: form.values.is_active,
      };
      if (editing) await libraryApi.updateShelf(editing.id, payload); else await libraryApi.createShelf(payload);
      fb.success(t.library.savedShelf);
      setOpened(false); load();
    } catch (err: any) {
      fb.fromError(err, t.common.toast.saveFailed);
    } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try { await libraryApi.deleteShelf(toDelete.id); fb.success(t.library.deletedShelf); setToDelete(null); load(); }
    catch (err: any) { fb.fromError(err, t.common.toast.deleteFailed); }
    finally { setDeleting(false); }
  };

  const rows = items.map((s) => (
    <ListTable.Tr key={s.id} data-testid={`shelf-row-${s.id}`}>
      <ListTable.Td><Text fw={600}>{s.name}</Text></ListTable.Td>
      <ListTable.Td>{s.code}</ListTable.Td>
      <ListTable.Td>{[s.room, s.bookcase, s.shelf].filter(Boolean).join(' · ') || '—'}</ListTable.Td>
      <ListTable.Td>{s.books_count ?? 0}</ListTable.Td>
      <ListTable.Td style={{ textAlign: 'right' }}>
        <Group gap={4} justify="flex-end" wrap="nowrap">
          <Button size="xs" variant="subtle" leftSection={<IconPencil size={14} />} onClick={() => openEdit(s)} data-testid={`shelf-edit-${s.id}`}>{t.common.edit}</Button>
          <Button size="xs" variant="subtle" color="red" leftSection={<IconTrash size={14} />} onClick={() => setToDelete(s)} data-testid={`shelf-delete-${s.id}`}>{t.common.delete}</Button>
        </Group>
      </ListTable.Td>
    </ListTable.Tr>
  ));

  return (
    <AuthGuard roles={['PASTOR','ADMIN_TECNICO','SECRETARIA','TESOUREIRO','LIDER']}>
      <>
        <PageHeader title={t.library.shelvesTitle} description={t.library.shelvesSubtitle}>
          <Button leftSection={<IconPlus size={16} />} onClick={openCreate} data-testid="shelf-new">{t.library.addShelf}</Button>
        </PageHeader>
        <Group gap="xs" mb="md">
          <TextInput placeholder={t.library.searchShelves} leftSection={<IconSearch size={16} />} value={search} onChange={(e) => setSearch(e.currentTarget.value)} style={{ maxWidth: 320, flex: 1 }} data-testid="shelf-search" />
        </Group>
        <ListCard pagination={<ListPagination page={page} onPageChange={setPage} pageSize={pageSize} onPageSizeChange={changePageSize} total={total} totalPages={totalPages} rangeStart={rangeStart} rangeEnd={rangeEnd} testId="library-shelves-pagination" />}>
          {loading ? <SkeletonResponsiveTable rows={6} columns={5} inCard={false} /> : items.length === 0 ? (
            <EmptyState variant="panel" color="indigo" icon={<IconBuildingWarehouse size={24} />} title={t.library.emptyShelves} />
          ) : (
            <>
              <Box visibleFrom="lg">
                <ListTable>
                  <ListTable.Thead><ListTable.Tr>
                    <ListTable.Th>{t.library.shelfName}</ListTable.Th>
                    <ListTable.Th>{t.library.shelfCode}</ListTable.Th>
                    <ListTable.Th>{t.library.shelfLocation}</ListTable.Th>
                    <ListTable.Th>{t.library.booksCount}</ListTable.Th>
                    <ListTable.Th style={{ textAlign: 'right' }}>{t.common.actions}</ListTable.Th>
                  </ListTable.Tr></ListTable.Thead>
                  <ListTable.Tbody>{rows}</ListTable.Tbody>
                </ListTable>
              </Box>
              <Stack hiddenFrom="lg" gap="xs" p="sm">
                {items.map((s) => (
                  <MobileItemCard key={s.id} testId={`shelf-mobile-${s.id}`}>
                    <Stack gap={2}>
                      <Text fw={600} truncate>{s.name}</Text>
                      <Text size="sm" c="dimmed" truncate>{[s.room, s.bookcase, s.shelf, s.code].filter(Boolean).join(' · ')}</Text>
                      <Text size="xs" c="dimmed">{t.library.booksCount}: {s.books_count ?? 0}</Text>
                      <Group gap={4} mt={4}>
                        <Button size="xs" variant="subtle" onClick={() => openEdit(s)}>{t.common.edit}</Button>
                        <Button size="xs" variant="subtle" color="red" onClick={() => setToDelete(s)}>{t.common.delete}</Button>
                      </Group>
                    </Stack>
                  </MobileItemCard>
                ))}
              </Stack>
            </>
          )}
        </ListCard>

        <Modal opened={opened} onClose={() => setOpened(false)} title={editing ? t.library.editShelf : t.library.addShelf} centered>
          <form onSubmit={form.onSubmit(handleSave)}>
            <Stack gap="md">
              <TextInput label={t.library.shelfName} required data-testid="shelf-name" {...form.getInputProps('name')} />
              <TextInput label={t.library.shelfCode} required data-testid="shelf-code" {...form.getInputProps('code')} />
              <Group grow>
                <TextInput label={t.library.room} {...form.getInputProps('room')} />
                <TextInput label={t.library.bookcase} {...form.getInputProps('bookcase')} />
                <TextInput label={t.library.shelfPosition} {...form.getInputProps('shelf')} />
              </Group>
              <Textarea label={t.library.notes} {...form.getInputProps('notes')} />
              <Switch label={t.library.activeShelf} {...form.getInputProps('is_active', { type: 'checkbox' })} />
              <Group justify="flex-end">
                <Button variant="default" onClick={() => setOpened(false)}>{t.common.cancel}</Button>
                <Button type="submit" loading={saving} data-testid="shelf-submit">{t.common.save}</Button>
              </Group>
            </Stack>
          </form>
        </Modal>

        <Modal opened={!!toDelete} onClose={() => setToDelete(null)} title={t.library.deleteShelfTitle} centered>
          <Stack gap="md">
            <Text>{t.library.deleteShelfBody.replace('{name}', toDelete?.name || '')}</Text>
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setToDelete(null)}>{t.common.cancel}</Button>
              <Button color="red" loading={deleting} onClick={handleDelete} data-testid="shelf-delete-confirm">{t.common.delete}</Button>
            </Group>
          </Stack>
        </Modal>
      </>
    </AuthGuard>
  );
}
