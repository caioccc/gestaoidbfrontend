import React, { useEffect, useState } from 'react';
import {
  Button,
  ColorInput,
  Grid,
  Group,
  Paper,
  SegmentedControl,
  Stack,
  TextInput,
  Textarea,
  Alert,
  Title,
  useMantineColorScheme,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { DateInput } from '@mantine/dates';
import { IconInfoCircle, IconDeviceFloppy } from '@tabler/icons-react';
import MemberCard from './MemberCard';
import { useLanguage } from '../i18n';
import { useChurchCardConfig } from '../hooks/useChurchCardConfig';
import { accountsApi } from '../api/accounts';
import { firstFieldError } from '../utils/apiError';
import type { CardConfig, CardTheme } from '../types';
import { useFeedback } from '../hooks/useFeedback';

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

function toDate(value: string | null): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
}

function toISO(date: Date | null): string | null {
  if (!date) return null;
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

interface CardConfigTabProps {
  churchName: string;
  data: ReturnType<typeof useChurchCardConfig>;
}

export default function CardConfigTab({ churchName, data }: CardConfigTabProps) {
  const { t, locale } = useLanguage();
  const fb = useFeedback();
  const { config, contact, refresh } = data;
  const [saving, setSaving] = useState(false);
  const { colorScheme } = useMantineColorScheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const isDark = mounted && colorScheme === 'dark';
  const subSurface = isDark
    ? 'var(--mantine-color-dark-6)'
    : 'var(--mantine-color-gray-0)';
  const stagingSurface = isDark
    ? 'var(--mantine-color-dark-5)'
    : 'var(--mantine-color-gray-1)';

  const form = useForm({
    initialValues: {
      card_primary_color: config.card_primary_color,
      card_secondary_color: config.card_secondary_color,
      card_valid_until: toDate(config.card_valid_until),
      card_front_phrase: config.card_front_phrase,
      card_back_phrase: config.card_back_phrase,
      card_theme: config.card_theme ?? 'CLASSIC' as CardTheme,
    },
    validate: {
      card_primary_color: (v) => (HEX_RE.test(v) ? null : t.cardConfig.invalidColor),
      card_secondary_color: (v) => (HEX_RE.test(v) ? null : t.cardConfig.invalidColor),
    },
  });

  useEffect(() => {
    form.setValues({
      card_primary_color: config.card_primary_color,
      card_secondary_color: config.card_secondary_color,
      card_valid_until: toDate(config.card_valid_until),
      card_front_phrase: config.card_front_phrase,
      card_back_phrase: config.card_back_phrase,
      card_theme: config.card_theme ?? 'CLASSIC' as CardTheme,
    });
    form.resetDirty();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config]);

  const previewConfig: CardConfig = {
    card_primary_color: form.values.card_primary_color,
    card_secondary_color: form.values.card_secondary_color,
    card_valid_until: toISO(form.values.card_valid_until),
    card_front_phrase: form.values.card_front_phrase,
    card_back_phrase: form.values.card_back_phrase,
    card_theme: form.values.card_theme,
  };

  const handleSave = async () => {
    const res = form.validate();
    if (res.hasErrors) return;
    setSaving(true);
    try {
      // Só os campos de carteirinha, via PATCH. Enviar a resposta inteira do
      // GET quebrava: o logo voltaria como URL, e o campo só aceita data URL
      // base64 — o PUT inteiro também sobrescreveria name/city/cep com valores
      // possivelmente defasados se outra tela tiver editado o perfil.
      const payload = {
        card_primary_color: form.values.card_primary_color.trim().toUpperCase(),
        card_secondary_color: form.values.card_secondary_color.trim().toUpperCase(),
        card_valid_until: toISO(form.values.card_valid_until),
        card_front_phrase: form.values.card_front_phrase,
        card_back_phrase: form.values.card_back_phrase,
        card_theme: form.values.card_theme,
      };
      await accountsApi.patchProfile(payload);
      fb.success(t.cardConfig.saved);
      refresh();
    } catch (err: any) {
      const body = err?.response?.data;
      fb.error(firstFieldError(body, [
            'card_primary_color',
            'card_secondary_color',
            'card_valid_until',
            'card_front_phrase',
            'card_back_phrase',
            'card_theme',
          ]) || t.cardConfig.saveError);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Grid gap="xl" align="flex-start">
      <Grid.Col span={{ base: 12, md: 7 }}>
        <Paper withBorder radius="md" p="lg">
          <Stack gap="md">
            <Paper withBorder radius="md" p="sm" bg={subSurface}>
              <Title order={6} mb="xs">
                {t.cardConfig.appearance}
              </Title>
              <SegmentedControl
                data-testid="member-card-theme"
                fullWidth
                value={form.values.card_theme}
                onChange={(v) => form.setFieldValue('card_theme', v as CardTheme)}
                data={[
                  { label: t.cardConfig.themeClassic, value: 'CLASSIC' },
                  { label: t.cardConfig.themeBlackPremium, value: 'BLACK_PREMIUM' },
                ]}
              />
              {form.values.card_theme !== 'BLACK_PREMIUM' && (
                <Group grow align="flex-start" mt="sm">
                  <ColorInput
                    label={t.cardConfig.primaryColor}
                    withEyeDropper
                    data-testid="cardconfig-primary"
                    {...form.getInputProps('card_primary_color')}
                  />
                  <ColorInput
                    label={t.cardConfig.secondaryColor}
                    withEyeDropper
                    data-testid="cardconfig-secondary"
                    {...form.getInputProps('card_secondary_color')}
                  />
                </Group>
              )}
            </Paper>

            <Paper withBorder radius="md" p="sm" bg={subSurface}>
              <Title order={6} mb="xs">
                {t.cardConfig.validityTitle}
              </Title>
              <DateInput
                label={t.cardConfig.validity}
                description={t.cardConfig.validityHint}
                data-testid="cardconfig-validity"
                locale={locale}
                valueFormat="DD/MM/YYYY"
                clearable
                value={form.values.card_valid_until}
                onChange={(v) => form.setFieldValue('card_valid_until', toDate(v))}
              />
            </Paper>

            <Paper withBorder radius="md" p="sm" bg={subSurface}>
              <Title order={6} mb="xs">
                {t.cardConfig.phrases}
              </Title>
              {form.values.card_theme === 'BLACK_PREMIUM' && (
                <TextInput
                  label={t.cardConfig.frontPhrase}
                  description={t.cardConfig.frontPhraseHint}
                  data-testid="cardconfig-front-phrase"
                  {...form.getInputProps('card_front_phrase')}
                />
              )}
              <Textarea
                label={t.cardConfig.backPhrase}
                description={t.cardConfig.backPhraseHint}
                minRows={3}
                mt={form.values.card_theme === 'BLACK_PREMIUM' ? 'sm' : 0}
                data-testid="cardconfig-back-phrase"
                {...form.getInputProps('card_back_phrase')}
              />
            </Paper>

            <Alert
              icon={<IconInfoCircle size={16} />}
              color="teal"
              variant="light"
            >
              {t.cardConfig.flipHint}
            </Alert>

            <Group justify="flex-end">
              <Button
                leftSection={<IconDeviceFloppy size={16} />}
                loading={saving}
                onClick={handleSave}
                data-testid="cardconfig-save"
              >
                {t.common.save}
              </Button>
            </Group>
          </Stack>
        </Paper>
      </Grid.Col>

      <Grid.Col span={{ base: 12, md: 5 }}>
        <Paper
          withBorder
          radius="md"
          p="xl"
          shadow="md"
          bg={stagingSurface}
          style={{ position: 'sticky', top: '24px' }}
        >
          <Title order={6} mb="md">
            {t.cardConfig.preview}
          </Title>
          <MemberCard
            member={{
              id: 0,
              church: 0,
              name: '',
              phone: '',
              email: '',
              birth_date: null,
              baptism_date: null,
              cpf: '',
              rg: '',
              born_in_city: '',
              born_in_state: '',
              profession: '',
              education_level: '',
              education_level_display: '',
              marital_status: '',
              marital_status_display: '',
              marriage_date: null,
              father_name: '',
              mother_name: '',
              card_number: '0001',
              card_physical_received: false,
              card_digital_sent: false,
              card_digital_received: false,
              church_entry: '',
              church_entry_display: '',
              church_entry_other: '',
              ministry_areas: [],
              ministry_areas_display: [],
              photo: null,
              status: 'ACTIVE',
              status_display: '',
              notes: '',
              street: '',
              number: '',
              complement: '',
              neighborhood: '',
              city: '',
              state: '',
              cep: '',
              relatives: [],
              created_at: '',
              updated_at: '',
            }}
            churchName={churchName}
            config={previewConfig}
            churchContact={contact}
            qrPreview
          />
        </Paper>
      </Grid.Col>
    </Grid>
  );
}

