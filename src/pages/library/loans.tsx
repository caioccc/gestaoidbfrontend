import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActionIcon, Badge, Box, Button, Group, Modal, Select, Stack, Text, TextInput, Tooltip } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { IconArrowRotaryLeft, IconBellRinging, IconPencil, IconPlus, IconReceipt, IconSearch, IconTrash } from '@tabler/icons-react';
import AuthGuard from '../../components/AuthGuard';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';
import MobileItemCard from '../../components/MobileItemCard';
import { SkeletonResponsiveTable } from '../../components/LoadingSkeleton';
import { ListPagination, useServerPagination } from '../../components/ListPagination';
import { ListCard, ListTable } from '../../components/lists';
import { libraryApi } from '../../api/library';
import { accountsApi } from '../../api/accounts';
import { useLanguage } from '../../i18n';
import { useFeedback } from '../../hooks/useFeedback';
import { toISO, toSentenceCase, toUpperCamelWords } from '../../utils/format';
import type { Book, BookLoan, Member } from '../../types';

function formatISODate(iso: string | null): string {
  if (!iso) return '?';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}
function startOfToday(): Date { const d = new Date(); d.setHours(0,0,0,0); return d; }
function isOpen(loan: BookLoan): boolean { return !loan.returned_at; }
function isOverdue(loan: BookLoan): boolean { if (!isOpen(loan)) return false; return new Date(`${loan.expected_return}T00:00:00`) < startOfToday(); }
function isDueToday(loan: BookLoan): boolean { if (!isOpen(loan)) return false; return new Date(`${loan.expected_return}T00:00:00`).getTime() === startOfToday().getTime(); }

interface LoanFormValues { book: string | null; member: string | null; borrower_name: string; borrower_phone: string; borrowed_at: Date | null; expected_return: Date | null; notes: string; }

