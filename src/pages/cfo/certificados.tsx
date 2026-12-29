import { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Button,
  CopyButton,
  Divider,
  Drawer,
  Group,
  Menu,
  Modal,
  MultiSelect,
  SegmentedControl,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import {
  IconCertificate,
  IconCheck,
  IconCopy,
  IconDownload,
  IconPencil,
  IconPlus,
  IconSearch,
  IconSettings,
  IconTrash,
  IconX,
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
import { absoluteUrl } from '../../utils/share';
import { formatDate, toISO } from '../../utils/format';
import type {
  CFOCertificate,
  CFOCertificateTemplate,
  CFOEnrollment,
  CFOTurma,
} from '../../types';

const emptyIssue = {
  mode: 'single' as 'single' | 'batch',
  turma: '' as string | null,
  enrollment: '' as string | null,
  enrollments: [] as string[],
  template: '' as string | null,
  director_name: '',
  verse: '',
  completion_date: new Date().toISOString().slice(0, 10),
};

const emptyTemplate = { name: '', orientation: 'LANDSCAPE', default_verse: '', is_active: true };

export default function CFOCertificatesPage() {
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);

  const currentYear = new Date().getFullYear();
  const list = useCFOList<CFOCertificate>((p) => cfoApi.certificados.list(p), {
    year: currentYear,
  });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [turmas, setTurmas] = useState<CFOTurma[]>([]);
  const [templates, setTemplates] = useState<CFOCertificateTemplate[]>([]);
  const [enrollments, setEnrollments] = useState<CFOEnrollment[]>([]);

  const [issueModal, setIssueModal] = useState(false);
  const [issueForm, setIssueForm] = useState({ ...emptyIssue });
  const [issuing, setIssuing] = useState(false);

  const [templatesModal, setTemplatesModal] = useState(false);
  const [templateModal, setTemplateModal] = useState(false);
  const [templateForm, setTemplateForm] = useState({ ...emptyTemplate });
  const [editTemplate, setEditTemplate] = useState<CFOCertificateTemplate | null>(null);

  useEffect(() => {
    cfoApi.turmas.all().then(setTurmas).catch(() => undefined);
    cfoApi.modelosCertificado.all().then(setTemplates).catch(() => undefined);
  }, []);

  const turmaOptions = useMemo(() => turmas.map((t) => ({ value: String(t.id), label: `${t.name} · ${t.polo_name}` })), [turmas]);
  const templateOptions = useMemo(() => templates.map((t) => ({ value: String(t.id), label: t.name })), [templates]);
  const eligible = useMemo(() => enrollments.filter((e) => e.is_eligible_for_certificate), [enrollments]);
  const enrollmentOptions = useMemo(
    () => eligible.map((e) => ({ value: String(e.id), label: `${e.full_name} · ${e.attendance_percent}%` })),
    [eligible],
  );

  const loadEnrollments = (turma: string | null) => {
    setEnrollments([]);
    if (!turma) return;
    cfoApi.matriculas
      .list({ turma, status: 'CONCLUIDO', page_size: 100 })
      .then((data) => setEnrollments(data.results))
      .catch((err) => fb.fromError(err));
  };

  const openIssue = () => {
    setIssueForm({ ...emptyIssue });
    setEnrollments([]);
    setIssueModal(true);
  };

  const submitIssue = async () => {
    if (!issueForm.turma) {
      fb.error(cfo.required);
      return;
    }
    setIssuing(true);
    try {
      if (issueForm.mode === 'single') {
        if (!issueForm.enrollment) {
          fb.error(cfo.required);
          return;
        }
        await cfoApi.certificados.issue({
          enrollment: Number(issueForm.enrollment),
          template: issueForm.template ? Number(issueForm.template) : null,
          director_name: issueForm.director_name,
          verse: issueForm.verse,
          completion_date: issueForm.completion_date || undefined,
        });
      } else {
        if (issueForm.enrollments.length === 0) {
          fb.error(cfo.noEligible);
          return;
        }
        await cfoApi.certificados.batchIssue({
          enrollments: issueForm.enrollments.map(Number),
          template: issueForm.template ? Number(issueForm.template) : null,
          director_name: issueForm.director_name,
          completion_date: issueForm.completion_date || undefined,
        });
      }
      fb.success(cfo.success);
      setIssueModal(false);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    } finally {
      setIssuing(false);
    }
  };

  const cancel = async (id: number) => {
    if (!window.confirm(cfo.confirmDelete)) return;
    try {
      await cfoApi.certificados.cancel(id);
      fb.success(cfo.success);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const remove = async (id: number) => {
    if (!window.confirm(cfo.confirmDelete)) return;
    try {
      await cfoApi.certificados.remove(id);
      fb.success(cfo.success);
      list.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const openTemplate = (item?: CFOCertificateTemplate) => {
    setEditTemplate(item ?? null);
    setTemplateForm(
      item
        ? { name: item.name, orientation: item.orientation, default_verse: item.default_verse, is_active: item.is_active }
        : { ...emptyTemplate },
    );
    setTemplateModal(true);
  };

  const saveTemplate = async () => {
    if (!templateForm.name) {
      fb.error(cfo.required);
      return;
    }
    try {
      if (editTemplate) await cfoApi.modelosCertificado.update(editTemplate.id, templateForm);
      else await cfoApi.modelosCertificado.create(templateForm);
      fb.success(cfo.success);
      setTemplateModal(false);
      const updated = await cfoApi.modelosCertificado.all();
      setTemplates(updated);
    } catch (err) {
      fb.fromError(err);
    }
  };

  const removeTemplate = async (id: number) => {
    if (!window.confirm(cfo.confirmDelete)) return;
    try {
      await cfoApi.modelosCertificado.remove(id);
      fb.success(cfo.success);
      setTemplates(await cfoApi.modelosCertificado.all());
    } catch (err) {
      fb.fromError(err);
    }
  };

  const validationHref = (item: CFOCertificate) => absoluteUrl(`/validar-cfo/${item.validation_code}`);

  const actions = (item: CFOCertificate) => (
    <Menu.Dropdown>
      <Menu.Item
        component="a"
        href={validationHref(item)}
        target="_blank"
        rel="noopener noreferrer"
        leftSection={<IconDownload size={16} />}
      >
        {cfo.view}
      </Menu.Item>
      {item.status === 'EMITIDO' && (
        <Menu.Item color="red" leftSection={<IconX size={16} />} onClick={() => cancel(item.id)}>{cfo.cancel}</Menu.Item>
      )}
      <Menu.Item color="red" leftSection={<IconTrash size={16} />} onClick={() => remove(item.id)}>{cfo.delete}</Menu.Item>
    </Menu.Dropdown>
  );

  const renderCard = (item: CFOCertificate) => (
    <MobileItemCard media={<IconCertificate size={22} />} actions={actions(item)}>
      <Group justify="space-between" wrap="nowrap">
        <Text fw={600} size="sm" lineClamp={1}>{item.student_name}</Text>
        <Badge size="xs" color={item.status === 'EMITIDO' ? 'green' : 'red'} variant="light">{item.status}</Badge>
      </Group>
      <Text size="xs" c="dimmed" lineClamp={1}>{item.course_name} · {item.polo_name}</Text>
      <Text size="xs" c="dimmed" lineClamp={1}>{cfo.validationCode}: {item.validation_code}</Text>
    </MobileItemCard>
  );

  const filters = (
    <Group gap="xs" wrap="wrap">
      <YearPicker
        year={Number(list.filters.year ?? currentYear)}
        onChange={(value) => list.setFilter('year', value)}
      />
      <Select placeholder={cfo.filterTurma} data={turmaOptions} clearable value={(list.filters.turma as string) ?? null} onChange={(v) => list.setFilter('turma', v)} w={200} />
      <Select
        placeholder={cfo.status}
        data={[{ value: 'EMITIDO', label: 'EMITIDO' }, { value: 'CANCELADO', label: 'CANCELADO' }]}
        clearable
        value={(list.filters.status as string) ?? null}
        onChange={(v) => list.setFilter('status', v)}
        w={170}
      />
    </Group>
  );

  return (
    <>
      <PageHeader title={cfo.certificates} description={cfo.subtitle}>
        <Group gap="xs">
          <Button
            variant="light"
            px={isCompact ? 'xs' : undefined}
            leftSection={isCompact ? undefined : <IconSettings size={16} />}
            onClick={() => setTemplatesModal(true)}
            aria-label={cfo.template}
          >
            {isCompact ? <IconSettings size={16} /> : cfo.template}
          </Button>
          <Button
            px={isCompact ? 'xs' : undefined}
            leftSection={isCompact ? undefined : <IconPlus size={16} />}
            onClick={openIssue}
            aria-label={cfo.issueCertificate}
          >
            {isCompact ? <IconPlus size={16} /> : cfo.issueCertificate}
          </Button>
        </Group>
      </PageHeader>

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
              <Button size="sm" px="xs" onClick={openIssue} aria-label={cfo.issueCertificate}>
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
          <EmptyState variant="panel" icon={<IconCertificate size={24} />} title={cfo.noResults} />
        ) : isCompact ? (
          <Stack gap="xs" p="sm">
            {list.items.map((item) => <div key={item.id}>{renderCard(item)}</div>)}
          </Stack>
        ) : (
          <ListTable>
            <ListTable.Thead>
              <ListTable.Tr>
                <ListTable.Th>{cfo.student}</ListTable.Th>
                <ListTable.Th>{cfo.course}</ListTable.Th>
                <ListTable.Th>{cfo.validationCode}</ListTable.Th>
                <ListTable.Th>{cfo.status}</ListTable.Th>
                <ListTable.Th>{cfo.completionDate}</ListTable.Th>
                <ListTable.Th w={120} />
              </ListTable.Tr>
            </ListTable.Thead>
            <ListTable.Tbody>
              {list.items.map((item) => (
                <ListTable.Tr key={item.id}>
                  <ListTable.Td><Text fw={500} size="sm">{item.student_name}</Text></ListTable.Td>
                  <ListTable.Td>{item.course_name}</ListTable.Td>
                  <ListTable.Td><Text size="xs" ff="monospace">{item.validation_code}</Text></ListTable.Td>
                  <ListTable.Td><Badge color={item.status === 'EMITIDO' ? 'green' : 'red'} variant="light">{item.status}</Badge></ListTable.Td>
                  <ListTable.Td>{formatDate(item.completion_date)}</ListTable.Td>
                  <ListTable.Td>
                    <Group gap={4} justify="flex-end">
                      <CopyButton value={validationHref(item)}>
                        {({ copied, copy }) => (
                          <ActionIcon variant="subtle" onClick={copy} aria-label={cfo.validationCode}>
                            {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
                          </ActionIcon>
                        )}
                      </CopyButton>
                      <ActionIcon component="a" href={validationHref(item)} target="_blank" rel="noopener noreferrer" variant="subtle" aria-label={cfo.view}>
                        <IconDownload size={16} />
                      </ActionIcon>
                      {item.status === 'EMITIDO' && <ActionIcon variant="subtle" color="red" onClick={() => cancel(item.id)} aria-label={cfo.cancel}><IconX size={16} /></ActionIcon>}
                      <ActionIcon variant="subtle" color="red" onClick={() => remove(item.id)} aria-label={cfo.delete}><IconTrash size={16} /></ActionIcon>
                    </Group>
                  </ListTable.Td>
                </ListTable.Tr>
              ))}
            </ListTable.Tbody>
          </ListTable>
        )}
      </ListCard>


      <Modal opened={issueModal} onClose={() => setIssueModal(false)} title={cfo.issueCertificate} fullScreen={isCompact}>
        <Stack gap="sm">
          <SegmentedControl
            value={issueForm.mode}
            onChange={(v) => setIssueForm({ ...issueForm, mode: v as 'single' | 'batch' })}
            data={[
              { value: 'single', label: cfo.issueCertificate },
              { value: 'batch', label: cfo.batchIssue },
            ]}
          />
          <Select
            label={cfo.filterTurma}
            required
            searchable
            data={turmaOptions}
            value={issueForm.turma}
            onChange={(v) => {
              setIssueForm({ ...issueForm, turma: v, enrollment: null, enrollments: [] });
              loadEnrollments(v);
            }}
          />
          <Select label={cfo.template} data={templateOptions} clearable value={issueForm.template} onChange={(v) => setIssueForm({ ...issueForm, template: v })} />
          {issueForm.mode === 'single' ? (
            <Select
              label={cfo.student}
              searchable
              data={enrollmentOptions}
              value={issueForm.enrollment}
              onChange={(v) => setIssueForm({ ...issueForm, enrollment: v })}
              placeholder={eligible.length ? undefined : cfo.noEligible}
            />
          ) : (
            <MultiSelect
              label={cfo.selectEnrollments}
              searchable
              data={enrollmentOptions}
              value={issueForm.enrollments}
              onChange={(v) => setIssueForm({ ...issueForm, enrollments: v })}
              placeholder={eligible.length ? undefined : cfo.noEligible}
            />
          )}
          <TextInput label={cfo.director} value={issueForm.director_name} onChange={(e) => setIssueForm({ ...issueForm, director_name: e.currentTarget.value })} />
          <Textarea label={cfo.verse} minRows={2} value={issueForm.verse} onChange={(e) => setIssueForm({ ...issueForm, verse: e.currentTarget.value })} />
          <DateInput
            label={cfo.completionDate}
            valueFormat="DD/MM/YYYY"
            locale={locale}
            value={issueForm.completion_date ? new Date(`${issueForm.completion_date}T00:00:00`) : null}
            onChange={(value) => setIssueForm({ ...issueForm, completion_date: toISO(value) ?? '' })}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setIssueModal(false)}>{cfo.cancel}</Button>
            <Button loading={issuing} onClick={submitIssue}>{cfo.issue}</Button>
          </Group>
        </Stack>
      </Modal>

      <Modal opened={templatesModal} onClose={() => setTemplatesModal(false)} title={cfo.template} fullScreen={isCompact} size="lg">
        <Stack gap="sm">
          <Group justify="flex-end">
            <Button size="xs" leftSection={<IconPlus size={14} />} onClick={() => openTemplate()}>{cfo.new}</Button>
          </Group>
          {templates.length === 0 ? (
            <EmptyState variant="center" icon={<IconSettings size={24} />} title={cfo.noResults} />
          ) : (
            templates.map((item) => (
              <Group key={item.id} justify="space-between">
                <Stack gap={0}>
                  <Text fw={500} size="sm">{item.name}</Text>
                  <Text size="xs" c="dimmed">{item.orientation} · {item.is_active ? cfo.active : cfo.unpublished}</Text>
                </Stack>
                <Group gap={4}>
                  <ActionIcon variant="subtle" onClick={() => openTemplate(item)} aria-label={cfo.edit}><IconPencil size={16} /></ActionIcon>
                  <ActionIcon variant="subtle" color="red" onClick={() => removeTemplate(item.id)} aria-label={cfo.delete}><IconTrash size={16} /></ActionIcon>
                </Group>
              </Group>
            ))
          )}
        </Stack>
      </Modal>

      <Modal opened={templateModal} onClose={() => setTemplateModal(false)} title={editTemplate ? cfo.edit : cfo.new} fullScreen={isCompact}>
        <Stack gap="sm">
          <TextInput label={cfo.template} required value={templateForm.name} onChange={(e) => setTemplateForm({ ...templateForm, name: e.currentTarget.value })} />
          <Select
            label={cfo.orientation}
            data={[{ value: 'LANDSCAPE', label: 'LANDSCAPE' }, { value: 'PORTRAIT', label: 'PORTRAIT' }]}
            value={templateForm.orientation}
            onChange={(v) => setTemplateForm({ ...templateForm, orientation: v ?? 'LANDSCAPE' })}
          />
          <Textarea label={cfo.verse} value={templateForm.default_verse} onChange={(e) => setTemplateForm({ ...templateForm, default_verse: e.currentTarget.value })} />
          <Select
            label={cfo.status}
            data={[{ value: 'true', label: cfo.active }, { value: 'false', label: cfo.unpublished }]}
            value={String(templateForm.is_active)}
            onChange={(v) => setTemplateForm({ ...templateForm, is_active: v === 'true' })}
          />
          <Divider />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setTemplateModal(false)}>{cfo.cancel}</Button>
            <Button onClick={saveTemplate}>{cfo.save}</Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

