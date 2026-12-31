import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Box, Button, SimpleGrid, Stack, Text } from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';
import { toPng } from 'html-to-image';
import { useLanguage } from '../../i18n';
import type { SchedulingExportPreview } from '../../types/scheduling';
import ExportPaper from './ExportPaper';
import StatusBadge from './StatusBadge';
import { resolveActivityStatus } from './statusVisuals';

interface MonthlyScaleImageProps {
  preview: SchedulingExportPreview;
  /** Oculta o botão local quando a folha de exportação já oferece a ação. */
  inDock?: boolean;
  /** Informa se há atividade selecionada para habilitar a ação no rodapé. */
  onDownloadAvailabilityChange?: (canDownload: boolean) => void;
}

export interface MonthlyScaleImageHandle {
  download: () => Promise<void>;
}

/**
 * Imagem vertical para WhatsApp. Usa a mesma fotografia e a mesma gramática
 * visual da prévia, com logo/monograma, versículo, versão, atualização e QR.
 * O usuário escolhe quais atividades entram na imagem (uma por padrão), para
 * o arquivo não ficar enorme em meses cheios. Nenhum telefone pessoal entra
 * na imagem.
 */
const MonthlyScaleImage = forwardRef<
  MonthlyScaleImageHandle,
  MonthlyScaleImageProps
>(function MonthlyScaleImage({
  preview,
  inDock = false,
  onDownloadAvailabilityChange,
}, ref) {
  const { t } = useLanguage();
  const cardRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState('');
  const [selectedIds, setSelectedIds] = useState<Set<number>>(
    () => new Set(
      preview.activities.length > 0 ? [preview.activities[0].id] : [],
    ),
  );

  useEffect(() => {
    setSelectedIds(new Set(
      preview.activities.length > 0 ? [preview.activities[0].id] : [],
    ));
    setError('');
  }, [preview]);

  const selectedActivities = useMemo(
    () => preview.activities.filter((activity) => (
      selectedIds.has(activity.id)
    )),
    [preview.activities, selectedIds],
  );
  const selectedPreview = useMemo<SchedulingExportPreview>(
    () => ({ ...preview, activities: selectedActivities }),
    [preview, selectedActivities],
  );

  const toggleActivity = (activityId: number) => {
    setSelectedIds((previous) => {
      const next = new Set(previous);
      if (next.has(activityId)) next.delete(activityId);
      else next.add(activityId);
      return next;
    });
    setError('');
  };

  const selectAll = () => {
    setSelectedIds(new Set(preview.activities.map((activity) => activity.id)));
    setError('');
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    setError('');
  };

  const download = async () => {
    if (!cardRef.current || selectedActivities.length === 0) return;
    try {
      const dataUrl = await toPng(cardRef.current, {
        pixelRatio: 2,
        cacheBust: true,
        backgroundColor: '#ffffff',
      });
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `escala-${preview.month}.png`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setError('');
    } catch {
      setError(t.scheduling.imageError);
    }
  };

  useImperativeHandle(ref, () => ({ download }));

  useEffect(() => {
    onDownloadAvailabilityChange?.(selectedActivities.length > 0);
  }, [onDownloadAvailabilityChange, selectedActivities.length]);

  return (
    <Stack gap="sm">
      <Box>
        <Text fw={600}>{t.scheduling.imageTitle}</Text>
        <Text size="xs" c="dimmed">
          {t.scheduling.imageDescription}
        </Text>
      </Box>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="lg">
        <Stack gap="xs">
          <Box>
            <Text fw={600} size="sm">
              {t.scheduling.imageSelectLabel}
            </Text>
            <Text size="xs" c="dimmed">
              {t.scheduling.imageSelectHint}
            </Text>
          </Box>
          <div className="sched-image-picker">
            <div className="sched-image-picker-actions">
              <button
                type="button"
                className="sched-picker-link"
                onClick={selectAll}
                style={{ minHeight: 48 }}
                disabled={preview.activities.length === 0}
              >
                {t.scheduling.imageSelectAll}
              </button>
              <button
                type="button"
                className="sched-picker-link"
                onClick={clearSelection}
                style={{ minHeight: 48 }}
                disabled={selectedIds.size === 0}
              >
                {t.scheduling.imageClearSelection}
              </button>
            </div>
            <div
              className="sched-image-activity-list"
              role="group"
              aria-label={t.scheduling.imageSelectLabel}
            >
              {preview.activities.length === 0 ? (
                <Text size="sm" c="dimmed">
                  {t.scheduling.calendarEmptyTitle}
                </Text>
              ) : preview.activities.map((activity) => (
                <label
                  key={activity.id}
                  className="sched-image-activity-option"
                >
                  <input
                    type="checkbox"
                    checked={selectedIds.has(activity.id)}
                    onChange={() => toggleActivity(activity.id)}
                    aria-label={activity.title}
                  />
                  <span className="sched-image-activity-text">
                    <span className="sched-image-activity-date">
                      {activity.date_label}
                      {activity.time_label
                        ? ` · ${activity.time_label}`
                        : ''}
                    </span>
                    <span className="sched-image-activity-title">
                      {activity.title}
                    </span>
                  </span>
                  <StatusBadge
                    status={resolveActivityStatus(activity)}
                    size="sm"
                  />
                </label>
              ))}
            </div>
          </div>
        </Stack>

        <Stack gap="sm" align="flex-start">
          {error ? (
            <Text size="sm" c="red" role="alert">
              {error}
            </Text>
          ) : null}
          {selectedActivities.length === 0 ? (
            <Box
              className="sched-image-empty"
              role="status"
            >
              <Text size="sm" c="dimmed">
                {t.scheduling.imageNoSelection}
              </Text>
            </Box>
          ) : (
            <Box
              ref={cardRef}
              data-testid="monthly-scale-image"
              style={{
                width: '100%',
                maxWidth: 380,
                backgroundColor: '#ffffff',
                border: '1px solid #d1d5db',
                borderRadius: 12,
                overflow: 'hidden',
              }}
            >
              <ExportPaper preview={selectedPreview} compact />
            </Box>
          )}

          {!inDock ? (
            <Button
              leftSection={<IconDownload size={18} aria-hidden="true" />}
              onClick={download}
              disabled={selectedActivities.length === 0}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.imageDownload}
            </Button>
          ) : null}
        </Stack>
      </SimpleGrid>
    </Stack>
  );
});

export default MonthlyScaleImage;
