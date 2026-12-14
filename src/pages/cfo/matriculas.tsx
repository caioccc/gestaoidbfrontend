import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  Checkbox,
  Divider,
  Drawer,
  FileInput,
  Group,
  Menu,
  Modal,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Stepper,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import {
  IconBrandWhatsapp,
  IconCheck,
  IconClipboardList,
  IconCopy,
  IconDotsVertical,
  IconDownload,
  IconExternalLink,
  IconLock,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTrash,
  IconX,
} from '@tabler/icons-react';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';
import { SkeletonResponsiveTable } from '../../components/LoadingSkeleton';
import { ListPagination } from '../../components/ListPagination';
import { ListCard, ListTable } from '../../components/lists';
import MaskedTextInput from '../../components/MaskedTextInput';
import MobileItemCard from '../../components/MobileItemCard';
import MobileListToolbar from '../../components/MobileListToolbar';
import { YearPicker } from '../../components/MonthYearPicker';
import { enrollmentStatusColor } from '../../components/cfo/status';
import { useCFOList } from '../../components/cfo/useCFOList';
import { cfoApi } from '../../api/cfo';
import { accountsApi } from '../../api/accounts';
import { useAuth, useRoleHelpers } from '../../contexts/AuthContext';
import { useFeedback } from '../../hooks/useFeedback';
import { useIsCompactList } from '../../hooks/useListBreakpoint';
import { useCFOTranslation } from '../../i18n/cfo';
import { useLanguage } from '../../i18n';
import { isValidCpf, isValidEmail, toISO } from '../../utils/format';
import { EDUCATION_LEVEL_OPTIONS, MARITAL_STATUS_OPTIONS } from '../../utils/memberOptions';
import { lookupCep } from '../../utils/cep';
import { absoluteUrl, copyToClipboard } from '../../utils/share';
import { CFO_DOC_KEYS, cfoDocLabel } from '../../utils/cfoDocuments';
import type {
  CFOCurso,
  CFOEnrollment,
  CFOEnrollmentAttachment,
  CFOEnrollmentDocumentType,
  CFOEnrollmentLinkInfo,
  CFOEnrollmentStatus,
  CFOPolo,
  CFOTurma,
  Member,
} from '../../types';

const STATUSES: CFOEnrollmentStatus[] = ['PENDENTE', 'DEFERIDO', 'INDEFERIDO', 'TRANCADO', 'CONCLUIDO', 'CANCELADO'];
const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;

const emptyForm = {
  turma: '' as string | null,
  member: '' as string | null,
  full_name: '',
  cpf: '',
  rg: '',
  birth_date: '',
  marital_status: '',
  education_level: '',
  profession: '',
  phone: '',
  email: '',
  father_name: '',
  mother_name: '',
  born_in_city: '',
  born_in_state: '',
  cep: '',
  street: '',
  number: '',
  neighborhood: '',
  city: '',
  state: '',
  conversion_date: '',
  baptism_date: '',
  holy_spirit_baptism: false,
  previous_cfo: false,
  previous_cfo_course: '',
  church_roles: '',
  ministry: '',
  testimony: '',
  notes: '',
  documents: {} as Record<string, boolean>,
};

