import React, { useEffect, useState } from 'react';
import { Alert, Button, Loader, Modal, Stack, Text } from '@mantine/core';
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

  const title = targetName
    ? t.scheduling.reasonDialogNamed.replace('{name}', targetName)
    : t.scheduling.reasonDialogTitle;
  const hasText = Boolean(
    state === 'ready' && reason?.has_reason
    && (reason.reason_text ?? '').trim(),
  );

  return (
    <Modal
      opened={opened && noticeId !== null}
      onClose={onClose}
      title={title}
      size="md"
      classNames={{ content: 'scheduling-surface' }}
      withCloseButton={false}
    >
      <Stack gap="md">
        {state === 'loading' ? (
          <Stack align="center" gap="sm" py="md" role="status">
            <Loader size="md" aria-hidden="true" />
            <Text size="sm" c="dimmed">
              {t.scheduling.reasonLoading}
            </Text>
          </Stack>
        ) : null}

        {state === 'forbidden' ? (
          <Alert
            color="yellow"
            role="alert"
            icon={<IconLock size={18} aria-hidden="true" />}
          >
            {t.scheduling.reasonForbidden}
          </Alert>
        ) : null}

        {state === 'error' ? (
          <Stack gap="sm">
            <Alert color="red" role="alert">
              {t.scheduling.reasonError}
            </Alert>
            <Button
              variant="light"
              leftSection={<IconRefresh size={16} aria-hidden="true" />}
              onClick={() => setReloadKey((value) => value + 1)}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.reasonRetry}
            </Button>
          </Stack>
        ) : null}

        {state === 'ready' ? (
          hasText ? (
            <div
              className="sched-card"
              style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}
              aria-label={t.scheduling.reasonDialogTitle}
            >
              <Text size="sm">{reason?.reason_text}</Text>
            </div>
          ) : (
            <Text size="sm" c="dimmed">
              {t.scheduling.reasonEmpty}
            </Text>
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
      </Stack>
    </Modal>
  );
}
