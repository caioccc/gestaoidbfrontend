import React, { useEffect, useState } from 'react';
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
  IconLink,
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
import MonthlyScaleImage from './MonthlyScaleImage';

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
              <MonthlyScaleImage preview={preview} />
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

          <Box data-testid="export-format">
            <Text size="sm" fw={600} mb={6}>
              {t.scheduling.exportPdfFormat}
            </Text>
            <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
              {([
                {
                  value: 'cards' as const,
                  label: t.scheduling.exportPdfCardsLabel,
                  hint: t.scheduling.exportPdfCardsHint,
                },
                {
                  value: 'matrix' as const,
                  label: t.scheduling.exportPdfMatrixLabel,
                  hint: t.scheduling.exportPdfMatrixHint,
                },
              ]).map((option) => {
                const selected = pdfFormat === option.value;
                return (
                  <UnstyledButton
                    key={option.value}
                    onClick={() => setPdfFormat(option.value)}
                    aria-pressed={selected}
                    style={{
                      border: `2px solid ${
                        selected
                          ? 'var(--primary)'
                          : 'var(--line-strong)'
                      }`,
                      background: selected
                        ? 'var(--primary-soft)'
                        : 'var(--surface)',
                      borderRadius: 'var(--mantine-radius-md)',
                      padding: 12,
                      textAlign: 'left',
                      width: '100%',
                      minHeight: 82,
                    }}
                  >
                    <Group gap={8} wrap="nowrap" align="center">
                      <Box
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: '50%',
                          border: `2px solid ${
                            selected
                              ? 'var(--primary)'
                              : 'var(--muted)'
                          }`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {selected ? (
                          <Box
                            style={{
                              width: 6,
                              height: 6,
                              borderRadius: '50%',
                              background: 'var(--primary)',
                            }}
                          />
                        ) : null}
                      </Box>
                      <Text fw={700} size="sm">
                        {option.label}
                      </Text>
                    </Group>
                    <Text size="xs" c="dimmed" mt={4}>
                      {option.hint}
                    </Text>
                  </UnstyledButton>
                );
              })}
            </SimpleGrid>
            {pdfFormat === 'matrix' ? (
              <Text size="xs" c="dimmed" mt={4}>
                {t.scheduling.exportMatrixPreviewNote}
              </Text>
            ) : null}
          </Box>

          <Group
            justify="space-between"
            align="center"
            wrap="wrap"
            data-testid="export-actions"
            style={{
              position: 'sticky',
              bottom: 0,
              zIndex: 1,
              backgroundColor: 'var(--mantine-color-body)',
              paddingTop: 8,
              paddingBottom: 4,
              borderTop: '1px solid var(--mantine-color-default-border)',
            }}
          >
            <Anchor
              href={preview.official_url}
              target="_blank"
              rel="noreferrer"
              style={{
                minHeight: 48,
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              <IconLink size={16} aria-hidden="true" style={{ marginRight: 4 }} />
              {t.scheduling.exportOfficialLink}
            </Anchor>
            <Group>
              <Button
                variant="default"
                leftSection={<IconCopy size={18} aria-hidden="true" />}
                onClick={copyText}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.exportText}
              </Button>
              <Button
                leftSection={<IconDownload size={18} aria-hidden="true" />}
                onClick={downloadPdf}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.exportPdf}
              </Button>
            </Group>
          </Group>
        </Stack>
      ) : null}
    </Modal>
  );
}
