import React, { useEffect, useRef, useState } from 'react';
import { Alert, Button, Loader, Modal, Stack, Text } from '@mantine/core';
import { IconCalendarEvent } from '@tabler/icons-react';
import { schedulingApi } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type { SchedulingUseScaleCandidate } from '../../types/scheduling';
import { formatActivityDate } from '../../utils/schedulingFormat';

interface UseScaleModalProps {
  opened: boolean;
  activityId: number;
  onClose: () => void;
  onChoose: (destinationId: number) => void;
}

/**
 * Lista de atividades futuras gerenciáveis para reusar esta escala (Card 3.1).
 * É só navegação para o fluxo único de cópia: ao escolher o destino, a página
 * dele abre o mesmo sheet de prévia já com esta atividade como origem.
 */
export default function UseScaleModal({
  opened,
  activityId,
  onClose,
  onChoose,
}: UseScaleModalProps) {
  const { t } = useLanguage();
  const titleRef = useRef<HTMLSpanElement | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [candidates, setCandidates] = useState<SchedulingUseScaleCandidate[]>(
    [],
  );

  useEffect(() => {
    if (!opened || !activityId) return undefined;
    let active = true;
    setLoading(true);
    setError(false);
    schedulingApi
      .useScaleCandidates(activityId)
      .then((data) => {
        if (!active) return;
        setCandidates(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (!active) return;
        setCandidates([]);
        setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [opened, activityId]);

  useEffect(() => {
    if (!opened || loading) return undefined;
    const timer = window.setTimeout(() => titleRef.current?.focus(), 0);
    return () => window.clearTimeout(timer);
  }, [opened, loading]);

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size="md"
      centered
      title={(
        <span
          ref={titleRef}
          tabIndex={-1}
          className="sched-modal-title-text"
        >
          {t.scheduling.useThisScaleAction}
        </span>
      )}
      closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
      classNames={{
        content: 'scheduling-surface sched-modal-content',
        header: 'sched-modal-header',
        title: 'sched-modal-title',
        body: 'sched-modal-body',
        close: 'sched-modal-close',
      }}
    >
      <Stack gap="md">
        {loading ? (
          <div role="status" className="sched-modal-row">
            <Loader size="sm" />
            <Text size="sm">{t.scheduling.loading}</Text>
          </div>
        ) : error ? (
          <Alert color="red" role="alert">
            {t.scheduling.useThisScaleLoadError}
          </Alert>
        ) : candidates.length === 0 ? (
          <Text size="sm" role="status">{t.scheduling.useThisScaleEmpty}</Text>
        ) : (
          <Stack gap="xs" aria-label={t.scheduling.useThisScaleListLabel}>
            <Text size="sm" fw={600}>
              {t.scheduling.useThisScaleListLabel}
            </Text>
            {candidates.map((candidate) => (
              <button
                key={candidate.id}
                type="button"
                className="sched-add-to-service-dept"
                onClick={() => onChoose(candidate.id)}
                style={{ minHeight: 48 }}
              >
                <span className="sched-modal-row">
                  <IconCalendarEvent size={15} aria-hidden="true" />
                  <span>
                    {formatActivityDate(
                      candidate.date,
                      candidate.start_time,
                      t.scheduling.weekdayShort,
                    )}
                    {' · '}
                    {candidate.title}
                  </span>
                </span>
              </button>
            ))}
          </Stack>
        )}
        <div className="sched-modal-foot">
          <Button
            variant="default"
            onClick={onClose}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.cancelAction}
          </Button>
        </div>
      </Stack>
    </Modal>
  );
}
