import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Group,
  Modal,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
} from '@mantine/core';
import { IconCheck, IconUserX } from '@tabler/icons-react';
import { toSchedulingApiError } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingAbsencePayload,
  SchedulingAbsenceResponse,
} from '../../types/scheduling';
import { formatSchedulingTimestamp } from '../../utils/schedulingFormat';

export interface AbsenceNoticeTarget {
  kind: 'participation' | 'group' | 'department';
  id: number;
  name: string;
}

interface AbsenceNoticeSheetProps {
  opened: boolean;
  target: AbsenceNoticeTarget | null;
  onClose: () => void;
  onSubmit: (
    target: AbsenceNoticeTarget,
    payload: SchedulingAbsencePayload,
  ) => Promise<SchedulingAbsenceResponse>;
  onRecorded?: (response: SchedulingAbsenceResponse) => void;
}

/**
 * Registro de ausência pela liderança, para pessoa ou grupo-unidade.
 *
 * O motivo é opcional, nunca há lista de colegas ou substitutos e, após o
 * registro, o comprovante mostra data/hora (fuso da igreja) e responsável.
 */
export default function AbsenceNoticeSheet({
  opened,
  target,
  onClose,
  onSubmit,
  onRecorded,
}: AbsenceNoticeSheetProps) {
  const { t, locale } = useLanguage();
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<SchedulingAbsenceResponse | null>(
    null,
  );
  const reasonInputRef = useRef<HTMLInputElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (opened) {
      setReason('');
      setError('');
      setReceipt(null);
      setSubmitting(false);
    }
  }, [opened, target?.kind, target?.id]);

  useEffect(() => {
    if (!opened || !target || !receipt) return undefined;
    const timer = window.setTimeout(() => {
      closeButtonRef.current?.focus();
    }, 30);
    return () => window.clearTimeout(timer);
  }, [opened, target, receipt]);

  const handleSubmit = () => {
    if (!target || submitting) return;
    setSubmitting(true);
    setError('');
    const trimmed = reason.trim();
    const payload: SchedulingAbsencePayload = trimmed ? { reason: trimmed } : {};
    onSubmit(target, payload)
      .then((response) => {
        setReceipt(response);
        onRecorded?.(response);
      })
      .catch((submitError) => {
        setError(
          toSchedulingApiError(submitError).detail
            || t.scheduling.absenceError,
        );
      })
      .finally(() => setSubmitting(false));
  };

  const title = target
    ? t.scheduling.absenceModalTitleNamed.replace('{name}', target.name)
    : t.scheduling.absenceModalTitle;
  const responsible = receipt
    ? (receipt.requested_by_name || receipt.owner_name
      || t.scheduling.absenceReceiptUnknownUser)
    : '';

  return (
    <Modal
      opened={opened && target !== null}
      onClose={onClose}
      title={title}
      size="md"
      classNames={{ content: 'scheduling-surface' }}
      closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
    >
      {receipt ? (
        <Stack gap="md">
          <Group gap="xs" align="center">
            <ThemeIcon color="teal" variant="light" size={36} radius="xl">
              <IconCheck size={20} aria-hidden="true" />
            </ThemeIcon>
            <Text component="h3" size="md" fw={700} style={{ margin: 0 }}>
              {t.scheduling.absenceReceiptTitle}
            </Text>
          </Group>
          {target ? (
            <Text size="sm" fw={600}>
              {target.name}
            </Text>
          ) : null}
          <Stack gap={6}>
            <Group gap={4} wrap="wrap">
              <Text size="sm" fw={600}>
                {t.scheduling.absenceReceiptWhenLabel}:
              </Text>
              <Text size="sm">
                {formatSchedulingTimestamp(receipt.created_at, locale)}
              </Text>
            </Group>
            <Group gap={4} wrap="wrap">
              <Text size="sm" fw={600}>
                {t.scheduling.absenceReceiptByLabel}:
              </Text>
              <Text size="sm">{responsible}</Text>
            </Group>
          </Stack>
          <Text size="sm" c="dimmed">
            {t.scheduling.absenceReceiptNextStep}
          </Text>
          <Group justify="flex-end">
            <Button
              ref={closeButtonRef}
              onClick={onClose}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.absenceReceiptClose}
            </Button>
          </Group>
        </Stack>
      ) : (
        <Stack gap="md">
          <Group gap="xs" align="flex-start">
            <ThemeIcon
              color="orange"
              variant="light"
              size={36}
              radius="xl"
              aria-hidden="true"
            >
              <IconUserX size={18} />
            </ThemeIcon>
            <Text size="sm" c="dimmed">
              {t.scheduling.absenceModalDescription}
            </Text>
          </Group>
          {target ? (
            <Text size="sm" fw={600}>
              {target.name}
            </Text>
          ) : null}
          <TextInput
            ref={reasonInputRef}
            data-autofocus
            label={t.scheduling.absenceReasonLabel}
            placeholder={t.scheduling.absenceReasonPlaceholder}
            value={reason}
            onChange={(event) => setReason(event.currentTarget.value)}
            size="md"
            styles={{ input: { minHeight: 48 } }}
          />
          {error ? (
            <Alert color="red" role="alert">
              {error}
            </Alert>
          ) : null}
          <Group justify="flex-end" gap="sm">
            <Button
              variant="default"
              onClick={onClose}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.cancelAction}
            </Button>
            <Button
              onClick={handleSubmit}
              loading={submitting}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.absenceSubmit}
            </Button>
          </Group>
        </Stack>
      )}
    </Modal>
  );
}
