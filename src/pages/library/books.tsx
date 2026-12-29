import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActionIcon, Badge, Box, Button, FileInput, Group, Image, Indicator, Modal, Select, Stack, Text, TextInput, Textarea, Tooltip,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconAdjustmentsHorizontal, IconArrowsSort, IconArrowDown, IconArrowUp, IconBooks, IconLink, IconPencil, IconPlus, IconSearch, IconTrash, IconWand } from '@tabler/icons-react';
import AuthGuard from '../../components/AuthGuard';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';
import MobileItemCard from '../../components/MobileItemCard';
import ShareLinkModal from '../../components/ShareLinkModal';
import { SkeletonResponsiveTable } from '../../components/LoadingSkeleton';
import { ListPagination, useServerPagination } from '../../components/ListPagination';
import { ListCard, ListTable } from '../../components/lists';
import { libraryApi } from '../../api/library';
import { useLanguage } from '../../i18n';
import { useFeedback } from '../../hooks/useFeedback';
import { useIsCompactList } from '../../hooks/useListBreakpoint';
import { toUpperCamelWords } from '../../utils/format';
import { formatIsbn } from '../../utils/library';
import type { Book, BookAvailability, BookCondition, Shelf, SuggestOrderResponse } from '../../types';

interface BookFormValues {
  title: string;
  subtitle: string;
  authors: string;
  isbn: string;
  copy_code: string;
  publisher: string;
  edition: string;
  publication_year: string;
  language: string;
  pages: string;
  subject: string;
  classification: string;
  cutter: string;
  shelf: string | null;
  shelf_position: string;
  acquired_at: string;
  acquisition_source: string;
  value: string;
  condition: BookCondition;
  notes: string;
}

const emptyForm = (): BookFormValues => ({
  title: '', subtitle: '', authors: '', isbn: '', copy_code: '', publisher: '', edition: '', publication_year: '', language: 'pt-BR', pages: '', subject: '', classification: '', cutter: '', shelf: null, shelf_position: '', acquired_at: '', acquisition_source: '', value: '', condition: 'GOOD', notes: '',
});