export default function LibraryLoansPage() {
  const { t } = useLanguage();
  const fb = useFeedback();
  const [loans, setLoans] = useState<BookLoan[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [dbSearch, setDbSearch] = useState('');
  const [filter, setFilter] = useState<string>('all');
  const [opened, setOpened] = useState(false);
  const [editing, setEditing] = useState<BookLoan | null>(null);
  const [saving, setSaving] = useState(false);
  const [toReturn, setToReturn] = useState<BookLoan | null>(null);
  const [returning, setReturning] = useState(false);
  const [toDelete, setToDelete] = useState<BookLoan | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { page, setPage, pageSize, changePageSize, total, setTotal, totalPages, rangeStart, rangeEnd } = useServerPagination();

  useEffect(() => { const h = window.setTimeout(() => { setDbSearch(search); setPage(1); }, 300); return () => window.clearTimeout(h); }, [search, setPage]);

  const load = useCallback(() => {
    setLoading(true);
    libraryApi.loans({ page, page_size: pageSize, status: filter === 'all' ? undefined : filter, search: dbSearch || undefined })
      .then((data) => { setLoans(data.results); setTotal(data.count); if (data.results.length === 0 && data.count > 0 && page > 1) setPage(page - 1); })
      .catch((error) => { setLoans([]); setTotal(0); fb.fromError(error, t.common.toast.loadFailed); })
      .finally(() => setLoading(false));
  }, [page, pageSize, filter, dbSearch, setPage, setTotal, fb, t.common.toast.loadFailed]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!opened) return;
    Promise.all([accountsApi.members(), libraryApi.allBooks()]).then(([m, b]) => { setMembers(m); setBooks(b); }).catch((error) => { setMembers([]); setBooks([]); fb.fromError(error, t.common.toast.loadFailed); });
  }, [opened, fb, t.common.toast.loadFailed]);

  const form = useForm<LoanFormValues>({
    initialValues: { book: null, member: null, borrower_name: '', borrower_phone: '', borrowed_at: null, expected_return: null, notes: '' },
    validate: {
      book: (v) => (v ? null : t.library.book),
      borrowed_at: (v) => (v ? null : t.library.borrowedAt),
      expected_return: (v, values) => (v == null ? t.library.expectedReturn : values.borrowed_at && v < values.borrowed_at ? t.library.expectedReturn : null),
      borrower_name: (v, values) => (!values.member && !v.trim() ? t.library.borrower : null),
    },
  });

  const openCreate = () => { setEditing(null); form.setValues({ book: null, member: null, borrower_name: '', borrower_phone: '', borrowed_at: startOfToday(), expected_return: null, notes: '' }); form.resetDirty(); setOpened(true); };
  const openEdit = (loan: BookLoan) => { setEditing(loan); form.setValues({ book: String(loan.book), member: loan.member != null ? String(loan.member) : null, borrower_name: loan.borrower_name || '', borrower_phone: loan.borrower_phone || '', borrowed_at: new Date(`${loan.borrowed_at}T00:00:00`), expected_return: new Date(`${loan.expected_return}T00:00:00`), notes: loan.notes || '' }); form.resetDirty(); setOpened(true); };

  const handleSave = async () => {
    const valid = form.validate(); if (valid.hasErrors) return;
    setSaving(true);
    try {
      const payload = { book: Number(form.values.book), member: form.values.member ? Number(form.values.member) : null, borrower_name: form.values.member ? '' : toUpperCamelWords(form.values.borrower_name), borrower_phone: form.values.member ? '' : form.values.borrower_phone, borrowed_at: toISO(form.values.borrowed_at) || '', expected_return: toISO(form.values.expected_return) || '', notes: toSentenceCase(form.values.notes) };
      if (editing) await libraryApi.updateLoan(editing.id, payload); else await libraryApi.createLoan(payload);
      fb.success(t.library.savedLoan); setOpened(false); load();
    } catch (err: any) { fb.fromError(err, t.common.toast.saveFailed); } finally { setSaving(false); }
  };

  const handleReturn = async () => { if (!toReturn) return; setReturning(true); try { await libraryApi.returnLoan(toReturn.id); fb.success(t.library.returned); setToReturn(null); load(); } catch (err: any) { fb.fromError(err, t.common.toast.operationFailed); } finally { setReturning(false); } };
  const handleDelete = async () => { if (!toDelete) return; setDeleting(true); try { await libraryApi.deleteLoan(toDelete.id); fb.success(t.library.deletedLoan); setToDelete(null); load(); } catch (err: any) { fb.fromError(err, t.common.toast.deleteFailed); } finally { setDeleting(false); } };

  const memberOptions = members.map((m) => ({ value: String(m.id), label: m.name }));
  const bookOptions = useMemo(() => {
    const base = books.filter((b) => b.availability !== 'loaned' || String(b.id) === form.values.book).map((b) => ({ value: String(b.id), label: b.call_number ? `${b.title} · ${b.call_number}` : b.title }));
    if (editing?.book && !base.some((o) => o.value === String(editing.book))) base.push({ value: String(editing.book), label: editing.book_title });
    return base;
  }, [books, editing, form.values.book]);

  const loanWhatsApp = (loan: BookLoan, kind: 'receipt' | 'charge'): string | null => {
    if (!loan.contact_phone) return null;
    const msg = kind === 'receipt'
      ? t.library.whatsappReceiptMsg.replace('{name}', loan.borrower_display).replace('{item}', loan.book_title)
      : t.library.whatsappChargeMsg.replace('{name}', loan.borrower_display).replace('{item}', loan.book_title).replace('{date}', formatISODate(loan.expected_return));
    let digits = loan.contact_phone.replace(/\D/g, '');
    if (digits.length === 10 || digits.length === 11) digits = `55${digits}`;
    if (digits.length < 12 || digits.length > 15) return null;
    return `https://wa.me/${digits}?text=${encodeURIComponent(msg)}`;
  };

  const statusBadge = (loan: BookLoan) => {
    if (!isOpen(loan)) return <Badge size="sm" variant="light" color="green">{t.library.statusReturned}</Badge>;
    if (isOverdue(loan)) return <Badge size="sm" variant="light" color="red">{t.library.statusOverdue}</Badge>;
    if (isDueToday(loan)) return <Badge size="sm" variant="light" color="orange">{t.library.statusOpen}</Badge>;
    return <Badge size="sm" variant="light" color="blue">{t.library.statusOpen}</Badge>;
  };

  const actions = (loan: BookLoan) => {
    const receipt = loanWhatsApp(loan, 'receipt');
    const charge = loanWhatsApp(loan, 'charge');
    return (
      <Group gap={4} justify="flex-end" wrap="nowrap">
        {receipt && <Tooltip label={t.library.whatsappReceipt}><ActionIcon component="a" href={receipt} target="_blank" rel="noopener noreferrer" variant="light" color="green" size="sm"><IconReceipt size={14} /></ActionIcon></Tooltip>}
        {charge && <Tooltip label={t.library.whatsappCharge}><ActionIcon component="a" href={charge} target="_blank" rel="noopener noreferrer" variant="light" color="orange" size="sm"><IconBellRinging size={14} /></ActionIcon></Tooltip>}
        {isOpen(loan) && <Button size="xs" variant="subtle" color="green" leftSection={<IconArrowRotaryLeft size={14} />} onClick={() => setToReturn(loan)} data-testid={`loan-return-${loan.id}`}>{t.library.markReturn}</Button>}
        {isOpen(loan) && <Button size="xs" variant="subtle" leftSection={<IconPencil size={14} />} onClick={() => openEdit(loan)}>{t.common.edit}</Button>}
        <Button size="xs" variant="subtle" color="red" leftSection={<IconTrash size={14} />} onClick={() => setToDelete(loan)}>{t.common.delete}</Button>
      </Group>
    );
  };

  return (
    <AuthGuard roles={['PASTOR','ADMIN_TECNICO','SECRETARIA','TESOUREIRO','LIDER']}>
      <>
        <PageHeader title={t.library.loansTitle} description={t.library.loansSubtitle}>
          <Button leftSection={<IconPlus size={16} />} onClick={openCreate} data-testid="library-loan-new">{t.library.addLoan}</Button>
        </PageHeader>
        <Group gap="xs" mb="md" justify="space-between" wrap="wrap">
          <TextInput placeholder={t.library.searchLoans} leftSection={<IconSearch size={16} />} value={search} onChange={(e) => setSearch(e.currentTarget.value)} style={{ maxWidth: 320, flex: 1 }} data-testid="library-loans-search" />
          <Select value={filter} onChange={(v) => { setFilter(v || 'all'); setPage(1); }} data={[{ value: 'all', label: t.library.all }, { value: 'active', label: t.library.statusOpen }, { value: 'overdue', label: t.library.statusOverdue }, { value: 'returned', label: t.library.statusReturned }]} w={180} />
        </Group>
        <ListCard pagination={<ListPagination page={page} onPageChange={setPage} pageSize={pageSize} onPageSizeChange={changePageSize} total={total} totalPages={totalPages} rangeStart={rangeStart} rangeEnd={rangeEnd} testId="library-loans-pagination" />}>
          {loading ? <SkeletonResponsiveTable rows={7} columns={6} inCard={false} /> : loans.length === 0 ? <EmptyState variant="panel" color="indigo" icon={<IconReceipt size={24} />} title={t.library.emptyLoans} /> : (
            <>
              <Box visibleFrom="lg">
                <ListTable>
                  <ListTable.Thead><ListTable.Tr>
                    <ListTable.Th>{t.library.book}</ListTable.Th>
                    <ListTable.Th>{t.library.borrower}</ListTable.Th>
                    <ListTable.Th>{t.library.borrowedAt}</ListTable.Th>
                    <ListTable.Th>{t.library.expectedReturn}</ListTable.Th>
                    <ListTable.Th>{t.library.status}</ListTable.Th>
                    <ListTable.Th style={{ textAlign: 'right' }}>{t.common.actions}</ListTable.Th>
                  </ListTable.Tr></ListTable.Thead>
                  <ListTable.Tbody>
                    {loans.map((loan) => (
                      <ListTable.Tr key={loan.id} data-testid={`library-loan-row-${loan.id}`}>
                        <ListTable.Td><Text fw={600}>{loan.book_title}</Text><Text size="xs" c="dimmed">{loan.book_call_number || '?'}</Text></ListTable.Td>
                        <ListTable.Td>{loan.borrower_display}</ListTable.Td>
                        <ListTable.Td>{formatISODate(loan.borrowed_at)}</ListTable.Td>
                        <ListTable.Td>{formatISODate(loan.expected_return)}</ListTable.Td>
                        <ListTable.Td>{statusBadge(loan)}</ListTable.Td>
                        <ListTable.Td style={{ textAlign: 'right' }}>{actions(loan)}</ListTable.Td>
                      </ListTable.Tr>
                    ))}
                  </ListTable.Tbody>
                </ListTable>
              </Box>
              <Stack hiddenFrom="lg" gap="xs" p="sm">
                {loans.map((loan) => (
                  <MobileItemCard key={loan.id} testId={`library-loan-mobile-${loan.id}`} actions={actions(loan)}>
                    <Stack gap={2}>
                      <Text fw={600} truncate>{loan.book_title}</Text>
                      <Text size="sm" c="dimmed" truncate>{loan.borrower_display}</Text>
                      <Text size="xs" c="dimmed">{formatISODate(loan.borrowed_at)} ? {formatISODate(loan.expected_return)}</Text>
                      {statusBadge(loan)}
                    </Stack>
                  </MobileItemCard>
                ))}
              </Stack>
            </>
          )}
        </ListCard>

        <Modal opened={opened} onClose={() => setOpened(false)} title={editing ? t.library.editLoan : t.library.addLoan} centered>
          <form onSubmit={form.onSubmit(handleSave)}>
            <Stack gap="md">
              <Select label={t.library.book} required searchable data={bookOptions} data-testid="library-loan-book" {...form.getInputProps('book')} />
              <Select label={t.library.member} searchable clearable data={memberOptions} data-testid="library-loan-member" {...form.getInputProps('member')} />
              {!form.values.member && <TextInput label={t.library.manualBorrower} data-testid="library-loan-borrower" {...form.getInputProps('borrower_name')} />}
              {!form.values.member && <TextInput label={t.library.borrowerPhone} data-testid="library-loan-phone" {...form.getInputProps('borrower_phone')} />}
              <DateInput label={t.library.borrowedAt} required valueFormat="DD/MM/YYYY" {...form.getInputProps('borrowed_at')} />
              <DateInput label={t.library.expectedReturn} required valueFormat="DD/MM/YYYY" minDate={form.values.borrowed_at || undefined} {...form.getInputProps('expected_return')} />
              <TextInput label={t.library.notes} {...form.getInputProps('notes')} />
              <Group justify="flex-end"><Button variant="default" onClick={() => setOpened(false)}>{t.common.cancel}</Button><Button type="submit" loading={saving} data-testid="library-loan-submit">{t.common.save}</Button></Group>
            </Stack>
          </form>
        </Modal>

        <Modal opened={!!toReturn} onClose={() => setToReturn(null)} title={t.library.markReturnTitle} centered>
          <Stack gap="md">
            <Text>{t.library.markReturnBody.replace('{name}', toReturn?.book_title || '')}</Text>
            <Group justify="flex-end"><Button variant="default" onClick={() => setToReturn(null)}>{t.common.cancel}</Button><Button color="green" loading={returning} onClick={handleReturn} data-testid="library-loan-return-confirm">{t.library.markReturn}</Button></Group>
          </Stack>
        </Modal>

        <Modal opened={!!toDelete} onClose={() => setToDelete(null)} title={t.library.deleteLoanTitle} centered>
          <Stack gap="md">
            <Text>{t.library.deleteLoanBody.replace('{name}', toDelete?.book_title || '')}</Text>
            <Group justify="flex-end"><Button variant="default" onClick={() => setToDelete(null)}>{t.common.cancel}</Button><Button color="red" loading={deleting} onClick={handleDelete} data-testid="library-loan-delete-confirm">{t.common.delete}</Button></Group>
          </Stack>
        </Modal>
      </>
    </AuthGuard>
  );
}
