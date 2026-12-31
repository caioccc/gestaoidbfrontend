import React, { useEffect, useState } from 'react';
import {
  Modal,
  Radio,
  Stack,
} from '@mantine/core';
import {
  IconCircleCheck,
  IconInfoCircle,
} from '@tabler/icons-react';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingPendingAcknowledgment,
  SchedulingPendingAcknowledgmentResponse,
} from '../../types/scheduling';
import { formatSchedulingTimestamp } from '../../utils/schedulingFormat';

type ReasonCategory = '' | 'NO_SUBSTITUTE' | 'TEAM_REORGANIZED';

interface PendingAcknowledgmentDialogProps {
  opened: boolean;
  activityId: number;
  onClose: () => void;
  onUpdated: (response: SchedulingPendingAcknowledgmentResponse) => void;
}

/**
 * Confirmação humana da ciência “seguir com as pendências” (US8).
 *
 * Explica, antes de confirmar, que a ciência não resolve a vaga nem a
 * confirmação pendente e que o estado real continua visível.
 */
export function PendingAcknowledgmentDialog({
  opened,
  activityId,
  onClose,
  onUpdated,
}: PendingAcknowledgmentDialogProps) {
  const { t } = useLanguage();
  const [category, setCategory] = useState<ReasonCategory>('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (opened) {
      setCategory('');
      setError('');
      setSubmitting(false);
    }
  }, [opened]);

  const close = () => {
    if (submitting) return;
    setError('');
    onClose();
  };

  const submit = () => {
    if (submitting) return;
    setSubmitting(true);
    setError('');
    schedulingApi
      .acknowledgePending(
        activityId,
        category ? { reason_category: category } : {},
      )
      .then((response) => onUpdated(response))
      .catch((ackError) => {
        setError(
          toSchedulingApiError(ackError).detail
          || t.scheduling.pendingAckError,
        );
      })
      .finally(() => setSubmitting(false));
  };

  return (
    <Modal
      opened={opened}
      onClose={close}
      title={(
        <span className="sched-modal-title-text">
          {t.scheduling.pendingAckModalTitle}
        </span>
      )}
      size="md"
      centered
      classNames={{
        content: 'scheduling-surface sched-modal-content',
        header: 'sched-modal-header',
        title: 'sched-modal-title',
        body: 'sched-modal-body',
        close: 'sched-modal-close',
      }}
      closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
    >
      <div className="sched-modal-stack">
        <p className="sched-modal-text">
          {t.scheduling.pendingAckModalDescription}
        </p>
        <Radio.Group
          label={t.scheduling.pendingAckReasonLabel}
          value={category}
          onChange={(value) => setCategory(value as ReasonCategory)}
        >
          <Stack gap="xs" mt="xs">
            <Radio
              value="NO_SUBSTITUTE"
              label={t.scheduling.pendingAckReasonNoSubstitute}
            />
            <Radio
              value="TEAM_REORGANIZED"
              label={t.scheduling.pendingAckReasonTeamReorganized}
            />
          </Stack>
        </Radio.Group>
        {error ? (
          <div className="sched-modal-error" role="alert">
            {error}
          </div>
        ) : null}
        <div className="sched-modal-foot">
          <button
            type="button"
            className="sched-btn sched-btn--secondary"
            onClick={close}
            disabled={submitting}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.cancelAction}
          </button>
          <button
            type="button"
            className="sched-btn sched-btn--primary"
            onClick={submit}
            disabled={submitting}
            style={{ minHeight: 48 }}
          >
            {submitting
              ? t.scheduling.savingScale
              : t.scheduling.pendingAckSubmit}
          </button>
        </div>
      </div>
    </Modal>
  );
}

interface PendingAcknowledgmentPanelProps {
  activityId: number;
  pending?: SchedulingPendingAcknowledgment | null;
  canAcknowledge?: boolean;
  onUpdated?: (response: SchedulingPendingAcknowledgmentResponse) => void;
}

