import React, { useEffect, useRef, useState } from 'react';
import {
  ActionIcon,
  Button,
  Grid,
  Group,
  Loader,
  Modal,
  MultiSelect,
  Progress,
  ScrollArea,
  Select,
  SimpleGrid,
  Slider,
  Stack,
  Stepper,
  Switch,
  Text,
  TextInput,
  Textarea,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import { DateInput } from '@mantine/dates';
import { IconMapPin, IconPencil, IconX } from '@tabler/icons-react';
import ChurchMap from './ChurchMap';
import ImageUpload from './ImageUpload';
import MaskedTextInput from './MaskedTextInput';
import MemberCard from './MemberCard';
import RelativesFormSection from './RelativesFormSection';
import RegistrationAnalysisBadges from './RegistrationAnalysisBadges';
import MemberVerificationPanel from './MemberVerificationPanel';
import { useLanguage } from '../i18n';
import { useAuth, useRoleHelpers } from '../contexts/AuthContext';
import { accountsApi, growthGroupsApi } from '../api/accounts';
import {
  hasFullName,
  isValidCpf,
  isValidEmail,
  toISO,
  toSentenceCase,
  toUpperCamelWords,
} from '../utils/format';
import type {
  AdministrativeRole,
  CardConfig,
  ChurchEntry,
  EducationLevel,
  Gender,
  Kinship,
  MaritalStatus,
  Member,
  MemberStatus,
  MemberSubmissionData,
  MinisterialRole,
  MinistryArea,
} from '../types';
import type { ChurchContact } from '../hooks/useChurchCardConfig';
import { useIsMobile } from '../hooks/useIsMobile';
import { useFeedback } from '../hooks/useFeedback';
import {
  buildMemberGeocodeQuery,
  geocodeMemberAddress,
} from '../utils/memberGeocode';

const MARITAL_STATUS_VALUES = new Set<MaritalStatus>([
  'SOLTEIRO',
  'CASADO',
  'UNIAO_ESTAVEL',
  'SEPARADO',
  'DIVORCIADO',
  'VIUVO',
]);

function isMinorBirthDate(value: Date | null): boolean {
  if (!value) return false;
  const today = new Date();
  const cutoff = new Date(
    today.getFullYear() - 18,
    today.getMonth(),
    today.getDate(),
  );
  return value > cutoff;
}

interface RelativeForm {
  id?: number;
  name: string;
  kinship: Kinship | '';
  birth_date: Date | null;
  phone: string;
  is_guardian?: boolean;
  linked_member?: number | null;
  mode?: 'MANUAL' | 'LINKED';
  reciprocal_kinship?: 'PAI' | 'MAE' | null;
}

type GeocodeUiStatus = 'idle' | 'searching' | 'found' | 'not_found' | 'manual';

export interface MemberFormValues {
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
  education_level: EducationLevel | '';
  marital_status: MaritalStatus | '';
  marriage_date: Date | null;
  father_name: string;
  mother_name: string;
  card_physical_received: boolean;
  church_entry: ChurchEntry | '';
  church_entry_other: string;
  ministry_areas: (number | string)[];
  growth_group_ids: string[];
  photo: string | null;
  photo_position_x: number;
  photo_position_y: number;
  status: MemberStatus;
  user: number | null;
  notes: string;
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
  relatives: RelativeForm[];
}

const EMPTY_FORM: MemberFormValues = {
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
  education_level: '',
  marital_status: '',
  marriage_date: null,
  father_name: '',
  mother_name: '',
  card_physical_received: false,
  church_entry: '',
  church_entry_other: '',
  ministry_areas: [],
  growth_group_ids: [],
  photo: null,
  photo_position_x: 50,
  photo_position_y: 50,
  status: 'ACTIVE',
  user: null,
  notes: '',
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
  relatives: [],
};

interface MemberFormModalProps {
  opened: boolean;
  onClose: () => void;
  member: Member | null;
  areas: MinistryArea[];
  churchName: string;
  cardConfig?: CardConfig;
  churchContact?: ChurchContact;
  members?: Member[];
  viewOnly?: boolean;
  submissionData?: Partial<MemberSubmissionData>;
  successMessage?: string;
  onEdit?: () => void;
  onSave?: (
    payload: Record<string, unknown>,
    isEdit: boolean
  ) => Promise<Member | void>;
}

export default function MemberFormModal({
  opened,
  onClose,
  member,
  areas,
  churchName,
  cardConfig,
  churchContact,
  members = [],
  viewOnly = false,
  submissionData,
  successMessage,
  onEdit,
  onSave,
}: MemberFormModalProps) {
  const { t, locale } = useLanguage();
  const fb = useFeedback();
  const isMobile = useIsMobile();
  const submissionMode = Boolean(submissionData);
  const isEdit = Boolean(member) || submissionMode;
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [cepLoading, setCepLoading] = useState(false);
  const geoSeqRef = useRef(0);
  const geoAddressRef = useRef('');
  const [geocodeUiStatus, setGeocodeUiStatus] =
    useState<GeocodeUiStatus>('idle');

  const isoToDate = (iso: string): Date | null => {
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

  const fromMember = (m: Member): MemberFormValues => ({
    name: m.name,
    phone: m.phone,
    email: m.email,
    birth_date: isoToDate(m.birth_date || ''),
    baptism_date: isoToDate(m.baptism_date || ''),
    cpf: m.cpf || '',
    born_in_city: m.born_in_city || '',
    born_in_state: m.born_in_state || '',
    profession: m.profession || '',
    gender: (m.gender as Gender | '') || '',
    ministerial_role: (m.ministerial_role as MinisterialRole | '') || 'MEMBRO',
    administrative_role: (m.administrative_role as AdministrativeRole | '') || '',
    is_leader: !!m.is_leader,
    leader_area: m.leader_area ? String(m.leader_area) : (m.leader_area_other ? '__OTHER__' : ''),
    leader_area_other: m.leader_area_other || '',
    education_level: m.education_level || '',
    marital_status: m.marital_status && MARITAL_STATUS_VALUES.has(m.marital_status)
      ? m.marital_status
      : '',
    marriage_date: isoToDate(m.marriage_date || ''),
    father_name: m.father_name || '',
    mother_name: m.mother_name || '',
    card_physical_received: m.card_physical_received ?? false,
    church_entry: m.church_entry || '',
    church_entry_other: m.church_entry_other || '',
    ministry_areas: (m.ministry_areas || []).map(String),
    growth_group_ids: [],
    photo: m.photo || null,
    photo_position_x: m.photo_position_x ?? 50,
    photo_position_y: m.photo_position_y ?? 50,
    status: m.status,
    user: m.user ?? null,
    notes: m.notes || '',
    street: m.street || '',
    number: m.number || '',
    complement: m.complement || '',
    neighborhood: m.neighborhood || '',
    city: m.city || '',
    state: m.state || '',
    cep: m.cep || '',
    latitude: typeof m.latitude === 'number' ? m.latitude : null,
    longitude: typeof m.longitude === 'number' ? m.longitude : null,
    location_source: m.location_source || 'UNKNOWN',
    relatives: (m.relatives || []).map((r) => ({
      id: r.id,
      name: r.name,
      kinship: r.kinship,
      birth_date: isoToDate(r.birth_date || ''),
      phone: r.phone || '',
      is_guardian: Boolean(r.is_guardian),
      linked_member: r.linked_member ?? null,
      mode: r.linked_member ? 'LINKED' : 'MANUAL',
      reciprocal_kinship:
        r.linked_reciprocal_kinship === 'PAI' ||
        r.linked_reciprocal_kinship === 'MAE'
          ? r.linked_reciprocal_kinship
          : null,
    })),
  });

  const fromSubmissionData = (d: Partial<MemberSubmissionData>): MemberFormValues => ({
    ...EMPTY_FORM,
    name: d.name || '',
    phone: d.phone || '',
    email: d.email || '',
    birth_date: isoToDate(d.birth_date || ''),
    baptism_date: isoToDate(d.baptism_date || ''),
    cpf: d.cpf || '',
    born_in_city: d.born_in_city || '',
    born_in_state: d.born_in_state || '',
    profession: d.profession || '',
    gender: (d.gender as Gender | '') || '',
    ministerial_role: (d.ministerial_role as MinisterialRole | '') || 'MEMBRO',
    administrative_role: (d.administrative_role as AdministrativeRole | '') || '',
    is_leader: !!d.is_leader,
    leader_area: d.leader_area
      ? String(d.leader_area)
      : d.leader_area_other
        ? '__OTHER__'
        : '',
    leader_area_other: d.leader_area_other || '',
    education_level: (d.education_level as EducationLevel | '') || '',
    marital_status:
      d.marital_status && MARITAL_STATUS_VALUES.has(d.marital_status as MaritalStatus)
        ? (d.marital_status as MaritalStatus)
        : '',
    marriage_date: isoToDate(d.marriage_date || ''),
    father_name: d.father_name || '',
    mother_name: d.mother_name || '',
    church_entry: (d.church_entry as ChurchEntry | '') || '',
    church_entry_other: d.church_entry_other || '',
    photo: d.photo || null,
    notes: d.notes || '',
    street: d.street || '',
    number: d.number || '',
    complement: d.complement || '',
    neighborhood: d.neighborhood || '',
    city: d.city || '',
    state: d.state || '',
    cep: d.cep || '',
    latitude: typeof d.latitude === 'number' ? d.latitude : null,
    longitude: typeof d.longitude === 'number' ? d.longitude : null,
    location_source: d.location_source || 'UNKNOWN',
    relatives: (d.relatives || []).map((r) => ({
      name: r.name || '',
      kinship: (r.kinship || '') as Kinship | '',
      birth_date: isoToDate(r.birth_date || ''),
      phone: r.phone || '',
      is_guardian: false,
      mode: 'MANUAL' as const,
      reciprocal_kinship: null,
    })),
  });

  const form = useForm<MemberFormValues>({
    initialValues: EMPTY_FORM,
    validate: {
      name: (v) => (hasFullName(v) ? null : t.membersPage.fullNameRequired),
      email: (v) => (v && !isValidEmail(v) ? t.email : null),
      cpf: (v) =>
        v && v.replace(/\D/g, '').length === 11 && !isValidCpf(v)
          ? t.membersPage.cpfInvalid
          : null,
    },
  });

  const { user: sessionUser } = useAuth();
  const { isAdmin, role, hasRole } = useRoleHelpers(sessionUser);
  const canVerify = hasRole('PASTOR', 'ADMIN_TECNICO', 'SECRETARIA');
  // A lista de contas (church/users) só responde a PASTOR e SECRETARIA, então o
  // campo fica oculto para os demais papéis em vez de falhar em silêncio.
  const canLinkAccount =
    !viewOnly && (
      isAdmin ||
      role === 'PASTOR' ||
      role === 'ADMIN_TECNICO' ||
      role === 'SECRETARIA'
    );
  const canEditCoordinates =
    !viewOnly && (
      isAdmin ||
      role === 'PASTOR' ||
      role === 'ADMIN_TECNICO' ||
      role === 'TESOUREIRO'
    );
  const canEditCardDelivery =
    !viewOnly && (
      isAdmin ||
      hasRole('PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'TESOUREIRO')
    );
  const [accountOptions, setAccountOptions] = useState<
    { value: string; label: string }[]
  >([]);
  const [linkedMembers, setLinkedMembers] = useState<Member[]>(members);
  const relativeLinkedMemberOptions = linkedMembers
    .filter((item) => item.id !== member?.id)
    .map((item) => ({
      value: String(item.id),
      label: item.card_number
        ? `${item.name} · #${item.card_number}`
        : item.name,
      name: item.name,
      birth_date: isoToDate(item.birth_date || ''),
      phone: item.phone || '',
    }));
  const [growthGroupOptions, setGrowthGroupOptions] = useState<
    { value: string; label: string }[]
  >([]);
  const [growthGroupsLoading, setGrowthGroupsLoading] = useState(false);

  useEffect(() => {
    if (!opened || !canLinkAccount) return;
    const churchId = sessionUser?.church?.id;
    if (!churchId) return;
    let active = true;
    accountsApi
      .churchUsers(churchId)
      .then((list) => {
        if (!active) return;
        setAccountOptions(
          list.map((m) => ({
            value: String(m.user_id),
            label: `${m.user_name || m.user_email} <${m.user_email}>`,
          }))
        );
      })
      .catch(() => active && setAccountOptions([]));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, canLinkAccount, sessionUser?.church?.id]);

  useEffect(() => {
    if (!opened) return;
    let active = true;
    accountsApi
      .members()
      .then((list) => {
        if (active) setLinkedMembers(list);
      })
      .catch(() => {
        // mantém a lista que o pai passou, se houver
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened]);

  useEffect(() => {
    if (!opened) return;
    let active = true;
    setGrowthGroupsLoading(true);
    growthGroupsApi
      .list()
      .then((list) => {
        if (!active) return;
        setGrowthGroupOptions(
          list.map((g) => ({ value: String(g.id), label: g.name }))
        );
      })
      .catch(() => active && setGrowthGroupOptions([]))
      .finally(() => active && setGrowthGroupsLoading(false));
    return () => {
      active = false;
    };
  }, [opened]);

  useEffect(() => {
    if (!opened || !member?.id) return;
    let active = true;
    growthGroupsApi
      .memberGroups(member.id)
      .then((list) => {
        if (!active) return;
        form.setFieldValue(
          'growth_group_ids',
          list
            .filter((item) => item.status === 'ACTIVE')
            .map((item) => String(item.group))
        );
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, member?.id]);

  useEffect(() => {
    if (!opened) return;
    setStep(0);
    geoSeqRef.current += 1;
    const initial = member
      ? fromMember(member)
      : submissionData
        ? fromSubmissionData(submissionData)
        : EMPTY_FORM;
    form.setValues(initial);
    geoAddressRef.current = buildMemberGeocodeQuery(initial);
    setGeocodeUiStatus(
      initial.latitude !== null && initial.longitude !== null
        ? initial.location_source === 'MANUAL'
          ? 'manual'
          : 'found'
        : member?.geocode_status === 'NOT_FOUND' ||
            member?.geocode_status === 'ERROR' ||
            !geoAddressRef.current
          ? 'not_found'
          : 'idle'
    );
    form.resetDirty();
    form.clearErrors();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, member, submissionData]);

  const areaOptions = areas.map((a) => ({ value: String(a.id), label: a.name }));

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
    ...areaOptions,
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

  const educationOptions = [
    { value: 'SEM_ESCOLARIDADE', label: t.membersPage.noSchooling },
    { value: 'FUNDAMENTAL', label: t.membersPage.fundamental },
    { value: 'MEDIO_INCOMPLETO', label: t.membersPage.highSchoolIncomplete },
    { value: 'MEDIO', label: t.membersPage.highSchool },
    { value: 'SUPERIOR_INCOMPLETO', label: t.membersPage.collegeIncomplete },
    { value: 'SUPERIOR', label: t.membersPage.college },
    { value: 'POS_GRADUACAO', label: t.membersPage.graduate },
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
      {
        name: '',
        kinship: '',
        birth_date: null,
        phone: '',
        is_guardian: false,
        mode: relativeLinkedMemberOptions.length > 0 ? 'LINKED' : 'MANUAL',
        reciprocal_kinship: null,
      },
    ]);
  };

  const removeRelative = (index: number) => {
    form.setFieldValue(
      'relatives',
      form.values.relatives.filter((_, i) => i !== index)
    );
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

  const hasGeolocateFields =
    form.values.cep.replace(/\D/g, '').length === 8 &&
    form.values.street.trim().length > 0 &&
    form.values.number.trim().length > 0 &&
    form.values.neighborhood.trim().length > 0;

  const handleGeolocate = () => {
    if (!hasGeolocateFields) {
      fb.error(t.memberMap.geolocateMissing);
      return;
    }
    geoAddressRef.current = buildMemberGeocodeQuery(form.values);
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

  const validateStep = (fromStep: number) => {
    let valid = true;
    if (fromStep === 0) {
      const res = form.validate();
      if (res.hasErrors) valid = false;
      if (
        form.values.church_entry === 'OUTRO' &&
        !form.values.church_entry_other.trim()
      ) {
        valid = false;
        form.setFieldError(
          'church_entry_other',
          t.membersPage.churchEntryOtherRequired
        );
      }
    }
    if (valid && fromStep === 3) {
      form.values.relatives.forEach((r, i) => {
        const isLinked =
          (r.mode ?? (r.linked_member ? 'LINKED' : 'MANUAL')) === 'LINKED';
        const filled =
          isLinked ||
          r.name.trim() ||
          r.kinship ||
          r.phone.trim() ||
          r.birth_date;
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
        if (isLinked && !r.linked_member) {
          valid = false;
          form.setFieldError(
            `relatives.${i}.linked_member`,
            t.membersPage.relativeLinkRequired
          );
        }
        if (isLinked && r.kinship === 'FILHO' && !r.reciprocal_kinship) {
          valid = false;
          form.setFieldError(
            `relatives.${i}.reciprocal_kinship`,
            t.membersPage.relativeReciprocalRequired
          );
        }
      });
    }
    return valid;
  };

  const goToStep = (target: number) => {
    const lastStep = viewOnly ? 5 : 4;
    const goal = Math.max(0, Math.min(target, lastStep));

    if (viewOnly || isEdit) {
      if (!viewOnly && step === 1 && goal > 1) maybeGeocodeAddressStep();
      setStep(goal);
      return;
    }

    if (goal <= step) {
      setStep(goal);
      return;
    }

    for (let s = step; s < goal; s += 1) {
      if (!validateStep(s)) {
        setStep(s);
        return;
      }
      if (s === 1) maybeGeocodeAddressStep();
    }
    setStep(goal);
  };

  const next = () => {
    if (!validateStep(step)) return;
    if (step === 1) maybeGeocodeAddressStep();
    setStep((s) => Math.min(s + 1, 4));
  };

  const back = () => setStep((s) => Math.max(s - 1, 0));

  const buildPayload = (): Record<string, unknown> => ({
    name: toUpperCamelWords(form.values.name),
    phone: form.values.phone.replace(/\D/g, ''),
    email: form.values.email.trim(),
    birth_date: toISO(form.values.birth_date) ?? null,
    baptism_date:
      form.values.church_entry === 'BATISMO' ||
      form.values.church_entry === 'TRANSFERENCIA'
        ? toISO(form.values.baptism_date) ?? null
        : null,
    cpf: form.values.cpf.trim(),
    born_in_city: toUpperCamelWords(form.values.born_in_city.trim()),
    born_in_state: form.values.born_in_state.trim().toUpperCase(),
    profession: toUpperCamelWords(form.values.profession.trim()),
    gender: form.values.gender || '',
    ministerial_role: form.values.ministerial_role || 'MEMBRO',
    administrative_role: form.values.administrative_role || '',
    is_leader: form.values.is_leader,
    leader_area:
      form.values.is_leader && form.values.leader_area && form.values.leader_area !== '__OTHER__'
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
    card_physical_received: form.values.card_physical_received,
    church_entry: form.values.church_entry || '',
    church_entry_other:
      form.values.church_entry === 'OUTRO'
        ? toUpperCamelWords(form.values.church_entry_other.trim())
        : '',
    photo_position_x: form.values.photo_position_x,
    photo_position_y: form.values.photo_position_y,
    ministry_areas: form.values.ministry_areas,
    status: form.values.status,
    user: form.values.user,
    notes: toSentenceCase(form.values.notes),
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
    relatives: form.values.relatives.map((r) => {
      const out: Record<string, unknown> = {
        name: toUpperCamelWords(r.name),
        kinship: r.kinship,
        birth_date: toISO(r.birth_date) ?? null,
        phone: r.phone.replace(/\D/g, ''),
        is_guardian: Boolean(r.is_guardian),
      };
      if (r.id) out.id = r.id;
      const isLinked =
        (r.mode ?? (r.linked_member ? 'LINKED' : 'MANUAL')) === 'LINKED';
      if (isLinked && r.linked_member) {
        out.linked_member = r.linked_member;
        if (r.kinship === 'FILHO' && r.reciprocal_kinship) {
          out.reciprocal_kinship = r.reciprocal_kinship;
        }
      } else if (r.id) {
        // Staff pode remover explicitamente uma vinculação existente.
        out.linked_member = null;
      }
      // Em parente novo manual, omite a chave para o backend inferir.
      return out;
    }),
  });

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

  const handleFinish = async () => {
    const linkedWithoutMember = form.values.relatives.find(
      (r) =>
        (r.mode ?? (r.linked_member ? 'LINKED' : 'MANUAL')) === 'LINKED' &&
        (!r.linked_member || !r.kinship)
    );
    if (linkedWithoutMember) {
      fb.error(t.membersPage.relativeLinkRequired);
      return;
    }
    const missingReciprocal = form.values.relatives.find(
      (r) =>
        (r.mode ?? (r.linked_member ? 'LINKED' : 'MANUAL')) === 'LINKED' &&
        r.kinship === 'FILHO' &&
        !r.reciprocal_kinship
    );
    if (missingReciprocal) {
      fb.error(t.membersPage.relativeReciprocalRequired);
      return;
    }
    setSaving(true);
    const payload = buildPayload();
    if (
      form.values.photo !== (member?.photo || null)
    ) {
      payload.photo = form.values.photo ?? '';
    }
    try {
      const saved = await onSave?.(payload, isEdit);
      fb.success(successMessage ?? t.membersPage.saved);
      if (saved?.id && !viewOnly) {
        try {
          await growthGroupsApi.syncMemberGroups(
            saved.id,
            form.values.growth_group_ids.map(Number)
          );
        } catch {
          fb.error(t.growthGroups.saveError);
        }
      }
      form.resetDirty();
      setStep(0);
      onClose();
    } catch (err: any) {
      const data = err?.response?.data;
      const msg =
        data?.relatives?.[0]?.name?.[0] ||
        data?.relatives?.[0]?.kinship?.[0] ||
        data?.relatives?.[0]?.reciprocal_kinship?.[0] ||
        data?.relatives?.[0]?.linked_member?.[0] ||
        data?.reciprocal_kinship?.[0] ||
        data?.linked_member?.[0] ||
        data?.ministry_areas?.[0] ||
        data?.name?.[0] ||
        data?.photo?.[0] ||
        data?.detail;
      fb.error(msg || t.overview);
    } finally {
      setSaving(false);
    }
  };

  const buildDraft = (): Member => {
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
    const educationLabel =
      educationOptions.find((o) => o.value === form.values.education_level)
        ?.label ?? '';
    return {
      id: member?.id ?? 0,
      church: member?.church ?? 0,
      name: form.values.name,
      phone: form.values.phone,
      email: form.values.email,
      birth_date: toISO(form.values.birth_date) ?? null,
      baptism_date: toISO(form.values.baptism_date) ?? null,
      cpf: form.values.cpf,

      rg: member?.rg || '',
      born_in_city: form.values.born_in_city,
      born_in_state: form.values.born_in_state,
      profession: form.values.profession,
      education_level: form.values.education_level || '',
      education_level_display: educationLabel,
      marital_status: form.values.marital_status || '',
      marital_status_display: maritalLabel,
      marriage_date: toISO(form.values.marriage_date) ?? null,
      father_name: form.values.father_name,

      mother_name: form.values.mother_name,
      card_number: member?.card_number ?? null,
      qr_hash: member?.qr_hash ?? null,
      card_physical_received: form.values.card_physical_received,
      card_digital_sent: member?.card_digital_sent ?? false,
      card_digital_received: member?.card_digital_received ?? false,
      church_entry: form.values.church_entry || '',
      church_entry_display: entryDisplay,
      church_entry_other: form.values.church_entry_other,
      ministry_areas: [],
      ministry_areas_display: [],
      photo: form.values.photo,
      photo_position_x: form.values.photo_position_x,
      photo_position_y: form.values.photo_position_y,
      status: form.values.status,
      status_display:
        form.values.status === 'ACTIVE'
          ? t.membersPage.active
          : t.membersPage.inactive,
      notes: form.values.notes,
      street: form.values.street,
      number: form.values.number,
      complement: form.values.complement,
      neighborhood: form.values.neighborhood,
      city: form.values.city,
      state: form.values.state,
      cep: form.values.cep,
      relatives: [],
      created_at: member?.created_at ?? '',
      updated_at: member?.updated_at ?? '',
    };
  };

  const stepTitles = [
    t.membersPage.stepPersonal,
    t.membersPage.stepAddress,
    t.membersPage.stepMinistry,
    t.membersPage.stepFamily,
    t.membersPage.stepCard,
    ...(viewOnly ? [t.analysis.title] : []),
  ];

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

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        viewOnly
          ? t.membersPage.viewProfile
          : member
            ? t.membersPage.editMember
            : t.membersPage.addMember
      }
      centered
      size="100%"
    >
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
          onStepClick={goToStep}
          allowNextStepsSelect
          color="teal"
          size="sm"
          styles={isMobile ? { steps: { display: 'none' } } : undefined}
        >
          <Stepper.Step
            label={t.membersPage.stepPersonal}
            data-testid="member-step-personal"
          >
            <ScrollArea.Autosize mah={440} type="auto">
              <Stack gap="md" pt="xs">
                <Grid>
                  <Grid.Col span={{ base: 12, sm: 4 }}>
                    <ImageUpload
                      label={t.membersPage.photo}
                      placeholder={t.membersPage.photoHint}
                      value={form.values.photo}
                      objectPosition={`${form.values.photo_position_x}% ${form.values.photo_position_y}%`}
                      height={240}
                      disabled={viewOnly}
                      onChange={(dataUrl) => {
                        form.setFieldValue('photo', dataUrl);
                        form.setFieldValue('photo_position_x', 50);
                        form.setFieldValue('photo_position_y', 50);
                      }}
                    />
                    {!submissionMode && form.values.photo && (
                      <Stack gap={4} mt="xs" maw={240}>
                        <Text size="xs" c="dimmed">
                          {t.membersPage.photoPosition}
                        </Text>
                        <Text size="xs">
                          {t.membersPage.photoPositionHorizontal}
                        </Text>
                        <Slider
                          min={0}
                          max={100}
                          step={1}
                          value={form.values.photo_position_x}
                          onChange={(value) =>
                            form.setFieldValue('photo_position_x', value)
                          }
                          disabled={viewOnly}
                          aria-label={t.membersPage.photoPositionHorizontal}
                          data-testid="member-photo-position-x"
                        />
                        <Text size="xs">
                          {t.membersPage.photoPositionVertical}
                        </Text>
                        <Slider
                          min={0}
                          max={100}
                          step={1}
                          value={form.values.photo_position_y}
                          onChange={(value) =>
                            form.setFieldValue('photo_position_y', value)
                          }
                          disabled={viewOnly}
                          aria-label={t.membersPage.photoPositionVertical}
                          data-testid="member-photo-position-y"
                        />
                      </Stack>
                    )}
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, sm: 8 }}>
                    <Stack gap="sm">
                      <TextInput
                        label={t.membersPage.fullNameLabel}
                        placeholder={t.membersPage.fullNamePlaceholder}
                        required
                        readOnly={viewOnly}
                        data-testid="member-name"
                        {...form.getInputProps('name')}
                      />
                      <SimpleGrid cols={{ base: 1, sm: 2 }}>
                        <MaskedTextInput
                          label={t.membersPage.phone}
                          data-testid="member-phone"
                          placeholder="(00) 00000-0000"
                          mask="(00) 00000-0000"
                          readOnly={viewOnly}
                          value={form.values.phone}
                          error={form.errors.phone}
                          onAccept={(value: string) =>
                            form.setFieldValue('phone', value)
                          }
                        />
                        <TextInput
                          label={t.membersPage.email}
                          readOnly={viewOnly}
                          data-testid="member-email"
                          {...form.getInputProps('email')}
                        />
                      </SimpleGrid>
                      <SimpleGrid cols={{ base: 1, sm: 2 }}>
                        <MaskedTextInput
                          label={t.membersPage.cpf}
                          data-testid="member-cpf"
                          placeholder="000.000.000-00"
                          maxLength={14}
                          mask="000.000.000-00"
                          readOnly={viewOnly}
                          value={form.values.cpf}
                          error={form.errors.cpf}
                          onAccept={(value: string) =>
                            form.setFieldValue('cpf', value)
                          }
                        />
                        <Select
                          label={t.membersPage.gender}
                          placeholder={t.membersPage.genderPlaceholder}
                          clearable
                          disabled={viewOnly}
                          data={genderOptions}
                          data-testid="member-gender"
                          {...form.getInputProps('gender')}
                        />
                      </SimpleGrid>
                      <SimpleGrid cols={{ base: 1, sm: 2 }}>
                        <DateInput
                          label={t.membersPage.birthDate}
                          data-testid="member-birth-date"
                          locale={locale}
                          valueFormat="DD/MM/YYYY"
                          clearable
                          readOnly={viewOnly}
                          maxDate={new Date()}
                          value={form.values.birth_date}
                          onChange={(value) =>
                            form.setFieldValue('birth_date', toDateValue(value))
                          }
                          error={form.errors.birth_date}
                        />
                        <TextInput
                          label={t.membersPage.bornInCity}
                          readOnly={viewOnly}
                          data-testid="member-born-city"
                          {...form.getInputProps('born_in_city')}
                        />
                      </SimpleGrid>
                      <SimpleGrid cols={{ base: 1, sm: 2 }}>
                        <TextInput
                          label={t.membersPage.bornInState}
                          maxLength={2}
                          readOnly={viewOnly}
                          data-testid="member-born-state"
                          {...form.getInputProps('born_in_state')}
                        />
                        <TextInput
                          label={t.membersPage.profession}
                          readOnly={viewOnly}
                          data-testid="member-profession"
                          {...form.getInputProps('profession')}
                        />
                      </SimpleGrid>
                      <Select
                        label={t.membersPage.educationLevel}
                        placeholder={t.membersPage.educationLevel}
                        clearable
                        disabled={viewOnly}
                        data={educationOptions}
                        data-testid="member-education"
                        {...form.getInputProps('education_level')}
                      />
</Stack>
                  </Grid.Col>
                </Grid>
              </Stack>
              </ScrollArea.Autosize>
            </Stepper.Step>

          <Stepper.Step
            label={t.membersPage.stepAddress}
            data-testid="member-step-address"
          >
            <ScrollArea.Autosize mah={440} type="auto">
              <Stack gap="md" pt="xs">
                <Grid>
                  <Grid.Col span={{ base: 12, md: 7 }}>
                    <Text fw={600} size="sm">
                      {t.membersPage.addressTitle}
                    </Text>
                    <Text size="xs" c="dimmed" mt={4}>
                      {t.registerPage.cepHint}
                    </Text>
                    <Grid mt="xs">
                      <Grid.Col span={{ base: 12, sm: 4 }}>
                        <MaskedTextInput
                          label={t.membersPage.addressCep}
                          placeholder="00000-000"
                          mask="00000-000"
                          maxLength={9}
                          readOnly={viewOnly}
                          value={form.values.cep}
                          rightSection={cepLoading ? <Loader size="xs" /> : null}
                          error={form.errors.cep}
                          onAccept={(value: string) =>
                            form.setFieldValue('cep', value)
                          }
                          onBlur={() => handleCepBlur(form.values.cep)}
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, sm: 8 }}>
                        <TextInput
                          label={t.membersPage.addressStreet}
                          readOnly={viewOnly}
                          data-testid="member-street"
                          {...form.getInputProps('street')}
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, sm: 4 }}>
                        <TextInput
                          label={t.membersPage.addressNumber}
                          readOnly={viewOnly}
                          data-testid="member-number"
                          {...form.getInputProps('number')}
                        />
                      </Grid.Col>
                      <Grid.Col span={12}>
                        <TextInput
                          label={t.membersPage.addressComplement}
                          readOnly={viewOnly}
                          data-testid="member-complement"
                          {...form.getInputProps('complement')}
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, sm: 8 }}>
                        <TextInput
                          label={t.membersPage.addressNeighborhood}
                          readOnly={viewOnly}
                          data-testid="member-neighborhood"
                          {...form.getInputProps('neighborhood')}
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, sm: 8 }}>
                        <TextInput
                          label={t.membersPage.addressCity}
                          readOnly={viewOnly}
                          data-testid="member-city"
                          {...form.getInputProps('city')}
                        />
                      </Grid.Col>
                      <Grid.Col span={{ base: 12, sm: 4 }}>
                        <TextInput
                          label={t.membersPage.addressState}
                          maxLength={2}
                          readOnly={viewOnly}
                          data-testid="member-state"
                          {...form.getInputProps('state')}
                        />
                      </Grid.Col>
                    </Grid>
                  </Grid.Col>
                  <Grid.Col span={{ base: 12, md: 5 }}>
                    <Stack
                      gap="xs"
                      style={
                        isMobile
                          ? undefined
                          : { maxWidth: 360, marginInline: 'auto' }
                      }
                    >
                      <Group justify="space-between" align="center" wrap="wrap">
                        <Text fw={600} size="sm">
                          {t.memberMap.formTitle}
                        </Text>
                        {canEditCoordinates &&
                          form.values.latitude !== null &&
                          form.values.longitude !== null && (
                            <Button
                              size="xs"
                              variant="subtle"
                              color="gray"
                              leftSection={<IconX size={13} />}
                              onClick={() => {
                                form.setFieldValue('latitude', null);
                                form.setFieldValue('longitude', null);
                                form.setFieldValue('location_source', 'UNKNOWN');
                                geoAddressRef.current = '';
                                setGeocodeUiStatus('idle');
                              }}
                            >
                              {t.memberMap.clearPoint}
                            </Button>
                          )}
                      </Group>
                      <Text size="xs" c="dimmed">
                        {canEditCoordinates
                          ? t.memberMap.formHint
                          : t.memberMap.formHintReadOnly}
                      </Text>
                      {canEditCoordinates && (
                        <Button
                          leftSection={<IconMapPin size={16} />}
                          onClick={handleGeolocate}
                          disabled={!hasGeolocateFields}
                          loading={geocodeUiStatus === 'searching'}
                          data-testid="member-geolocate"
                          fullWidth
                        >
                          {t.memberMap.geolocate}
                        </Button>
                      )}
                      <Text size="xs" c={geocodeStatusColor}>
                        {geocodeStatusText}
                      </Text>
                      <Text
                        size="xs"
                        c={form.values.latitude === null ? 'dimmed' : 'blue'}
                      >
                        {form.values.latitude === null ||
                        form.values.longitude === null
                          ? t.memberMap.coordsNone
                          : `${t.memberMap.coordsLabel}: ${form.values.latitude.toFixed(5)}, ${form.values.longitude.toFixed(5)}`}
                      </Text>
                      {canEditCoordinates && (
                        <ChurchMap
                          latitude={form.values.latitude}
                          longitude={form.values.longitude}
                          draggable
                          square={!isMobile}
                          onMove={(lat, lng) => {
                            form.setFieldValue('latitude', lat);
                            form.setFieldValue('longitude', lng);
                            form.setFieldValue('location_source', 'MANUAL');
                            setGeocodeUiStatus('manual');
                          }}
                          onPick={(lat, lng) => {
                            form.setFieldValue('latitude', lat);
                            form.setFieldValue('longitude', lng);
                            form.setFieldValue('location_source', 'MANUAL');
                            setGeocodeUiStatus('manual');
                          }}
                          hint={t.memberMap.formMapHint}
                        />
                      )}
                    </Stack>
                  </Grid.Col>
                </Grid>
              </Stack>
            </ScrollArea.Autosize>
          </Stepper.Step>

          <Stepper.Step
            label={t.membersPage.stepMinistry}
            data-testid="member-step-ministry"
          >
            <ScrollArea.Autosize mah={440} type="auto">
              <Stack gap="md" pt="xs">
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <Select
                    label={t.membersPage.churchEntry}
                    placeholder={t.membersPage.churchEntryPlaceholder}
                    clearable
                    disabled={viewOnly}
                    data={churchEntryOptions}
                    data-testid="member-church-entry"
                    {...form.getInputProps('church_entry')}
                    onChange={(value) => {
                      form.setFieldValue(
                        'church_entry',
                        (value ?? '') as ChurchEntry | ''
                      );
                      if (value !== 'BATISMO' && value !== 'TRANSFERENCIA') {
                        form.setFieldValue('baptism_date', null);
                      }
                    }}
                  />
                  {(form.values.church_entry === 'BATISMO' ||
                    form.values.church_entry === 'TRANSFERENCIA') && (
                    <DateInput
                      label={t.membersPage.baptismDate}
                      data-testid="member-baptism"
                      locale={locale}
                      valueFormat="DD/MM/YYYY"
                      clearable
                      readOnly={viewOnly}
                      value={form.values.baptism_date}
                      onChange={(value) =>
                        form.setFieldValue('baptism_date', toDateValue(value))
                      }
                      error={form.errors.baptism_date}
                    />
                  )}
                </SimpleGrid>
                {form.values.church_entry === 'OUTRO' && (
                  <TextInput
                    label={t.membersPage.churchEntryOther}
                    placeholder={t.membersPage.churchEntryOtherPlaceholder}
                    readOnly={viewOnly}
                    data-testid="member-church-entry-other"
                    {...form.getInputProps('church_entry_other')}
                  />
                )}
                {!submissionMode && (
                  <SimpleGrid cols={{ base: 1, sm: 2 }}>
                    <Select
                      label={t.membersPage.status}
                      disabled={viewOnly}
                      data={[
                        { value: 'ACTIVE', label: t.membersPage.active },
                        { value: 'INACTIVE', label: t.membersPage.inactive },
                      ]}
                      data-testid="member-status"
                      {...form.getInputProps('status')}
                    />
                    {canLinkAccount && (
                      <Select
                        label={t.membersPage.accountLink}
                        placeholder={t.membersPage.accountLinkPlaceholder}
                        clearable
                        searchable
                        disabled={viewOnly}
                        data={accountOptions}
                        nothingFoundMessage={t.membersPage.accountLinkEmpty}
                        value={
                          form.values.user === null
                            ? null
                            : String(form.values.user)
                        }
                        onChange={(v) =>
                          form.setFieldValue(
                            'user',
                            v === null || v === '' ? null : Number(v)
                          )
                        }
                        data-testid="member-account"
                      />
                    )}
                  </SimpleGrid>
                )}
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <Select
                    label={t.membersPage.ministerialRole}
                    placeholder={t.membersPage.ministerialRolePlaceholder}
                    disabled={viewOnly}
                    data={ministerialRoleOptions}
                    data-testid="member-ministerial-role"
                    {...form.getInputProps('ministerial_role')}
                  />
                  <Select
                    label={t.membersPage.administrativeRole}
                    placeholder={t.membersPage.administrativeRolePlaceholder}
                    clearable
                    disabled={viewOnly}
                    data={administrativeRoleOptions}
                    data-testid="member-administrative-role"
                    {...form.getInputProps('administrative_role')}
                  />
                </SimpleGrid>
                {!submissionMode && (
                  <MultiSelect
                    label={t.membersPage.ministryAreas}
                    placeholder={t.membersPage.ministryAreas}
                    data={areaOptions}
                    clearable
                    searchable
                    nothingFoundMessage={t.common.noData}
                    disabled={viewOnly}
                    data-testid="member-ministry-areas"
                    {...form.getInputProps('ministry_areas')}
                  />
                )}
                <Switch
                  label={t.membersPage.isLeader}
                  description={t.membersPage.isLeaderHint}
                  checked={form.values.is_leader}
                  disabled={viewOnly}
                  data-testid="member-is-leader"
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
                      disabled={viewOnly}
                      data={leaderAreaOptions}
                      data-testid="member-leader-area"
                      value={form.values.leader_area || null}
                      onChange={(v) => {
                        form.setFieldValue('leader_area', v ?? '');
                        if (v !== '__OTHER__') form.setFieldValue('leader_area_other', '');
                      }}
                    />
                    {form.values.leader_area === '__OTHER__' && (
                      <TextInput
                        label={t.membersPage.leaderAreaOther}
                        placeholder={t.membersPage.leaderAreaOtherPlaceholder}
                        readOnly={viewOnly}
                        data-testid="member-leader-area-other"
                        {...form.getInputProps('leader_area_other')}
                      />
                    )}
                  </SimpleGrid>
                )}
                {!submissionMode && (
                  <MultiSelect
                    label={t.membersPage.growthGroups}
                    placeholder={t.membersPage.growthGroupsPlaceholder}
                    data={growthGroupOptions}
                    clearable
                    searchable
                    nothingFoundMessage={t.common.noData}
                    disabled={viewOnly || growthGroupsLoading}
                    data-testid="member-growth-groups"
                    {...form.getInputProps('growth_group_ids')}
                  />
                )}
                <Textarea
                  label={t.membersPage.notes}
                  minRows={2}
                  readOnly={viewOnly}
                  data-testid="member-notes"
                  {...form.getInputProps('notes')}
                />
              </Stack>
            </ScrollArea.Autosize>
          </Stepper.Step>

          <Stepper.Step
            label={t.membersPage.stepFamily}
            data-testid="member-step-family"
          >
            <ScrollArea.Autosize mah={440} type="auto">
              <Stack gap="md" pt="xs">
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <Select
                    label={t.membersPage.maritalStatus}
                    placeholder={t.membersPage.maritalStatusPlaceholder}
                    clearable
                    disabled={viewOnly}
                    data={maritalOptions}
                    value={form.values.marital_status || null}
                    data-testid="member-marital-status"
                    onChange={(value) => {
                      form.setFieldValue(
                        'marital_status',
                        (value ?? '') as MaritalStatus | ''
                      );
                      if (value !== 'CASADO') {
                        form.setFieldValue('marriage_date', null);
                      }
                    }}
                  />
                  {form.values.marital_status === 'CASADO' && (
                    <DateInput
                      label={t.membersPage.marriageDate}
                      data-testid="member-marriage"
                      locale={locale}
                      valueFormat="DD/MM/YYYY"
                      clearable
                      readOnly={viewOnly}
                      value={form.values.marriage_date}
                      onChange={(value) =>
                        form.setFieldValue('marriage_date', toDateValue(value))
                      }
                      error={form.errors.marriage_date}
                    />
                  )}
                </SimpleGrid>
                <SimpleGrid cols={{ base: 1, sm: 2 }}>
                  <TextInput
                    label={t.membersPage.fatherName}
                    readOnly={viewOnly}
                    data-testid="member-father"
                    {...form.getInputProps('father_name')}
                  />
                  <TextInput
                    label={t.membersPage.motherName}
                    readOnly={viewOnly}
                    data-testid="member-mother"
                    {...form.getInputProps('mother_name')}
                  />
                </SimpleGrid>
                <RelativesFormSection
                  relatives={form.values.relatives}
                  errors={form.errors}
                  kinshipOptions={kinshipOptions}
                  locale={locale}
                  readOnly={viewOnly}
                  showGuardian={
                    !submissionMode && isMinorBirthDate(form.values.birth_date)
                  }
                  linkedMemberOptions={
                    !submissionMode && relativeLinkedMemberOptions.length > 0
                      ? relativeLinkedMemberOptions
                      : undefined
                  }
                  onAdd={addRelative}
                  onRemove={removeRelative}
                  onChange={(index, field, value) =>
                    form.setFieldValue(`relatives.${index}.${field}`, value as never)
                  }
                  testIdPrefix="member"
                />
              </Stack>
            </ScrollArea.Autosize>
          </Stepper.Step>

          <Stepper.Step
            label={t.membersPage.stepCard}
            data-testid="member-step-card"
          >
            <Stack align="center" gap="md" pt="xs">
              <Text size="sm" c="dimmed">
                {t.membersPage.cardPreview}
              </Text>
              {!submissionMode && (
                <Stack gap="sm" w="100%" maw={420}>
                  <Switch
                    label={t.membersPage.cardPhysicalReceived}
                    checked={form.values.card_physical_received}
                    disabled={!canEditCardDelivery}
                    onChange={(event) =>
                      form.setFieldValue(
                        'card_physical_received',
                        event.currentTarget.checked
                      )
                    }
                  />
                </Stack>
              )}
              <MemberCard
                member={buildDraft()}
                churchName={churchName}
                config={cardConfig}
                churchContact={churchContact}
                qrPreview={!member?.qr_hash}
              />
            </Stack>
          </Stepper.Step>
          {viewOnly ? (
            <Stepper.Step
              label={t.analysis.title}
              data-testid="member-step-analysis"
            >
              {member && canVerify ? (
                <MemberVerificationPanel
                  member={member}
                  onEdit={onEdit}
                  notices={
                    member.analysis?.issues?.length ? (
                      <RegistrationAnalysisBadges analysis={member.analysis} size="sm" />
                    ) : null
                  }
                />
              ) : (
                <Stack gap="md" pt="xs">
                  <Text size="sm" c="dimmed">
                    {t.analysis.informational}
                  </Text>
                  {member?.analysis?.issues?.length ? (
                    <RegistrationAnalysisBadges
                      analysis={member.analysis}
                      size="sm"
                    />
                  ) : (
                    <Text size="sm" c="dimmed">
                      {t.analysis.noIssues}
                    </Text>
                  )}
                </Stack>
              )}
            </Stepper.Step>
          ) : null}
        </Stepper>

        {viewOnly ? (
          isMobile ? (
            <Stack gap="xs" mt="lg">
              <Group justify="space-between" wrap="nowrap">
                <Button
                  variant="default"
                  onClick={back}
                  disabled={step === 0}
                  data-testid="member-view-back"
                >
                  {t.membersPage.back}
                </Button>
                {step < stepTitles.length - 1 ? (
                  <Button onClick={() => setStep((current) => current + 1)} data-testid="member-view-next">
                    {t.membersPage.next}
                  </Button>
                ) : null}
              </Group>
              <Group justify="flex-end" gap="xs" wrap="wrap">
                {onEdit && (
                  <Button
                    variant="default"
                    leftSection={<IconPencil size={16} />}
                    onClick={onEdit}
                    data-testid="member-view-edit"
                  >
                    {t.common.edit}
                  </Button>
                )}
                <Button onClick={onClose} data-testid="member-view-close">
                  {t.common.close}
                </Button>
              </Group>
            </Stack>
          ) : (
            <Group justify="flex-end" mt="lg">
              {onEdit && (
                <Button
                  variant="default"
                  leftSection={<IconPencil size={16} />}
                  onClick={onEdit}
                  data-testid="member-view-edit"
                >
                  {t.common.edit}
                </Button>
              )}
              <Button onClick={onClose} data-testid="member-view-close">
                {t.common.close}
              </Button>
            </Group>
          )
        ) : (
          <Group justify="space-between" mt="lg">
            <Button
              variant="default"
              onClick={back}
              disabled={step === 0}
              data-testid="member-stepper-back"
            >
              {t.membersPage.back}
            </Button>
            {step < 4 ? (
              <Button onClick={next} data-testid="member-stepper-next">
                {t.membersPage.next}
              </Button>
            ) : (
              <Button
                loading={saving}
                onClick={handleFinish}
                data-testid="member-submit"
              >
                {t.membersPage.finish}
              </Button>
            )}
          </Group>
        )}
      </Modal>
  );
}

