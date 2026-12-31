import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Anchor,
  Box,
  Button,
  Group,
  Loader,
  Modal,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  UnstyledButton,
} from '@mantine/core';
import {
  IconCopy,
  IconDownload,
  IconFileTypePdf,
  IconLayoutGrid,
  IconLink,
  IconTable,
} from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import { schedulingApi } from '../../api/scheduling';
import type {
  SchedulingExportFormat,
  SchedulingExportPreview,
  SchedulingScopeParam,
} from '../../types/scheduling';
import {
  formatMonthLabel,
  formatUpdatedAt,
} from '../../utils/schedulingFormat';
import ExportPaper from './ExportPaper';
import MonthlyScaleImage, {
  type MonthlyScaleImageHandle,
} from './MonthlyScaleImage';

interface ExportSheetProps {
  opened: boolean;
  onClose: () => void;
  month: string;
  currentVersion?: number;
  currentUpdatedAt?: string | null;
  scope?: SchedulingScopeParam;
  department?: number;
}

/**
 * Folha de exportação: prévia com versão/atualização, aviso de material
 * desatualizado, PDF, texto para WhatsApp, link/QR e imagem vertical.
 */
export default function ExportSheet({
  opened,
  onClose,
  month,
  currentVersion,
  currentUpdatedAt,
  scope,
  department,
}: ExportSheetProps) {
  const { t } = useLanguage();
  const [preview, setPreview] = useState<SchedulingExportPreview | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [actionError, setActionError] = useState('');
  const [copied, setCopied] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [tab, setTab] = useState<string | null>('preview');
  const [textPreview, setTextPreview] = useState<string | null>(null);
  const [textLoading, setTextLoading] = useState(false);
  const [textError, setTextError] = useState(false);
  const [pdfFormat, setPdfFormat] = useState<SchedulingExportFormat>('cards');
  const imageRef = useRef<MonthlyScaleImageHandle>(null);
  const [imageCanDownload, setImageCanDownload] = useState(false);

  useEffect(() => {
    if (!opened) return undefined;
    let active = true;
    setLoading(true);
    setLoadError(false);
    setPreview(null);
    setActionError('');
    setCopied(false);
    setTextPreview(null);
    setTextError(false);
    setPdfFormat('cards');
    schedulingApi
      .exportPreview({ month, scope, department })
      .then((data) => {
        if (active) setPreview(data);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [opened, month, scope, department, reloadKey]);

  const stale = Boolean(
    preview
    && (
      (currentVersion !== undefined && preview.version < currentVersion)
      || (
        currentUpdatedAt
        && preview.updated_at
        && preview.updated_at < currentUpdatedAt
      )
    ),
  );

  const downloadPdf = async () => {
    setActionError('');
    setCopied(false);
    try {
      const blob = await schedulingApi.exportPdf({
        month,
        scope,
        department,
        format: pdfFormat,
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `escala-${month}-${pdfFormat}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setActionError(t.scheduling.exportDownloadError);
    }
  };

  const copyText = async () => {
    setActionError('');
    setCopied(false);
    try {
      const response = await schedulingApi.exportText({
        month,
        scope,
        department,
      });
      setTextPreview(response.text);
      await navigator.clipboard.writeText(response.text);
      setCopied(true);
    } catch {
      setActionError(t.scheduling.exportCopyError);
    }
  };

  const loadTextPreview = async () => {
    if (textPreview !== null || textLoading) return;
    setTextLoading(true);
    setTextError(false);
    try {
      const response = await schedulingApi.exportText({
        month,
        scope,
        department,
      });
      setTextPreview(response.text);
    } catch {
      setTextError(true);
    } finally {
      setTextLoading(false);
    }
  };

  const handleTabChange = (value: string | null) => {
    setTab(value);
    if (value === 'text') {
      void loadTextPreview();
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t.scheduling.exportTitle}
      size={960}
      centered
      classNames={{ content: 'scheduling-surface' }}
      transitionProps={{ duration: 0 }}
      closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
    >
      {loading ? (
        <Stack align="center" py="xl" gap="sm" role="status">
          <Loader size="lg" />
          <Text size="sm" c="dimmed">
            {t.scheduling.exportLoading}
          </Text>
        </Stack>
      ) : null}

      {!loading && loadError ? (
        <Alert color="red" title={t.scheduling.exportError}>
          <Button
            variant="light"
            onClick={() => setReloadKey((value) => value + 1)}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.retry}
          </Button>
        </Alert>
      ) : null}

      {!loading && preview ? (
        <Stack gap="md">
          <Text
            size="sm"
            fw={600}
            data-testid="export-meta"
            style={{ lineHeight: 1.4 }}
          >
            {(preview.scope.type === 'church'
              ? t.scheduling.exportSheetMetaChurch
              : t.scheduling.exportSheetMeta
            )
              .replace(
                '{department}',
                preview.scope.department_name ?? '',
              )
              .replace(
                '{month}',
                formatMonthLabel(preview.month, t.scheduling.monthNames),
              )
              .replace('{version}', String(preview.version))
              .replace(
                '{updatedAt}',
                formatUpdatedAt(preview.updated_at),
              )}
          </Text>

          {stale ? (
            <Alert color="yellow">{t.scheduling.exportStale}</Alert>
          ) : null}

          <Tabs value={tab} onChange={handleTabChange} keepMounted={false}>
            <Tabs.List>
              <Tabs.Tab value="preview">
                {t.scheduling.exportTabPreview}
              </Tabs.Tab>
              <Tabs.Tab value="image">
                {t.scheduling.exportTabImage}
              </Tabs.Tab>
              <Tabs.Tab value="text">
                {t.scheduling.exportTabText}
              </Tabs.Tab>
            </Tabs.List>
            <Tabs.Panel value="preview" pt="md">
              <Box
                style={{
                  border:
                    '1px solid var(--mantine-color-default-border)',
                  borderRadius: 'var(--mantine-radius-md)',
                  maxHeight: '70vh',
                  overflowY: 'auto',
                }}
              >
                <ExportPaper preview={preview} />
              </Box>
            </Tabs.Panel>
            <Tabs.Panel value="image" pt="md">
              <MonthlyScaleImage
                ref={imageRef}
                preview={preview}
                inDock
                onDownloadAvailabilityChange={setImageCanDownload}
              />
            </Tabs.Panel>
            <Tabs.Panel value="text" pt="md">
              {textLoading ? (
                <Stack align="center" py="lg" gap="sm" role="status">
                  <Loader size="md" />
                  <Text size="sm" c="dimmed">
                    {t.scheduling.exportLoading}
                  </Text>
                </Stack>
              ) : textError ? (
                <Alert color="red">{t.scheduling.exportTextError}</Alert>
              ) : (
                <Box
                  data-testid="whatsapp-text-preview"
                  style={{
                    border:
                      '1px solid var(--mantine-color-default-border)',
                    borderRadius: 'var(--mantine-radius-md)',
                    padding: 12,
                    maxHeight: 360,
                    overflowY: 'auto',
                    whiteSpace: 'pre-wrap',
                    backgroundColor: 'var(--mantine-color-body)',
                  }}
                >
                  <Text size="sm">{textPreview ?? ''}</Text>
                </Box>
              )}
            </Tabs.Panel>
          </Tabs>

          {actionError ? (
            <Alert color="red">{actionError}</Alert>
          ) : null}
          {copied ? (
            <Text size="sm" c="teal" role="status">
              {t.scheduling.exportCopied}
            </Text>
          ) : null}

          <Box
            data-testid="export-actions"
            className="sched-export-dock"
            style={{
              position: 'sticky',
              bottom: 0,
              zIndex: 1,
              backgroundColor: 'var(--surface-2)',
            }}
          >
            <Box className="sched-export-dock-format" data-testid="export-format">
              <div className="sched-export-dock-heading">
                <span className="sched-export-dock-icon" aria-hidden="true">
                  <IconFileTypePdf size={16} />
                </span>
                <span className="sched-export-dock-heading-text">
                  <Text size="sm" fw={700}>
                    {t.scheduling.exportPdfFormat}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {t.scheduling.exportPdfFormatHint}
                  </Text>
                </span>
              </div>
              <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
                {([
                  {
                    value: 'cards' as const,
                    label: t.scheduling.exportPdfCardsLabel,
                    hint: t.scheduling.exportPdfCardsHint,
                    Icon: IconLayoutGrid,
                  },
                  {
                    value: 'matrix' as const,
                    label: t.scheduling.exportPdfMatrixLabel,
                    hint: t.scheduling.exportPdfMatrixHint,
                    Icon: IconTable,
                  },
                ]).map((option) => {
                  const selected = pdfFormat === option.value;
                  const Icon = option.Icon;
                  return (
                    <UnstyledButton
                      key={option.value}
                      onClick={() => setPdfFormat(option.value)}
                      aria-pressed={selected}
                      className={`sched-export-format-option${
                        selected
                          ? ' sched-export-format-option--selected'
                          : ''
                      }`}
                    >
                      <span
                        className="sched-export-format-option-icon"
                        aria-hidden="true"
                      >
                        <Icon size={18} />
                      </span>
                      <span className="sched-export-format-option-copy">
                        <span className="sched-export-format-option-title">
                          {option.label}
                        </span>
                        <span className="sched-export-format-option-hint">
                          {option.hint}
                        </span>
                      </span>
                      <span
                        className={`sched-export-radio${
                          selected ? ' sched-export-radio--selected' : ''
                        }`}
                        aria-hidden="true"
                      >
                        {selected ? (
                          <span className="sched-export-radio-dot" />
                        ) : null}
                      </span>
                    </UnstyledButton>
                  );
                })}
              </SimpleGrid>
              {pdfFormat === 'matrix' ? (
                <Text size="xs" c="dimmed" mt={6}>
                  {t.scheduling.exportMatrixPreviewNote}
                </Text>
              ) : null}
            </Box>

            <div className="sched-export-dock-bar">
              <Anchor
                href={preview.official_url}
                target="_blank"
                rel="noreferrer"
                className="sched-export-dock-link"
              >
                <IconLink
                  size={16}
                  aria-hidden="true"
                  style={{ marginRight: 4 }}
                />
                {t.scheduling.exportOfficialLink}
              </Anchor>
              <Group gap="xs" wrap="wrap">
                <Button
                  variant="default"
                  leftSection={<IconCopy size={18} aria-hidden="true" />}
                  onClick={copyText}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.exportText}
                </Button>
                {tab === 'image' ? (
                  <Button
                    variant="default"
                    leftSection={<IconDownload size={18} aria-hidden="true" />}
                    onClick={() => {
                      void imageRef.current?.download();
                    }}
                    disabled={!imageCanDownload}
                    style={{ minHeight: 48 }}
                  >
                    {t.scheduling.imageDownload}
                  </Button>
                ) : null}
                <Button
                  leftSection={<IconDownload size={18} aria-hidden="true" />}
                  onClick={downloadPdf}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.exportPdf}
                </Button>
              </Group>
            </div>
          </Box>
        </Stack>
      ) : null}
    </Modal>
  );
}