export default function CFOEnrollmentsPage() {
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const { user } = useAuth();
  const { isCfoStaff, canManageCfo } = useRoleHelpers(user);
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);
  const canShareLink = isCfoStaff || canManageCfo;

  const [filtersOpen, setFiltersOpen] = useState(false);
  const currentYear = new Date().getFullYear();
  const list = useCFOList<CFOEnrollment>((p) => cfoApi.matriculas.list(p), {
    year: currentYear,
  });
  const [turmas, setTurmas] = useState<CFOTurma[]>([]);
  const [polos, setPolos] = useState<CFOPolo[]>([]);
  const [cursos, setCursos] = useState<CFOCurso[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [publicLink, setPublicLink] = useState<CFOEnrollmentLinkInfo | null>(null);

  useEffect(() => {
    cfoApi.turmas.all().then(setTurmas).catch(() => undefined);
    cfoApi.polos.all().then(setPolos).catch(() => undefined);
    cfoApi.cursos.all().then(setCursos).catch(() => undefined);
    accountsApi.members().then((data) => setMembers(Array.isArray(data) ? data : [])).catch(() => undefined);
  }, []);

  useEffect(() => {
    if (!canShareLink) return;
    cfoApi.matriculas.publicLink().then(setPublicLink).catch(() => undefined);
  }, [canShareLink]);

  const turmaOptions = useMemo(() => turmas.map((t) => ({ value: String(t.id), label: `${t.name} · ${t.polo_name}` })), [turmas]);
  const poloOptions = useMemo(() => polos.map((p) => ({ value: String(p.id), label: p.name })), [polos]);
  const cursoOptions = useMemo(() => cursos.map((c) => ({ value: String(c.id), label: c.name })), [cursos]);
  const memberOptions = useMemo(
    () => members.map((m) => ({ value: String(m.id), label: m.name })),
    [members],
  );
  const statusOptions = STATUSES.map((s) => ({ value: s, label: s.replaceAll('_', ' ') }));

  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<CFOEnrollment | null>(null);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({ ...emptyForm });
  const [attachments, setAttachments] = useState<
    Partial<Record<CFOEnrollmentDocumentType, File>>
  >({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CFOEnrollment | null>(null);
  const [rejectTarget, setRejectTarget] = useState<CFOEnrollment | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const openModal = (item?: CFOEnrollment) => {
    setEditing(item ?? null);
    setStep(0);
    setAttachments({});
    setForm(
      item
        ? {
            ...emptyForm,
            ...item,
            turma: String(item.turma),
            member: item.member == null ? '' : String(item.member),
            birth_date: item.birth_date ?? '',
            conversion_date: item.conversion_date ?? '',
            baptism_date: item.baptism_date ?? '',
            documents: item.documents ?? {},
          }
        : { ...emptyForm },
    );
    setModal(true);
  };

  const setField = (key: keyof typeof emptyForm, value: unknown) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const setAttachment = (key: CFOEnrollmentDocumentType, file: File | null) => {
    if (file && file.size > MAX_DOCUMENT_SIZE) {
      fb.error(cfo.publicFormDocumentsHint);
      return;
    }
    setAttachments((prev) => {
      const next = { ...prev };
      if (file) next[key] = file;
      else delete next[key];
      return next;
    });
  };

  const selectMember = (value: string | null) => {
    setField('member', value);
    if (!value) return;
    const member = members.find((m) => String(m.id) === value) as (Member & Record<string, unknown>) | undefined;
    if (!member) return;
    setForm((prev) => ({
      ...prev,
      member: value,
      full_name: prev.full_name || member.name || '',
      phone: prev.phone || String(member.phone ?? ''),
      email: prev.email || String(member.email ?? ''),
      cpf: prev.cpf || String(member.cpf ?? ''),
      birth_date: prev.birth_date || String(member.birth_date ?? ''),
    }));
  };

  const firstStepValid = !!form.turma && (!!form.full_name || !!form.member);

  const goToStep = (nextStep: number) => {
    if (nextStep > 0 && !firstStepValid) {
      fb.error(cfo.required);
      setStep(0);
      return;
    }
    setStep(Math.min(3, Math.max(0, nextStep)));
  };

  const handleCepBlur = async () => {
    if (!form.cep) return;
    try {
      const address = await lookupCep(form.cep);
      if (!address) {
        fb.error(cfo.invalidCep);
        return;
      }
      setForm((prev) => ({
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

  const save = async () => {
    if (!form.turma || (!form.full_name && !form.member)) {
      fb.error(cfo.required);
      return;
    }
    if (form.cpf && !isValidCpf(form.cpf)) {
      fb.error(cfo.invalidCpf);
      return;
    }
    if (form.email && !isValidEmail(form.email)) {
      fb.error(cfo.invalidEmail);
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...form,
        turma: Number(form.turma),
        member: form.member ? Number(form.member) : null,
        birth_date: form.birth_date || null,
        conversion_date: form.conversion_date || null,
        baptism_date: form.baptism_date || null,
      };
      const hasAttachments = Object.values(attachments).some(Boolean);
      let data: typeof payload | FormData = payload;
      if (hasAttachments) {
        const formData = new FormData();
        Object.entries(payload).forEach(([key, value]) => {
          if (value === null || value === undefined) return;
          if (typeof value === 'object') formData.append(key, JSON.stringify(value));
          else formData.append(key, String(value));
        });
        Object.entries(attachments).forEach(([key, file]) => {
          if (file) formData.append(`document_${key}`, file);
        });
        data = formData;
      }
      if (editing) await cfoApi.matriculas.update(editing.id, data);
      else await cfoApi.matriculas.create(data);
      fb.success(cfo.success);
      setModal(false);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    } finally {
      setSaving(false);
    }
  };

  const runAction = async (id: number, action: 'approve' | 'reject' | 'lock' | 'conclude') => {
    try {
      if (action === 'reject') {
        setRejectTarget(list.items.find((item) => item.id === id) ?? null);
        setRejectReason('');
        return;
      }
      if (action === 'approve') await cfoApi.matriculas.approve(id);
      if (action === 'lock') await cfoApi.matriculas.lock(id);
      if (action === 'conclude') await cfoApi.matriculas.conclude(id);
      fb.success(cfo.success);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const confirmReject = async () => {
    if (!rejectTarget || !rejectReason.trim()) {
      fb.error(cfo.required);
      return;
    }
    try {
      await cfoApi.matriculas.reject(rejectTarget.id, rejectReason.trim());
      fb.success(cfo.success);
      setRejectTarget(null);
      setRejectReason('');
      list.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const remove = async (id: number) => {
    try {
      await cfoApi.matriculas.remove(id);
      fb.success(cfo.success);
      setDeleteTarget(null);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const publicLinkUrl = publicLink ? absoluteUrl(publicLink.url) : '';
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `${cfo.publicFormTitle}: ${publicLinkUrl}`,
  )}`;

  const copyPublicLink = async () => {
    if (!publicLinkUrl) return;
    try {
      await copyToClipboard(publicLinkUrl);
      fb.success(cfo.publicLinkCopied);
    } catch {
      fb.error(cfo.publicLinkEmpty);
    }
  };

  const downloadAttachment = async (
    enrollmentId: number,
    attachment: CFOEnrollmentAttachment,
  ) => {
    try {
      const blob = await cfoApi.matriculas.downloadAttachment(
        enrollmentId,
        attachment.id,
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = attachment.original_name || 'documento';
      anchor.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      fb.fromError(err);
    }
  };

  const actionsMenu = (item: CFOEnrollment) => (
    <Menu.Dropdown>
      {item.status === 'PENDENTE' && (
        <>
          <Menu.Item leftSection={<IconCheck size={16} />} onClick={() => runAction(item.id, 'approve')}>{cfo.approve}</Menu.Item>
          <Menu.Item color="red" leftSection={<IconX size={16} />} onClick={() => runAction(item.id, 'reject')}>{cfo.reject}</Menu.Item>
        </>
      )}
      {item.status === 'DEFERIDO' && (
        <>
          <Menu.Item leftSection={<IconLock size={16} />} onClick={() => runAction(item.id, 'lock')}>{cfo.lock}</Menu.Item>
          <Menu.Item leftSection={<IconCheck size={16} />} onClick={() => runAction(item.id, 'conclude')}>{cfo.conclude}</Menu.Item>
        </>
      )}
      <Menu.Item leftSection={<IconPencil size={16} />} onClick={() => openModal(item)}>{cfo.edit}</Menu.Item>
      <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => setDeleteTarget(item)}>{cfo.delete}</Menu.Item>
    </Menu.Dropdown>
  );

  const renderCard = (item: CFOEnrollment) => (
    <MobileItemCard media={<IconClipboardList size={22} />} actions={actionsMenu(item)}>
      <Group justify="space-between" wrap="nowrap">
        <Text fw={600} size="sm" lineClamp={1}>{item.full_name}</Text>
        <Badge size="xs" color={enrollmentStatusColor(item.status)} variant="light">{item.status_display ?? item.status}</Badge>
      </Group>
      <Text size="xs" c="dimmed" lineClamp={1}>{item.turma_name} · {item.polo_name}</Text>
      <Text size="xs" c="dimmed">{cfo.frequency}: {item.attendance_percent}%</Text>
    </MobileItemCard>
  );

  const filters = (
    <Group gap="xs" wrap="wrap">
      <YearPicker
        year={Number(list.filters.year ?? currentYear)}
        onChange={(value) => list.setFilter('year', value)}
      />
      <Select placeholder={cfo.filterPolo} data={poloOptions} clearable value={(list.filters.polo as string) ?? null} onChange={(v) => list.setFilter('polo', v)} w={170} />
      <Select placeholder={cfo.filterCurso} data={cursoOptions} clearable value={(list.filters.curso as string) ?? null} onChange={(v) => list.setFilter('curso', v)} w={170} />
      <Select placeholder={cfo.filterTurma} data={turmaOptions} clearable value={(list.filters.turma as string) ?? null} onChange={(v) => list.setFilter('turma', v)} w={200} />
      <Select placeholder={cfo.filterStatus} data={statusOptions} clearable value={(list.filters.status as string) ?? null} onChange={(v) => list.setFilter('status', v)} w={170} />
    </Group>
  );

  return (
    <>
      <PageHeader title={cfo.enrollments} description={cfo.subtitle} />

      {canShareLink && (
        <Paper withBorder radius="md" p="md" mb="sm">
          <Stack gap="xs">
            <Group justify="space-between" align="flex-start" wrap="wrap">
              <div>
                <Text fw={600}>{cfo.publicLinkTitle}</Text>
                <Text size="xs" c="dimmed">{cfo.publicLinkDescription}</Text>
              </div>
              <Group gap="xs" wrap="wrap">
                <Button
                  size="xs"
                  px={isCompact ? 'xs' : undefined}
                  variant="light"
                  leftSection={isCompact ? undefined : <IconCopy size={14} />}
                  disabled={!publicLink}
                  onClick={copyPublicLink}
                  aria-label={cfo.publicLinkCopy}
                >
                  {isCompact ? <IconCopy size={14} /> : cfo.publicLinkCopy}
                </Button>
                <Button
                  size="xs"
                  px={isCompact ? 'xs' : undefined}
                  component="a"
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  color="green"
                  variant="light"
                  leftSection={isCompact ? undefined : <IconBrandWhatsapp size={14} />}
                  disabled={!publicLink}
                  aria-label={cfo.publicLinkWhatsApp}
                >
                  {isCompact ? <IconBrandWhatsapp size={14} /> : cfo.publicLinkWhatsApp}
                </Button>
                <Button
                  size="xs"
                  px={isCompact ? 'xs' : undefined}
                  component="a"
                  href={publicLink?.url ?? '#'}
                  target="_blank"
                  rel="noopener noreferrer"
                  variant="subtle"
                  disabled={!publicLink}
                  leftSection={isCompact ? undefined : <IconExternalLink size={14} />}
                  aria-label={cfo.publicLinkOpen}
                >
                  {isCompact ? <IconExternalLink size={14} /> : cfo.publicLinkOpen}
                </Button>
              </Group>
            </Group>
            {publicLink && (
              <TextInput
                readOnly
                value={publicLinkUrl}
                onFocus={(event) => event.currentTarget.select()}
              />
            )}
          </Stack>
        </Paper>
      )}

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
              <Button size="sm" px="xs" onClick={() => openModal()} aria-label={cfo.new}>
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
          <Button leftSection={<IconPlus size={16} />} onClick={() => openModal()}>{cfo.new}</Button>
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
          <EmptyState variant="panel" icon={<IconSearch size={24} />} title={cfo.noResults} />
        ) : isCompact ? (
          <Stack gap="xs" p="sm">
            {list.items.map((item) => <div key={item.id}>{renderCard(item)}</div>)}
          </Stack>
        ) : (
          <ListTable>
            <ListTable.Thead>
              <ListTable.Tr>
                <ListTable.Th>{cfo.student}</ListTable.Th>
                <ListTable.Th>{cfo.filterTurma}</ListTable.Th>
                <ListTable.Th>{cfo.filterPolo}</ListTable.Th>
                <ListTable.Th>{cfo.status}</ListTable.Th>
                <ListTable.Th>{cfo.frequency}</ListTable.Th>
                <ListTable.Th w={60} />
              </ListTable.Tr>
            </ListTable.Thead>
            <ListTable.Tbody>
              {list.items.map((item) => (
                <ListTable.Tr key={item.id}>
                  <ListTable.Td><Text fw={500} size="sm">{item.full_name}</Text></ListTable.Td>
                  <ListTable.Td>{item.turma_name}</ListTable.Td>
                  <ListTable.Td>{item.polo_name}</ListTable.Td>
                  <ListTable.Td><Badge color={enrollmentStatusColor(item.status)} variant="light">{item.status_display ?? item.status}</Badge></ListTable.Td>
                  <ListTable.Td>{item.attendance_percent}%</ListTable.Td>
                  <ListTable.Td>
                    <Menu position="bottom-end" withinPortal>
                      <Menu.Target>
                        <ActionIcon variant="subtle" aria-label={cfo.actions}><IconDotsVertical size={16} /></ActionIcon>
                      </Menu.Target>
                      {actionsMenu(item)}
                    </Menu>
                  </ListTable.Td>
                </ListTable.Tr>
              ))}
            </ListTable.Tbody>
          </ListTable>
        )}
      </ListCard>


      <Modal opened={modal} onClose={() => setModal(false)} title={editing ? cfo.enrollmentEdit : cfo.enrollmentNew} fullScreen={isCompact} size="xl">
        <Stepper active={step} onStepClick={goToStep} allowNextStepsSelect size="sm">
          <Stepper.Step label={cfo.stepPersonal}>
            <Stack gap="sm" mt="md">
              <Select label={cfo.filterTurma} required searchable data={turmaOptions} value={form.turma} onChange={(v) => setField('turma', v)} />
              <Select label={cfo.linkedMember} searchable clearable data={memberOptions} value={form.member} onChange={selectMember} />
              <TextInput label={cfo.fullName} required value={form.full_name} onChange={(e) => setField('full_name', e.currentTarget.value)} />
              <SimpleGrid cols={{ base: 1, sm: 2 }}>
                <MaskedTextInput
                  label={cfo.cpf}
                  mask="000.000.000-00"
                  value={form.cpf}
                  onAccept={(value) => setField('cpf', value)}
                />
                <TextInput label={cfo.rg} value={form.rg} onChange={(e) => setField('rg', e.currentTarget.value)} />
                <DateInput
                  label={cfo.birthDate}
                  valueFormat="DD/MM/YYYY"
                  locale={locale}
                  value={form.birth_date ? new Date(`${form.birth_date}T00:00:00`) : null}
                  onChange={(value) => setField('birth_date', toISO(value) ?? '')}
                />
                <Select label={cfo.maritalStatus} data={MARITAL_STATUS_OPTIONS} clearable value={form.marital_status || null} onChange={(value) => setField('marital_status', value ?? '')} />
                <Select label={cfo.education} data={EDUCATION_LEVEL_OPTIONS} clearable value={form.education_level || null} onChange={(value) => setField('education_level', value ?? '')} />
                <TextInput label={cfo.profession} value={form.profession} onChange={(e) => setField('profession', e.currentTarget.value)} />
                <MaskedTextInput
                  label={cfo.phone}
                  mask="(00) 00000-0000"
                  value={form.phone}
                  onAccept={(value) => setField('phone', value)}
                />
                <TextInput label={cfo.email} type="email" value={form.email} onChange={(e) => setField('email', e.currentTarget.value)} />
              </SimpleGrid>
            </Stack>
          </Stepper.Step>
          <Stepper.Step label={cfo.stepChurch}>
            <Stack gap="sm" mt="md">
              <SimpleGrid cols={{ base: 1, sm: 2 }}>
                <TextInput label={cfo.fatherName} value={form.father_name} onChange={(e) => setField('father_name', e.currentTarget.value)} />
                <TextInput label={cfo.motherName} value={form.mother_name} onChange={(e) => setField('mother_name', e.currentTarget.value)} />
                <TextInput label={cfo.bornInCity} value={form.born_in_city} onChange={(e) => setField('born_in_city', e.currentTarget.value)} />
                <TextInput label={cfo.bornInState} maxLength={2} value={form.born_in_state} onChange={(e) => setField('born_in_state', e.currentTarget.value.toUpperCase())} />
              </SimpleGrid>
              <Divider label={cfo.address} />
              <SimpleGrid cols={{ base: 1, sm: 2 }}>
                <MaskedTextInput
                  label={cfo.cep}
                  mask="00000-000"
                  value={form.cep}
                  onAccept={(value) => setField('cep', value)}
                  onBlur={handleCepBlur}
                />
                <TextInput label={cfo.street} value={form.street} onChange={(e) => setField('street', e.currentTarget.value)} />
                <TextInput label={cfo.number} value={form.number} onChange={(e) => setField('number', e.currentTarget.value)} />
                <TextInput label={cfo.neighborhood} value={form.neighborhood} onChange={(e) => setField('neighborhood', e.currentTarget.value)} />
                <TextInput label={cfo.city} value={form.city} onChange={(e) => setField('city', e.currentTarget.value)} />
                <TextInput label={cfo.state} maxLength={2} value={form.state} onChange={(e) => setField('state', e.currentTarget.value.toUpperCase())} />
                <DateInput
                  label={cfo.conversionDate}
                  valueFormat="DD/MM/YYYY"
                  locale={locale}
                  value={form.conversion_date ? new Date(`${form.conversion_date}T00:00:00`) : null}
                  onChange={(value) => setField('conversion_date', toISO(value) ?? '')}
                />
                <DateInput
                  label={cfo.baptismDate}
                  valueFormat="DD/MM/YYYY"
                  locale={locale}
                  value={form.baptism_date ? new Date(`${form.baptism_date}T00:00:00`) : null}
                  onChange={(value) => setField('baptism_date', toISO(value) ?? '')}
                />
              </SimpleGrid>
            </Stack>
          </Stepper.Step>
          <Stepper.Step label={cfo.stepDocuments}>
            <Stack gap="sm" mt="md">
              <Checkbox label={cfo.holySpirit} checked={form.holy_spirit_baptism} onChange={(e) => setField('holy_spirit_baptism', e.currentTarget.checked)} />
              <Checkbox label={cfo.previousCfo} checked={form.previous_cfo} onChange={(e) => setField('previous_cfo', e.currentTarget.checked)} />
              {form.previous_cfo && (
                <TextInput label={cfo.previousCourse} value={form.previous_cfo_course} onChange={(e) => setField('previous_cfo_course', e.currentTarget.value)} />
              )}
              <TextInput label={cfo.churchRoles} value={form.church_roles} onChange={(e) => setField('church_roles', e.currentTarget.value)} />
              <TextInput label={cfo.ministry} value={form.ministry} onChange={(e) => setField('ministry', e.currentTarget.value)} />
              <Textarea label={cfo.testimony} minRows={3} value={form.testimony} onChange={(e) => setField('testimony', e.currentTarget.value)} />
              <Divider label={cfo.documentsChecklist} />
              <SimpleGrid cols={{ base: 1, sm: 2 }}>
                {CFO_DOC_KEYS.map((key) => (
                  <Checkbox
                    key={key}
                    label={cfoDocLabel(key, cfo)}
                    checked={!!form.documents?.[key]}
                    onChange={(e) => setField('documents', { ...form.documents, [key]: e.currentTarget.checked })}
                  />
                ))}
              </SimpleGrid>
              <Divider label={cfo.attachments} />
              <Text size="xs" c="dimmed">{cfo.publicFormDocumentsHint}</Text>
              <SimpleGrid cols={{ base: 1, sm: 2 }}>
                {CFO_DOC_KEYS.map((key) => (
                  <FileInput
                    key={key}
                    label={cfoDocLabel(key, cfo)}
                    placeholder={cfo.attachments}
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    clearable
                    value={attachments[key] ?? null}
                    onChange={(file) => setAttachment(key, file)}
                  />
                ))}
              </SimpleGrid>
            </Stack>
          </Stepper.Step>
          <Stepper.Step label={cfo.stepReview}>
            <Stack gap="xs" mt="md">
              <Text size="sm"><b>{cfo.student}:</b> {form.full_name}</Text>
              <Text size="sm"><b>{cfo.filterTurma}:</b> {turmas.find((t) => String(t.id) === form.turma)?.name ?? '-'}</Text>
              <Text size="sm"><b>{cfo.phone}:</b> {form.phone || '-'}</Text>
              <Text size="sm"><b>{cfo.email}:</b> {form.email || '-'}</Text>
              <Textarea label={cfo.notes} value={form.notes} onChange={(e) => setField('notes', e.currentTarget.value)} />
              {editing && (
                <>
                  <Divider label={cfo.attachments} />
                  {editing.attachments?.length ? (
                    <Stack gap="xs">
                      {editing.attachments.map((attachment) => (
                        <Group key={attachment.id} justify="space-between" wrap="nowrap">
                          <div>
                            <Text size="sm" fw={500}>
                              {attachment.original_name || cfoDocLabel(attachment.doc_type, cfo)}
                            </Text>
                            <Text size="xs" c="dimmed">
                              {cfoDocLabel(attachment.doc_type, cfo)} ·{' '}
                              {(attachment.size / 1024 / 1024).toFixed(2)} MB
                            </Text>
                          </div>
                          <Button
                            size="xs"
                            variant="light"
                            leftSection={<IconDownload size={14} />}
                            onClick={() => editing && downloadAttachment(editing.id, attachment)}
                          >
                            {cfo.download}
                          </Button>
                        </Group>
                      ))}
                    </Stack>
                  ) : (
                    <Text size="sm" c="dimmed">{cfo.noAttachments}</Text>
                  )}
                </>
              )}
            </Stack>
          </Stepper.Step>
          <Stepper.Completed>
            <Text mt="md" size="sm">{cfo.stepReview}</Text>
          </Stepper.Completed>
        </Stepper>

        <Group justify="space-between" mt="xl">
          <Button variant="default" onClick={() => setModal(false)}>{cfo.cancel}</Button>
          <Group gap="xs">
            {step > 0 && <Button variant="default" onClick={() => setStep((s) => s - 1)}>{cfo.back}</Button>}
            {step < 3 ? (
              <Button onClick={() => goToStep(step + 1)}>{cfo.next}</Button>
            ) : (
              <Button loading={saving} onClick={save}>{cfo.save}</Button>
            )}
          </Group>
        </Group>
      </Modal>

      <Modal opened={!!deleteTarget} onClose={() => setDeleteTarget(null)} title={cfo.delete} centered>
        <Stack gap="md">
          <Text size="sm">{cfo.confirmDelete}</Text>
          {deleteTarget && <Text fw={600}>{deleteTarget.full_name}</Text>}
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setDeleteTarget(null)}>{cfo.cancel}</Button>
            <Button color="red" onClick={() => deleteTarget && remove(deleteTarget.id)}>{cfo.delete}</Button>
          </Group>
        </Stack>
      </Modal>

      <Modal opened={!!rejectTarget} onClose={() => setRejectTarget(null)} title={cfo.reject} centered>
        <Stack gap="md">
          {rejectTarget && <Text size="sm" fw={600}>{rejectTarget.full_name}</Text>}
          <Textarea
            label={cfo.rejectReason}
            required
            minRows={3}
            value={rejectReason}
            onChange={(event) => setRejectReason(event.currentTarget.value)}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setRejectTarget(null)}>{cfo.cancel}</Button>
            <Button color="red" onClick={confirmReject}>{cfo.reject}</Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}


