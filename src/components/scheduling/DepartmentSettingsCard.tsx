import React, { useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Card,
  Divider,
  Group,
  Select,
  Stack,
  Switch,
  Text,
  TextInput,
  ThemeIcon,
  UnstyledButton,
} from '@mantine/core';
import {
  IconCalendar,
  IconCheck,
  IconPalette,
  IconShieldCheck,
  IconSettings,
} from '@tabler/icons-react';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingDepartment,
  SchedulingPlanningPeriod,
} from '../../types/scheduling';

interface DepartmentSettingsCardProps {
  department: SchedulingDepartment;
  onChanged: () => void;
}

export const COLOR_OPTIONS = [
  { value: '#228be6', labelKey: 'colorBlue' },
  { value: '#7048e8', labelKey: 'colorPurple' },
  { value: '#0c8599', labelKey: 'colorTeal' },
  { value: '#2f9e44', labelKey: 'colorGreen' },
  { value: '#f08c00', labelKey: 'colorOrange' },
  { value: '#e8590c', labelKey: 'colorDeepOrange' },
  { value: '#e64980', labelKey: 'colorPink' },
  { value: '#868e96', labelKey: 'colorGray' },
] as const;

/** Configurações do departamento organizadas em identidade, planejamento e regras. */
export default function DepartmentSettingsCard({
  department,
  onChanged,
}: DepartmentSettingsCardProps) {
  const { t } = useLanguage();
  const [name, setName] = useState(department.name);
  const [color, setColor] = useState(department.color);
  const [planningPeriod, setPlanningPeriod] = useState<SchedulingPlanningPeriod>(
    department.planning_period,
  );
  const [confirmationRequired, setConfirmationRequired] = useState(
    department.confirmation_required,
  );
  const [substitutionApproval, setSubstitutionApproval] = useState(
    department.substitution_approval_required,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setName(department.name);
    setColor(department.color);
    setPlanningPeriod(department.planning_period);
    setConfirmationRequired(department.confirmation_required);
    setSubstitutionApproval(department.substitution_approval_required);
    setSaved(false);
  }, [department]);

  const save = () => {
    setSaving(true);
    setError('');
    setSaved(false);
    schedulingApi
      .updateDepartment(department.id, {
        name: name.trim(),
        color: color.trim(),
        planning_period: planningPeriod,
        confirmation_required: confirmationRequired,
        substitution_approval_required: substitutionApproval,
      })
      .then(() => {
        setSaved(true);
        onChanged();
      })
      .catch((saveError) => setError(toSchedulingApiError(saveError).detail))
      .finally(() => setSaving(false));
  };

  const settingRow = (
    title: string,
    description: string,
    checked: boolean,
    onChange: (value: boolean) => void,
  ) => (
    <Box
      style={{
        border: '1px solid var(--mantine-color-default-border)',
        borderRadius: 'var(--mantine-radius-md)',
        padding: '12px 14px',
      }}
    >
      <Group justify="space-between" align="flex-start" wrap="nowrap" gap="md">
        <Stack gap={2} style={{ minWidth: 0 }}>
          <Text size="sm" fw={600}>
            {title}
          </Text>
          <Text size="xs" c="dimmed">
            {description}
          </Text>
        </Stack>
        <Switch
          checked={checked}
          onChange={(event) => onChange(event.currentTarget.checked)}
          size="md"
          aria-label={title}
        />
      </Group>
    </Box>
  );

  return (
    <Card withBorder radius="md" padding="md">
      <Stack gap="lg">
        <Group gap="sm" align="flex-start">
          <ThemeIcon
            variant="light"
            color="blue"
            size={38}
            radius="md"
            aria-hidden="true"
          >
            <IconSettings size={20} />
          </ThemeIcon>
          <Stack gap={2}>
            <Text component="h2" fw={700} size="lg">
              {t.scheduling.settingsSectionTitle}
            </Text>
            <Text size="sm" c="dimmed">
              {t.scheduling.settingsPageDescription}
            </Text>
          </Stack>
        </Group>

        <Stack gap="sm">
          <Group gap={6} align="center">
            <IconPalette size={16} aria-hidden="true" />
            <Text component="h3" fw={600} size="sm">
              {t.scheduling.identitySectionTitle}
            </Text>
          </Group>
          <Text size="xs" c="dimmed">
            {t.scheduling.identitySectionDescription}
          </Text>
          <TextInput
            label={t.scheduling.departmentName}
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
              {[
                ...COLOR_OPTIONS,
                ...(COLOR_OPTIONS.some((option) => option.value === color)
                  ? []
                  : [{
                    value: color,
                    labelKey: 'customColorLabel' as const,
                  }]),
              ].map((option) => {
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
        </Stack>

        <Divider />

        <Stack gap="sm">
          <Group gap={6} align="center">
            <IconCalendar size={16} aria-hidden="true" />
            <Text component="h3" fw={600} size="sm">
              {t.scheduling.planningSectionTitle}
            </Text>
          </Group>
          <Select
            label={t.scheduling.planningPeriod}
            description={t.scheduling.planningPeriodDescription}
            value={planningPeriod}
            onChange={(value) => setPlanningPeriod(
              (value as SchedulingPlanningPeriod) ?? 'FORTNIGHT',
            )}
            data={[
              { value: 'WEEK', label: t.scheduling.periodWeek },
              { value: 'FORTNIGHT', label: t.scheduling.periodFortnight },
              { value: 'MONTH', label: t.scheduling.periodMonth },
            ]}
            size="md"
            styles={{ input: { minHeight: 48 } }}
          />
        </Stack>

        <Divider />

        <Stack gap="sm">
          <Group gap={6} align="center">
            <IconShieldCheck size={16} aria-hidden="true" />
            <Text component="h3" fw={600} size="sm">
              {t.scheduling.rulesSectionTitle}
            </Text>
          </Group>
          {settingRow(
            t.scheduling.confirmationRequired,
            t.scheduling.confirmationRequiredDescription,
            confirmationRequired,
            setConfirmationRequired,
          )}
          {settingRow(
            t.scheduling.substitutionApproval,
            t.scheduling.substitutionApprovalDescription,
            substitutionApproval,
            setSubstitutionApproval,
          )}
        </Stack>

        {error ? (
          <Alert color="red" title={t.scheduling.settingsSaveError}>
            {error}
          </Alert>
        ) : null}
        {saved ? (
          <Alert color="teal" title={t.scheduling.settingsSaved}>
            {t.scheduling.settingsSaved}
          </Alert>
        ) : null}

        <Group justify="flex-end">
          <Button
            onClick={save}
            loading={saving}
            leftSection={<IconCheck size={18} aria-hidden="true" />}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.saveSettings}
          </Button>
        </Group>
      </Stack>
    </Card>
  );
}
