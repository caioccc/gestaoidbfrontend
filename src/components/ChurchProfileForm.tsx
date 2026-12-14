import React, { useEffect, useState } from 'react';
import {
  Stack,
  TextInput,
  PasswordInput,
  Group,
  Button,
  Paper,
  Text,
  Title,
  Loader,
  Skeleton,
  Select,
  Divider,
  Box,
  Modal,
  Alert,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { IconAlertTriangle, IconKey } from '@tabler/icons-react';
import MaskedTextInput from './MaskedTextInput';
import ChurchMap from './ChurchMap';
import { SkeletonFormFields } from './LoadingSkeleton';
import ImageUpload from './ImageUpload';
import { useLanguage } from '../i18n';
import { useFeedback } from '../hooks/useFeedback';
import { toUpperCamelWords } from '../utils/format';
import {
  buildMemberGeocodeQuery,
  geocodeMemberAddress,
} from '../utils/memberGeocode';

const UF_LIST = [
  'AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG',
  'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO',
];

export interface ProfileFormValues {
  name: string;
  cnpj: string;
  phone: string;
  cep: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  latitude: number | null;
  longitude: number | null;
  pastoral_prebenda_percent: string;
  logo: string | null;
}

interface ChurchProfileFormProps {
  loading: boolean;
  initialValues?: Partial<ProfileFormValues> & {
    pastor_name?: string;
    treasurer_name?: string;
  };
  saving: boolean;
  onSave: (payload: Record<string, any>) => Promise<void>;
  responsibleEmail?: string | null;
  onResetPassword?: (newPassword: string) => Promise<void>;
  canResetPassword?: boolean;
  readOnly?: boolean;
}

export default function ChurchProfileForm({
  loading,
  initialValues,
  saving,
  onSave,
  responsibleEmail,
  onResetPassword,
  canResetPassword = true,
  readOnly = false,
}: ChurchProfileFormProps) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const [cepLoading, setCepLoading] = useState(false);
  const [cepError, setCepError] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [resetError, setResetError] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  const form = useForm<ProfileFormValues>({
    initialValues: {
      name: '',
      cnpj: '',
      phone: '',
      cep: '',
      street: '',
      number: '',
      neighborhood: '',
      city: '',
      state: '',
      latitude: null,
      longitude: null,
      pastoral_prebenda_percent: '10',
      logo: null,
    },
    validate: {
      name: (v) => (v.trim().length ? null : t.registerPage.churchName),
      phone: (v) => (v && v.replace(/\D/g, '').length >= 10 ? null : t.registerPage.phoneInvalid),
      city: (v) => (v.trim().length ? null : t.registerPage.city),
      state: (v) => (v.trim().length ? null : t.registerPage.state),
    },
  });

  const geocodeQuery = buildMemberGeocodeQuery(form.values);

  useEffect(() => {
    if (initialValues) {
      form.setValues({
        name: initialValues.name ?? '',
        cnpj: initialValues.cnpj ?? '',
        phone: initialValues.phone ?? '',
        cep: initialValues.cep ?? '',
        street: initialValues.street ?? '',
        number: initialValues.number ?? '',
        neighborhood: initialValues.neighborhood ?? '',
        city: initialValues.city ?? '',
        state: initialValues.state ?? '',
        latitude: initialValues.latitude ?? null,
        longitude: initialValues.longitude ?? null,
        pastoral_prebenda_percent:
          initialValues.pastoral_prebenda_percent != null
            ? String(initialValues.pastoral_prebenda_percent)
            : '10',
        logo: initialValues.logo ?? null,
      });
      form.resetDirty();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialValues]);

  const handleCepBlur = async (cepValue: string) => {
    setCepError(null);
    const clean = cepValue.replace(/\D/g, '');
    if (clean.length !== 8) {
      setCepError(t.registerPage.cepInvalid);
      return;
    }
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      const data = await res.json();
      if (data.erro) {
        setCepError(t.registerPage.cepError);
      } else {
        form.setValues((prev) => ({
          ...prev,
          street: data.logradouro ?? prev.street,
          neighborhood: data.bairro ?? prev.neighborhood,
          city: data.localidade ?? prev.city,
          state: data.uf ?? prev.state,
        }));
      }
    } catch {
      setCepError(t.registerPage.cepError);
    } finally {
      setCepLoading(false);
    }
  };

  const handleSave = async () => {
    if (readOnly) return;
    const prebendaRaw = String(form.values.pastoral_prebenda_percent || '').trim();
    const prebendaValue = Number(
      prebendaRaw.includes(',') ? prebendaRaw.replace(',', '.') : prebendaRaw
    );
    const payload: Record<string, any> = {
      ...form.values,
      name: toUpperCamelWords(form.values.name),
      street: toUpperCamelWords(form.values.street || ''),
      neighborhood: toUpperCamelWords(form.values.neighborhood || ''),
      city: toUpperCamelWords(form.values.city || ''),
      phone: form.values.phone.replace(/\D/g, ''),
      pastoral_prebenda_percent: Number.isNaN(prebendaValue) ? 10 : prebendaValue,
    };
    if (form.values.logo !== (initialValues?.logo ?? null)) {
      payload.logo = form.values.logo ?? '';
    } else {
      delete payload.logo;
    }
    await onSave(payload);
  };

  const resetPasswordValid = () => {
    if (newPassword.length < 6 || !/[a-zA-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
      return false;
    }
    if (newPassword !== repeatPassword) {
      return false;
    }
    return true;
  };

  const handleContinueReset = () => {
    if (!resetPasswordValid()) {
      setResetError('A senha deve ter ao menos 6 caracteres, com letras e números, e as duas senhas devem coincidir.');
      return;
    }
    setResetError(null);
    setResetOpen(false);
    setConfirmOpen(true);
  };

  const handleConfirmReset = async () => {
    if (!onResetPassword) return;
    setResetting(true);
    setResetError(null);
    try {
      await onResetPassword(newPassword);
      fb.success(t.settingsPage.passwordChanged);
      setConfirmOpen(false);
      setNewPassword('');
      setRepeatPassword('');
    } catch (err: any) {
      const msg =
        err?.response?.data?.detail || 'Não foi possível alterar a senha.';
      setResetError(msg);
      setConfirmOpen(false);
      setResetOpen(true);
    } finally {
      setResetting(false);
    }
  };

  const handleGeocode = async () => {
    if (!geocodeQuery) {
      fb.warning(t.memberMap.reasonNoAddress);
      return;
    }
    setCepLoading(true);
    try {
      const result = await geocodeMemberAddress(form.values);
      if (result.status !== 'found' || !result.coordinates) {
        fb.warning(t.settingsPage.geoNotFound);
        return;
      }
      const { latitude, longitude } = result.coordinates;
      form.setValues((prev) => ({ ...prev, latitude, longitude }));
    } catch (err) {
      fb.fromError(err, t.settingsPage.geoLookupFailed);
    } finally {
      setCepLoading(false);
    }
  };

    if (loading) {
      return (
        <Paper withBorder radius="md" p="md">
          <Stack gap="lg">
            <Stack gap="sm">
              <Skeleton height={20} width="38%" radius="sm" />
              <SkeletonFormFields count={2} cols={{ base: 1, sm: 2 }} />
              <Skeleton height={11} width="74%" radius="sm" />
              <Group align="flex-end" gap="md">
                <Stack gap={6}>
                  <Skeleton height={12} width="52%" radius="sm" />
                  <Skeleton height={120} width={200} radius="md" />
                </Stack>
              </Group>
            </Stack>

            <Divider label={<Skeleton height={13} width={118} radius="sm" />} labelPosition="left" />

            <SkeletonFormFields count={4} cols={{ base: 1, sm: 2 }} />

            <Divider label={<Skeleton height={13} width={142} radius="sm" />} labelPosition="left" />

            <SkeletonFormFields count={6} cols={{ base: 1, sm: 2 }} />
          </Stack>
        </Paper>
      );
    }

  return (
    <>
      <Paper withBorder radius="md" p="md">
      <form onSubmit={form.onSubmit(handleSave)}>
        <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0 }}>
        <Stack gap="lg">
          <Stack gap="sm">
            <Title order={5}>{t.settingsPage.registrationData}</Title>
            <Group grow align="flex-start">
              <TextInput
                data-testid="settings-pastor"
                label={t.registerPage.pastor}
                value={toUpperCamelWords(initialValues?.pastor_name || '')}
                readOnly
              />
              {initialValues?.treasurer_name ? (
                <TextInput
                  data-testid="settings-treasurer"
                  label={t.registerPage.treasurer}
                  value={toUpperCamelWords(initialValues.treasurer_name)}
                  readOnly
                />
              ) : null}
            </Group>
            <Text size="xs" c="dimmed">
              {t.settingsPage.registrationDataHint}
            </Text>
            <Group align="flex-end">
              <ImageUpload
                label={t.settingsPage.churchLogo}
                placeholder={t.settingsPage.churchLogo}
                value={form.values.logo}
                onChange={(dataUrl) => form.setFieldValue('logo', dataUrl)}
                height={120}
              />
            </Group>
          </Stack>

          <Divider label={t.settingsPage.churchData} labelPosition="left" />

          <Stack gap="sm">
            <TextInput
              data-testid="settings-name"
              label={t.registerPage.churchName}
              required
              {...form.getInputProps('name')}
            />
            <MaskedTextInput
              data-testid="settings-cnpj"
              label={t.settingsPage.cnpj}
              description={t.settingsPage.cnpjHint}
              placeholder="00.000.000/0000-00"
              mask="XX.XXX.XXX/XXXX-00"
              definitions={{ X: /[A-Za-z0-9]/ }}
              value={form.values.cnpj}
              error={form.errors.cnpj}
              onAccept={(value: string) => form.setFieldValue('cnpj', value)}
            />
            <MaskedTextInput
              data-testid="settings-phone"
              label={t.registerPage.phone}
              placeholder="(00) 00000-0000"
              required
              mask="(00) 00000-0000"
              value={form.values.phone}
              error={form.errors.phone}
              onAccept={(value: string) => form.setFieldValue('phone', value)}
            />
            <Group align="flex-end">
              <TextInput
                data-testid="settings-responsible-email"
                label={t.settingsPage.responsibleEmail}
                value={responsibleEmail ?? ''}
                readOnly
                disabled={!responsibleEmail}
                style={{ flex: 1 }}
              />
              {canResetPassword && !readOnly && (
                <Button
                  data-testid="settings-reset-password"
                  variant="light"
                  color="orange"
                  leftSection={<IconKey size={16} />}
                  disabled={!responsibleEmail || !onResetPassword}
                  onClick={() => {
                    setNewPassword('');
                    setRepeatPassword('');
                    setResetError(null);
                    setResetOpen(true);
                  }}
                >
                  {t.settingsPage.resetPassword}
                </Button>
              )}
            </Group>
            {!responsibleEmail && (
              <Text size="xs" c="dimmed">
                {t.settingsPage.noResponsible}
              </Text>
            )}
          </Stack>

          <Divider label={t.settingsPage.address} labelPosition="left" />

          <Stack gap="sm">
            <Group grow align="flex-start">
              <MaskedTextInput
                data-testid="settings-cep"
                label={t.registerPage.cep}
                description={t.registerPage.cepHint}
                placeholder="00000-000"
                maxLength={9}
                mask="00000-000"
                error={cepError ?? false}
                rightSection={cepLoading ? <Loader size="xs" /> : null}
                value={form.values.cep}
                onAccept={(value: string) => form.setFieldValue('cep', value)}
                onBlur={() => handleCepBlur(form.values.cep)}
              />
              <TextInput data-testid="settings-number" label={t.registerPage.number} style={{ maxWidth: 140 }} {...form.getInputProps('number')} />
            </Group>
            <Group grow align="flex-start">
              <TextInput data-testid="settings-street" label={t.registerPage.street} {...form.getInputProps('street')} />
              <TextInput data-testid="settings-neighborhood" label={t.registerPage.neighborhood} {...form.getInputProps('neighborhood')} />
            </Group>
            <Group grow>
              <TextInput data-testid="settings-city" label={t.registerPage.city} required {...form.getInputProps('city')} />
              <Select
                data-testid="settings-state"
                label={t.registerPage.state}
                data={UF_LIST}
                searchable
                required
                {...form.getInputProps('state')}
                style={{ maxWidth: 160 }}
              />
            </Group>

            <Box data-testid="settings-address-map" style={{ borderRadius: 8, overflow: 'hidden' }}>
              <ChurchMap
                latitude={form.values.latitude}
                longitude={form.values.longitude}
                draggable={!readOnly}
                onMove={
                  readOnly
                    ? undefined
                    : (latitude, longitude) =>
                        form.setValues((prev) => ({ ...prev, latitude, longitude }))
                }
                onPick={
                  readOnly
                    ? undefined
                    : (latitude, longitude) =>
                        form.setValues((prev) => ({ ...prev, latitude, longitude }))
                }
                hint={
                  readOnly ? t.settingsPage.readOnlyHint : t.memberMap.formMapHint
                }
              />
            </Box>

            <Group justify="space-between" wrap="wrap" gap="xs">
              <Text
                size="xs"
                c={
                  form.values.latitude == null || form.values.longitude == null
                    ? 'dimmed'
                    : 'blue'
                }
              >
                {form.values.latitude == null || form.values.longitude == null
                  ? t.memberMap.coordsNone
                  : `${t.memberMap.coordsLabel}: ${form.values.latitude.toFixed(5)}, ${form.values.longitude.toFixed(5)}`}
              </Text>
              {!readOnly &&
                form.values.latitude != null &&
                form.values.longitude != null && (
                  <Button
                    data-testid="settings-clear-point"
                    variant="subtle"
                    size="xs"
                    onClick={() =>
                      form.setValues((prev) => ({
                        ...prev,
                        latitude: null,
                        longitude: null,
                      }))
                    }
                  >
                    {t.memberMap.clearPoint}
                  </Button>
                )}
            </Group>

            <Button
              data-testid="settings-locate"
              variant="light"
              onClick={handleGeocode}
              loading={cepLoading}
              mt="xs"
            >
              {t.memberMap.geocodeChurch}
            </Button>
          </Stack>

          {readOnly ? (
            <Text size="xs" c="dimmed">
              {t.settingsPage.readOnlyHint}
            </Text>
          ) : (
            <Group justify="flex-end">
              <Button data-testid="settings-save" type="submit" loading={saving}>
                {t.common.save}
              </Button>
            </Group>
          )}
        </Stack>
        </fieldset>
      </form>
    </Paper>

    <Modal
      opened={resetOpen}
      onClose={() => setResetOpen(false)}
      title={t.settingsPage.resetTitle}
      centered
    >
      <Stack gap="md">
        <Text size="sm">{t.settingsPage.resetBody}</Text>
        <PasswordInput
          data-testid="settings-new-password"
          label={t.settingsPage.newPassword}
          value={newPassword}
          onChange={(e) => setNewPassword(e.currentTarget.value)}
        />
        <PasswordInput
          data-testid="settings-repeat-password"
          label={t.settingsPage.repeatNewPassword}
          value={repeatPassword}
          onChange={(e) => setRepeatPassword(e.currentTarget.value)}
          error={repeatPassword && newPassword !== repeatPassword ? t.settingsPage.passwordMismatch : false}
        />
        {resetError && (
          <Alert icon={<IconAlertTriangle size={16} />} color="red" variant="light">
            {resetError}
          </Alert>
        )}
        <Group justify="flex-end">
          <Button variant="default" onClick={() => setResetOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button data-testid="settings-reset-continue" onClick={handleContinueReset}>
            {t.registerPage.next}
          </Button>
        </Group>
      </Stack>
    </Modal>

    <Modal
      opened={confirmOpen}
      onClose={() => setConfirmOpen(false)}
      title={t.settingsPage.resetConfirmTitle}
      centered
    >
      <Stack gap="md">
        <Alert icon={<IconAlertTriangle size={16} />} color="orange" variant="light">
          {t.settingsPage.resetConfirmBody.replace('{email}', responsibleEmail ?? '')}
        </Alert>
        <Group justify="flex-end">
          <Button variant="default" onClick={() => setConfirmOpen(false)}>
            {t.common.cancel}
          </Button>
          <Button
            data-testid="settings-reset-confirm"
            color="orange"
            loading={resetting}
            onClick={handleConfirmReset}
          >
            {t.settingsPage.resetPassword}
          </Button>
        </Group>
      </Stack>
    </Modal>
    </>
  );
}
