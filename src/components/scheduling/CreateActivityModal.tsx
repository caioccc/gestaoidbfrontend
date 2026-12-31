import React, { useEffect, useState } from 'react';
import {
  Modal,
  TextInput,
} from '@mantine/core';
import { useLanguage } from '../../i18n';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import type { SchedulingCreatedActivity } from '../../types/scheduling';

const FIELD_CLASS_NAMES = {
  label: 'sched-field-label',
  input: 'sched-input',
};


interface CreateActivityModalProps {
  opened: boolean;
  onClose: () => void;
  onCreated: (activity: SchedulingCreatedActivity) => void;
  defaultDate: string;
  departments?: number[];
}

/**
 * Cadastro excepcional de atividade avulsa. O calendário continua sendo a
 * fonte principal; aqui entra só o que ainda não foi criado na secretaria.
 */
export default function CreateActivityModal({
  opened,
  onClose,
  onCreated,
  defaultDate,
  departments = [],
}: CreateActivityModalProps) {
  const { t } = useLanguage();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!opened) return;
    setTitle('');
    setDate(defaultDate);
    setStartTime('');
    setEndTime('');
    setSubmitting(false);
    setError('');
  }, [opened, defaultDate]);

  const submit = async () => {
    if (!title.trim() || !date) {
      setError(t.scheduling.createActivityError);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const activity = await schedulingApi.createActivity({
        date,
        title: title.trim(),
        start_time: startTime || null,
        end_time: endTime || null,
        requires_scale: false,
        departments: departments.length > 0 ? departments : undefined,
      });
      onCreated(activity);
      onClose();
    } catch (createError) {
      const normalized = toSchedulingApiError(createError);
      setError(
        normalized.detail
        && normalized.code !== 'scheduling.request_failed'
          ? normalized.detail
          : t.scheduling.createActivityError,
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
            {t.scheduling.createActivityTitle}
          </span>
          <span className="sched-modal-sub">
            {t.scheduling.createActivityDescription}
          </span>
        </>
      )}
      size="md"
      centered
      transitionProps={{ duration: 0 }}
      classNames={{
        content: 'scheduling-surface sched-modal-content',
        header: 'sched-modal-header',
        title: 'sched-modal-title',
        body: 'sched-modal-body',
        close: 'sched-modal-close',
      }}
    >
      <div className="sched-modal-stack">
        <TextInput
          label={t.scheduling.activityTitleLabel}
          placeholder={t.scheduling.activityTitlePlaceholder}
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
          size="md"
          classNames={FIELD_CLASS_NAMES}
        />

        <TextInput
          type="date"
          label={t.scheduling.dateLabel}
          value={date}
          onChange={(event) => setDate(event.currentTarget.value)}
          size="md"
          classNames={FIELD_CLASS_NAMES}
        />

        <div className="sched-field-row">
          <TextInput
            type="time"
            label={t.scheduling.startTimeLabel}
            value={startTime}
            onChange={(event) => setStartTime(event.currentTarget.value)}
            size="md"
            classNames={FIELD_CLASS_NAMES}
          />
          <TextInput
            type="time"
            label={t.scheduling.endTimeLabel}
            value={endTime}
            onChange={(event) => setEndTime(event.currentTarget.value)}
            size="md"
            classNames={FIELD_CLASS_NAMES}
          />
        </div>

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
            {submitting
              ? t.scheduling.savingActivity
              : t.scheduling.saveActivity}
          </button>
        </div>
      </div>
    </Modal>
  );
}
