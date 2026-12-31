import { useEffect, useState } from 'react';
import {
  Button,
  Group,
  Modal,
  Radio,
  Stack,
  Text,
} from '@mantine/core';
import { IconFileTypePdf } from '@tabler/icons-react';
import { cfoApi } from '../../api/cfo';
import { useFeedback } from '../../hooks/useFeedback';
import { useIsCompactList } from '../../hooks/useListBreakpoint';
import { useLanguage } from '../../i18n';
import { useCFOTranslation } from '../../i18n/cfo';

export type CFOBatchReportMode = 'academic' | 'disciplines';
type SourceOption = 'selected' | 'filtered';

export interface CFOStudentBatchReportModalProps {
  opened: boolean;
  onClose: () => void;
  selectedIds: number[];
  totalFiltered: number;
  filterSummary: string;
  filterParams: Record<string, unknown>;
}

const normalizeBlobError = async (err: unknown): Promise<unknown> => {
  const response = (err as { response?: { data?: unknown } })?.response;
  if (response?.data instanceof Blob) {
    try {
      const parsed = JSON.parse(await response.data.text());
      return { ...(err as object), response: { ...response, data: parsed } };
    } catch {
      return err;
    }
  }
  return err;
};

export default function CFOStudentBatchReportModal({
  opened,
  onClose,
  selectedIds,
  totalFiltered,
  filterSummary,
  filterParams,
}: CFOStudentBatchReportModalProps) {
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);

  const selectedCount = selectedIds.length;
  const [source, setSource] = useState<SourceOption>('filtered');
  const [mode, setMode] = useState<CFOBatchReportMode>('academic');
  const [generating, setGenerating] = useState(false);

  useEffect(() => {
    if (opened) {
      setSource(selectedCount > 0 ? 'selected' : 'filtered');
      setMode('academic');
    }
  }, [opened, selectedCount]);

  const handleClose = () => {
    if (!generating) onClose();
  };

  const handleGenerate = async () => {
    if (source === 'selected' && selectedCount === 0) {
      fb.error(cfo.reportBatchSelectOne);
      return;
    }
    setGenerating(true);
    try {
      const params =
        source === 'selected'
          ? { mode, ids: selectedIds.join(',') }
          : { ...filterParams, mode };
      const blob = await cfoApi.matriculas.batchReportPdf(params);
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `relatorio-alunos-cfo-${new Date().toISOString().slice(0, 10)}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      fb.success(fb.t('downloaded'));
      onClose();
    } catch (err) {
      fb.fromError(await normalizeBlobError(err), cfo.reportBatchError);
    } finally {
      setGenerating(false);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={handleClose}
      title={cfo.reportBatchModalTitle}
      size="lg"
      centered
      fullScreen={isCompact}
      closeOnClickOutside={!generating}
      closeOnEscape={!generating}
    >
      <Stack gap="md">
        <Stack gap="xs">
          <Text size="sm" fw={600}>{cfo.reportBatchSourceLabel}</Text>
          <Radio.Group
            aria-label={cfo.reportBatchSourceLabel}
            value={source}
            onChange={(value) => setSource(value as SourceOption)}
          >
            <Stack gap="xs">
              <Radio.Card
                value="selected"
                p="sm"
                radius="md"
                disabled={selectedCount === 0}
                data-testid="batch-report-source-selected"
              >
                <Group wrap="nowrap" align="flex-start" gap="sm">
                  <Radio.Indicator mt={2} />
                  <Stack gap={4}>
                    <Text size="sm" fw={600}>
                      {cfo.reportBatchSourceSelected.replace('{count}', String(selectedCount))}
                    </Text>
                    <Text size="xs" c="dimmed">{cfo.reportBatchSourceSelectedDesc}</Text>
                  </Stack>
                </Group>
              </Radio.Card>

              <Radio.Card
                value="filtered"
                p="sm"
                radius="md"
                disabled={totalFiltered === 0}
                data-testid="batch-report-source-filtered"
              >
                <Group wrap="nowrap" align="flex-start" gap="sm">
                  <Radio.Indicator mt={2} />
                  <Stack gap={4}>
                    <Text size="sm" fw={600}>
                      {cfo.reportBatchSourceFiltered.replace('{count}', String(totalFiltered))}
                    </Text>
                    <Text size="xs" c="dimmed">
                      {cfo.reportBatchSourceFilteredDesc} {filterSummary}
                    </Text>
                  </Stack>
                </Group>
              </Radio.Card>
            </Stack>
          </Radio.Group>
        </Stack>

        <Stack gap="xs">
          <Text size="sm" fw={600}>{cfo.reportBatchModeLabel}</Text>
          <Radio.Group
            aria-label={cfo.reportBatchModeLabel}
            value={mode}
            onChange={(value) => setMode(value as CFOBatchReportMode)}
          >
            <Stack gap="xs">
              <Radio.Card value="academic" p="sm" radius="md" data-testid="batch-report-mode-academic">
                <Group wrap="nowrap" align="flex-start" gap="sm">
                  <Radio.Indicator mt={2} />
                  <Stack gap={4}>
                    <Text size="sm" fw={700}>{cfo.reportBatchModeAcademic}</Text>
                    <Text size="xs" c="dimmed">• {cfo.reportBatchModeAcademicItem1}</Text>
                    <Text size="xs" c="dimmed">• {cfo.reportBatchModeAcademicItem2}</Text>
                    <Text size="xs" c="dimmed">• {cfo.reportBatchModeAcademicItem3}</Text>
                  </Stack>
                </Group>
              </Radio.Card>

              <Radio.Card value="disciplines" p="sm" radius="md" data-testid="batch-report-mode-disciplines">
                <Group wrap="nowrap" align="flex-start" gap="sm">
                  <Radio.Indicator mt={2} />
                  <Stack gap={4}>
                    <Text size="sm" fw={700}>{cfo.reportBatchModeDisciplines}</Text>
                    <Text size="xs" c="dimmed">• {cfo.reportBatchModeDisciplinesItem1}</Text>
                    <Text size="xs" c="dimmed">• {cfo.reportBatchModeDisciplinesItem2}</Text>
                    <Text size="xs" c="dimmed">• {cfo.reportBatchModeDisciplinesItem3}</Text>
                  </Stack>
                </Group>
              </Radio.Card>
            </Stack>
          </Radio.Group>
        </Stack>

        <Stack gap={2}>
          <Text size="xs" c="dimmed">{cfo.reportBatchLayoutHint}</Text>
          <Text size="xs" c="dimmed">{cfo.reportBatchLimitHint}</Text>
        </Stack>

        <Group justify="flex-end" mt="sm">
          <Button variant="default" onClick={handleClose} disabled={generating}>{cfo.cancel}</Button>
          <Button
            leftSection={<IconFileTypePdf size={16} />}
            onClick={handleGenerate}
            loading={generating}
            disabled={source === 'selected' ? selectedCount === 0 : totalFiltered === 0}
            data-testid="batch-report-generate"
          >
            {cfo.reportBatchGenerate}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
