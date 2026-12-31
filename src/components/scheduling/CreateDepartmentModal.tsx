import React, { useEffect, useState } from 'react';
import {
  Box,
  Group,
  Modal,
  Text,
  TextInput,
  UnstyledButton,
} from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type { SchedulingDepartment } from '../../types/scheduling';
import { COLOR_OPTIONS } from './DepartmentSettingsCard';

const MODAL_CLASS_NAMES = {
  content: 'scheduling-surface sched-modal-content',
  header: 'sched-modal-header',
  title: 'sched-modal-title',
  body: 'sched-modal-body',
  close: 'sched-modal-close',
};

interface CreateDepartmentModalProps {
  opened: boolean;
  onClose: () => void;
  onCreated: (department: SchedulingDepartment) => void;
}

/** Cadastro de departamento: nome e cor no design system. */
export default function CreateDepartmentModal({
  opened,
  onClose,
  onCreated,
}: CreateDepartmentModalProps) {
  const { t } = useLanguage();
  const [name, setName] = useState('');
  const [color, setColor] = useState<string>(COLOR_OPTIONS[0].value);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!opened) return undefined;
    setName('');
    setColor(COLOR_OPTIONS[0].value);
    setSubmitting(false);
    setError('');
    return undefined;
  }, [opened]);

  const submit = async () => {
    const trimmed = name.trim();
    if (!trimmed) {
      setError(t.scheduling.createDepartmentRequiredError);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const created = await schedulingApi.createDepartment({
        name: trimmed,
        color,
      });
      onCreated(created);
      onClose();
    } catch (createError) {
      const normalized = toSchedulingApiError(createError);
      const isNetworkFailure = (
        normalized.code === 'scheduling.request_failed'
        && normalized.status === null
      );
      setError(
        normalized.detail && !isNetworkFailure
          ? normalized.detail
          : t.scheduling.createDepartmentError,
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={(
        <>
          <span className="sched-modal-title-text">
            {t.scheduling.createDepartmentTitle}
          </span>
          <span className="sched-modal-sub">
            {t.scheduling.createDepartmentDescription}
          </span>
        </>
      )}
      size="md"
      centered
      transitionProps={{ duration: 0 }}
      classNames={MODAL_CLASS_NAMES}
      closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
    >
      <div className="sched-modal-stack">
        <TextInput
          label={t.scheduling.newDepartmentNameLabel}
          placeholder={t.scheduling.newDepartmentNamePlaceholder}
          value={name}
          onChange={(event) => setName(event.currentTarget.value)}
          required
          size="md"
          styles={{ input: { minHeight: 48 } }}
        />

        <Box>
          <Text size="sm" fw={500} mb={6}>
            {t.scheduling.colorLabel}
          </Text>
          <Group
            role="radiogroup"
            aria-label={t.scheduling.colorLabel}
            gap="xs"
            wrap="wrap"
          >
            {COLOR_OPTIONS.map((option) => {
              const selected = color === option.value;
              return (
                <UnstyledButton
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={t.scheduling[option.labelKey]}
                  onClick={() => setColor(option.value)}
                  style={{
                    minHeight: 48,
                    minWidth: 48,
                    padding: 6,
                    borderRadius: 'var(--mantine-radius-md)',
                    border: selected
                      ? '2px solid var(--mantine-primary-color-filled)'
                      : '1px solid var(--mantine-color-default-border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Box
                    style={{
                      width: 28,
                      height: 28,
                      borderRadius: '50%',
                      backgroundColor: option.value,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#fff',
                    }}
                  >
                    {selected ? (
                      <IconCheck size={16} aria-hidden="true" />
                    ) : null}
                  </Box>
                </UnstyledButton>
              );
            })}
          </Group>
        </Box>

        {error ? (
          <div className="sched-modal-error" role="alert">
            {error}
          </div>
        ) : null}

        <div className="sched-modal-foot">
          <button
            type="button"
            className="sched-btn sched-btn--secondary"
            onClick={onClose}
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
            {t.scheduling.createDepartmentSubmit}
          </button>
        </div>
      </div>
    </Modal>
  );
}
