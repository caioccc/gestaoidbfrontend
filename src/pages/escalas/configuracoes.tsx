import React, { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import {
  Alert,
  Button,
  Container,
  Loader,
  Stack,
  Switch,
  Tabs,
  Text,
} from '@mantine/core';
import {
  IconArrowDown,
  IconArrowUp,
  IconDeviceFloppy,
  IconRefresh,
} from '@tabler/icons-react';
import AuthGuard from '../../components/AuthGuard';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SchedulingModuleNav from '../../components/scheduling/SchedulingModuleNav';
import ScopeManager from '../../components/scheduling/ScopeManager';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingPdfColumn,
  SchedulingSettings,
} from '../../types/scheduling';

const COLUMN_KEYS = [
  'date',
  'time',
  'activity',
  'departments',
  'service_roles',
  'status',
] as const;

type ColumnKey = (typeof COLUMN_KEYS)[number];
type ColumnState = SchedulingPdfColumn & { key: ColumnKey };

function columnLabels(
  t: ReturnType<typeof useLanguage>['t'],
): Record<ColumnKey, string> {
  return {
    date: t.scheduling.settingsColumnDate,
    time: t.scheduling.settingsColumnTime,
    activity: t.scheduling.settingsColumnActivity,
    departments: t.scheduling.settingsColumnDepartments,
    service_roles: t.scheduling.settingsColumnServiceRoles,
    status: t.scheduling.settingsColumnStatus,
  };
}

function buildColumns(
  settings: SchedulingSettings,
  labels: Record<ColumnKey, string>,
): ColumnState[] {
  const configured = (settings.pdf_columns ?? [])
    .filter((column) => (COLUMN_KEYS as readonly string[]).includes(column.key))
    .map((column, index) => ({
      key: column.key as ColumnKey,
      label: labels[column.key as ColumnKey] ?? column.label,
      visible: column.visible !== false,
      order: column.order ?? index,
    }))
    .sort((first, second) => first.order - second.order);
  if (configured.length === 0) {
    return COLUMN_KEYS.map((key, index) => ({
      key,
      label: labels[key],
      visible: key !== 'status',
      order: index,
    }));
  }
  const result: ColumnState[] = configured.map((column, index) => ({
    ...column,
    order: index,
  }));
  COLUMN_KEYS.forEach((key) => {
    if (!result.some((column) => column.key === key)) {
      result.push({
        key,
        label: labels[key],
        visible: false,
        order: result.length,
      });
    }
  });
  return result;
}

type SettingsTab = 'church' | 'scopes';

export default function ConfiguracoesEscalasPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const labels = useMemo(() => columnLabels(t), [t]);

  const [tab, setTab] = useState<SettingsTab>(
    router.query.aba === 'escopos' || router.query.tab === 'scopes'
      ? 'scopes'
      : 'church',
  );
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [columns, setColumns] = useState<ColumnState[]>([]);
  const [verse, setVerse] = useState('');
  const [verseReference, setVerseReference] = useState('');
  const [verseTranslation, setVerseTranslation] = useState('');
  const [footerMessage, setFooterMessage] = useState('');
  const [contactText, setContactText] = useState('');
  const [confirmationDefault, setConfirmationDefault] = useState(true);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  useEffect(() => {
    if (router.query.aba === 'escopos' || router.query.tab === 'scopes') {
      setTab('scopes');
    } else if (
      router.query.aba === 'igreja'
      || router.query.tab === 'church'
      || (router.query.aba === undefined && router.query.tab === undefined)
    ) {
      setTab('church');
    }
  }, [router.query.aba, router.query.tab]);

  const changeTab = (value: string | null) => {
    const next: SettingsTab = value === 'scopes' ? 'scopes' : 'church';
    setTab(next);
    const query = { ...router.query };
    delete query.tab;
    if (next === 'scopes') {
      query.aba = 'escopos';
    } else {
      delete query.aba;
    }
    router.replace(
      { pathname: router.pathname, query },
      undefined,
      { shallow: true },
    );
  };

  useEffect(() => {
    let active = true;
    setLoading(true);
    setDenied(false);
    setLoadError(false);
    setFeedback(null);
    schedulingApi
      .getSettings()
      .then((settings) => {
        if (!active) return;
        setColumns(buildColumns(settings, labels));
        setVerse(settings.verse ?? '');
        setVerseReference(settings.verse_reference ?? '');
        setVerseTranslation(settings.verse_translation ?? '');
        setFooterMessage(settings.footer_message ?? '');
        setContactText(settings.contact_text ?? '');
        setConfirmationDefault(settings.confirmation_required_default !== false);
      })
      .catch((error) => {
        if (!active) return;
        if (toSchedulingApiError(error).status === 403) {
          setDenied(true);
        } else {
          setLoadError(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // `labels` só muda com o idioma; recarregar ao trocar idioma é desejado.
  }, [reloadKey, labels]);

  const moveColumn = (index: number, delta: number) => {
    setColumns((current) => {
      const target = index + delta;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next.map((column, order) => ({ ...column, order }));
    });
  };

  const toggleColumn = (key: ColumnKey, visible: boolean) => {
    setColumns((current) => current.map((column) => (
      column.key === key ? { ...column, visible } : column
    )));
  };

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      const payload: Partial<SchedulingSettings> = {
        pdf_columns: columns.map((column, index) => ({
          key: column.key,
          label: column.label,
          visible: column.visible,
          order: index,
        })),
        verse,
        verse_reference: verseReference,
        verse_translation: verseTranslation,
        footer_message: footerMessage,
        contact_text: contactText,
        confirmation_required_default: confirmationDefault,
      };
      const updated = await schedulingApi.updateSettings(payload);
      setColumns(buildColumns(updated, labels));
      setFeedback({ tone: 'success', message: t.scheduling.settingsSaved });
    } catch (error) {
      const detail = toSchedulingApiError(error).detail;
      setFeedback({
        tone: 'error',
        message: detail || t.scheduling.settingsSaveError,
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthGuard>
      <Layout>
        <Container size="lg" py="md" className="scheduling-surface">
          <PageHeader
            hideDescriptionOnMobile
            title={t.scheduling.settingsTitle}
            description={t.scheduling.settingsDescription}
          />
          <SchedulingModuleNav />

          <Stack gap="md" mt="md">
            {loading ? (
              <Stack align="center" py="xl" gap="sm" role="status">
                <Loader size="lg" aria-hidden="true" />
                <Text size="sm" c="dimmed">
                  {t.scheduling.settingsLoading}
                </Text>
              </Stack>
            ) : null}

            {!loading && denied ? (
              <Alert color="yellow" title={t.scheduling.settingsDeniedTitle}>
                {t.scheduling.settingsDeniedDescription}
              </Alert>
            ) : null}

            {!loading && !denied && loadError ? (
              <Alert color="red" role="alert">
                {t.scheduling.settingsLoadError}
                <div style={{ marginTop: 8 }}>
                  <Button
                    variant="light"
                    leftSection={<IconRefresh size={16} aria-hidden="true" />}
                    onClick={() => setReloadKey((value) => value + 1)}
                    style={{ minHeight: 48 }}
                  >
                    {t.scheduling.retry}
                  </Button>
                </div>
              </Alert>
            ) : null}

            {!loading && !denied && !loadError ? (
              <Tabs
                value={tab}
                onChange={changeTab}
                keepMounted={false}
                className="scheduling-subtabs"
              >
                <Tabs.List aria-label={t.scheduling.settingsTabsLabel}>
                  <Tabs.Tab value="church">
                    {t.scheduling.churchTab}
                  </Tabs.Tab>
                  <Tabs.Tab value="scopes">
                    {t.scheduling.scopesSection}
                  </Tabs.Tab>
                </Tabs.List>

                <Tabs.Panel value="church" pt="md">
                  <section
                    className="sched-card sched-settings-card"
                    aria-label={t.scheduling.settingsChurchSection}
                  >
                  <div className="sched-card-body">
                    <Stack gap="md">
                      <div>
                        <h2 className="sched-card-title">
                          {t.scheduling.settingsChurchSection}
                        </h2>
                        <p className="sched-meta">
                          {t.scheduling.settingsChurchHint}
                        </p>
                      </div>

                      <div>
                        <p className="sched-field-label">
                          {t.scheduling.settingsPdfColumnsLabel}
                        </p>
                        <p className="sched-meta">
                          {t.scheduling.settingsPdfColumnsHint}
                        </p>
                        <ul
                          style={{
                            listStyle: 'none',
                            padding: 0,
                            margin: '8px 0 0',
                            display: 'grid',
                            gap: 8,
                          }}
                        >
                          {columns.map((column, index) => (
                            <li
                              key={column.key}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                flexWrap: 'wrap',
                              }}
                            >
                              <input
                                type="checkbox"
                                id={`column-${column.key}`}
                                checked={column.visible}
                                aria-label={t.scheduling.settingsShowColumn
                                  .replace('{column}', column.label)}
                                onChange={(event) => toggleColumn(
                                  column.key, event.currentTarget.checked,
                                )}
                                style={{ width: 22, height: 22 }}
                              />
                              <label
                                htmlFor={`column-${column.key}`}
                                style={{ flex: 1, minWidth: 0 }}
                              >
                                {column.label}
                              </label>
                              <button
                                type="button"
                                className="sched-btn sched-btn--ghost sched-btn--sm"
                                aria-label={t.scheduling.settingsMoveUp
                                  .replace('{column}', column.label)}
                                onClick={() => moveColumn(index, -1)}
                                disabled={index === 0}
                                style={{ minHeight: 48 }}
                              >
                                <IconArrowUp size={16} aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="sched-btn sched-btn--ghost sched-btn--sm"
                                aria-label={t.scheduling.settingsMoveDown
                                  .replace('{column}', column.label)}
                                onClick={() => moveColumn(index, 1)}
                                disabled={index === columns.length - 1}
                                style={{ minHeight: 48 }}
                              >
                                <IconArrowDown size={16} aria-hidden="true" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div>
                        <label
                          className="sched-field-label"
                          htmlFor="settings-verse"
                        >
                          {t.scheduling.settingsVerseLabel}
                        </label>
                        <textarea
                          id="settings-verse"
                          className="sched-input"
                          rows={3}
                          value={verse}
                          placeholder={t.scheduling.settingsVersePlaceholder}
                          onChange={(event) => setVerse(event.target.value)}
                          style={{ minHeight: 48, width: '100%' }}
                        />
                        <p className="sched-meta">
                          {t.scheduling.settingsNoInventedContent}
                        </p>
                      </div>

                      <div className="sched-field-row">
                        <div>
                          <label
                            className="sched-field-label"
                            htmlFor="settings-reference"
                          >
                            {t.scheduling.settingsVerseReferenceLabel}
                          </label>
                          <input
                            id="settings-reference"
                            className="sched-input"
                            value={verseReference}
                            maxLength={100}
                            onChange={(event) => setVerseReference(
                              event.target.value,
                            )}
                            style={{ minHeight: 48, width: '100%' }}
                          />
                        </div>
                        <div>
                          <label
                            className="sched-field-label"
                            htmlFor="settings-translation"
                          >
                            {t.scheduling.settingsVerseTranslationLabel}
                          </label>
                          <input
                            id="settings-translation"
                            className="sched-input"
                            value={verseTranslation}
                            maxLength={50}
                            onChange={(event) => setVerseTranslation(
                              event.target.value,
                            )}
                            style={{ minHeight: 48, width: '100%' }}
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          className="sched-field-label"
                          htmlFor="settings-footer"
                        >
                          {t.scheduling.settingsFooterMessageLabel}
                        </label>
                        <textarea
                          id="settings-footer"
                          className="sched-input"
                          rows={2}
                          value={footerMessage}
                          maxLength={500}
                          onChange={(event) => setFooterMessage(
                            event.target.value,
                          )}
                          style={{ minHeight: 48, width: '100%' }}
                        />
                      </div>

                      <div>
                        <label
                          className="sched-field-label"
                          htmlFor="settings-contact"
                        >
                          {t.scheduling.settingsContactLabel}
                        </label>
                        <input
                          id="settings-contact"
                          className="sched-input"
                          value={contactText}
                          maxLength={255}
                          onChange={(event) => setContactText(
                            event.target.value,
                          )}
                          style={{ minHeight: 48, width: '100%' }}
                        />
                        <p className="sched-meta">
                          {t.scheduling.settingsContactHint}
                        </p>
                      </div>

                      <Switch
                        checked={confirmationDefault}
                        onChange={(event) => setConfirmationDefault(
                          event.currentTarget.checked,
                        )}
                        label={t.scheduling.settingsConfirmationDefaultLabel}
                        description={
                          t.scheduling.settingsConfirmationDefaultHint
                        }
                        styles={{ label: { fontSize: 14 } }}
                      />

                      {feedback ? (
                        <Alert
                          color={feedback.tone === 'success' ? 'teal' : 'red'}
                          role={
                            feedback.tone === 'success' ? 'status' : 'alert'
                          }
                        >
                          {feedback.message}
                        </Alert>
                      ) : null}

                      <div>
                        <Button
                          leftSection={
                            <IconDeviceFloppy size={16} aria-hidden="true" />
                          }
                          loading={saving}
                          onClick={save}
                          style={{ minHeight: 48 }}
                        >
                          {saving
                            ? t.scheduling.settingsSaving
                            : t.scheduling.settingsSaveAction}
                        </Button>
                      </div>
                    </Stack>
                  </div>
                  </section>
                </Tabs.Panel>

                <Tabs.Panel value="scopes" pt="md">
                  <ScopeManager />
                </Tabs.Panel>
              </Tabs>
            ) : null}
          </Stack>
        </Container>
      </Layout>
    </AuthGuard>
  );
}
