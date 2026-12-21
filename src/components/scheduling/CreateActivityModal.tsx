import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Group,
  Modal,
  Stack,
  Switch,
  TextInput,
} from '@mantine/core';
import { useLanguage } from '../../i18n';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import ServiceRolesEditor, {
  createEmptyServiceRole,
  serviceRolePayloads,
  type ServiceRoleDraft,
} from './ServiceRolesEditor';
import type { SchedulingCreatedActivity } from '../../types/scheduling';

interface CreateActivityModalProps {
  opened: boolean;
  onClose: () => void;
  onCreated: (activity: SchedulingCreatedActivity) => void;
  defaultDate: string;
  departments?: number[];
  allowServiceRoles?: boolean;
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
  allowServiceRoles = false,
}: CreateActivityModalProps) {
  const { t } = useLanguage();
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [requiresScale, setRequiresScale] = useState(true);
  const [serviceRolesEnabled, setServiceRolesEnabled] = useState(false);
  const [serviceRoles, setServiceRoles] = useState<ServiceRoleDraft[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!opened) return;
    setTitle('');
    setDate(defaultDate);
    setStartTime('');
    setEndTime('');
    setRequiresScale(true);
    setServiceRolesEnabled(false);
    setServiceRoles([]);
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
        requires_scale: requiresScale,
        departments: departments.length > 0 ? departments : undefined,
        ...(allowServiceRoles && serviceRolesEnabled
          ? { service_roles: serviceRolePayloads(serviceRoles) }
          : {}),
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
      title={t.scheduling.createActivityTitle}
      size={allowServiceRoles ? 'lg' : 'md'}
      centered
      transitionProps={{ duration: 0 }}
    >
      <Stack gap="sm">
        <Alert color="blue" variant="light">
          {t.scheduling.createActivityDescription}
        </Alert>

        <TextInput
          label={t.scheduling.activityTitleLabel}
          placeholder={t.scheduling.activityTitlePlaceholder}
          value={title}
          onChange={(event) => setTitle(event.currentTarget.value)}
          required
          size="md"
          styles={{ input: { minHeight: 48 } }}
        />

        <TextInput
          type="date"
          label={t.scheduling.dateLabel}
          value={date}
          onChange={(event) => setDate(event.currentTarget.value)}
          required
          size="md"
          styles={{ input: { minHeight: 48 } }}
        />

        <Group grow>
          <TextInput
            type="time"
            label={t.scheduling.startTimeLabel}
            value={startTime}
            onChange={(event) => setStartTime(event.currentTarget.value)}
            size="md"
            styles={{ input: { minHeight: 48 } }}
          />
          <TextInput
            type="time"
            label={t.scheduling.endTimeLabel}
            value={endTime}
            onChange={(event) => setEndTime(event.currentTarget.value)}
            size="md"
            styles={{ input: { minHeight: 48 } }}
          />
        </Group>

        <Switch
          label={t.scheduling.requiresScaleLabel}
          checked={requiresScale}
          onChange={(event) => setRequiresScale(event.currentTarget.checked)}
          size="md"
        />

        {allowServiceRoles ? (
          <>
            <Switch
              label={t.scheduling.serviceRolesSwitchLabel}
              description={t.scheduling.serviceRolesSwitchDescription}
              checked={serviceRolesEnabled}
              onChange={(event) => {
                const enabled = event.currentTarget.checked;
                setServiceRolesEnabled(enabled);
                if (enabled && serviceRoles.length === 0) {
                  setServiceRoles([createEmptyServiceRole(
                    t.scheduling.defaultServiceRoleName,
                  )]);
                }
              }}
              size="md"
            />
            {serviceRolesEnabled ? (
              <ServiceRolesEditor
                roles={serviceRoles}
                onChange={setServiceRoles}
              />
            ) : null}
          </>
        ) : null}

        {error ? <Alert color="red">{error}</Alert> : null}

        <Group justify="flex-end">
          <Button
            variant="subtle"
            onClick={onClose}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.cancelAction}
          </Button>
          <Button
            onClick={submit}
            loading={submitting}
            style={{ minHeight: 48 }}
          >
            {submitting
              ? t.scheduling.savingActivity
              : t.scheduling.saveActivity}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