/**
 * Estado da ciência no cartão da agenda: uma linha compacta no corpo do
 * cartão, com desfazer quando permitido e a oferta quando há pendência real.
 */
export default function PendingAcknowledgmentPanel({
  activityId,
  pending,
  canAcknowledge = false,
  onUpdated,
}: PendingAcknowledgmentPanelProps) {
  const { t, locale } = useLanguage();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [undoError, setUndoError] = useState('');
  const [feedback, setFeedback] = useState<'saved' | 'undone' | null>(null);

  const active = Boolean(pending?.active);
  if (!active && !canAcknowledge) {
    return null;
  }

  const responsible = pending?.acknowledged_by_name?.trim()
    || t.scheduling.absenceReceiptUnknownUser;
  const timestamp = formatSchedulingTimestamp(
    pending?.acknowledged_at,
    locale,
  );
  const categoryLabel = pending?.reason_category === 'NO_SUBSTITUTE'
    ? t.scheduling.pendingAckReasonNoSubstitute
    : pending?.reason_category === 'TEAM_REORGANIZED'
      ? t.scheduling.pendingAckReasonTeamReorganized
      : '';
  const showInvalidatedNote = Boolean(
    !active
    && canAcknowledge
    && pending?.invalidated_at
    && !pending?.undone_at,
  );
  const feedbackText = feedback === 'saved'
    ? t.scheduling.pendingAckSaved
    : feedback === 'undone'
      ? t.scheduling.pendingAckUndone
      : '';

  const undoAcknowledgment = () => {
    if (undoing) return;
    setUndoing(true);
    setUndoError('');
    setFeedback(null);
    schedulingApi
      .undoPendingAcknowledgment(activityId)
      .then((response) => {
        setFeedback('undone');
        onUpdated?.(response);
      })
      .catch((undoRequestError) => {
        setUndoError(
          toSchedulingApiError(undoRequestError).detail
          || t.scheduling.pendingAckUndoError,
        );
      })
      .finally(() => setUndoing(false));
  };

  return (
    <div className="sched-pending-ack" data-testid="pending-acknowledgment">
      {active ? (
        <div className="sched-pending-ack-row">
          <span className="sched-pending-ack-title">
            <IconCircleCheck size={15} aria-hidden="true" />
            <span>{t.scheduling.pendingAckStateLabel}</span>
          </span>
          <span className="sched-pending-ack-meta">
            {`${t.scheduling.recordedByLabel}: ${responsible}`
              + ` · ${timestamp}`
              + (categoryLabel ? ` · ${categoryLabel}` : '')}
          </span>
          {canAcknowledge ? (
            <div className="sched-row-actions">
              <button
                type="button"
                className="sched-btn sched-btn--ghost sched-btn--sm"
                onClick={undoAcknowledgment}
                disabled={undoing}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.pendingAckUndoAction}
              </button>
            </div>
          ) : null}
        </div>
      ) : (
        <>
          {showInvalidatedNote ? (
            <p className="sched-pending-ack-meta">
              <IconInfoCircle size={14} aria-hidden="true" />
              <span>{t.scheduling.pendingAckInvalidatedNote}</span>
            </p>
          ) : null}
          <div className="sched-pending-ack-row">
            <button
              type="button"
              className="sched-btn sched-btn--secondary sched-btn--sm"
              onClick={() => {
                setFeedback(null);
                setDialogOpen(true);
              }}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.pendingAckAction}
            </button>
          </div>
        </>
      )}
      {feedbackText ? (
        <p
          className="sched-pending-ack-meta"
          role="status"
          aria-live="polite"
        >
          {feedbackText}
        </p>
      ) : null}
      {undoError ? (
        <p className="sched-pending-ack-error" role="alert">
          {undoError}
        </p>
      ) : null}
      <PendingAcknowledgmentDialog
        opened={dialogOpen}
        activityId={activityId}
        onClose={() => setDialogOpen(false)}
        onUpdated={(response) => {
          setDialogOpen(false);
          setFeedback('saved');
          onUpdated?.(response);
        }}
      />
    </div>
  );
}
