import React, { useEffect, useRef, useState } from 'react';
import {
  ActionIcon,
  Button,
  Container,
  Divider,
  Grid,
  Group,
  Loader,
  Paper,
  Progress,
  ScrollArea,
  Select,
  SimpleGrid,
  Skeleton,
  Stack,
  Stepper,
  Switch,
  Table,
  Text,
  TextInput,
  Textarea,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { IconBuildingChurch, IconCheck, IconSend } from '@tabler/icons-react';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { publicFormApi } from '../../api/accounts';
import { useLanguage } from '../../i18n';
import { useFeedback } from '../../hooks/useFeedback';
import { DEFAULT_CARD_CONFIG } from '../../hooks/useChurchCardConfig';
import ImageUpload from '../../components/ImageUpload';
import MemberCard from '../../components/MemberCard';
import RelativesFormSection from '../../components/RelativesFormSection';
import { SkeletonFormFields } from '../../components/LoadingSkeleton';
import {
  hasFullName,
  isValidCpf,
  isValidEmail,
  maskCep,
  maskCpf,
  maskPhone,
  toISO,
  toSentenceCase,
  toUpperCamelWords,
} from '../../utils/format';
import type {
  AdministrativeRole,
  Gender,
  Kinship,
  Member,
  MinisterialRole,
  PublicFormMeta,
  PublicFormPrefill,
} from '../../types';
import { useIsMobile } from '../../hooks/useIsMobile';
import {
  buildMemberGeocodeQuery,
  geocodeMemberAddress,
} from '../../utils/memberGeocode';

interface RelativeForm {
  name: string;
  kinship: Kinship | '';
  birth_date: Date | null;
  phone: string;
}

type GeocodeUiStatus = 'idle' | 'searching' | 'found' | 'not_found' | 'manual';

interface FormValues {
  photo: string | null;
  name: string;
  phone: string;
  email: string;
  birth_date: Date | null;
  baptism_date: Date | null;
  cpf: string;
  born_in_city: string;
  born_in_state: string;
  profession: string;
  gender: Gender | '';
  ministerial_role: MinisterialRole | '';
  administrative_role: AdministrativeRole | '';
  is_leader: boolean;
  leader_area: string;
  leader_area_other: string;
  education_level: string | null;
  marital_status: string | null;
  marriage_date: Date | null;
  father_name: string;
  mother_name: string;
  church_entry: string | null;
  church_entry_other: string;
  street: string;
  number: string;
  complement: string;
  neighborhood: string;
  city: string;
  state: string;
  cep: string;
  latitude: number | null;
  longitude: number | null;
  location_source: 'UNKNOWN' | 'MANUAL' | 'GEOCODED';
  notes: string;
  relatives: RelativeForm[];
}

const EMPTY_FORM: FormValues = {
  photo: null,
  name: '',
  phone: '',
  email: '',
  birth_date: null,
  baptism_date: null,
  cpf: '',
  born_in_city: '',
  born_in_state: '',
  profession: '',
  gender: '',
  ministerial_role: 'MEMBRO',
  administrative_role: '',
  is_leader: false,
  leader_area: '',
  leader_area_other: '',
  education_level: null,
  marital_status: null,
  marriage_date: null,
  father_name: '',
  mother_name: '',
  church_entry: null,
  church_entry_other: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
  cep: '',
  latitude: null,
  longitude: null,
  location_source: 'UNKNOWN',
  notes: '',
  relatives: [],
};

const isoToDate = (iso: string | null | undefined): Date | null => {
  if (!iso) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : null;
};

const toDateValue = (
  value: Date | string | number | null | undefined
): Date | null => {
  if (!value) return null;
  if (value instanceof Date) return value;
  return typeof value === 'string' ? isoToDate(value) : null;
};

const buildCompletionValues = (prefill: PublicFormPrefill): FormValues => ({
  ...EMPTY_FORM,
  photo: prefill.photo || null,
  name: prefill.name || '',
  phone: maskPhone(prefill.phone || ''),
  email: prefill.email || '',
  birth_date: toDateValue(prefill.birth_date),
  baptism_date: toDateValue(prefill.baptism_date),
  cpf: maskCpf(prefill.cpf || ''),
  born_in_city: prefill.born_in_city || '',
  born_in_state: prefill.born_in_state || '',
  profession: prefill.profession || '',
  gender: prefill.gender || '',
  ministerial_role: (prefill.ministerial_role as MinisterialRole | '') || 'MEMBRO',
  administrative_role:
    (prefill.administrative_role as AdministrativeRole | '') || '',
  is_leader: !!prefill.is_leader,
  leader_area: prefill.leader_area
    ? String(prefill.leader_area)
    : prefill.leader_area_other
      ? '__OTHER__'
      : '',
  leader_area_other: prefill.leader_area_other || '',
  education_level: prefill.education_level || null,
  marital_status: prefill.marital_status || null,
  marriage_date: toDateValue(prefill.marriage_date),
  father_name: prefill.father_name || '',
  mother_name: prefill.mother_name || '',
  church_entry: prefill.church_entry || null,
  church_entry_other: prefill.church_entry_other || '',
  street: prefill.street || '',
  number: prefill.number || '',
  complement: prefill.complement || '',
  neighborhood: prefill.neighborhood || '',
  city: prefill.city || '',
  state: prefill.state || '',
  cep: maskCep(prefill.cep || ''),
  latitude: typeof prefill.latitude === 'number' ? prefill.latitude : null,
  longitude: typeof prefill.longitude === 'number' ? prefill.longitude : null,
  location_source: prefill.location_source || 'UNKNOWN',
  notes: prefill.notes || '',
  relatives: (prefill.relatives || []).map((relative) => ({
    name: relative.name || '',
    kinship: (relative.kinship || '') as Kinship | '',
    birth_date: toDateValue(relative.birth_date),
    phone: maskPhone(relative.phone || ''),
  })),
});

export default function PublicMemberFormPage() {
  const { t, locale } = useLanguage();
  const fb = useFeedback();
  const isMobile = useIsMobile();
  const router = useRouter();
  const hash = typeof router.query.hash === 'string' ? router.query.hash : '';

  const [meta, setMeta] = useState<PublicFormMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [step, setStep] = useState(0);
  const [cepLoading, setCepLoading] = useState(false);
  const geoSeqRef = useRef(0);
  const geoAddressRef = useRef('');
  const [geocodeUiStatus, setGeocodeUiStatus] =
    useState<GeocodeUiStatus>('idle');

  const form = useForm<FormValues>({
    initialValues: EMPTY_FORM,
    validate: {
      name: (v) => (hasFullName(v) ? null : t.membersPage.fullNameRequired),
      church_entry_other: (v, values) =>
        values.church_entry === 'OUTRO' && !v.trim().length
          ? t.membersPage.churchEntryOtherRequired
          : null,
    },
  });

  useEffect(() => {
    if (!hash) return;
    let active = true;
    setLoading(true);
    setError(false);
    publicFormApi
      .get(hash)
      .then((data) => {
        if (!active) return;
        setMeta(data);
        if (data.mode === 'completion' && data.prefill) {
          const initial = buildCompletionValues(data.prefill);
          form.setValues(initial);
          geoSeqRef.current += 1;
          geoAddressRef.current = buildMemberGeocodeQuery(initial);
          setGeocodeUiStatus(
            initial.latitude !== null && initial.longitude !== null
              ? initial.location_source === 'MANUAL'
                ? 'manual'
                : 'found'
              : data.prefill.geocode_status === 'NOT_FOUND' ||
                  data.prefill.geocode_status === 'ERROR' ||
                  !geoAddressRef.current
                ? 'not_found'
                : 'idle'
          );
        } else if (data.type === 'member' && data.member_name) {
          form.setFieldValue('name', data.member_name);
        }
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hash]);

  const educationOptions = [
    { value: 'SEM_ESCOLARIDADE', label: t.membersPage.noSchooling },
    { value: 'FUNDAMENTAL', label: t.membersPage.fundamental },
    { value: 'MEDIO_INCOMPLETO', label: t.membersPage.highSchoolIncomplete },
    { value: 'MEDIO', label: t.membersPage.highSchool },
    { value: 'SUPERIOR_INCOMPLETO', label: t.membersPage.collegeIncomplete },
    { value: 'SUPERIOR', label: t.membersPage.college },
    { value: 'POS_GRADUACAO', label: t.membersPage.graduate },
  ];

  const genderOptions = [
    { value: 'M', label: t.membersPage.genderMale },
    { value: 'F', label: t.membersPage.genderFemale },
  ];

  const ministerialRoleOptions = [
    { value: 'MEMBRO', label: t.membersPage.ministerialRoleMember },
    { value: 'AUXILIAR', label: t.membersPage.ministerialRoleAuxiliar },
    { value: 'DIACONO', label: t.membersPage.ministerialRoleDiacono },
    { value: 'DIACONISA', label: t.membersPage.ministerialRoleDiaconisa },
    { value: 'MISSIONARIO', label: t.membersPage.ministerialRoleMissionario },
    { value: 'EVANGELISTA', label: t.membersPage.ministerialRoleEvangelista },
    { value: 'PASTOR', label: t.membersPage.ministerialRolePastor },
    { value: 'PASTORA', label: t.membersPage.ministerialRolePastora },
    { value: 'BISPO', label: t.membersPage.ministerialRoleBispo },
  ];

  const administrativeRoleOptions = [
    { value: 'PRESIDENTE', label: t.membersPage.adminRolePresidente },
    { value: 'VICE_PRESIDENTE', label: t.membersPage.adminRoleVicePresidente },
    { value: 'SECRETARIO', label: t.membersPage.adminRoleSecretario },
    { value: 'TESOUREIRO', label: t.membersPage.adminRoleTesoureiro },
    { value: 'CONSELHO_FISCAL', label: t.membersPage.adminRoleConselhoFiscal },
    { value: 'CONSELHO_GERAL', label: t.membersPage.adminRoleConselhoGeral },
    { value: 'SUPERINTENDENTE_NACIONAL', label: t.membersPage.adminRoleSuperintendenteNacional },
    { value: 'SUPERVISOR_REGIONAL', label: t.membersPage.adminRoleSupervisorRegional },
    { value: 'DIRETOR', label: t.membersPage.adminRoleDiretor },
    { value: 'COORDENADOR', label: t.membersPage.adminRoleCoordenador },
  ];

  const leaderAreaOptions = [
    ...(meta?.leader_area_options || []).map((area) => ({
      value: String(area.id),
      label: area.name,
    })),
    { value: '__OTHER__', label: t.membersPage.otherOption },
  ];

  const maritalOptions = [
    { value: 'SOLTEIRO', label: t.membersPage.single },
    { value: 'CASADO', label: t.membersPage.married },
    { value: 'UNIAO_ESTAVEL', label: t.membersPage.stableUnion },
    { value: 'SEPARADO', label: t.membersPage.separated },
    { value: 'DIVORCIADO', label: t.membersPage.divorced },
    { value: 'VIUVO', label: t.membersPage.widower },
  ];

  const churchEntryOptions = [
    {
      value: 'ACLAMACAO',
      label: `${t.membersPage.entryAclamacao}${t.membersPage.entryAclamacaoSuffix}`,
    },
    { value: 'BATISMO', label: t.membersPage.entryBatismo },
    { value: 'RECONCILIACAO', label: t.membersPage.entryReconciliacao },
    { value: 'TRANSFERENCIA', label: t.membersPage.entryTransferencia },
    { value: 'ECC', label: t.membersPage.entryEcc },
    { value: 'CONVITE', label: t.membersPage.entryConvite },
    { value: 'EJC', label: t.membersPage.entryEjc },
    { value: 'GC', label: t.membersPage.entryGc },
    { value: 'OUTRO', label: t.membersPage.entryOther },
  ];

  const kinshipOptions = [
    { value: 'CONJUGE', label: t.membersPage.kinshipSpouse },
    { value: 'PAI', label: t.membersPage.kinshipFather },
    { value: 'MAE', label: t.membersPage.kinshipMother },
    { value: 'FILHO', label: t.membersPage.kinshipChild },
    { value: 'IRMAO', label: t.membersPage.kinshipSibling },
    { value: 'AVO', label: t.membersPage.kinshipGrandparent },
    { value: 'NETO', label: t.membersPage.kinshipGrandchild },
    { value: 'OUTRO', label: t.membersPage.kinshipOther },
  ];

  const addRelative = () => {
    form.setFieldValue('relatives', [
      ...form.values.relatives,
      { name: '', kinship: '', birth_date: null, phone: '' },
    ]);
  };

  const removeRelative = (index: number) => {
    form.setFieldValue(
      'relatives',
      form.values.relatives.filter((_, i) => i !== index)
    );
  };

  const handleCepBlur = async (cepValue: string) => {
    const clean = cepValue.replace(/\D/g, '');
    if (clean.length !== 8) return;
    setCepLoading(true);
    try {
      const res = await fetch(`https://viacep.com.br/ws/${clean}/json/`);
      if (!res.ok) throw new Error('viacep');
      const data = await res.json();
      if (data.erro) {
        fb.error(t.registerPage.cepError);
      } else if (data.uf) {
        form.setFieldValue('street', data.logradouro || '');
        form.setFieldValue('neighborhood', data.bairro || '');
        form.setFieldValue('city', data.localidade || '');
        form.setFieldValue('state', data.uf || '');
      } else {
        fb.error(t.registerPage.cepError);
      }
    } catch {
      fb.error(t.registerPage.cepError);
    } finally {
      setCepLoading(false);
    }
  };

  const maybeGeocodeAddressStep = () => {
    const key = buildMemberGeocodeQuery(form.values);
    if (!key) {
      setGeocodeUiStatus('not_found');
      return;
    }
    if (
      geoAddressRef.current === key &&
      form.values.latitude !== null &&
      form.values.longitude !== null
    ) {
      return;
    }
    if (
      form.values.location_source === 'MANUAL' &&
      form.values.latitude !== null &&
      form.values.longitude !== null
    ) {
      setGeocodeUiStatus('manual');
      return;
    }
    geoAddressRef.current = key;
    const seq = ++geoSeqRef.current;
    setGeocodeUiStatus('searching');
    void geocodeMemberAddress(form.values).then((result) => {
      if (seq !== geoSeqRef.current) return;
      if (result.status !== 'found' || !result.coordinates) {
        setGeocodeUiStatus('not_found');
        return;
      }
      form.setFieldValue('latitude', result.coordinates.latitude);
      form.setFieldValue('longitude', result.coordinates.longitude);
      form.setFieldValue('location_source', 'GEOCODED');
      setGeocodeUiStatus('found');
    });
  };

  const next = () => {
    let valid = true;
    const res = form.validate();
    if (res.hasErrors) valid = false;

    if (step === 0) {
      if (!valid) return;
      const phoneDigits = (form.values.phone || '').replace(/\D/g, '');
      if (phoneDigits.length && phoneDigits.length < 10) {
        valid = false;
        form.setFieldError('phone', t.membersPage.phoneInvalid);
      }
      const cpfValue = form.values.cpf;
      if (cpfValue.replace(/\D/g, '').length && !isValidCpf(cpfValue)) {
        valid = false;
        form.setFieldError('cpf', t.membersPage.cpfInvalid);
      }
      const emailValue = form.values.email;
      if (emailValue.trim() && !isValidEmail(emailValue)) {
        valid = false;
        form.setFieldError('email', t.email || t.membersPage.email);
      }
    }

    if (step === 3) {
      form.values.relatives.forEach((r, i) => {
        const filled =
          r.name.trim() || r.kinship || r.phone.trim() || r.birth_date;
        if (!filled) return;
        if (!r.name.trim()) {
          valid = false;
          form.setFieldError(`relatives.${i}.name`, t.membersPage.name);
        }
        if (!r.kinship) {
          valid = false;
          form.setFieldError(
            `relatives.${i}.kinship`,
            t.membersPage.relativeKinship
          );
        }
      });
    }

    if (step === 2) {
      const cepDigits = (form.values.cep || '').replace(/\D/g, '');
      if (cepDigits.length && cepDigits.length !== 8) {
        valid = false;
        form.setFieldError('cep', t.membersPage.addressCep);
      }
    }

    if (valid) {
      if (step === 2) maybeGeocodeAddressStep();
      setStep((s) => Math.min(s + 1, 4));
    }
  };

  const back = () => setStep((s) => Math.max(s - 1, 0));

  const buildPayload = (): Record<string, unknown> => ({
    name: toUpperCamelWords(form.values.name),
    phone: form.values.phone.replace(/\D/g, ''),
    email: form.values.email.trim(),
    birth_date: toISO(form.values.birth_date) ?? null,
    baptism_date:
      form.values.church_entry === 'BATISMO'
        ? toISO(form.values.baptism_date) ?? null
        : null,
    cpf: form.values.cpf.trim(),
    rg: meta?.mode === 'completion' ? (meta.prefill?.rg || '') : '',
    born_in_city: toUpperCamelWords(form.values.born_in_city.trim()),
    born_in_state: form.values.born_in_state.trim().toUpperCase(),
    profession: toUpperCamelWords(form.values.profession.trim()),
    gender: form.values.gender,
    ministerial_role: form.values.ministerial_role || 'MEMBRO',
    administrative_role: form.values.administrative_role,
    is_leader: form.values.is_leader,
    leader_area:
      form.values.is_leader &&
      form.values.leader_area &&
      form.values.leader_area !== '__OTHER__'
        ? Number(form.values.leader_area)
        : null,
    leader_area_other:
      form.values.is_leader && form.values.leader_area === '__OTHER__'
        ? toUpperCamelWords(form.values.leader_area_other.trim())
        : '',
    education_level: form.values.education_level || '',
    marital_status: form.values.marital_status || '',
    marriage_date:
      form.values.marital_status === 'CASADO'
        ? toISO(form.values.marriage_date) ?? null
        : null,
    father_name: toUpperCamelWords(form.values.father_name.trim()),
    mother_name: toUpperCamelWords(form.values.mother_name.trim()),
    church_entry: form.values.church_entry || '',
    church_entry_other:
      form.values.church_entry === 'OUTRO'
        ? toUpperCamelWords(form.values.church_entry_other.trim())
        : '',
    photo: form.values.photo ?? '',
    photo_removed:
      meta?.mode === 'completion' && !form.values.photo && !!meta.prefill?.photo,
    street: toUpperCamelWords(form.values.street.trim()),
    number: form.values.number.trim(),
    complement: toUpperCamelWords(form.values.complement.trim()),
    neighborhood: toUpperCamelWords(form.values.neighborhood.trim()),
    city: toUpperCamelWords(form.values.city.trim()),
    state: form.values.state.trim().toUpperCase(),
    cep: form.values.cep.replace(/\D/g, ''),
    latitude: form.values.latitude,
    longitude: form.values.longitude,
    location_source: form.values.location_source,
    notes: toSentenceCase(form.values.notes),
    relatives: form.values.relatives
      .filter(
        (r) => r.name.trim() || r.kinship || r.phone.trim() || r.birth_date,
      )
      .map((r) => ({
        name: toUpperCamelWords(r.name),
        kinship: r.kinship,
        birth_date: toISO(r.birth_date) ?? null,
        phone: r.phone.replace(/\D/g, ''),
      })),
  });

  const handleSubmit = async () => {
    setSubmitting(true);
    try {
      await publicFormApi.submit(hash, buildPayload());
      setSubmitted(true);
    } catch (err) {
      fb.fromError(err, t.common.toast.operationFailed);
    } finally {
      setSubmitting(false);
    }
  };

  const entryLabel =
    churchEntryOptions.find((o) => o.value === form.values.church_entry)
      ?.label ?? '';
  const entryDisplay =
    form.values.church_entry === 'OUTRO' && form.values.church_entry_other
      ? form.values.church_entry_other
      : entryLabel;
  const maritalLabel =
    maritalOptions.find((o) => o.value === form.values.marital_status)
      ?.label ?? '';
  const stepTitles = [
    t.membersPage.stepPersonal,
    t.membersPage.stepMinistry,
    t.membersPage.addressTitle,
    t.membersPage.stepFamily,
    t.membersPage.stepCard,
  ];

  const previewMember: Member = {
    id: 0,
    church: 0,
    name: form.values.name,
    phone: form.values.phone,
    email: form.values.email,
    birth_date: toISO(form.values.birth_date) ?? null,
    baptism_date:
      form.values.church_entry === 'BATISMO'
        ? toISO(form.values.baptism_date) ?? null
        : null,
    cpf: form.values.cpf,
    rg: meta?.mode === 'completion' ? meta.prefill?.rg || '' : '',
    born_in_city: form.values.born_in_city,
    born_in_state: form.values.born_in_state,
    profession: form.values.profession,
    gender: form.values.gender,
    ministerial_role: form.values.ministerial_role || 'MEMBRO',
    administrative_role: form.values.administrative_role,
    is_leader: form.values.is_leader,
    leader_area:
      form.values.leader_area && form.values.leader_area !== '__OTHER__'
        ? Number(form.values.leader_area)
        : null,
    leader_area_other: form.values.leader_area_other,
    education_level: (form.values.education_level || '') as Member['education_level'],
    education_level_display:
      educationOptions.find((option) => option.value === form.values.education_level)?.label || '',
    marital_status: (form.values.marital_status || '') as Member['marital_status'],
    marital_status_display: maritalLabel,
    marriage_date:
      form.values.marital_status === 'CASADO'
        ? toISO(form.values.marriage_date) ?? null
        : null,
    father_name: form.values.father_name,
    mother_name: form.values.mother_name,
    card_number: meta?.card_number || null,
    card_physical_received: false,
    card_digital_sent: false,
    card_digital_received: false,
    church_entry: (form.values.church_entry || '') as Member['church_entry'],
    church_entry_display: entryDisplay,
    church_entry_other: form.values.church_entry_other,
    ministry_areas: [],
    ministry_areas_display: [],
    photo: form.values.photo,
    status: 'ACTIVE',
    status_display: '',
    notes: form.values.notes,
    street: form.values.street,
    number: form.values.number,
    complement: form.values.complement,
    neighborhood: form.values.neighborhood,
    city: form.values.city,
    state: form.values.state,
    cep: form.values.cep,
    latitude: form.values.latitude,
    longitude: form.values.longitude,
    location_source: form.values.location_source,
    relatives: [],
    qr_hash: meta?.qr_hash ?? null,
    created_at: '',
    updated_at: '',
  };

  const hasGeocodeAddress = Boolean(buildMemberGeocodeQuery(form.values));
  const geocodeStatusText =
    geocodeUiStatus === 'searching'
      ? t.memberMap.geocoding
      : geocodeUiStatus === 'found'
        ? t.memberMap.geocodeFound
        : geocodeUiStatus === 'manual'
          ? t.memberMap.sourceManual
          : geocodeUiStatus === 'not_found'
            ? hasGeocodeAddress
              ? t.memberMap.reasonNotFound
              : t.memberMap.reasonNoAddress
            : hasGeocodeAddress
              ? t.memberMap.coordsNone
              : t.memberMap.reasonNoAddress;
  const geocodeStatusColor =
    geocodeUiStatus === 'not_found'
      ? 'orange'
      : geocodeUiStatus === 'found'
        ? 'teal'
        : 'dimmed';

    if (loading) {
      return (
        <Container size="lg" py="xl">
          <Paper withBorder radius="md" p="md" mb="md" bg="gray.0">
            <Group gap="sm" wrap="nowrap">
              <Skeleton circle radius="xl" height={40} width={40} style={{ flexShrink: 0 }} />
              <Stack gap={4} style={{ minWidth: 0 }}>
                <Skeleton height={20} width="56%" radius="sm" />
                <Skeleton height={12} width="38%" radius="sm" />
              </Stack>
            </Group>
            <Stack gap={7} mt="sm">
              <Skeleton height={12} width="92%" radius="sm" />
              <Skeleton height={12} width="64%" radius="sm" />
            </Stack>
          </Paper>

          <Paper withBorder radius="md" p="md">
            <Group gap="xs" mb="md" wrap="nowrap">
              {Array.from({ length: Math.max(stepTitles.length, 3) }).map((_, i) => (
                <Skeleton key={i} height={28} width={104} radius="xl" />
              ))}
            </Group>
            <SkeletonFormFields count={4} cols={{ base: 1, sm: 2 }} />
          </Paper>
        </Container>
      );
    }

  if (error || !meta) {
    return (
      <Container size="sm" py="xl">
        <Paper withBorder radius="md" p="xl" ta="center">
          <Text size="lg">{t.publicForm.invalid}</Text>
        </Paper>
      </Container>
    );
  }

  return (
    <>
      <Head>
        <title>
          {meta.church_name} • {t.publicForm.title}
        </title>
      </Head>
      <Container size="lg" py="xl">
        <Paper withBorder radius="md" p="md" mb="md" bg="gray.0">
          <Group gap="sm">
            <ThemeIcon size="xl" radius="xl" color="teal" variant="light">
              <IconBuildingChurch size={26} />
            </ThemeIcon>
            <Stack gap={0}>
              <Title order={3}>{meta.church_name}</Title>
              <Text size="sm" c="dimmed">
                {t.publicForm.title} • {meta.church_city}/{meta.church_state}
              </Text>
            </Stack>
          </Group>
          <Text size="sm" mt="sm" c="dimmed">
            {meta.mode === 'completion'
              ? t.publicForm.completionNote.replace('{church}', meta.church_name)
              : meta.type === 'member'
                ? t.publicForm.memberNote.replace('{church}', meta.church_name)
                : t.publicForm.candidateNote.replace('{church}', meta.church_name)}
          </Text>
          {meta.type === 'member' && meta.member_name && (
            <Text size="sm" mt="xs">
              {t.publicForm.alreadyMember
                .replace('{name}', meta.member_name)
                .replace('{card}', meta.card_number || '—')}
            </Text>
          )}
        </Paper>

        {submitted ? (
          <Paper withBorder radius="md" p="xl" ta="center">
            <ThemeIcon size={56} radius="xl" color="green" variant="light" mx="auto">
              <IconCheck size={28} />
            </ThemeIcon>
            <Title order={3} mt="md">
              {meta.mode === 'completion'
                ? t.publicForm.completionSuccessTitle
                : t.publicForm.successTitle}
            </Title>
            <Text size="sm" c="dimmed" mt="xs">
              {meta.mode === 'completion'
                ? t.publicForm.completionSuccessBody
                : t.publicForm.successBody}
            </Text>
            <Text size="xs" c="dimmed" mt="xs">
              {meta.mode === 'completion'
                ? t.publicForm.completionPrivacyNote
                : t.publicForm.privacyNote}
            </Text>
            {meta.mode !== 'completion' ? (
              <Button
                variant="default"
                mt="md"
                onClick={() => {
                  setSubmitted(false);
                  form.setValues(EMPTY_FORM);
                  geoSeqRef.current += 1;
                  geoAddressRef.current = '';
                  form.clearErrors();
                  setStep(0);
                }}
              >
                {t.publicForm.submitAgain}
              </Button>
            ) : null}
          </Paper>
        ) : (
          <Paper withBorder radius="md" p="md">
            {isMobile ? (
              <Stack gap={4} mb="md">
                <Text size="sm" fw={600}>
                  Passo {step + 1} de {stepTitles.length}: {stepTitles[step]}
                </Text>
                <Progress value={((step + 1) / stepTitles.length) * 100} size="xs" />
              </Stack>
            ) : null}
            <Stepper
              active={step}
              onStepClick={setStep}
              allowNextStepsSelect={false}
              color="teal"
              size="sm"
              styles={isMobile ? { steps: { display: 'none' } } : undefined}
            >
              <Stepper.Step label={t.membersPage.stepPersonal}>
                <ScrollArea.Autosize mah={520} type="auto">
                  <Stack gap="md" pt="xs">
                    <Grid>
                      <Grid.Col span={{ base: 12, sm: 4 }}>
                        <ImageUpload
                          label={t.membersPage.photo}
                          placeholder={t.membersPage.photoHint}
                          value={form.values.photo}
                          onChange={(dataUrl) =>
                            form.setFieldValue('photo', dataUrl)
                          }
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, sm: 8 }}>
                        <Stack gap="sm">
                          <TextInput
                            label={t.membersPage.fullNameLabel}
                            placeholder={t.membersPage.fullNamePlaceholder}
                            required
                            data-testid="pf-name"
                            {...form.getInputProps('name')}
                          />
                          <SimpleGrid cols={{ base: 1, sm: 2 }}>
                            <TextInput
                              label={t.membersPage.phone}
                              data-testid="pf-phone"
                              placeholder="(00) 00000-0000"
                              maxLength={15}
                              value={form.values.phone}
                              onChange={(e) =>
                                form.setFieldValue(
                                  'phone',
                                  maskPhone(e.currentTarget.value),
                                )
                              }
                              error={form.errors.phone}
                            />
                            <TextInput
                              label={t.membersPage.email}
                              data-testid="pf-email"
                              {...form.getInputProps('email')}
                            />
                          </SimpleGrid>
                          <SimpleGrid cols={{ base: 1, sm: 2 }}>
                            <TextInput
                              label={t.membersPage.cpf}
                              data-testid="pf-cpf"
                              placeholder="000.000.000-00"
                              maxLength={14}
                              value={form.values.cpf}
                              onChange={(e) =>
                                form.setFieldValue(
                                  'cpf',
                                  maskCpf(e.currentTarget.value),
                                )
                              }
                              error={form.errors.cpf}
                            />
                            <Select
                              label={t.membersPage.gender}
                              placeholder={t.membersPage.genderPlaceholder}
                              clearable
                              data={genderOptions}
                              data-testid="pf-gender"
                              {...form.getInputProps('gender')}
                            />
                          </SimpleGrid>
                          <SimpleGrid cols={{ base: 1, sm: 2 }}>
                            <DateInput
                              label={t.membersPage.birthDate}
                              data-testid="pf-birth_date"
                              locale={locale}
                              valueFormat="DD/MM/YYYY"
                              clearable
                              value={form.values.birth_date}
                              onChange={(value) =>
                                form.setFieldValue(
                                  'birth_date',
                                  toDateValue(value),
                                )
                              }
                              error={form.errors.birth_date}
                            />
                            <TextInput
                              label={t.membersPage.bornInCity}
                              data-testid="pf-born_in_city"
                              {...form.getInputProps('born_in_city')}
                            />
                          </SimpleGrid>
                          <SimpleGrid cols={{ base: 1, sm: 2 }}>
                            <TextInput
                              label={t.membersPage.bornInState}
                              maxLength={2}
                              data-testid="pf-born_in_state"
                              {...form.getInputProps('born_in_state')}
                            />
                            <TextInput
                              label={t.membersPage.profession}
                              data-testid="pf-profession"
                              {...form.getInputProps('profession')}
                            />
                          </SimpleGrid>
                          <Select
                            label={t.membersPage.educationLevel}
                            placeholder={t.membersPage.educationLevel}
                            data={educationOptions}
                            clearable
                            searchable
                            data-testid="pf-education_level"
                            {...form.getInputProps('education_level')}
                          />
                        </Stack>
                      </Grid.Col>
                    </Grid>
                  </Stack>
                </ScrollArea.Autosize>
              </Stepper.Step>

              <Stepper.Step label={t.membersPage.stepMinistry}>
                <ScrollArea.Autosize mah={520} type="auto">
                  <Stack gap="md" pt="xs">
                    <SimpleGrid cols={{ base: 1, sm: 2 }}>
                      <Select
                        label={t.membersPage.churchEntry}
                        placeholder={t.membersPage.churchEntryPlaceholder}
                        data={churchEntryOptions}
                        clearable
                        data-testid="pf-church_entry"
                        {...form.getInputProps('church_entry')}
                        onChange={(value) => {
                          form.setFieldValue('church_entry', value ?? null);
                          if (value !== 'BATISMO') {
                            form.setFieldValue('baptism_date', null);
                          }
                        }}
                      />
                      {form.values.church_entry === 'BATISMO' && (
                        <DateInput
                          label={t.membersPage.baptismDate}
                          data-testid="pf-baptism_date"
                          locale={locale}
                          valueFormat="DD/MM/YYYY"
                          clearable
                          value={form.values.baptism_date}
                          onChange={(value) =>
                            form.setFieldValue(
                              'baptism_date',
                              toDateValue(value),
                            )
                          }
                          error={form.errors.baptism_date}
                        />
                      )}
                    </SimpleGrid>
                    {form.values.church_entry === 'OUTRO' && (
                      <TextInput
                        label={t.membersPage.churchEntryOther}
                        placeholder={t.membersPage.churchEntryOtherPlaceholder}
                        required
                        data-testid="pf-church_entry_other"
                        {...form.getInputProps('church_entry_other')}
                      />
                    )}
                    <SimpleGrid cols={{ base: 1, sm: 2 }}>
                      <Select
                        label={t.membersPage.ministerialRole}
                        placeholder={t.membersPage.ministerialRolePlaceholder}
                        clearable
                        data={ministerialRoleOptions}
                        data-testid="pf-ministerial-role"
                        {...form.getInputProps('ministerial_role')}
                      />
                      <Select
                        label={t.membersPage.administrativeRole}
                        placeholder={t.membersPage.administrativeRolePlaceholder}
                        clearable
                        data={administrativeRoleOptions}
                        data-testid="pf-administrative-role"
                        {...form.getInputProps('administrative_role')}
                      />
                    </SimpleGrid>
                    <Switch
                      label={t.membersPage.isLeader}
                      description={t.membersPage.isLeaderHint}
                      checked={form.values.is_leader}
                      data-testid="pf-is-leader"
                      onChange={(e) => {
                        const checked = e.currentTarget.checked;
                        form.setFieldValue('is_leader', checked);
                        if (!checked) {
                          form.setFieldValue('leader_area', '');
                          form.setFieldValue('leader_area_other', '');
                        }
                      }}
                    />
                    {form.values.is_leader && (
                      <SimpleGrid cols={{ base: 1, sm: 2 }}>
                        <Select
                          label={t.membersPage.leaderArea}
                          placeholder={t.membersPage.leaderAreaPlaceholder}
                          clearable
                          searchable
                          data={leaderAreaOptions}
                          data-testid="pf-leader-area"
                          value={form.values.leader_area || null}
                          onChange={(value) => {
                            form.setFieldValue('leader_area', value ?? '');
                            if (value !== '__OTHER__') {
                              form.setFieldValue('leader_area_other', '');
                            }
                          }}
                        />
                        {form.values.leader_area === '__OTHER__' && (
                          <TextInput
                            label={t.membersPage.leaderAreaOther}
                            placeholder={t.membersPage.leaderAreaOtherPlaceholder}
                            maxLength={100}
                            data-testid="pf-leader-area-other"
                            {...form.getInputProps('leader_area_other')}
                          />
                        )}
                      </SimpleGrid>
                    )}
                    <Textarea
                      label={t.membersPage.notes}
                      minRows={2}
                      data-testid="pf-notes"
                      {...form.getInputProps('notes')}
                    />
                  </Stack>
                </ScrollArea.Autosize>
              </Stepper.Step>

              <Stepper.Step label={t.membersPage.addressTitle}>
                <ScrollArea.Autosize mah={520} type="auto">
                  <Stack gap="md" pt="xs">
                    <Text size="xs" c="dimmed">
                      {t.registerPage.cepHint}
                    </Text>
                    <Grid>
                      <Grid.Col span={{ base: 12, sm: 4 }}>
                        <TextInput
                          label={t.membersPage.addressCep}
                          placeholder="00000-000"
                          maxLength={9}
                          rightSection={cepLoading ? <Loader size="xs" /> : null}
                          value={form.values.cep}
                          onChange={(e) =>
                            form.setFieldValue(
                              'cep',
                              maskCep(e.currentTarget.value),
                            )
                          }
                          onBlur={() => handleCepBlur(form.values.cep)}
                          error={form.errors.cep}
                          data-testid="pf-cep"
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, sm: 8 }}>
                        <TextInput
                          label={t.membersPage.addressStreet}
                          data-testid="pf-street"
                          {...form.getInputProps('street')}
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, sm: 4 }}>
                        <TextInput
                          label={t.membersPage.addressNumber}
                          data-testid="pf-number"
                          {...form.getInputProps('number')}
                        />
                      </Grid.Col>
                      <Grid.Col span={12}>
                        <TextInput
                          label={t.membersPage.addressComplement}
                          data-testid="pf-complement"
                          {...form.getInputProps('complement')}
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, sm: 8 }}>
                        <TextInput
                          label={t.membersPage.addressNeighborhood}
                          data-testid="pf-neighborhood"
                          {...form.getInputProps('neighborhood')}
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, sm: 8 }}>
                        <TextInput
                          label={t.membersPage.addressCity}
                          data-testid="pf-city"
                          {...form.getInputProps('city')}
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, sm: 4 }}>
                        <TextInput
                          label={t.membersPage.addressState}
                          maxLength={2}
                          data-testid="pf-state"
                          {...form.getInputProps('state')}
                        />
                      </Grid.Col>
                    </Grid>
                  </Stack>
                </ScrollArea.Autosize>
              </Stepper.Step>

              <Stepper.Step label={t.membersPage.stepFamily}>
                <ScrollArea.Autosize mah={520} type="auto">
                  <Stack gap="md" pt="xs">
                    <Text size="xs" c={geocodeStatusColor} ta="right">
                      {geocodeStatusText}
                    </Text>
                    <SimpleGrid cols={{ base: 1, sm: 2 }}>
                      <Select
                        label={t.membersPage.maritalStatus}
                        placeholder={t.membersPage.maritalStatusPlaceholder}
                        data={maritalOptions}
                        clearable
                        data-testid="pf-marital_status"
                        {...form.getInputProps('marital_status')}
                        onChange={(value) => {
                          form.setFieldValue('marital_status', value ?? null);
                          if (value !== 'CASADO') {
                            form.setFieldValue('marriage_date', null);
                          }
                        }}
                      />
                      {form.values.marital_status === 'CASADO' && (
                        <DateInput
                          label={t.membersPage.marriageDate}
                          data-testid="pf-marriage_date"
                          locale={locale}
                          valueFormat="DD/MM/YYYY"
                          clearable
                          value={form.values.marriage_date}
                          onChange={(value) =>
                            form.setFieldValue(
                              'marriage_date',
                              toDateValue(value),
                            )
                          }
                          error={form.errors.marriage_date}
                        />
                      )}
                    </SimpleGrid>
                    <SimpleGrid cols={{ base: 1, sm: 2 }}>
                      <TextInput
                        label={t.membersPage.fatherName}
                        data-testid="pf-father_name"
                        {...form.getInputProps('father_name')}
                      />
                      <TextInput
                        label={t.membersPage.motherName}
                        data-testid="pf-mother_name"
                        {...form.getInputProps('mother_name')}
                      />
                    </SimpleGrid>
                    <RelativesFormSection
                      relatives={form.values.relatives}
                      errors={form.errors}
                      kinshipOptions={kinshipOptions}
                      locale={locale}
                      onAdd={addRelative}
                      onRemove={removeRelative}
                      onChange={(index, field, value) =>
                        form.setFieldValue(
                          `relatives.${index}.${field}`,
                          value as never,
                        )
                      }
                      testIdPrefix="pf"
                    />
                    <Divider my="xs" />
                    <Text fw={600} size="sm">
                      {t.publicForm.review}
                    </Text>
                    <Table withColumnBorders>
                      <Table.Tbody>
                        <ReviewRow
                          label={t.membersPage.name}
                          value={form.values.name}
                        />
                        <ReviewRow
                          label={t.membersPage.churchEntry}
                          value={entryDisplay}
                        />
                        <ReviewRow
                          label={t.membersPage.maritalStatus}
                          value={maritalLabel}
                        />
                        <ReviewRow
                          label={t.membersPage.addressCity}
                          value={
                            form.values.city
                              ? `${form.values.city}/${form.values.state.toUpperCase()}`
                              : ''
                          }
                        />
                        <ReviewRow
                          label={t.membersPage.relatives}
                          value={
                            form.values.relatives.filter(
                              (r) => r.name.trim() || r.kinship,
                            ).length
                              ? String(
                                  form.values.relatives.filter(
                                    (r) => r.name.trim() || r.kinship,
                                  ).length,
                                )
                              : ''
                          }
                        />
                      </Table.Tbody>
                    </Table>
                  </Stack>
                </ScrollArea.Autosize>
              </Stepper.Step>

              <Stepper.Step label={t.membersPage.stepCard}>
                <Stack align="center" gap="md" pt="xs">
                  <Text size="sm" c="dimmed">
                    {t.membersPage.cardPreview}
                  </Text>
                  <MemberCard
                    member={previewMember}
                    churchName={meta.church_name}
                    config={meta.card_config || DEFAULT_CARD_CONFIG}
                    churchContact={{
                      ...meta.church_contact,
                      phone: meta.church_contact?.phone || meta.church_phone,
                    }}
                    qrHash={meta.qr_hash}
                    qrPreview={!meta.qr_hash}
                  />
                </Stack>
              </Stepper.Step>
            </Stepper>

            <Group justify="space-between" mt="lg">
              <Button
                variant="default"
                onClick={back}
                disabled={step === 0}
                data-testid="pf-stepper-back"
              >
                {t.membersPage.back}
              </Button>
              {step < 4 ? (
                <Button onClick={next} data-testid="pf-stepper-next">
                  {t.membersPage.next}
                </Button>
              ) : (
                <Button
                  loading={submitting}
                  onClick={handleSubmit}
                  leftSection={<IconSend size={18} />}
                  data-testid="pf-submit"
                >
                  {submitting
                    ? t.publicForm.submitting
                    : meta.mode === 'completion'
                      ? t.publicForm.completionSubmit
                      : t.publicForm.submit}
                </Button>
              )}
            </Group>
          </Paper>
        )}

        <Text size="xs" c="dimmed" mt="sm" ta="center">
          {t.publicForm.privacyNote}
        </Text>
      </Container>
    </>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <Table.Tr>
      <Table.Td w="40%">
        <Text size="sm" fw={600}>
          {label}
        </Text>
      </Table.Td>
      <Table.Td>
        <Text size="sm">{value || '—'}</Text>
      </Table.Td>
    </Table.Tr>
  );
}