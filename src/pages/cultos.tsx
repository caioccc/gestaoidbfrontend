import React, { useCallback, useEffect, useState } from 'react';
import {
  ActionIcon,
  Box,
  Button,
  Card,
  Group,
  Indicator,
  Modal,
  NumberInput,
  Select,
  Stack,
  Text,
  TextInput,
  Textarea,
  ThemeIcon,
} from '@mantine/core';
import { DateInput, DatePickerInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import {
  IconAdjustmentsHorizontal,
  IconBuildingChurch,
  IconCalendarEvent,
  IconClock,
  IconPencil,
  IconPlus,
  IconSearch,
  IconTrash,
} from '@tabler/icons-react';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import AuthGuard from '../components/AuthGuard';
import Layout from '../components/Layout';
import MobileItemCard from '../components/MobileItemCard';
import { SkeletonResponsiveTable } from '../components/LoadingSkeleton';
import { ListPagination, PAGE_SIZE_OPTIONS } from '../components/ListPagination';
import { ListCard, ListTable } from '../components/lists';
import MoneyInput from '../components/MoneyInput';
import { accountsApi } from '../api/accounts';
import { useLanguage } from '../i18n';
import { useIsCompactList } from '../hooks/useListBreakpoint';
import { useFeedback } from '../hooks/useFeedback';
import { formatBRL, maskTime, toSentenceCase, toUpperCamelWords } from '../utils/format';
import type { WorshipService, WorshipServiceType } from '../types';

function formatISODate(iso: string | null): string {
  if (!iso) return '—';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}/${y}`;
}

function isoToDateLocal(iso: string): Date | null {
  const [y, m, d] = iso.split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
}

interface ServiceFormValues {
  date: string;
  time: string;
  service_type: WorshipServiceType | null;
  presider: string;
  preacher: string;
theme: string;
  scripture: string;
  visitors: string;
  conversions: string;
  offering: string;
  notes: string;
}

export default function CultosPage() {
  const { t, locale } = useLanguage();
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const [services, setServices] = useState<WorshipService[]>([]);
  const [loading, setLoading] = useState(true);
  const [opened, setOpened] = useState(false);
  const [editing, setEditing] = useState<WorshipService | null>(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<WorshipService | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE_OPTIONS[0]);
  const [total, setTotal] = useState(0);
  const [fSearch, setFSearch] = useState('');
  const [fRange, setFRange] = useState<[string | null, string | null]>([null, null]);
  const [fType, setFType] = useState<string | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  // Rascunho do modal; só vira filtro real em "Aplicar filtros".
  const [dSearch, setDSearch] = useState('');
  const [dRange, setDRange] = useState<[string | null, string | null]>([null, null]);
  const [dType, setDType] = useState<string | null>(null);

  const load = useCallback(() => {
    setLoading(true);
    accountsApi
      .worshipServicesPage({
        ...(fRange[0] ? { start_date: fRange[0] } : {}),
        ...(fRange[1] ? { end_date: fRange[1] } : {}),
        ...(fType ? { service_type: fType as WorshipServiceType } : {}),
        ...(fSearch.trim() ? { search: fSearch.trim() } : {}),
        page,
        page_size: pageSize,
      })
      .then((data) => {
        setServices(data.results);
        setTotal(data.count);
      })
      .catch(() => {
        setServices([]);
        setTotal(0);
      })
      .finally(() => setLoading(false));
  }, [fRange, fType, fSearch, page, pageSize]);

  useEffect(() => {
    const handle = window.setTimeout(load, 300);
    return () => window.clearTimeout(handle);
  }, [load]);

  // Se um filtro/delete reduzir o total, recua para a última página válida.
  useEffect(() => {
    const maxPage = Math.max(1, Math.ceil(total / pageSize));
    if (page > maxPage) setPage(maxPage);
  }, [page, pageSize, total]);

  const hasFilters = fSearch.trim() !== '' || !!fRange[0] || !!fRange[1] || !!fType;
  const activeFilterCount = [fSearch.trim(), fRange[0] || fRange[1], fType].filter(Boolean).length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const rangeStart = total === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const rangeEnd = Math.min(total, safePage * pageSize);

  const openFilters = () => {
    setDSearch(fSearch);
    setDRange(fRange);
    setDType(fType);
    setFilterOpen(true);
  };

  const applyFilters = () => {
    setFSearch(dSearch);
    setFRange(dRange);
    setFType(dType);
    setPage(1);
    setFilterOpen(false);
  };

  const clearFilters = () => {
    setFSearch('');
    setFRange([null, null]);
    setFType(null);
    setPage(1);
  };

  const clearDraft = () => {
    setDSearch('');
    setDRange([null, null]);
    setDType(null);
  };

  const emptyValues = (): ServiceFormValues => ({
    date: '',
    time: '',
    service_type: null,
    presider: '',
    preacher: '',
    theme: '',
scripture: '',
    visitors: '',
    conversions: '',
    offering: '',
    notes: '',
  });

  const form = useForm<ServiceFormValues>({
    initialValues: emptyValues(),
    validate: {
      date: (v) => (v ? null : t.cultosPage.date),
      time: (v) =>
        v && !/^([01]\d|2[0-3]):[0-5]\d$/.test(v)
          ? t.cultosPage.timeInvalid
          : null,
      service_type: (v) => (v ? null : t.cultosPage.type),
    },
  });

  const SERVICE_TYPES = (
    Object.keys(t.cultosPage.serviceTypes) as WorshipServiceType[]
  ).map((k) => ({ value: k, label: t.cultosPage.serviceTypes[k] }));

  const openCreate = () => {
    setEditing(null);
    form.setValues(emptyValues());
    form.resetDirty();
    setOpened(true);
  };

  const openEdit = (item: WorshipService) => {
    setEditing(item);
    form.setValues({
      date: item.date.slice(0, 10),
      time: item.time ? item.time.slice(0, 5) : '',
      service_type: item.service_type,
      presider: item.presider,
      preacher: item.preacher,
      theme: item.theme,
scripture: item.scripture,
      visitors: item.visitors ? String(item.visitors) : '',
      conversions: item.conversions ? String(item.conversions) : '',
      offering: item.offering || '',
      notes: item.notes,
    });
    form.resetDirty();
    setOpened(true);
  };

  const integerOrUndefined = (v: string): number | undefined => {
    const n = Number.parseInt(v, 10);
    return Number.isNaN(n) ? undefined : n;
  };

  const submit = form.onSubmit((values) => {
    setSaving(true);
    const payload = {
      date: values.date,
      time: values.time ? `${values.time}:00` : null,
      service_type: values.service_type ?? undefined,
      presider: values.presider ? toUpperCamelWords(values.presider) : '',
      preacher: values.preacher ? toUpperCamelWords(values.preacher) : '',
      theme: values.theme ? toUpperCamelWords(values.theme) : '',
scripture: values.scripture,
      visitors: integerOrUndefined(values.visitors),
      conversions: integerOrUndefined(values.conversions),
      offering: values.offering || undefined,
      notes: values.notes ? toSentenceCase(values.notes) : '',
    };

    const request = editing
      ? accountsApi.updateWorshipService(editing.id, payload)
      : accountsApi.createWorshipService(payload);

    request
      .then(() => {
            fb.success(t.cultosPage.saved);
            setOpened(false);
            load();
          })
          .catch((err) => {
            fb.fromError(err, t.common.toast.saveFailed);
          })
      .finally(() => setSaving(false));
  });

  const confirmDelete = () => {
    if (!toDelete) return;
    setDeleting(true);
    accountsApi
      .deleteWorshipService(toDelete.id)
      .then(() => {
            fb.success(t.cultosPage.deleted);
            setToDelete(null);
            load();
          })
          .catch((err) => {
            fb.fromError(err, t.common.toast.deleteFailed);
          })
      .finally(() => setDeleting(false));
  };

  const serviceActions = (s: WorshipService) => (
    <>
      <Button
        variant="subtle"
        size="compact-sm"
        onClick={() => openEdit(s)}
        aria-label={t.common.edit}
        data-testid={`culto-edit-${s.id}`}
      >
        <IconPencil size={16} />
      </Button>
      <Button
        variant="subtle"
        size="compact-sm"
        color="red"
        onClick={() => setToDelete(s)}
        aria-label={t.common.delete}
        data-testid={`culto-delete-${s.id}`}
      >
        <IconTrash size={16} />
      </Button>
    </>
  );

  return (
    <AuthGuard>
      <Layout>
        <PageHeader title={t.cultosPage.title} description={t.cultosPage.subtitle}>
          <Group gap="xs" wrap="nowrap">
            <Box visibleFrom="lg">
              <Indicator
                inline
                disabled={activeFilterCount === 0}
                label={activeFilterCount}
                size={16}
                color="grape"
                withBorder
                data-testid="cultos-filter-indicator"
              >
                <Button
                  variant="default"
                  leftSection={<IconAdjustmentsHorizontal size={16} />}
                  onClick={openFilters}
                  data-testid="cultos-open-filters"
                  aria-label={t.cultosPage.filterTitle}
                >
                  {t.common.filter}
                </Button>
              </Indicator>
            </Box>
            <Box hiddenFrom="lg">
              <Indicator
                inline
                disabled={activeFilterCount === 0}
                label={activeFilterCount}
                size={16}
                color="grape"
                withBorder
                data-testid="cultos-filter-indicator"
              >
                <ActionIcon
                  variant="default"
                  size="lg"
                  onClick={openFilters}
                  data-testid="cultos-open-filters"
                  aria-label={t.cultosPage.filterTitle}
                >
                  <IconAdjustmentsHorizontal size={16} />
                </ActionIcon>
              </Indicator>
            </Box>
            <Button leftSection={<IconPlus size={18} />} onClick={openCreate} data-testid="add-service">
              {t.cultosPage.add}
            </Button>
          </Group>
        </PageHeader>

        {hasFilters && (
          <Group gap="xs" mb="sm" wrap="wrap">
            <Text size="xs" c="dimmed">
              {t.common.showingRange
                .replace('{start}', String(rangeStart))
                .replace('{end}', String(rangeEnd))
                .replace('{total}', String(total))
                .replace('{page}', String(safePage))
                .replace('{totalPages}', String(totalPages))}
            </Text>
            <Button
              variant="subtle"
              size="compact-xs"
              onClick={clearFilters}
              data-testid="cultos-clear-filters"
            >
              {t.common.clearFilters}
            </Button>
          </Group>
        )}

        <ListCard
          pagination={
            <ListPagination
              page={safePage}
              onPageChange={setPage}
              pageSize={pageSize}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
              total={total}
              totalPages={totalPages}
              rangeStart={rangeStart}
              rangeEnd={rangeEnd}
              testId="cultos-pagination"
            />
          }
        >
          {loading ? (
            <SkeletonResponsiveTable rows={8} columns={7} inCard={false} />
          ) : services.length === 0 ? (
            <div data-testid="cultos-empty">
              <EmptyState
                variant="panel"
                icon={<IconBuildingChurch size={24} />}
                title={hasFilters ? t.cultosPage.filterEmpty : t.cultosPage.empty}
                action={
                  hasFilters ? (
                    <Button
                      variant="light"
                      size="xs"
                      onClick={clearFilters}
                      data-testid="cultos-empty-clear-filters"
                    >
                      {t.common.clearFilters}
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <>
              <Box visibleFrom="lg">
                <ListTable>
                  <ListTable.Thead>
                    <ListTable.Tr>
                      <ListTable.Th>{t.cultosPage.date}</ListTable.Th>
                      <ListTable.Th>{t.cultosPage.type}</ListTable.Th>
                      <ListTable.Th>{t.cultosPage.preacher}</ListTable.Th>
                      <ListTable.Th>{t.cultosPage.theme}</ListTable.Th>
                      <ListTable.Th>{t.cultosPage.visitors}</ListTable.Th>
                      <ListTable.Th>{t.cultosPage.offering}</ListTable.Th>
                      <ListTable.Th ta="right">{t.common.actions}</ListTable.Th>
                    </ListTable.Tr>
                  </ListTable.Thead>
                  <ListTable.Tbody>
                    {services.map((s) => (
                      <ListTable.Tr key={s.id}>
                        <ListTable.Td>
                          <Group gap="xs" wrap="nowrap">
                            <IconCalendarEvent size={16} style={{ flexShrink: 0 }} />
                            <Text size="sm" style={{ whiteSpace: 'nowrap' }}>
                              {formatISODate(s.date)}
                            </Text>
                            {s.time && (
                              <Group gap={4} wrap="nowrap" c="dimmed">
                                <IconClock size={14} style={{ flexShrink: 0 }} />
                                <Text size="sm">{s.time.slice(0, 5)}</Text>
                              </Group>
                            )}
                          </Group>
                        </ListTable.Td>
                        <ListTable.Td>
                          <Text size="sm" fw={500}>{s.service_type_display}</Text>
                        </ListTable.Td>
                        <ListTable.Td>
                          <Text size="sm">{s.preacher || '—'}</Text>
                          {s.presider && (
                            <Text size="xs" c="dimmed">
                              {t.cultosPage.presider}: {s.presider}
                            </Text>
                          )}
                        </ListTable.Td>
                        <ListTable.Td>
                          <Text size="sm">{s.theme || '—'}</Text>
                          {s.scripture && (
                            <Text size="xs" c="blue">
                              {s.scripture}
                            </Text>
                          )}
                        </ListTable.Td>
                        <ListTable.Td>
                          <Text size="sm">
                            {s.visitors} {t.cultosPage.visitorsShort} · {s.conversions} {t.cultosPage.conversionsShort}
                          </Text>
                        </ListTable.Td>
                        <ListTable.Td>
                          <Text size="sm" fw={600}>
                            {s.offering ? formatBRL(Number(s.offering)) : '—'}
                          </Text>
                        </ListTable.Td>
                        <ListTable.Td>
                          <Group gap={4} justify="flex-end">
                            {serviceActions(s)}
                          </Group>
                        </ListTable.Td>
                      </ListTable.Tr>
                    ))}
                  </ListTable.Tbody>
                </ListTable>
              </Box>
              <Stack hiddenFrom="lg" gap="xs" p="sm">
                {services.map((s) => (
                  <MobileItemCard
                    key={s.id}
                    testId={`culto-mobile-${s.id}`}
                    media={
                      <ThemeIcon color="violet" variant="light" radius="md" size="lg">
                        <IconBuildingChurch size={20} />
                      </ThemeIcon>
                    }
                    actions={serviceActions(s)}
                  >
                    <Stack gap={4}>
                      <Text fw={600} truncate>
                        {formatISODate(s.date)}
                        {s.time ? ` — ${s.time.slice(0, 5)}` : ''}
                      </Text>
                      <Text size="sm" fw={500}>
                        {s.service_type_display}
                      </Text>
                      <Text size="sm" truncate>
                        {s.theme || '—'}
                      </Text>
                      {s.scripture && (
                        <Text size="xs" c="dimmed" truncate>
                          {s.scripture}
                        </Text>
                      )}
                      <Text size="xs" c="dimmed" truncate>
                        {s.preacher || '—'}
                      </Text>
                      {s.presider && (
                        <Text size="xs" c="dimmed" truncate>
                          {t.cultosPage.presider}: {s.presider}
                        </Text>
                      )}
                      <Text size="xs" c="dimmed" truncate>
                        {s.visitors} {t.cultosPage.visitorsShort} · {s.conversions} {t.cultosPage.conversionsShort}
                      </Text>
                      <Text fw={700}>{formatBRL(s.offering)}</Text>
                    </Stack>
                  </MobileItemCard>
                ))}
              </Stack>
            </>
          )}
        </ListCard>


        <Modal
          opened={filterOpen}
          onClose={() => setFilterOpen(false)}
          title={t.cultosPage.filterTitle}
          size="lg"
          centered
          fullScreen={isCompact}
          data-testid="cultos-filter-modal"
        >
          <Stack gap="md">
            <Stack gap="sm" style={{ overflowY: 'auto', flex: 1 }}>
              <TextInput
                label={t.common.search}
                placeholder={t.cultosPage.searchPlaceholder}
                leftSection={<IconSearch size={16} />}
                value={dSearch}
                onChange={(e) => setDSearch(e.currentTarget.value)}
                data-testid="cultos-draft-search"
              />
              <DatePickerInput
                type="range"
                label={t.cultosPage.filterRange}
                valueFormat="DD/MM/YYYY"
                value={dRange}
                onChange={setDRange}
                clearable
                locale={locale}
                data-testid="cultos-draft-range"
              />
              <Select
                label={t.cultosPage.type}
                placeholder={t.cultosPage.typePlaceholder}
                data={SERVICE_TYPES}
                value={dType}
                onChange={setDType}
                clearable
                data-testid="cultos-draft-type"
              />
            </Stack>
            <Group gap="xs" wrap="nowrap">
              <Button
                variant="default"
                style={{ flex: 1 }}
                onClick={clearDraft}
                data-testid="cultos-draft-clear"
              >
                {t.common.clearFilters}
              </Button>
              <Button
                style={{ flex: 1 }}
                onClick={applyFilters}
                data-testid="cultos-draft-apply"
              >
                {t.common.applyFilters}
              </Button>
            </Group>
          </Stack>
        </Modal>

        <Modal
          opened={opened}
          onClose={() => setOpened(false)}
          title={editing ? t.cultosPage.editTitle : t.cultosPage.add}
          size="lg"
        >
          <form onSubmit={submit}>
            <Stack gap="sm">
              <Group grow align="flex-end">
                <DateInput
                  label={t.cultosPage.date}
                  valueFormat="DD/MM/YYYY"
                  value={valuesToDate(form.values.date)}
                  onChange={(v) => form.setFieldValue('date', v ?? '')}
                  clearable
                  error={form.errors.date}
                  data-testid="service-date"
                />
                <TextInput
                  label={t.cultosPage.time}
                  placeholder="19:00"
                  inputMode="numeric"
                  maxLength={5}
                  value={maskTime(form.values.time)}
                  onChange={(e) => form.setFieldValue('time', maskTime(e.currentTarget.value))}
                  error={form.errors.time}
                  data-testid="service-time"
                />
              </Group>
              <Select
                label={t.cultosPage.type}
                placeholder={t.cultosPage.typePlaceholder}
                data={SERVICE_TYPES}
                value={form.values.service_type}
                onChange={(v) =>
                  form.setFieldValue('service_type', (v as WorshipServiceType) || null)
                }
                error={form.errors.service_type}
                data-testid="service-type"
              />
              <Group grow>
                <TextInput
                  label={t.cultosPage.presider}
                  {...form.getInputProps('presider')}
                />
                <TextInput
                  label={t.cultosPage.preacher}
                  {...form.getInputProps('preacher')}
                />
              </Group>
              <Group grow>
                <TextInput label={t.cultosPage.theme} {...form.getInputProps('theme')} />
                <TextInput
                  label={t.cultosPage.scripture}
                  placeholder="Ex.: João 3.16"
                  {...form.getInputProps('scripture')}
                />
              </Group>
<Group grow>
                <NumberInput
                  label={t.cultosPage.visitors}
                  min={0}
                  {...numberFieldProps(form.values.visitors, (v) =>
                    form.setFieldValue('visitors', v),
                  )}
                />
                <NumberInput
                  label={t.cultosPage.conversions}
                  min={0}
                  {...numberFieldProps(form.values.conversions, (v) =>
                    form.setFieldValue('conversions', v),
                  )}
                />
              </Group>
              <MoneyInput
                label={t.cultosPage.offering}
                placeholder={t.cultosPage.offeringPlaceholder}
                value={form.values.offering}
                onValueChange={(v) =>
                  form.setFieldValue('offering', v === '' ? '' : String(v))
                }
                data-testid="service-offering"
              />
              <Textarea
                label={t.cultosPage.notes}
                placeholder={t.cultosPage.notesPlaceholder}
                rows={4}
                {...form.getInputProps('notes')}
              />
              <Group justify="flex-end">
                <Button variant="default" onClick={() => setOpened(false)}>
                  {t.common.cancel}
                </Button>
                <Button type="submit" loading={saving} data-testid="save-service">
                  {t.common.save}
                </Button>
              </Group>
            </Stack>
          </form>
        </Modal>

        <Modal
          opened={!!toDelete}
          onClose={() => setToDelete(null)}
          title={t.cultosPage.deleteTitle}
        >
          <Stack gap="lg">
            <Text>
              {t.cultosPage.deleteBody.replace(
                '{date}',
                toDelete ? formatISODate(toDelete.date) : '',
              )}
            </Text>
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setToDelete(null)}>
                {t.common.cancel}
              </Button>
              <Button color="red" loading={deleting} onClick={confirmDelete}>
                {t.common.delete}
              </Button>
            </Group>
          </Stack>
        </Modal>
      </Layout>
    </AuthGuard>
  );
}

function valuesToDate(iso: string): Date | null {
  return iso ? isoToDateLocal(iso) : null;
}

function numberFieldProps(value: string, onChange: (v: string) => void) {
  return {
    value: value === '' ? undefined : Number(value),
    onChange: (v: number | string) =>
      onChange(v === '' ? '' : String(Number(v) || 0)),
  };
}