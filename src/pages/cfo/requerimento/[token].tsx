import { useEffect, useState, type ReactNode } from 'react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import {
  Alert,
  Badge,
  Button,
  Center,
  Checkbox,
  Container,
  Divider,
  FileInput,
  Group,
  Loader,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Stepper,
  Text,
  Textarea,
  TextInput,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import {
  IconAlertCircle,
  IconCircleCheck,
  IconFileDescription,
  IconSend,
} from '@tabler/icons-react';
import MaskedTextInput from '../../../components/MaskedTextInput';
import { cfoApi } from '../../../api/cfo';
import { useFeedback } from '../../../hooks/useFeedback';
import { useCFOTranslation } from '../../../i18n/cfo';
import { useLanguage } from '../../../i18n';
import { cfoDocLabel } from '../../../utils/cfoDocuments';
import { lookupCep } from '../../../utils/cep';
import { isValidCpf, isValidEmail, onlyDigits, toISO } from '../../../utils/format';
import {
  EDUCATION_LEVEL_OPTIONS,
  MARITAL_STATUS_OPTIONS,
} from '../../../utils/memberOptions';
import type {
  CFOEnrollmentDocumentType,
  CFOPublicEnrollmentMeta,
} from '../../../types';

const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;

type PublicForm = {
  turma: string | null;
  full_name: string;
  cpf: string;
  rg: string;
  birth_date: string;
  marital_status: string;
  education_level: string;
  profession: string;
  phone: string;
  email: string;
  father_name: string;
  mother_name: string;
  born_in_city: string;
  born_in_state: string;
  cep: string;
  street: string;
  number: string;
  neighborhood: string;
  city: string;
  state: string;
  conversion_date: string;
  baptism_date: string;
  holy_spirit_baptism: boolean;
  previous_cfo: boolean;
  previous_cfo_course: string;
  church_roles: string;
  ministry: string;
  testimony: string;
  notes: string;
};

type FieldErrors = Partial<
  Record<'turma' | 'full_name' | 'phone' | 'cpf' | 'email', string>
>;

const emptyForm: PublicForm = {
  turma: null,
  full_name: '',
  cpf: '',
  rg: '',
  birth_date: '',
  marital_status: '',
  education_level: '',
  profession: '',
  phone: '',
  email: '',
  father_name: '',
  mother_name: '',
  born_in_city: '',
  born_in_state: '',
  cep: '',
  street: '',
  number: '',
  neighborhood: '',
  city: '',
  state: '',
  conversion_date: '',
  baptism_date: '',
  holy_spirit_baptism: false,
  previous_cfo: false,
  previous_cfo_course: '',
  church_roles: '',
  ministry: '',
  testimony: '',
  notes: '',
};

