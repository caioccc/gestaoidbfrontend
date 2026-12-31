import React, { useEffect, useState } from 'react';
import { Loader, Modal } from '@mantine/core';
import { IconLock, IconRefresh } from '@tabler/icons-react';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type { SchedulingAbsenceNoticeReason } from '../../types/scheduling';

interface ReasonDialogProps {
  opened: boolean;
  noticeId: number | null;
  targetName?: string;
  onClose: () => void;
}

type LoadState = 'loading' | 'ready' | 'forbidden' | 'error';

/**
 * Mostra o motivo da ausência sob demanda. Quem decide a permissão é o
 * backend (403 vira mensagem calma, sem retry). O texto nunca é logado.
 */
export default function ReasonDialog({
  opened,
  noticeId,
  targetName,
  onClose,
}: ReasonDialogProps) {
  const { t } = useLanguage();
  const [state, setState] = useState<LoadState>('loading');
  const [reason, setReason] = useState<SchedulingAbsenceNoticeReason | null>(
    null,
  );
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!opened || noticeId === null) return undefined;
    let active = true;
    setState('loading');
    setReason(null);
    schedulingApi
      .getAbsenceNoticeReason(noticeId)
      .then((data) => {
        if (!active) return;
        setReason(data);
        setState('ready');
      })
      .catch((error) => {
        if (!active) return;
        setState(
          toSchedulingApiError(error).status === 403 ? 'forbidden' : 'error',
        );
      });
    return () => {
      active = false;
    };
  }, [opened, noticeId, reloadKey]);

  const hasText = Boolean(
    state === 'ready' && reason?.has_reason
    && (reason.reason_text ?? '').trim(),
  );

  return (
    <Modal
      opened={opened && noticeId !== null}
      onClose={onClose}
      title={(
        <span className="sched-modal-title">
          <span className="sched-modal-title-text">
            {t.scheduling.reasonDialogTitle}
          </span>
          {targetName ? (
            <span className="sched-modal-sub">{targetName}</span>
          ) : null}
        </span>
      )}
      size="md"
      centered
      withCloseButton={false}
      classNames={{
        content: 'scheduling-surface sched-modal-content',
        header: 'sched-modal-header',
        title: 'sched-modal-title',
        body: 'sched-modal-body',
      }}
    >
      <div className="sched-modal-stack">
        <p className="sched-modal-text">
          {t.scheduling.reasonDialogHint}
        </p>

        {state === 'loading' ? (
          <div className="sched-reason-state" role="status">
            <Loader size="sm" aria-hidden="true" />
            <span>{t.scheduling.reasonLoading}</span>
          </div>
        ) : null}

        {state === 'forbidden' ? (
          <div className="sched-modal-warning" role="alert">
            <span className="sched-modal-row">
              <IconLock size={16} aria-hidden="true" />
              <span>{t.scheduling.reasonForbidden}</span>
            </span>
          </div>
        ) : null}

        {state === 'error' ? (
          <>
            <div className="sched-modal-error" role="alert">
              {t.scheduling.reasonError}
            </div>
            <div>
              <button
                type="button"
                className="sched-btn sched-btn--secondary"
                onClick={() => setReloadKey((value) => value + 1)}
                style={{ minHeight: 48 }}
              >
                <IconRefresh size={16} aria-hidden="true" />
                {t.scheduling.reasonRetry}
              </button>
            </div>
          </>
        ) : null}

        {state === 'ready' ? (
          hasText ? (
            <div className="sched-reason-block">
              <span className="sched-reason-label">
                {t.scheduling.reasonFieldLabel}
              </span>
              <p className="sched-reason-text">{reason?.reason_text}</p>
            </div>
          ) : (
            <p className="sched-modal-text sched-reason-empty">
              {t.scheduling.reasonEmpty}
            </p>
          )
        ) : null}

        <div className="sched-modal-foot">
          <button
            type="button"
            className="sched-btn sched-btn--secondary"
            onClick={onClose}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.reasonClose}
          </button>
        </div>
      </div>
    </Modal>
  );
}