export default function LibraryBooksPage() {
  const { t } = useLanguage();
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const [items, setItems] = useState<Book[]>([]);
  const [shelves, setShelves] = useState<Shelf[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dbSearch, setDbSearch] = useState('');
  const [filters, setFilters] = useState<{ shelf: string | null; subject: string; language: string; year_from: string; year_to: string; availability: string | null; condition: string | null }>({ shelf: null, subject: '', language: '', year_from: '', year_to: '', availability: null, condition: null });
  const [draft, setDraft] = useState(filters);
  const [filterOpen, setFilterOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  const [editing, setEditing] = useState<Book | null>(null);
  const [saving, setSaving] = useState(false);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [toDelete, setToDelete] = useState<Book | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [reorderOpen, setReorderOpen] = useState(false);
  const [reorderItems, setReorderItems] = useState<Book[]>([]);
  const [reorderSaving, setReorderSaving] = useState(false);
  const { page, setPage, pageSize, changePageSize, total, setTotal, totalPages, rangeStart, rangeEnd, reset } = useServerPagination();

  useEffect(() => { const h = window.setTimeout(() => { setDbSearch(search); setPage(1); }, 300); return () => window.clearTimeout(h); }, [search, setPage]);

  useEffect(() => {
    libraryApi.allShelves()
      .then(setShelves)
      .catch((error) => {
        setShelves([]);
        fb.fromError(error, t.common.toast.loadFailed);
      });
  }, [fb, t.common.toast.loadFailed]);

  const load = useCallback(() => {
    setLoading(true);
    libraryApi.books({
      page,
      page_size: pageSize,
      search: dbSearch || undefined,
      shelf: filters.shelf || undefined,
      subject: filters.subject || undefined,
      language: filters.language || undefined,
      year_from: filters.year_from || undefined,
      year_to: filters.year_to || undefined,
      availability: filters.availability || undefined,
      condition: filters.condition || undefined,
    }).then((data) => {
      setItems(data.results);
      setTotal(data.count);
      if (data.results.length === 0 && data.count > 0 && page > 1) setPage(page - 1);
    }).catch((error) => {
      setItems([]);
      setTotal(0);
      fb.fromError(error, t.common.toast.loadFailed);
    }).finally(() => setLoading(false));
  }, [page, pageSize, dbSearch, filters, setPage, setTotal, fb, t.common.toast.loadFailed]);
  useEffect(() => { load(); }, [load]);

  const form = useForm<BookFormValues>({ initialValues: emptyForm(), validate: { title: (v) => (v.trim() ? null : t.library.title), authors: (v) => (v.trim() ? null : t.library.authors) } });

  const shelfOptions = useMemo(() => shelves.map((s) => ({ value: String(s.id), label: s.name })), [shelves]);
  const availabilityOptions = [{ value: 'available', label: t.library.availabilityAvailable }, { value: 'loaned', label: t.library.availabilityLoaned }, { value: 'unavailable', label: t.library.availabilityUnavailable }];
  const conditionOptions = [{ value: 'NEW', label: t.library.conditionNew }, { value: 'GOOD', label: t.library.conditionGood }, { value: 'DAMAGED', label: t.library.conditionDamaged }, { value: 'LOST', label: t.library.conditionLost }, { value: 'DISCARDED', label: t.library.conditionDiscarded }];

  const activeFilterCount = [filters.shelf, filters.subject, filters.language, filters.year_from, filters.year_to, filters.availability, filters.condition].filter(Boolean).length;
  const openFilters = () => { setDraft(filters); setFilterOpen(true); };
  const applyFilters = () => { setFilters(draft); reset(); setFilterOpen(false); };
  const clearFilters = () => { const empty = { shelf: null, subject: '', language: '', year_from: '', year_to: '', availability: null, condition: null }; setFilters(empty); setDraft(empty); reset(); };

  const openCreate = () => { setEditing(null); setCoverFile(null); form.setValues(emptyForm()); form.resetDirty(); setOpened(true); };
  const openEdit = (b: Book) => {
    setEditing(b); setCoverFile(null);
    form.setValues({
      title: b.title || '', subtitle: b.subtitle || '', authors: b.authors || '', isbn: b.isbn || '', copy_code: b.copy_code || '', publisher: b.publisher || '', edition: b.edition || '', publication_year: b.publication_year ? String(b.publication_year) : '', language: b.language || '', pages: b.pages ? String(b.pages) : '', subject: b.subject || '', classification: b.classification || '', cutter: b.cutter || '', shelf: b.shelf != null ? String(b.shelf) : null, shelf_position: b.shelf_position != null ? String(b.shelf_position) : '', acquired_at: b.acquired_at || '', acquisition_source: b.acquisition_source || '', value: b.value || '', condition: b.condition || 'GOOD', notes: b.notes || '',
    });
    form.resetDirty(); setOpened(true);
  };

  const handleSave = async () => {
    const v = form.validate(); if (v.hasErrors) return;
    setSaving(true);
    try {
      const payload = {
        title: toUpperCamelWords(form.values.title),
        subtitle: form.values.subtitle.trim(),
        authors: toUpperCamelWords(form.values.authors),
        isbn: form.values.isbn.trim(),
        ...(form.values.copy_code.trim() ? { copy_code: form.values.copy_code.trim() } : {}),
        publisher: form.values.publisher.trim(),
        edition: form.values.edition.trim(),
        publication_year: form.values.publication_year ? Number(form.values.publication_year) : null,
        language: form.values.language.trim(),
        pages: form.values.pages ? Number(form.values.pages) : null,
        subject: form.values.subject.trim(),
        classification: form.values.classification.trim(),
        cutter: form.values.cutter.trim(),
        shelf: form.values.shelf ? Number(form.values.shelf) : null,
        shelf_position: form.values.shelf_position ? Number(form.values.shelf_position) : null,
        acquired_at: form.values.acquired_at || null,
        acquisition_source: form.values.acquisition_source.trim(),
        value: form.values.value.trim() || null,
        condition: form.values.condition,
        notes: form.values.notes.trim(),
        cover: coverFile,
      };
      if (editing) await libraryApi.updateBook(editing.id, payload); else await libraryApi.createBook(payload);
      fb.success(t.library.savedBook); setOpened(false); load();
    } catch (err: any) { fb.fromError(err, t.common.toast.saveFailed); } finally { setSaving(false); }
  };

  const handleDelete = async () => {
    if (!toDelete) return; setDeleting(true);
    try { await libraryApi.deleteBook(toDelete.id); fb.success(t.library.deletedBook); setToDelete(null); load(); }
    catch (err: any) { fb.fromError(err, t.common.toast.deleteFailed); } finally { setDeleting(false); }
  };

  const handleSuggest = async () => {
    setSuggesting(true);
    try {
      const res: SuggestOrderResponse = await libraryApi.suggestOrder({
        shelf: form.values.shelf ? Number(form.values.shelf) : null,
        classification: form.values.classification,
        cutter: form.values.cutter,
        authors: form.values.authors,
        title: form.values.title,
        subject: form.values.subject,
      });
      form.setValues({
        ...form.values,
        classification: res.classification || form.values.classification,
        cutter: res.cutter || form.values.cutter,
        shelf: res.shelf != null ? String(res.shelf) : form.values.shelf,
        shelf_position: res.shelf_position != null ? String(res.shelf_position) : form.values.shelf_position,
      });
      fb.success(t.library.suggestOrderApplied);
    } catch (err: any) { fb.fromError(err, t.library.suggestOrderFailed); }
    finally { setSuggesting(false); }
  };

  const openReorder = async () => {
    if (!filters.shelf) return;
    try {
      const data = await libraryApi.allBooks({ shelf: filters.shelf, ordering: 'shelf_position' });
      setReorderItems(data);
      setReorderOpen(true);
    } catch (err: any) { fb.fromError(err, t.common.toast.loadFailed); }
  };

  const moveReorder = (index: number, dir: -1 | 1) => {
    setReorderItems((prev) => {
      const next = [...prev];
      const j = index + dir;
      if (j < 0 || j >= next.length) return prev;
      const tmp = next[index]; next[index] = next[j]; next[j] = tmp;
      return next;
    });
  };

  const saveReorder = async () => {
    if (!filters.shelf) return;
    setReorderSaving(true);
    try {
      await libraryApi.reorderShelf(Number(filters.shelf), reorderItems.map((b) => b.id));
      fb.success(t.library.reorderSaved);
      setReorderOpen(false);
      load();
    } catch (err: any) { fb.fromError(err, t.common.toast.saveFailed); }
    finally { setReorderSaving(false); }
  };

  const availabilityBadge = (a: BookAvailability) => {
    const map: Record<BookAvailability, { color: string; label: string }> = {
      available: { color: 'green', label: t.library.availabilityAvailable },
      loaned: { color: 'orange', label: t.library.availabilityLoaned },
      unavailable: { color: 'gray', label: t.library.availabilityUnavailable },
    };
    const m = map[a] || map.available;
    return <Badge size="sm" variant="light" color={m.color}>{m.label}</Badge>;
  };

  const actions = (b: Book) => (
    <Group gap={4} justify="flex-end" wrap="nowrap">
      <Button size="xs" variant="subtle" leftSection={<IconPencil size={14} />} onClick={() => openEdit(b)} data-testid={`book-edit-${b.id}`}>{t.common.edit}</Button>
      <Button size="xs" variant="subtle" color="red" leftSection={<IconTrash size={14} />} onClick={() => setToDelete(b)} data-testid={`book-delete-${b.id}`}>{t.common.delete}</Button>
    </Group>
  );

  return (
    <AuthGuard roles={['PASTOR','ADMIN_TECNICO','SECRETARIA','TESOUREIRO','LIDER']}>
      <>
        <PageHeader title={t.library.booksTitle} description={t.library.booksSubtitle}>
          <Group gap="xs">
            <Button variant="default" leftSection={<IconLink size={16} />} onClick={() => setLinkOpen(true)} data-testid="library-public-link">{t.library.publicLink}</Button>
            {filters.shelf && <Button variant="light" leftSection={<IconArrowsSort size={16} />} onClick={openReorder} data-testid="library-reorder-shelf">{t.library.reorderShelf}</Button>}
            <Button leftSection={<IconPlus size={16} />} onClick={openCreate} data-testid="book-new">{t.library.addBook}</Button>
          </Group>
        </PageHeader>

        <Group gap="xs" mb="md" justify="space-between" wrap="wrap">
          <TextInput placeholder={t.library.searchBooks} leftSection={<IconSearch size={16} />} value={search} onChange={(e) => setSearch(e.currentTarget.value)} style={{ maxWidth: 360, flex: 1 }} data-testid="books-search" />
          <Indicator inline disabled={activeFilterCount === 0} label={activeFilterCount} size={16} color="indigo" withBorder>
            <Button variant="default" leftSection={<IconAdjustmentsHorizontal size={16} />} onClick={openFilters} data-testid="books-open-filters">{t.library.filters}</Button>
          </Indicator>
        </Group>

        <ListCard pagination={<ListPagination page={page} onPageChange={setPage} pageSize={pageSize} onPageSizeChange={changePageSize} total={total} totalPages={totalPages} rangeStart={rangeStart} rangeEnd={rangeEnd} testId="library-books-pagination" />}>
          {loading ? <SkeletonResponsiveTable rows={7} columns={6} inCard={false} /> : items.length === 0 ? (
            <EmptyState variant="panel" color="indigo" icon={<IconBooks size={24} />} title={t.library.emptyBooks} />
          ) : (
            <>
              <Box visibleFrom="lg">
                <ListTable>
                  <ListTable.Thead><ListTable.Tr>
                    <ListTable.Th>{t.library.title}</ListTable.Th>
                    <ListTable.Th>{t.library.authors}</ListTable.Th>
                    <ListTable.Th>{t.library.callNumber}</ListTable.Th>
                    <ListTable.Th>{t.library.shelf}</ListTable.Th>
                    <ListTable.Th>{t.library.availability}</ListTable.Th>
                    <ListTable.Th style={{ textAlign: 'right' }}>{t.common.actions}</ListTable.Th>
                  </ListTable.Tr></ListTable.Thead>
                  <ListTable.Tbody>
                    {items.map((b) => (
                      <ListTable.Tr key={b.id} data-testid={`book-row-${b.id}`}>
                        <ListTable.Td>
                          <Group gap="sm" wrap="nowrap">
                            {b.cover ? <Image src={b.cover_url || b.cover} alt={b.title} h={40} w={30} fit="cover" radius="xs" /> : null}
                            <Box style={{ minWidth: 0 }}>
                              <Text fw={600} truncate>{b.title}</Text>
                              <Text size="xs" c="dimmed" truncate>{b.subject || formatIsbn(b.isbn) || '?'}</Text>
                            </Box>
                          </Group>
                        </ListTable.Td>
                        <ListTable.Td>{b.authors || '?'}</ListTable.Td>
                        <ListTable.Td><Text size="sm">{b.call_number || '?'}</Text></ListTable.Td>
                        <ListTable.Td>{b.shelf_name || '?'}</ListTable.Td>
                        <ListTable.Td>{availabilityBadge(b.availability)}</ListTable.Td>
                        <ListTable.Td style={{ textAlign: 'right' }}>{actions(b)}</ListTable.Td>
                      </ListTable.Tr>
                    ))}
                  </ListTable.Tbody>
                </ListTable>
              </Box>
              <Stack hiddenFrom="lg" gap="xs" p="sm">
                {items.map((b) => (
                  <MobileItemCard key={b.id} testId={`book-mobile-${b.id}`} actions={actions(b)} media={b.cover ? <Image src={b.cover_url || b.cover} alt={b.title} h={56} w={40} fit="cover" radius="sm" /> : <Box w={40} h={56} bg="gray.1" style={{ borderRadius: 6 }} />}>
                    <Stack gap={2}>
                      <Text fw={600} lineClamp={2}>{b.title}</Text>
                      <Text size="sm" c="dimmed" truncate>{b.authors || '?'}</Text>
                      <Text size="xs" c="dimmed" truncate>{b.call_number || b.shelf_name || '?'}</Text>
                      {availabilityBadge(b.availability)}
                    </Stack>
                  </MobileItemCard>
                ))}
              </Stack>
            </>
          )}
        </ListCard>

        <Modal opened={filterOpen} onClose={() => setFilterOpen(false)} title={t.library.filters} centered fullScreen={isCompact}>
          <Stack gap="md">
            <Select label={t.library.shelf} clearable data={shelfOptions} value={draft.shelf} onChange={(v) => setDraft({ ...draft, shelf: v })} />
            <TextInput label={t.library.subject} value={draft.subject} onChange={(e) => setDraft({ ...draft, subject: e.currentTarget.value })} />
            <TextInput label={t.library.language} value={draft.language} onChange={(e) => setDraft({ ...draft, language: e.currentTarget.value })} />
            <Group grow>
              <TextInput label={t.library.yearFrom} type="number" value={draft.year_from} onChange={(e) => setDraft({ ...draft, year_from: e.currentTarget.value })} />
              <TextInput label={t.library.yearTo} type="number" value={draft.year_to} onChange={(e) => setDraft({ ...draft, year_to: e.currentTarget.value })} />
            </Group>
            <Select label={t.library.availability} clearable data={availabilityOptions} value={draft.availability} onChange={(v) => setDraft({ ...draft, availability: v })} />
            <Select label={t.library.condition} clearable data={conditionOptions} value={draft.condition} onChange={(v) => setDraft({ ...draft, condition: v })} />
            <Group justify="space-between">
              <Button variant="subtle" onClick={() => { clearFilters(); setFilterOpen(false); }}>{t.library.clearFilters}</Button>
              <Button onClick={applyFilters} data-testid="books-apply-filters">{t.library.applyFilters}</Button>
            </Group>
          </Stack>
        </Modal>

        <Modal opened={opened} onClose={() => setOpened(false)} title={editing ? t.library.editBook : t.library.addBook} centered fullScreen={isCompact} size="lg">
          <form onSubmit={form.onSubmit(handleSave)}>
            <Stack gap="md">
              <TextInput label={t.library.title} required data-testid="book-title" {...form.getInputProps('title')} />
              <TextInput label={t.library.subtitle} {...form.getInputProps('subtitle')} />
              <TextInput label={t.library.authors} required data-testid="book-authors" {...form.getInputProps('authors')} />
              <Group grow>
                <TextInput label={t.library.copyCode} {...form.getInputProps('copy_code')} />
                <TextInput label={t.library.isbn} {...form.getInputProps('isbn')} />
                <TextInput label={t.library.publisher} {...form.getInputProps('publisher')} />
              </Group>
              <Group grow>
                <TextInput label={t.library.edition} {...form.getInputProps('edition')} />
                <TextInput label={t.library.publicationYear} {...form.getInputProps('publication_year')} />
              </Group>
              <Group grow>
                <TextInput label={t.library.language} {...form.getInputProps('language')} />
                <TextInput label={t.library.pages} {...form.getInputProps('pages')} />
              </Group>
              <TextInput label={t.library.subject} {...form.getInputProps('subject')} />
              <Group grow align="end">
                <TextInput label={t.library.dewey} {...form.getInputProps('classification')} />
                <TextInput label={t.library.cutter} {...form.getInputProps('cutter')} />
                <Button variant="light" leftSection={<IconWand size={16} />} onClick={handleSuggest} loading={suggesting} data-testid="book-suggest-order">{t.library.suggestOrder}</Button>
              </Group>
              <Group grow>
                <TextInput label={t.library.callNumber} value={`${form.values.classification} ${form.values.cutter}`.trim()} readOnly />
                <Select label={t.library.shelf} clearable data={shelfOptions} {...form.getInputProps('shelf')} />
                <TextInput label={t.library.shelfPosition} {...form.getInputProps('shelf_position')} />
              </Group>
              <Group grow>
                <TextInput label={t.library.acquiredAt} type="date" {...form.getInputProps('acquired_at')} />
                <TextInput label={t.library.acquisitionSource} {...form.getInputProps('acquisition_source')} />
                <TextInput label={t.library.value} type="number" step="0.01" min="0" {...form.getInputProps('value')} />
              </Group>
              <Select label={t.library.condition} data={conditionOptions} {...form.getInputProps('condition')} />
              <Textarea label={t.library.notes} minRows={2} {...form.getInputProps('notes')} />
              <FileInput label={t.library.cover} accept="image/*" value={coverFile} onChange={setCoverFile} clearable />
              <Group justify="flex-end">
                <Button variant="default" onClick={() => setOpened(false)}>{t.common.cancel}</Button>
                <Button type="submit" loading={saving} data-testid="book-submit">{t.common.save}</Button>
              </Group>
            </Stack>
          </form>
        </Modal>

        <Modal opened={!!toDelete} onClose={() => setToDelete(null)} title={t.library.deleteBookTitle} centered>
          <Stack gap="md">
            <Text>{t.library.deleteBookBody.replace('{name}', toDelete?.title || '')}</Text>
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setToDelete(null)}>{t.common.cancel}</Button>
              <Button color="red" loading={deleting} onClick={handleDelete} data-testid="book-delete-confirm">{t.common.delete}</Button>
            </Group>
          </Stack>
        </Modal>

        <Modal opened={reorderOpen} onClose={() => setReorderOpen(false)} title={t.library.reorderShelfTitle} centered size="lg">
          <Stack gap="sm">
            <Text size="sm" c="dimmed">{t.library.reorderShelfHint}</Text>
            {reorderItems.map((b, idx) => (
              <Group key={b.id} justify="space-between" wrap="nowrap" p="xs" style={{ border: '1px solid var(--mantine-color-gray-3)', borderRadius: 8 }}>
                <Box style={{ minWidth: 0 }}>
                  <Text size="sm" fw={600} truncate>{b.title}</Text>
                  <Text size="xs" c="dimmed" truncate>{b.call_number || b.authors}</Text>
                </Box>
                <Group gap={4} wrap="nowrap">
                  <ActionIcon variant="subtle" aria-label={t.library.moveUp} onClick={() => moveReorder(idx, -1)} disabled={idx === 0}><IconArrowUp size={16} /></ActionIcon>
                  <ActionIcon variant="subtle" aria-label={t.library.moveDown} onClick={() => moveReorder(idx, 1)} disabled={idx === reorderItems.length - 1}><IconArrowDown size={16} /></ActionIcon>
                </Group>
              </Group>
            ))}
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setReorderOpen(false)}>{t.common.cancel}</Button>
              <Button loading={reorderSaving} onClick={saveReorder} data-testid="library-reorder-save">{t.common.save}</Button>
            </Group>
          </Stack>
        </Modal>

        <ShareLinkModal
          opened={linkOpen}
          onClose={() => setLinkOpen(false)}
          title={t.library.publicLinkTitle}
          subtitle={t.library.publicLinkHint}
          getUrl={async () => {
            const res = await libraryApi.publicLink();
            return res.url || `${window.location.origin}/catalogo-livros/${res.hash}`;
          }}
        />
      </>
    </AuthGuard>
  );
}