export default function CFOPublicEnrollmentPage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);
  const fb = useFeedback();
  const token = typeof router.query.token === 'string' ? router.query.token : '';

  const [meta, setMeta] = useState<CFOPublicEnrollmentMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<PublicForm>({ ...emptyForm });
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [documents, setDocuments] = useState<
    Partial<Record<CFOEnrollmentDocumentType, File>>
  >({});

  useEffect(() => {
    if (!token) return;
    let active = true;
    setLoading(true);
    setNotFound(false);
    setLoadError(false);
    cfoApi.publicEnrollment
      .meta(token)
      .then((data) => {
        if (!active) return;
        setMeta(data);
      })
      .catch((err: unknown) => {
        if (!active) return;
        const status = (err as { response?: { status?: number } }).response?.status;
        if (status === 404) setNotFound(true);
        else setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const setField = (key: keyof PublicForm, value: string | boolean | null) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!(key in prev)) return prev;
      const next = { ...prev };
      delete next[key as keyof FieldErrors];
      return next;
    });
  };

  const setFieldError = (key: keyof FieldErrors, message?: string) => {
    setFieldErrors((prev) => {
      const next = { ...prev };
      if (message) next[key] = message;
      else delete next[key];
      return next;
    });
  };

  const validatePersonal = () => {
    const next: FieldErrors = {};
    if (!form.turma) next.turma = cfo.required;
    if (!form.full_name.trim()) next.full_name = cfo.required;
    if (!form.phone.trim()) next.phone = cfo.required;
    else if (onlyDigits(form.phone).length < 10) next.phone = cfo.invalidPhone;
    if (form.cpf.trim() && !isValidCpf(form.cpf)) next.cpf = cfo.invalidCpf;
    if (form.email.trim() && !isValidEmail(form.email)) next.email = cfo.invalidEmail;
    setFieldErrors(next);
    const firstError = Object.values(next)[0];
    if (firstError) {
      fb.error(firstError);
      return false;
    }
    return true;
  };

  const setDocument = (key: CFOEnrollmentDocumentType, file: File | null) => {
    if (file && file.size > MAX_DOCUMENT_SIZE) {
      fb.error(cfo.publicFormDocumentsHint);
      return;
    }
    setDocuments((prev) => {
      const next = { ...prev };
      if (file) next[key] = file;
      else delete next[key];
      return next;
    });
  };

  const handleCepBlur = async () => {
    if (!form.cep) return;
    try {
      const address = await lookupCep(form.cep);
      if (!address) {
        fb.error(cfo.invalidCep);
        return;
      }
      setForm((prev) => ({
        ...prev,
        street: address.street || prev.street,
        neighborhood: address.neighborhood || prev.neighborhood,
        city: address.city || prev.city,
        state: address.state || prev.state,
      }));
    } catch {
      fb.error(cfo.invalidCep);
    }
  };

  const selectTurma = (value: string | null) => setField('turma', value);

  const turmaOptions = (meta?.turmas ?? []).map((turma) => ({
    value: String(turma.id),
    label: [turma.name, turma.polo_name, turma.schedule_label]
      .filter(Boolean)
      .join(' · '),
  }));

  const goNext = () => {
    if (step === 0 && !validatePersonal()) return;
    setStep((current) => Math.min(3, current + 1));
  };

  const goToStep = (nextStep: number) => {
    if (nextStep > step && !validatePersonal()) return;
    setStep(nextStep);
  };

  const submit = async () => {
    if (!token) return;
    if (!validatePersonal()) {
      setStep(0);
      return;
    }
    setSubmitting(true);
    try {
      await cfoApi.publicEnrollment.submit(
        token,
        {
          turma: Number(form.turma),
          full_name: form.full_name.trim(),
          phone: form.phone.trim(),
          cpf: form.cpf.trim() || undefined,
          rg: form.rg.trim() || undefined,
          birth_date: form.birth_date || undefined,
          marital_status: form.marital_status || undefined,
          education_level: form.education_level || undefined,
          profession: form.profession.trim() || undefined,
          email: form.email.trim() || undefined,
          father_name: form.father_name.trim() || undefined,
          mother_name: form.mother_name.trim() || undefined,
          born_in_city: form.born_in_city.trim() || undefined,
          born_in_state: form.born_in_state.trim().toUpperCase() || undefined,
          cep: form.cep.trim() || undefined,
          street: form.street.trim() || undefined,
          number: form.number.trim() || undefined,
          neighborhood: form.neighborhood.trim() || undefined,
          city: form.city.trim() || undefined,
          state: form.state.trim().toUpperCase() || undefined,
          conversion_date: form.conversion_date || undefined,
          baptism_date: form.baptism_date || undefined,
          holy_spirit_baptism: form.holy_spirit_baptism,
          previous_cfo: form.previous_cfo,
          previous_cfo_course: form.previous_cfo
            ? form.previous_cfo_course.trim() || undefined
            : undefined,
          church_roles: form.church_roles.trim() || undefined,
          ministry: form.ministry.trim() || undefined,
          testimony: form.testimony.trim() || undefined,
          notes: form.notes.trim() || undefined,
        },
        documents,
      );
      setSubmitted(true);
    } catch (err) {
      fb.fromError(err);
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setForm({ ...emptyForm });
    setFieldErrors({});
    setDocuments({});
    setStep(0);
    setSubmitted(false);
  };

  const head = (
    <Head>
      <title>
        {cfo.publicFormTitle}
        {meta?.church_name ? ` · ${meta.church_name}` : ''}
      </title>
      <meta name="robots" content="noindex, nofollow" />
    </Head>
  );

  let content: ReactNode;
  if (loading) {
    content = (
      <Center py="xl">
        <Loader />
      </Center>
    );
  } else if (notFound) {
    content = (
      <Alert color="red" icon={<IconAlertCircle size={18} />}>
        {cfo.publicFormNotFound}
      </Alert>
    );
  } else if (loadError || !meta) {
    content = (
      <Alert color="red" icon={<IconAlertCircle size={18} />}>
        {cfo.publicFormLoadError}
      </Alert>
    );
  } else if (submitted) {
    content = (
      <Paper withBorder radius="md" p="xl">
        <Stack align="center" gap="sm">
          <ThemeIcon size={52} radius="xl" color="green" variant="light">
            <IconCircleCheck size={30} />
          </ThemeIcon>
          <Title order={2} ta="center">
            {cfo.publicFormSuccessTitle}
          </Title>
          <Text c="dimmed" ta="center">
            {cfo.publicFormSuccessBody}
          </Text>
          <Button variant="default" mt="sm" onClick={reset}>
            {cfo.publicFormAnother}
          </Button>
        </Stack>
      </Paper>
    );
  } else if (meta.turmas.length === 0) {
    content = (
      <Paper withBorder radius="md" p="xl">
        <Stack align="center" gap="sm">
          <ThemeIcon size={52} radius="xl" color="gray" variant="light">
            <IconFileDescription size={30} />
          </ThemeIcon>
          <Title order={2} ta="center">
            {cfo.publicFormTitle}
          </Title>
          <Text c="dimmed" ta="center">
            {cfo.publicFormClosed}
          </Text>
        </Stack>
      </Paper>
    );
  } else {
    content = (
      <Paper withBorder radius="md" p={{ base: 'md', sm: 'xl' }}>
        <Stack gap="xs" mb="lg">
          <Group justify="space-between" align="flex-start" gap="sm">
            <div>
              <Title order={1} size="h2">
                {cfo.publicFormTitle}
              </Title>
              <Text c="dimmed">{cfo.publicFormSubtitle}</Text>
            </div>
            <Badge variant="light" size="lg">
              {meta.church_name}
            </Badge>
          </Group>
          <Text size="sm" c="dimmed">
            {[meta.church_city, meta.church_state].filter(Boolean).join(' · ')}
          </Text>
        </Stack>

        <Stepper active={step} onStepClick={goToStep} allowNextStepsSelect size="sm">
          <Stepper.Step label={cfo.stepPersonal}>
            <Stack gap="sm" mt="md">
              <Select
                label={cfo.filterTurma}
                placeholder={cfo.selectTurma}
                data={turmaOptions}
                searchable
                required
                value={form.turma}
                error={fieldErrors.turma}
                onChange={selectTurma}
              />
              <TextInput
                label={cfo.fullName}
                required
                value={form.full_name}
                error={fieldErrors.full_name}
                onChange={(event) => setField('full_name', event.currentTarget.value)}
              />
              <SimpleGrid cols={{ base: 1, sm: 2 }}>
                <MaskedTextInput
                  label={cfo.cpf}
                  mask="000.000.000-00"
                  value={form.cpf}
                  error={fieldErrors.cpf}
                  onAccept={(value) => setField('cpf', value)}
                  onBlur={() =>
                    setFieldError(
                      'cpf',
                      form.cpf.trim() && !isValidCpf(form.cpf)
                        ? cfo.invalidCpf
                        : undefined,
                    )
                  }
                />
                <TextInput
                  label={cfo.rg}
                  value={form.rg}
                  onChange={(event) => setField('rg', event.currentTarget.value)}
                />
                <MaskedTextInput
                  label={cfo.phone}
                  required
                  mask="(00) 00000-0000"
                  value={form.phone}
                  error={fieldErrors.phone}
                  onAccept={(value) => setField('phone', value)}
                  onBlur={() =>
                    setFieldError(
                      'phone',
                      form.phone.trim()
                        ? onlyDigits(form.phone).length < 10
                          ? cfo.invalidPhone
                          : undefined
                        : cfo.required,
                    )
                  }
                />
                <DateInput
                  label={cfo.birthDate}
                  valueFormat="DD/MM/YYYY"
                  locale={locale}
                  value={form.birth_date ? new Date(`${form.birth_date}T00:00:00`) : null}
                  onChange={(value) => setField('birth_date', toISO(value) ?? '')}
                />
                <Select
                  label={cfo.maritalStatus}
                  data={MARITAL_STATUS_OPTIONS}
                  clearable
                  value={form.marital_status || null}
                  onChange={(value) => setField('marital_status', value ?? '')}
                />
                <Select
                  label={cfo.education}
                  data={EDUCATION_LEVEL_OPTIONS}
                  clearable
                  value={form.education_level || null}
                  onChange={(value) => setField('education_level', value ?? '')}
                />
                <TextInput
                  label={cfo.profession}
                  value={form.profession}
                  onChange={(event) => setField('profession', event.currentTarget.value)}
                />
                <TextInput
                  label={cfo.email}
                  type="email"
                  value={form.email}
                  error={fieldErrors.email}
                  onChange={(event) => setField('email', event.currentTarget.value)}
                  onBlur={() =>
                    setFieldError(
                      'email',
                      form.email.trim() && !isValidEmail(form.email)
                        ? cfo.invalidEmail
                        : undefined,
                    )
                  }
                />
              </SimpleGrid>
            </Stack>
          </Stepper.Step>

          <Stepper.Step label={cfo.stepChurch}>
            <Stack gap="sm" mt="md">
              <SimpleGrid cols={{ base: 1, sm: 2 }}>
                <TextInput
                  label={cfo.fatherName}
                  value={form.father_name}
                  onChange={(event) => setField('father_name', event.currentTarget.value)}
                />
                <TextInput
                  label={cfo.motherName}
                  value={form.mother_name}
                  onChange={(event) => setField('mother_name', event.currentTarget.value)}
                />
                <TextInput
                  label={cfo.bornInCity}
                  value={form.born_in_city}
                  onChange={(event) => setField('born_in_city', event.currentTarget.value)}
                />
                <TextInput
                  label={cfo.bornInState}
                  maxLength={2}
                  value={form.born_in_state}
                  onChange={(event) =>
                    setField('born_in_state', event.currentTarget.value.toUpperCase())
                  }
                />
              </SimpleGrid>
              <Divider label={cfo.address} />
              <SimpleGrid cols={{ base: 1, sm: 2 }}>
                <MaskedTextInput
                  label={cfo.cep}
                  mask="00000-000"
                  value={form.cep}
                  onAccept={(value) => setField('cep', value)}
                  onBlur={handleCepBlur}
                />
                <TextInput
                  label={cfo.street}
                  value={form.street}
                  onChange={(event) => setField('street', event.currentTarget.value)}
                />
                <TextInput
                  label={cfo.number}
                  value={form.number}
                  onChange={(event) => setField('number', event.currentTarget.value)}
                />
                <TextInput
                  label={cfo.neighborhood}
                  value={form.neighborhood}
                  onChange={(event) => setField('neighborhood', event.currentTarget.value)}
                />
                <TextInput
                  label={cfo.city}
                  value={form.city}
                  onChange={(event) => setField('city', event.currentTarget.value)}
                />
                <TextInput
                  label={cfo.state}
                  maxLength={2}
                  value={form.state}
                  onChange={(event) =>
                    setField('state', event.currentTarget.value.toUpperCase())
                  }
                />
                <DateInput
                  label={cfo.conversionDate}
                  valueFormat="DD/MM/YYYY"
                  locale={locale}
                  value={
                    form.conversion_date
                      ? new Date(`${form.conversion_date}T00:00:00`)
                      : null
                  }
                  onChange={(value) => setField('conversion_date', toISO(value) ?? '')}
                />
                <DateInput
                  label={cfo.baptismDate}
                  valueFormat="DD/MM/YYYY"
                  locale={locale}
                  value={
                    form.baptism_date ? new Date(`${form.baptism_date}T00:00:00`) : null
                  }
                  onChange={(value) => setField('baptism_date', toISO(value) ?? '')}
                />
              </SimpleGrid>
            </Stack>
          </Stepper.Step>

          <Stepper.Step label={cfo.stepDocuments}>
            <Stack gap="sm" mt="md">
              <Checkbox
                label={cfo.holySpirit}
                checked={form.holy_spirit_baptism}
                onChange={(event) =>
                  setField('holy_spirit_baptism', event.currentTarget.checked)
                }
              />
              <Checkbox
                label={cfo.previousCfo}
                checked={form.previous_cfo}
                onChange={(event) => setField('previous_cfo', event.currentTarget.checked)}
              />
              {form.previous_cfo && (
                <TextInput
                  label={cfo.previousCourse}
                  value={form.previous_cfo_course}
                  onChange={(event) =>
                    setField('previous_cfo_course', event.currentTarget.value)
                  }
                />
              )}
              <TextInput
                label={cfo.churchRoles}
                value={form.church_roles}
                onChange={(event) => setField('church_roles', event.currentTarget.value)}
              />
              <TextInput
                label={cfo.ministry}
                value={form.ministry}
                onChange={(event) => setField('ministry', event.currentTarget.value)}
              />
              <Textarea
                label={cfo.testimony}
                minRows={3}
                value={form.testimony}
                onChange={(event) => setField('testimony', event.currentTarget.value)}
              />
              <Divider label={cfo.publicFormOptionalDocuments} />
              <Text size="xs" c="dimmed">
                {cfo.publicFormDocumentsHint}
              </Text>
              <SimpleGrid cols={{ base: 1, sm: 2 }}>
                {meta.documents.map((key) => (
                  <FileInput
                    key={key}
                    label={cfoDocLabel(key, cfo)}
                    placeholder={cfo.publicFormOptionalDocuments}
                    accept=".pdf,.png,.jpg,.jpeg,.webp"
                    clearable
                    value={documents[key] ?? null}
                    onChange={(file) => setDocument(key, file)}
                  />
                ))}
              </SimpleGrid>
            </Stack>
          </Stepper.Step>

          <Stepper.Step label={cfo.stepReview}>
            <Stack gap="sm" mt="md">
              <Text size="sm">
                <b>{cfo.fullName}:</b> {form.full_name}
              </Text>
              <Text size="sm">
                <b>{cfo.filterTurma}:</b>{' '}
                {meta.turmas.find((turma) => String(turma.id) === form.turma)?.name ??
                  '-'}
              </Text>
              <Text size="sm">
                <b>{cfo.phone}:</b> {form.phone || '-'}
              </Text>
              <Text size="sm">
                <b>{cfo.email}:</b> {form.email || '-'}
              </Text>
              <Text size="sm">
                <b>{cfo.address}:</b>{' '}
                {[form.street, form.number, form.neighborhood, form.city, form.state]
                  .filter(Boolean)
                  .join(', ') || '-'}
              </Text>
              <Textarea
                label={cfo.notes}
                minRows={2}
                value={form.notes}
                onChange={(event) => setField('notes', event.currentTarget.value)}
              />
              <Divider my="xs" />
              <Group justify="flex-end">
                <Button
                  leftSection={<IconSend size={16} />}
                  loading={submitting}
                  onClick={submit}
                >
                  {submitting ? cfo.publicFormSubmitting : cfo.publicFormSubmit}
                </Button>
              </Group>
            </Stack>
          </Stepper.Step>
        </Stepper>

        <Group justify="space-between" mt="xl">
          <Button
            variant="default"
            disabled={step === 0 || submitting}
            onClick={() => setStep((current) => Math.max(0, current - 1))}
          >
            {cfo.back}
          </Button>
          {step < 3 && <Button onClick={goNext}>{cfo.next}</Button>}
        </Group>
      </Paper>
    );
  }

  return (
    <>
      {head}
      <Container size="sm" py={{ base: 'md', sm: 'xl' }}>
        {content}
      </Container>
    </>
  );
}
