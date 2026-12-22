import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/router';
import {
  Box,
  Card,
  Group,
  Text,
  Stack,
  Badge,
  Button,
  ThemeIcon,
  Modal,
  TextInput,
  FileInput,
  Table,
  Avatar,
  Tabs,
  Checkbox,
  Select,
  Menu,
  ActionIcon,
  Paper,
  SimpleGrid,
  Drawer,
  Indicator,
  Tooltip,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { useForm } from '@mantine/form';
import { useMediaQuery } from '@mantine/hooks';
import {
  IconUsersGroup,
  IconUser,
  IconPlus,
  IconTrash,
  IconPencil,
  IconBuildingChurch,
  IconRefresh,
  IconId,
  IconCheck,
  IconX,
  IconCalendarClock,
  IconSearch,
  IconDownload,
  IconFileDescription,
  IconFileTypePdf,
  IconDotsVertical,
  IconBrandWhatsapp,
  IconLink,
  IconSend,
  IconHierarchy2,
  IconSettings,
  IconAlertTriangle,
  IconClockCheck,
  IconFileSpreadsheet,
  IconFilter,
  IconAdjustmentsHorizontal,
  IconEye,
  IconMapPin,
} from '@tabler/icons-react';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import AuthGuard from '../components/AuthGuard';
import Layout from '../components/Layout';
import MemberFormModal from '../components/MemberFormModal';
import MemberCardDeliveryBadges from '../components/MemberCardDeliveryBadges';
import MemberCardModal from '../components/MemberCardModal';
import ShareMemberCardModal from '../components/ShareMemberCardModal';
import MemberCardBatchModal from '../components/MemberCardBatchModal';
import {
  SkeletonEntityCards,
  SkeletonMobileCards,
  SkeletonTableCells,
} from '../components/LoadingSkeleton';
import MemberImportTab from '../components/MemberImportTab';
import MemberLocationsTab from '../components/MemberLocationsTab';
import CardConfigTab from '../components/CardConfigTab';
import RegistrationAnalysisBadges from '../components/RegistrationAnalysisBadges';
import MemberAlertsTab from '../components/MemberAlertsTab';
import { ListPagination } from '../components/ListPagination';
import SubmissionsTab from '../components/SubmissionsTab';
import SendWhatsAppModal from '../components/SendWhatsAppModal';
import { useLanguage } from '../i18n';
import { useCurrentChurch } from '../hooks/useCurrentChurch';
import { useIsMobile } from '../hooks/useIsMobile';
import { useChurchCardConfig } from '../hooks/useChurchCardConfig';
import { useFeedback } from '../hooks/useFeedback';
import { accountsApi } from '../api/accounts';
import { toUpperCamelWords } from '../utils/format';
import { firstFieldError } from '../utils/apiError';
import { cardValidityDate, formatCardDate } from '../utils/memberCard';
import type { CardConfig, Member, MinistryArea } from '../types';

const MEMBERS_PAGE_SIZE_OPTIONS = [10, 25, 50, 100];
const MEMBERS_FILTER_STORAGE_KEY = 'idb_members_filters_v1';

interface PersistedMembersFilters {
  search?: string;
  status?: string | null;
  area?: string | null;
  education?: string | null;
  marital?: string | null;
  entry?: string | null;
  photo?: string | null;
  cardStatus?: string | null;
  gender?: string | null;
  ministerialRole?: string | null;
  administrativeRole?: string | null;
  isLeader?: string | null;
  pageSize?: number;
  page?: number;
}

function loadPersistedMembersFilters(): PersistedMembersFilters {
  try {
    const raw = localStorage.getItem(MEMBERS_FILTER_STORAGE_KEY);
    if (!raw) return {};
    const data = JSON.parse(raw) as PersistedMembersFilters;
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function savePersistedMembersFilters(filters: PersistedMembersFilters): void {
  try {
    localStorage.setItem(MEMBERS_FILTER_STORAGE_KEY, JSON.stringify(filters));
  } catch {
    // armazenamento indisponível: a navegação segue sem persistência
  }
}
import type { ChurchContact } from '../hooks/useChurchCardConfig';

function MembersTab({
  churchName,
  cardConfig,
  churchContact,
  logoUrl,
  onRenewValidity,
  onGoToImport,
}: {
  churchName: string;
  cardConfig?: CardConfig;
  churchContact?: ChurchContact;
  logoUrl?: string | null;
  onRenewValidity?: (date: string | null) => Promise<void>;
  onGoToImport?: () => void;
}) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const fb = useFeedback();
  const [initialFilters] = useState<PersistedMembersFilters>(() =>
    loadPersistedMembersFilters()
  );
  const [members, setMembers] = useState<Member[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(initialFilters.page ?? 1);
  const [areas, setAreas] = useState<MinistryArea[]>([]);
  const [loading, setLoading] = useState(true);
  const [opened, setOpened] = useState(false);
  const [editing, setEditing] = useState<Member | null>(null);
  const [viewing, setViewing] = useState<Member | null>(null);
  const [cardMember, setCardMember] = useState<Member | null>(null);
  const [shareMember, setShareMember] = useState<Member | null>(null);
  const [waMember, setWaMember] = useState<Member | null>(null);
  const [waMessage, setWaMessage] = useState<string | undefined>(undefined);
  const [linkLoadingId, setLinkLoadingId] = useState<number | null>(null);
  const [toDelete, setToDelete] = useState<Member | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [batchOpen, setBatchOpen] = useState(false);
  const [renewOpen, setRenewOpen] = useState(false);
  const [renewDate, setRenewDate] = useState<Date | null>(null);
  const [renewing, setRenewing] = useState(false);
  const [fSearch, setFSearch] = useState(initialFilters.search ?? '');
  const [dbSearch, setDbSearch] = useState(initialFilters.search ?? '');
  const [fStatus, setFStatus] = useState<string | null>(initialFilters.status ?? null);
  const [fArea, setFArea] = useState<string | null>(initialFilters.area ?? null);
  const [fEducation, setFEducation] = useState<string | null>(
    initialFilters.education ?? null
  );
  const [fMarital, setFMarital] = useState<string | null>(
    initialFilters.marital ?? null
  );
  const [fEntry, setFEntry] = useState<string | null>(initialFilters.entry ?? null);
  const [pageSize, setPageSize] = useState(
    MEMBERS_PAGE_SIZE_OPTIONS.includes(initialFilters.pageSize ?? 10)
      ? initialFilters.pageSize ?? 10
      : 10
  );
  const [fPhoto, setFPhoto] = useState<string | null>(initialFilters.photo ?? null);
  const [fCardStatus, setFCardStatus] = useState<string | null>(
    initialFilters.cardStatus ?? null
  );
  const [fGender, setFGender] = useState<string | null>(initialFilters.gender ?? null);
  const [fMinisterialRole, setFMinisterialRole] = useState<string | null>(initialFilters.ministerialRole ?? null);
  const [fAdministrativeRole, setFAdministrativeRole] = useState<string | null>(initialFilters.administrativeRole ?? null);
  const [fIsLeader, setFIsLeader] = useState<string | null>(initialFilters.isLeader ?? null);
  const loadSeq = useRef(0);
  const [dPhoto, setDPhoto] = useState<string | null>(null);
  const isWide = useMediaQuery('(min-width: 1300px)');
  const isMobile = useIsMobile();
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);
  // Rascunho dos 5 seletores; so vira filtro real em "Aplicar filtros".
  const [dStatus, setDStatus] = useState<string | null>(null);
  const [dArea, setDArea] = useState<string | null>(null);
  const [dEducation, setDEducation] = useState<string | null>(null);
  const [dMarital, setDMarital] = useState<string | null>(null);
  const [dEntry, setDEntry] = useState<string | null>(null);
  const [dCardStatus, setDCardStatus] = useState<string | null>(null);
  const [dGender, setDGender] = useState<string | null>(null);
  const [dMinisterialRole, setDMinisterialRole] = useState<string | null>(null);
  const [dAdministrativeRole, setDAdministrativeRole] = useState<string | null>(null);
  const [dIsLeader, setDIsLeader] = useState<string | null>(null);

  useEffect(() => {
    const handle = setTimeout(() => setDbSearch(fSearch), 300);
    return () => clearTimeout(handle);
  }, [fSearch]);

  useEffect(() => {
    savePersistedMembersFilters({
      search: fSearch,
      status: fStatus,
      area: fArea,
      education: fEducation,
      marital: fMarital,
      entry: fEntry,
      photo: fPhoto,
      cardStatus: fCardStatus,
      gender: fGender,
      ministerialRole: fMinisterialRole,
      administrativeRole: fAdministrativeRole,
      isLeader: fIsLeader,
      pageSize,
      page,
    });
  }, [
    fSearch,
    fStatus,
    fArea,
    fEducation,
    fMarital,
    fEntry,
    fPhoto,
    fCardStatus,
    fGender,
    fMinisterialRole,
    fAdministrativeRole,
    fIsLeader,
    pageSize,
    page,
  ]);

  useEffect(() => {
    if (!router.isReady) return;
    const raw = router.query.share;
    const id = Number(Array.isArray(raw) ? raw[0] : raw);
    if (!Number.isFinite(id) || id <= 0) return;
    let active = true;
    accountsApi
      .member(id)
      .then((member) => {
        if (!active) return;
        setShareMember(member);
        const query = { ...router.query };
        delete query.share;
        router.replace({ pathname: router.pathname, query }, undefined, {
          shallow: true,
        });
      })
      .catch(() => {
        // o alerta continua disponível; a lista abre no fluxo normal
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady, router.query.share]);

  useEffect(() => {
    if (!router.isReady) return;
    const raw = router.query.card_resend;
    const requested = Array.isArray(raw) ? raw[0] : raw;
    if (requested !== '1') return;
    // A fila de reenvio é o recorte principal: limpa filtros antigos que
    // poderiam esconder justamente os membros afetados.
    setFSearch('');
    setDbSearch('');
    setFStatus(null);
    setFArea(null);
    setFEducation(null);
    setFMarital(null);
    setFEntry(null);
    setFPhoto(null);
    setPage(1);
    setFCardStatus('needs_resend');
    const query = { ...router.query };
    delete query.card_resend;
    router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router.isReady, router.query.card_resend]);

  const statusFilterOptions = [
    { value: 'ACTIVE', label: t.membersPage.active },
    { value: 'INACTIVE', label: t.membersPage.inactive },
  ];
  const areaFilterOptions = areas.map((a) => ({
    value: String(a.id),
    label: a.name,
  }));
  const educationFilterOptions = [
    { value: 'SEM_ESCOLARIDADE', label: t.membersPage.noSchooling },
    { value: 'FUNDAMENTAL', label: t.membersPage.fundamental },
    { value: 'MEDIO_INCOMPLETO', label: t.membersPage.highSchoolIncomplete },
    { value: 'MEDIO', label: t.membersPage.highSchool },
    { value: 'SUPERIOR_INCOMPLETO', label: t.membersPage.collegeIncomplete },
    { value: 'SUPERIOR', label: t.membersPage.college },
    { value: 'POS_GRADUACAO', label: t.membersPage.graduate },
  ];
  const maritalFilterOptions = [
    { value: 'SOLTEIRO', label: t.membersPage.single },
    { value: 'CASADO', label: t.membersPage.married },
    { value: 'UNIAO_ESTAVEL', label: t.membersPage.stableUnion },
    { value: 'SEPARADO', label: t.membersPage.separated },
    { value: 'DIVORCIADO', label: t.membersPage.divorced },
    { value: 'VIUVO', label: t.membersPage.widower },
  ];
  const photoFilterOptions = [
    { value: 'with', label: t.membersPage.photoWith },
    { value: 'without', label: t.membersPage.photoWithout },
  ];
  const cardStatusFilterOptions = [
    { value: 'never_sent', label: t.membersPage.cardStatusNeverSent },
    { value: 'awaiting_send', label: t.membersPage.cardStatusAwaitingSend },
    { value: 'sent', label: t.membersPage.cardStatusSent },
    { value: 'received', label: t.membersPage.cardStatusReceived },
    { value: 'needs_resend', label: t.membersPage.cardStatusNeedsResend },
    { value: 'blocked', label: t.membersPage.cardStatusBlocked },
  ];
  const entryFilterOptions = [
    { value: 'ACLAMACAO', label: t.membersPage.entryAclamacao },
    { value: 'BATISMO', label: t.membersPage.entryBatismo },
    { value: 'RECONCILIACAO', label: t.membersPage.entryReconciliacao },
    { value: 'TRANSFERENCIA', label: t.membersPage.entryTransferencia },
    { value: 'ECC', label: t.membersPage.entryEcc },
    { value: 'CONVITE', label: t.membersPage.entryConvite },
    { value: 'EJC', label: t.membersPage.entryEjc },
    { value: 'GC', label: t.membersPage.entryGc },
    { value: 'OUTRO', label: t.membersPage.entryOther },
  ];
  const genderFilterOptions = [
    { value: 'M', label: t.membersPage.genderMale },
    { value: 'F', label: t.membersPage.genderFemale },
  ];
  const ministerialRoleFilterOptions = [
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
  const administrativeRoleFilterOptions = [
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
  const leaderFilterOptions = [
    { value: 'true', label: 'Sim' },
    { value: 'false', label: 'Não' },
  ];

  const filterParams = (): Record<string, string> => {
    const params: Record<string, string> = { member_scope: '1' };
    if (dbSearch.trim()) params.search = dbSearch.trim();
    if (fStatus) params.status = fStatus;
    if (fArea) params.area = fArea;
    if (fEducation) params.education = fEducation;
    if (fMarital) params.marital_status = fMarital;
    if (fEntry) params.church_entry = fEntry;
    if (fPhoto) params.photo = fPhoto;
    if (fCardStatus) params.card_status = fCardStatus;
    if (fGender) params.gender = fGender;
    if (fMinisterialRole) params.ministerial_role = fMinisterialRole;
    if (fAdministrativeRole) params.administrative_role = fAdministrativeRole;
    if (fIsLeader) params.is_leader = fIsLeader;
    return params;
  };

  const hasFilters =
    fSearch.trim() !== '' ||
    !!fStatus ||
    !!fArea ||
    !!fEducation ||
    !!fMarital ||
    !!fEntry ||
    !!fPhoto ||
    !!fCardStatus ||
    !!fGender ||
    !!fMinisterialRole ||
    !!fAdministrativeRole ||
    !!fIsLeader;

  const clearFilters = () => {
    setFSearch('');
    setFStatus(null);
    setFArea(null);
    setFEducation(null);
    setFMarital(null);
    setFEntry(null);
    setFPhoto(null);
    setFCardStatus(null);
    setFGender(null);
    setFMinisterialRole(null);
    setFAdministrativeRole(null);
    setFIsLeader(null);
    setPage(1);
  };

  // A busca continua visivel na barra, entao nao conta como filtro "escondido".
  const activeFilterCount = [
    fStatus,
    fArea,
    fEducation,
    fMarital,
    fEntry,
    fGender,
    fMinisterialRole,
    fAdministrativeRole,
    fIsLeader,
  ].filter(Boolean).length;

  const openFilterDrawer = () => {
    setDStatus(fStatus);
    setDArea(fArea);
    setDEducation(fEducation);
    setDMarital(fMarital);
    setDEntry(fEntry);
    setDPhoto(fPhoto);
    setDCardStatus(fCardStatus);
    setDGender(fGender);
    setDMinisterialRole(fMinisterialRole);
    setDAdministrativeRole(fAdministrativeRole);
    setDIsLeader(fIsLeader);
    setFilterDrawerOpen(true);
  };

  const applyFilterDrawer = () => {
    setFStatus(dStatus);
    setFArea(dArea);
    setFEducation(dEducation);
    setFMarital(dMarital);
    setFEntry(dEntry);
    setFPhoto(dPhoto);
    setFCardStatus(dCardStatus);
    setFGender(dGender);
    setFMinisterialRole(dMinisterialRole);
    setFAdministrativeRole(dAdministrativeRole);
    setFIsLeader(dIsLeader);
    setPage(1);
    setFilterDrawerOpen(false);
  };

  const clearFilterDrawer = () => {
    setDStatus(null);
    setDArea(null);
    setDEducation(null);
    setDMarital(null);
    setDEntry(null);
    setDPhoto(null);
    setDCardStatus(null);
    setDGender(null);
    setDMinisterialRole(null);
    setDAdministrativeRole(null);
    setDIsLeader(null);
  };

  const openRenew = () => {
    setRenewDate(null);
    setRenewOpen(true);
  };

  const exportRolCsv = async () => {
    try {
      const full = await accountsApi.members(filterParams());
      const esc = (v: unknown) =>
        `"${(v == null ? '' : String(v)).replace(/"/g, '""')}"`;
      const headers = [
        t.membersPage.name,
        'Matrícula',
        t.membersPage.phone,
        t.membersPage.email,
        t.membersPage.bornInCity,
        t.membersPage.profession,
        t.membersPage.educationLevel,
        t.membersPage.maritalStatus,
        t.membersPage.churchEntry,
        t.membersPage.ministryAreas,
        t.membersPage.status,
        t.membersPage.addressStreet,
        t.membersPage.addressNumber,
        t.membersPage.addressComplement,
        t.membersPage.addressNeighborhood,
        t.membersPage.addressCity,
        t.membersPage.addressState,
        t.membersPage.addressCep,
      ];
      const lines = [
        headers.map(esc).join(';'),
        ...full.map((m) =>
          [
            m.name,
            m.card_number || '',
            m.phone,
            m.email,
            m.born_in_city,
            m.profession,
            m.education_level_display,
            m.marital_status_display,
            m.church_entry_display,
            m.ministry_areas_display.map((a) => a.name).join('; '),
            m.status_display,
            m.street,
            m.number,
            m.complement,
            m.neighborhood,
            m.city,
            m.state,
            m.cep,
          ]
            .map(esc)
            .join(';')
        ),
      ];
      const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
        type: 'text/csv;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
          a.download = 'rol_membros.csv';
          a.click();
          URL.revokeObjectURL(url);
        } catch (err) {
          fb.fromError(err);
        }
  };

  const downloadDeclaration = async (m: Member) => {
    try {
      const blob = await accountsApi.memberDeclaration(m.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `declaracao-membresia-${m.name
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, '-')
            .toLowerCase()}.pdf`;
          a.click();
          URL.revokeObjectURL(url);
        } catch (err) {
          fb.fromError(err);
        }
  };

  const downloadReport = async () => {
    try {
      const blob = await accountsApi.memberReport(
        fStatus === 'INACTIVE' ? 'INACTIVE' : undefined
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
          a.download = 'rol-membros.pdf';
          a.click();
          URL.revokeObjectURL(url);
        } catch (err) {
          fb.fromError(err);
        }
  };

  const validityDate = cardValidityDate(cardConfig);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expiryDays = Math.round(
    (validityDate.getTime() - today.getTime()) / 86400000
  );
  const expiry: 'expired' | 'soon' | 'ok' =
    validityDate < today
      ? 'expired'
      : expiryDays <= 90
        ? 'soon'
        : 'ok';
  const expiryLabel = t.membersPage[
    expiry === 'expired'
      ? 'cardExpired'
      : expiry === 'soon'
        ? 'cardExpiringSoon'
        : 'cardValid'
  ].replace('{date}', formatCardDate(validityDate));

  const load = useCallback(() => {
    const seq = ++loadSeq.current;
    setLoading(true);
    const params = {
      page,
      page_size: pageSize,
      ...filterParams(),
    };
    Promise.all([accountsApi.membersPage(params), accountsApi.ministryAreas()])
      .then(([{ results, count }, areasData]) => {
        // Ignora uma resposta antiga que chegue depois de um filtro novo.
        if (seq !== loadSeq.current) return;
        setMembers(results);
        setTotal(count);
        setAreas(areasData);
        setSelected(new Set());
        if (results.length === 0 && count > 0 && page > 1) {
          setPage(page - 1);
        }
      })
      .catch(() => {
        if (seq !== loadSeq.current) return;
        setMembers([]);
        setTotal(0);
        setAreas([]);
      })
      .finally(() => {
        if (seq === loadSeq.current) setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    page,
    pageSize,
    dbSearch,
    fStatus,
    fArea,
    fEducation,
    fMarital,
    fEntry,
    fPhoto,
    fCardStatus,
    fGender,
    fMinisterialRole,
    fAdministrativeRole,
    fIsLeader,
  ]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setOpened(true);
  };

  const openEdit = (m: Member) => {
    setEditing(m);
    setOpened(true);
  };

  const handleSave = async (
    payload: Record<string, unknown>,
    isEdit: boolean
  ): Promise<Member> => {
    const saved = isEdit && editing
      ? await accountsApi.updateMember(editing.id, payload)
      : await accountsApi.createMember(payload);
    load();
    return saved;
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
          await accountsApi.deleteMember(toDelete.id);
          fb.success(t.membersPage.deleted);
          setToDelete(null);
          load();
        } catch (err) {
          fb.fromError(err, t.common.toast.deleteFailed);
        } finally {
          setDeleting(false);
        }
  };

  const isoToDateLocal = (iso: string): Date | null => {
    const [y, m, d] = iso.split('-').map(Number);
    return y && m && d ? new Date(y, m - 1, d) : null;
  };

  const toISODate = (date: Date | null): string | null => {
    if (!date) return null;
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const allSelected =
    members.length > 0 && members.every((m) => selected.has(m.id));

  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(members.map((m) => m.id)));

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const handleRenew = async () => {
    setRenewing(true);
    try {
      await onRenewValidity?.(toISODate(renewDate));
      fb.success(t.membersPage.renewSaved);
      setRenewOpen(false);
    } catch (err: any) {
      fb.error(firstFieldError(err?.response?.data, ['card_valid_until']) || t.membersPage.renewError);
    } finally {
      setRenewing(false);
    }
  };

  const handleRegistrationLink = async (m: Member) => {
    setLinkLoadingId(m.id);
    try {
      const link = await accountsApi.formCompletionLink(m.id);
      setWaMessage(
        t.membersPage.registrationLinkMessage
          .replace('{name}', m.name)
          .replace('{church}', churchName)
          .replace('{link}', link.url),
      );
      setWaMember(m);
    } catch (err) {
      fb.fromError(err, t.membersPage.registrationLinkError);
    } finally {
      setLinkLoadingId(null);
    }
  };

  const [confirmingCardId, setConfirmingCardId] = useState<number | null>(null);

  const handleConfirmPhysicalCard = async (m: Member) => {
    setConfirmingCardId(m.id);
    try {
      await accountsApi.updateMember(m.id, { card_physical_received: true });
      fb.success(t.membersPage.physicalCardConfirmed);
      load();
    } catch (err) {
      fb.fromError(err);
    } finally {
      setConfirmingCardId(null);
    }
  };

  const memberMenuItems = (m: Member) => (
    <>
      <Menu.Item
        leftSection={<IconEye size={14} />}
        onClick={() => setViewing(m)}
        data-testid={`member-view-profile-${m.id}`}
      >
        {t.membersPage.viewProfile}
      </Menu.Item>
      <Menu.Item
        leftSection={<IconId size={14} />}
        onClick={() => setCardMember(m)}
        data-testid={`member-card-${m.id}`}
      >
        {t.membersPage.viewCard}
      </Menu.Item>
      {!m.card_physical_received && (
        <Menu.Item
          leftSection={<IconCheck size={14} />}
          color="teal"
          disabled={confirmingCardId === m.id}
          onClick={() => handleConfirmPhysicalCard(m)}
          data-testid={`member-confirm-card-${m.id}`}
        >
          {t.membersPage.confirmPhysicalCard}
        </Menu.Item>
      )}
      <Menu.Item
        leftSection={<IconFileDescription size={14} />}
        onClick={() => downloadDeclaration(m)}
        data-testid={`member-declaration-${m.id}`}
      >
        {t.membersPage.declaration}
      </Menu.Item>
      <Menu.Item
        leftSection={<IconBrandWhatsapp size={14} />}
        color="green"
        disabled={!m.phone}
        onClick={() => setWaMember(m)}
        data-testid={`member-wa-menu-${m.id}`}
      >
        {t.membersPage.sendWhatsApp}
      </Menu.Item>
      <Menu.Item
        leftSection={<IconLink size={14} />}
        color="teal"
        disabled={!m.phone || linkLoadingId === m.id}
        onClick={() => handleRegistrationLink(m)}
        data-testid={`member-registration-link-${m.id}`}
      >
        {linkLoadingId === m.id
          ? t.publicForm.submitting
          : t.membersPage.sendRegistrationLink}
      </Menu.Item>
      <Menu.Item
        leftSection={
          m.card_link_blocked ? (
            <IconLink size={14} />
          ) : (
            <IconSend size={14} />
          )
        }
        color={
          m.card_link_blocked ? 'red' : m.card_digital_needs_resend ? 'orange' : 'teal'
        }
        onClick={() => setShareMember(m)}
        data-testid={
          m.card_link_blocked || m.card_digital_needs_resend
            ? `member-regenerate-card-link-${m.id}`
            : `member-send-card-link-${m.id}`
        }
      >
        {m.card_link_blocked
          ? t.membersPage.regenerateCardLink
          : m.card_digital_needs_resend
            ? t.membersPage.resendDigitalCard
            : t.membersPage.sendDigitalCard}
      </Menu.Item>
      <Menu.Divider />
      <Menu.Item
        leftSection={<IconPencil size={14} />}
        onClick={() => openEdit(m)}
        data-testid={`member-edit-${m.id}`}
      >
        {t.common.edit}
      </Menu.Item>
      <Menu.Item
        leftSection={<IconTrash size={14} />}
        color="red"
        onClick={() => setToDelete(m)}
        data-testid={`member-delete-${m.id}`}
      >
        {t.common.delete}
      </Menu.Item>
    </>
  );

  const rows = members.map((m) => (
    <Table.Tr
      key={m.id}
      data-testid={`member-row-${m.id}`}
      onClick={() => setViewing(m)}
      style={{ cursor: 'pointer' }}
    >
      <Table.Td onClick={(e) => e.stopPropagation()}>
        <Checkbox
          checked={selected.has(m.id)}
          onChange={() => toggle(m.id)}
          aria-label={m.name}
          data-testid={`member-select-${m.id}`}
        />
      </Table.Td>
      <Table.Td>
        <Group gap="sm" wrap="nowrap">
          <Avatar
            src={m.photo || null}
            color="blue"
            radius="xl"
            size="xl"
            styles={{
              image: {
                objectPosition: `${m.photo_position_x ?? 50}% ${m.photo_position_y ?? 50}%`,
              },
            }}
            data-testid={`member-avatar-${m.id}`}
          >
            {m.name?.charAt(0)?.toUpperCase()}
          </Avatar>
          <Stack gap={0}>
            <Text fw={600} truncate maw={220}>
              {m.name}
            </Text>
            {m.card_number && (
              <Text size="xs" c="dimmed">
                #{m.card_number}
              </Text>
            )}
            <RegistrationAnalysisBadges analysis={m.analysis} />
          </Stack>
        </Group>
      </Table.Td>
      <Table.Td>
        <Group gap={4} wrap="nowrap">
          <Text truncate maw={150}>
            {m.phone || '—'}
          </Text>
          {m.phone && (
            <ActionIcon
              variant="subtle"
              color="green"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                setWaMember(m);
              }}
              data-testid={`member-wa-${m.id}`}
            >
              <IconBrandWhatsapp size={14} />
            </ActionIcon>
          )}
        </Group>
      </Table.Td>
      {isWide && (
        <Table.Td>
          <Text truncate maw={190}>
            {m.email || '—'}
          </Text>
        </Table.Td>
      )}
      <Table.Td>
        <MemberCardDeliveryBadges
          physicalReceived={m.card_physical_received}
          digitalSent={m.card_digital_sent}
          digitalReceived={m.card_digital_received}
          digitalBlocked={m.card_link_blocked}
          digitalEverSent={m.card_digital_ever_sent}
          digitalNeedsResend={m.card_digital_needs_resend}
          digitalChangedFields={m.card_digital_changed_fields}
          testIdPrefix={`member-delivery-${m.id}`}
        />
      </Table.Td>
      <Table.Td hiddenFrom="sm" />
      <Table.Td>
        <Badge
          color={m.status === 'ACTIVE' ? 'teal' : 'gray'}
          variant="dot"
          data-testid={`member-status-${m.id}`}
        >
          {m.status === 'ACTIVE' ? t.membersPage.active : t.membersPage.inactive}
        </Badge>
      </Table.Td>
      <Table.Td onClick={(e) => e.stopPropagation()}>
        <Menu shadow="md" width={200} position="bottom-end">
          <Menu.Target>
            <ActionIcon variant="subtle" data-testid={`member-menu-${m.id}`}>
              <IconDotsVertical size={16} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>{memberMenuItems(m)}</Menu.Dropdown>
        </Menu>
      </Table.Td>
    </Table.Tr>
  ));

  return (
    <>
      {isMobile ? (
        <Stack gap="xs" mb="sm">
          <Group gap="xs" wrap="nowrap" align="center">
            <TextInput
              placeholder={t.membersPage.searchPlaceholder}
              leftSection={<IconSearch size={16} />}
              value={fSearch}
              onChange={(e) => {
                setFSearch(e.currentTarget.value);
                setPage(1);
              }}
              style={{ flex: 1, minWidth: 0 }}
              data-testid="members-filter-search"
            />
            <Indicator
              inline
              disabled={activeFilterCount === 0}
              label={activeFilterCount}
              size={16}
              color="grape"
              withBorder
              data-testid="members-filter-indicator"
            >
              <ActionIcon
                variant="default"
                size="md"
                onClick={openFilterDrawer}
                data-testid="members-open-filters"
                aria-label={t.membersPage.advancedFilters}
              >
                <IconAdjustmentsHorizontal size={16} />
              </ActionIcon>
            </Indicator>
            <Button
              size="xs"
              leftSection={<IconPlus size={14} />}
              onClick={openCreate}
              data-testid="members-new"
              style={{ flexShrink: 0 }}
            >
              {t.membersPage.addMember}
            </Button>
            <Menu shadow="md" width={230} position="bottom-end">
              <Menu.Target>
                <ActionIcon
                  variant="default"
                  size="md"
                  data-testid="members-more-actions"
                  aria-label={t.common.actions}
                >
                  <IconDotsVertical size={16} />
                </ActionIcon>
              </Menu.Target>
              <Menu.Dropdown>
                <Menu.Label>
                  <Text size="xs" c="dimmed" lineClamp={1} data-testid="members-expiry">
                    {expiryLabel}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {t.membersPage.resultCount
                      .replace('{filtered}', String(members.length))
                      .replace('{total}', String(total))}
                  </Text>
                </Menu.Label>
                <Menu.Item
                  leftSection={<IconDownload size={16} />}
                  onClick={exportRolCsv}
                  disabled={total === 0}
                  data-testid="members-export-csv"
                >
                  {t.memberReports.exportCsv}
                </Menu.Item>
                <Menu.Item
                  leftSection={<IconFileTypePdf size={16} />}
                  onClick={downloadReport}
                  disabled={total === 0}
                  data-testid="members-report-pdf"
                >
                  {t.memberReports.reportPdf}
                </Menu.Item>
                <Menu.Item
                  leftSection={<IconCalendarClock size={16} />}
                  onClick={openRenew}
                  data-testid="members-renew"
                >
                  {t.membersPage.renewValidity}
                </Menu.Item>
                <Menu.Item
                  leftSection={<IconRefresh size={16} />}
                  onClick={load}
                  data-testid="members-refresh"
                >
                  {t.common.refresh}
                </Menu.Item>
                {onGoToImport ? (
                  <Menu.Item
                    leftSection={<IconFileSpreadsheet size={16} />}
                    onClick={onGoToImport}
                    data-testid="members-go-import"
                  >
                    {t.membersPage.tabsImport}
                  </Menu.Item>
                ) : null}
              </Menu.Dropdown>
            </Menu>
          </Group>

          {selected.size > 0 ? (
            <Group gap="xs" wrap="wrap">
              <Badge color="blue" variant="light">
                {t.membersPage.selectedCount.replace('{count}', String(selected.size))}
              </Badge>
              <Button
                size="xs"
                variant="default"
                leftSection={<IconX size={14} />}
                onClick={() => setSelected(new Set())}
                data-testid="members-clear-selection"
              >
                {t.membersPage.clearSelection}
              </Button>
              <Button
                size="xs"
                leftSection={<IconId size={14} />}
                onClick={() => setBatchOpen(true)}
                data-testid="members-emit"
              >
                {t.membersPage.emitCards}
              </Button>
            </Group>
          ) : null}
        </Stack>
      ) : (
        <>
          <Group gap="xs" mb="md" justify="space-between" wrap="wrap">
            <Group gap="xs">
              <Badge
                color={expiry === 'expired' ? 'red' : expiry === 'soon' ? 'yellow' : 'teal'}
                variant="light"
                data-testid="members-expiry"
              >
                {expiryLabel}
              </Badge>
            </Group>
            <Group gap="xs">
              {selected.size > 0 && (
                <>
                  <Badge color="blue" variant="light" size="lg">
                    {t.membersPage.selectedCount.replace(
                      '{count}',
                      String(selected.size)
                    )}
                  </Badge>
                  <Button
                    variant="default"
                    leftSection={<IconX size={16} />}
                    onClick={() => setSelected(new Set())}
                    data-testid="members-clear-selection"
                  >
                    {t.membersPage.clearSelection}
                  </Button>
                  <Button
                    leftSection={<IconId size={16} />}
                    onClick={() => setBatchOpen(true)}
                    data-testid="members-emit"
                  >
                    {t.membersPage.emitCards}
                  </Button>
                </>
              )}
              <Menu shadow="md" width={230} position="bottom-end">
                <Menu.Target>
                  <ActionIcon
                    variant="default"
                    size="lg"
                    data-testid="members-more-actions"
                    aria-label={t.common.actions}
                  >
                    <IconDotsVertical size={18} />
                  </ActionIcon>
                </Menu.Target>
                <Menu.Dropdown>
                  <Menu.Item
                    leftSection={<IconDownload size={16} />}
                    onClick={exportRolCsv}
                    disabled={total === 0}
                    data-testid="members-export-csv"
                  >
                    {t.memberReports.exportCsv}
                  </Menu.Item>
                  <Menu.Item
                    leftSection={<IconFileTypePdf size={16} />}
                    onClick={downloadReport}
                    disabled={total === 0}
                    data-testid="members-report-pdf"
                  >
                    {t.memberReports.reportPdf}
                  </Menu.Item>
                  <Menu.Item
                    leftSection={<IconCalendarClock size={16} />}
                    onClick={() => {
                      setRenewDate(null);
                      setRenewOpen(true);
                    }}
                    data-testid="members-renew"
                  >
                    {t.membersPage.renewValidity}
                  </Menu.Item>
                  <Menu.Item
                    leftSection={<IconRefresh size={16} />}
                    onClick={load}
                    data-testid="members-refresh"
                  >
                    {t.common.refresh}
                  </Menu.Item>
                </Menu.Dropdown>
              </Menu>
              <Button
                leftSection={<IconPlus size={16} />}
                onClick={openCreate}
                data-testid="members-new"
              >
                {t.membersPage.addMember}
              </Button>
            </Group>
          </Group>
          <Paper withBorder radius="md" p="sm" mb="md">
            <Group gap="xs" wrap="wrap">
              <TextInput
                placeholder={t.membersPage.searchPlaceholder}
                leftSection={<IconSearch size={16} />}
                value={fSearch}
                onChange={(e) => {
                  setFSearch(e.currentTarget.value);
                  setPage(1);
                }}
                style={{ flex: 1, minWidth: 220 }}
                data-testid="members-filter-search"
              />
              <Select
                placeholder={t.membersPage.filterPhoto}
                clearable
                size="sm"
                data={photoFilterOptions}
                value={fPhoto}
                onChange={(v) => {
                  setFPhoto(v);
                  setPage(1);
                }}
                w={160}
                data-testid="members-filter-photo"
              />
              <Select
                placeholder={t.membersPage.filterCardStatus}
                clearable
                size="sm"
                data={cardStatusFilterOptions}
                value={fCardStatus}
                onChange={(v) => {
                  setFCardStatus(v);
                  setPage(1);
                }}
                w={190}
                data-testid="members-filter-card-status"
              />
              <Button
                variant="light"
                size="sm"
                leftSection={<IconFilter size={16} />}
                onClick={openFilterDrawer}
                data-testid="members-advanced-filters"
              >
                {t.membersPage.advancedFilters}{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
              </Button>
              <Button
                variant="subtle"
                size="xs"
                onClick={clearFilters}
                disabled={!hasFilters}
                data-testid="members-clear-filters"
              >
                {t.membersPage.clearFilters}
              </Button>
              <Text size="xs" c="dimmed">
                {t.membersPage.resultCount.replace(
                  '{filtered}',
                  String(members.length)
                ).replace('{total}', String(total))}
              </Text>
            </Group>
          </Paper>
        </>
      )}

      <Modal
        opened={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        title={t.membersPage.advancedFiltersTitle}
        centered
        size="lg"
        fullScreen={isMobile}
        data-testid="members-filter-drawer"
      >
        <Stack gap="md">
          <SimpleGrid cols={{ base: 1, sm: 2 }}>
            <Select label={t.membersPage.filterStatus} placeholder={t.membersPage.filterStatus} clearable data={statusFilterOptions} value={dStatus} onChange={setDStatus} data-testid="members-draft-status" />
            <Select label={t.membersPage.filterArea} placeholder={t.membersPage.filterArea} clearable searchable data={areaFilterOptions} value={dArea} onChange={setDArea} data-testid="members-draft-area" />
            <Select label={t.membersPage.filterEducation} placeholder={t.membersPage.filterEducation} clearable searchable data={educationFilterOptions} value={dEducation} onChange={setDEducation} data-testid="members-draft-education" />
            <Select label={t.membersPage.filterMarital} placeholder={t.membersPage.filterMarital} clearable data={maritalFilterOptions} value={dMarital} onChange={setDMarital} data-testid="members-draft-marital" />
            <Select label={t.membersPage.filterEntry} placeholder={t.membersPage.filterEntry} clearable data={entryFilterOptions} value={dEntry} onChange={setDEntry} data-testid="members-draft-entry" />
            <Select label={t.membersPage.filterPhoto} placeholder={t.membersPage.filterPhoto} clearable data={photoFilterOptions} value={dPhoto} onChange={setDPhoto} data-testid="members-draft-photo" />
            <Select label={t.membersPage.filterCardStatus} placeholder={t.membersPage.filterCardStatus} clearable data={cardStatusFilterOptions} value={dCardStatus} onChange={setDCardStatus} data-testid="members-draft-card-status" />
            <Select label={t.membersPage.filterGender} placeholder={t.membersPage.filterGender} clearable data={genderFilterOptions} value={dGender} onChange={setDGender} data-testid="members-draft-gender" />
            <Select label={t.membersPage.filterMinisterialRole} placeholder={t.membersPage.filterMinisterialRole} clearable data={ministerialRoleFilterOptions} value={dMinisterialRole} onChange={setDMinisterialRole} data-testid="members-draft-ministerial-role" />
            <Select label={t.membersPage.filterAdministrativeRole} placeholder={t.membersPage.filterAdministrativeRole} clearable data={administrativeRoleFilterOptions} value={dAdministrativeRole} onChange={setDAdministrativeRole} data-testid="members-draft-administrative-role" />
            <Select label={t.membersPage.filterIsLeader} placeholder={t.membersPage.filterIsLeader} clearable data={leaderFilterOptions} value={dIsLeader} onChange={setDIsLeader} data-testid="members-draft-is-leader" />
          </SimpleGrid>
          <Group gap="xs" justify="flex-end">
            <Button variant="subtle" onClick={clearFilterDrawer} data-testid="members-draft-clear">{t.common.clearFilters}</Button>
            <Button onClick={applyFilterDrawer} data-testid="members-draft-apply">{t.common.applyFilters}</Button>
          </Group>
        </Stack>
      </Modal>

      <Card withBorder shadow="sm" p={0}>
        {loading ? (
          <>
            <Box visibleFrom="lg">
              <SkeletonTableCells rows={10} columns={isWide ? 7 : 6} />
            </Box>
            <Box hiddenFrom="lg">
              <SkeletonMobileCards count={6} />
            </Box>
          </>
        ) : total === 0 ? (
          <EmptyState
            variant="panel"
            icon={<IconUsersGroup size={24} />}
            title={t.membersPage.empty}
            hint={t.membersPage.emptyHint}
          />
        ) : members.length === 0 ? (
          <EmptyState
            variant="panel"
            icon={<IconSearch size={24} />}
            title={t.membersPage.noResults}
            action={
              hasFilters ? (
                <Button variant="light" size="xs" onClick={clearFilters}>
                  {t.common.clearFilters}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <>
            <Box visibleFrom="lg">
              <Table striped highlightOnHover verticalSpacing="sm">
              <Table.Thead>
                <Table.Tr>
                  <Table.Th w={36}>
                    <Checkbox
                      checked={allSelected}
                      indeterminate={selected.size > 0 && !allSelected}
                      onChange={toggleAll}
                      aria-label={t.membersPage.selectAll}
                      data-testid="members-select-all"
                    />
                  </Table.Th>
                  <Table.Th>{t.membersPage.name}</Table.Th>
                  <Table.Th>{t.membersPage.phone}</Table.Th>
                  {isWide && <Table.Th>{t.membersPage.email}</Table.Th>}
                  <Table.Th>{t.membersPage.cardDelivery}</Table.Th>
                  <Table.Th>{t.membersPage.status}</Table.Th>
                  <Table.Th style={{ textAlign: 'right' }}>{t.common.actions}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>{rows}</Table.Tbody>
              </Table>
            </Box>
            <Stack hiddenFrom="lg" gap="xs">
              {members.map((m) => (
                <Paper
                  key={m.id}
                  withBorder
                  radius="md"
                  p="xs"
                  data-testid={`member-mobile-${m.id}`}
                >
                  <Group align="center" gap="sm" wrap="nowrap">
                    <Avatar
                      src={m.photo || null}
                      radius="xl"
                      size="xl"
                      style={{ flexShrink: 0 }}
                      styles={{
                        image: {
                          objectPosition: `${m.photo_position_x ?? 50}% ${m.photo_position_y ?? 50}%`,
                        },
                      }}
                      data-testid={`member-mobile-avatar-${m.id}`}
                    >
                      {m.name?.charAt(0)?.toUpperCase()}
                    </Avatar>

                    <Box style={{ flex: 1, minWidth: 0 }}>
                      <Text fw={600} size="sm" truncate>
                        {m.name}
                      </Text>
                      <RegistrationAnalysisBadges analysis={m.analysis} />
                      <Group gap={6} wrap="nowrap" mt={2}>
                        <Badge
                          color={m.status === 'ACTIVE' ? 'teal' : 'gray'}
                          variant="dot"
                          size="xs"
                          style={{ flexShrink: 0 }}
                        >
                          {m.status === 'ACTIVE'
                            ? t.membersPage.active
                            : t.membersPage.inactive}
                        </Badge>
                        {m.card_number ? (
                          <Text size="xs" c="dimmed" truncate style={{ minWidth: 0 }}>
                            #{m.card_number}
                          </Text>
                        ) : null}
                        {m.cpf ? (
                          <Text size="xs" c="dimmed" truncate style={{ minWidth: 0 }}>
                            {m.cpf}
                          </Text>
                        ) : null}
                      </Group>
                      <MemberCardDeliveryBadges
                        physicalReceived={m.card_physical_received}
                        digitalSent={m.card_digital_sent}
                        digitalReceived={m.card_digital_received}
                        digitalBlocked={m.card_link_blocked}
                        digitalEverSent={m.card_digital_ever_sent}
                        digitalNeedsResend={m.card_digital_needs_resend}
                        digitalChangedFields={m.card_digital_changed_fields}
                        testIdPrefix={`member-mobile-delivery-${m.id}`}
                      />
                    </Box>

                    {m.phone ? (
                      <Tooltip label={t.membersPage.sendWhatsApp} withArrow>
                        <ActionIcon
                          variant="subtle"
                          color="green"
                          size="lg"
                          style={{ flexShrink: 0 }}
                          onClick={() => setWaMember(m)}
                          aria-label={t.membersPage.sendWhatsApp}
                          data-testid={`member-mobile-wa-${m.id}`}
                        >
                          <IconBrandWhatsapp size={18} />
                        </ActionIcon>
                      </Tooltip>
                    ) : null}

                    <Menu shadow="md" position="bottom-end">
                      <Menu.Target>
                        <ActionIcon
                          variant="subtle"
                          color="gray"
                          size="lg"
                          style={{ flexShrink: 0 }}
                          aria-label={t.common.actions}
                        >
                          <IconDotsVertical size={18} />
                        </ActionIcon>
                      </Menu.Target>
                      <Menu.Dropdown>{memberMenuItems(m)}</Menu.Dropdown>
                    </Menu>
                  </Group>
                </Paper>
              ))}
            </Stack>
            <Box px="md" pb="sm">
              <ListPagination
                page={page}
                onPageChange={(p) => {
                  setPage(p);
                  setSelected(new Set());
                }}
                pageSize={pageSize}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                  setSelected(new Set());
                }}
                total={total}
                totalPages={Math.max(1, Math.ceil(total / pageSize))}
                rangeStart={total === 0 ? 0 : (page - 1) * pageSize + 1}
                rangeEnd={Math.min(page * pageSize, total)}
                pageSizeOptions={MEMBERS_PAGE_SIZE_OPTIONS}
                testId="members-pagination"
              />
            </Box>
          </>
        )}
      </Card>

      <MemberFormModal
        opened={opened}
        onClose={() => setOpened(false)}
        member={editing}
        areas={areas}
        churchName={churchName}
        members={members}
        cardConfig={cardConfig}
        churchContact={churchContact}
        onSave={handleSave}
      />

      <MemberFormModal
        opened={!!viewing}
        onClose={() => setViewing(null)}
        member={viewing}
        areas={areas}
        churchName={churchName}
        members={members}
        cardConfig={cardConfig}
        churchContact={churchContact}
        viewOnly
        onEdit={() => {
          if (viewing) {
            const target = viewing;
            setViewing(null);
            openEdit(target);
          }
        }}
      />

      <MemberCardModal
        opened={!!cardMember}
        member={cardMember}
        churchName={churchName}
        config={cardConfig}
        churchContact={churchContact}
        logoUrl={logoUrl}
        onClose={() => setCardMember(null)}
      />

      <ShareMemberCardModal
        opened={!!shareMember}
        member={shareMember}
        onClose={() => {
          setShareMember(null);
          load();
        }}
      />

      <MemberCardBatchModal
        opened={batchOpen}
        onClose={() => setBatchOpen(false)}
        members={members.filter((m) => selected.has(m.id))}
        churchName={churchName}
        config={cardConfig}
        churchContact={churchContact}
        logoUrl={logoUrl}
      />

      <SendWhatsAppModal
        opened={!!waMember}
        onClose={() => {
          setWaMember(null);
          setWaMessage(undefined);
        }}
        member={waMember}
        churchName={churchName}
        churchCity={churchContact?.city || ''}
        initialMessage={waMessage}
        onSent={(id) =>
          setMembers((prev) =>
            prev.map((m) =>
              m.id === id ? { ...m, last_contact_at: new Date().toISOString() } : m,
            ),
          )
        }
      />

      <Modal
        opened={renewOpen}
        onClose={() => setRenewOpen(false)}
        title={t.membersPage.renewTitle}
        centered
      >
        <Stack gap="md">
          <Text size="sm" c="dimmed">
            {t.membersPage.renewHint}
          </Text>
          <DateInput
            label={t.cardConfig.validity}
            data-testid="members-renew-date"
            locale={locale}
            valueFormat="DD/MM/YYYY"
            clearable
            value={renewDate}
            onChange={(v) => setRenewDate(v ? isoToDateLocal(v) : null)}
          />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setRenewOpen(false)}>
              {t.common.cancel}
            </Button>
            <Button loading={renewing} onClick={handleRenew}>
              {t.common.save}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={!!toDelete}
        onClose={() => setToDelete(null)}
        title={t.membersPage.deleteTitle}
        centered
      >
        <Stack gap="md">
          <Text>{t.membersPage.deleteBody.replace('{name}', toDelete?.name || '')}</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setToDelete(null)}>
              {t.common.cancel}
            </Button>
            <Button
              color="red"
              loading={deleting}
              onClick={handleDelete}
              data-testid="member-delete-confirm"
            >
              {t.common.delete}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

function AreasTab() {
  const { t } = useLanguage();
  const fb = useFeedback();
  const { church } = useCurrentChurch();
  const cardData = useChurchCardConfig();
  const isMobile = useIsMobile();
  const [areas, setAreas] = useState<MinistryArea[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [loading, setLoading] = useState(true);
  const [opened, setOpened] = useState(false);
  const [editing, setEditing] = useState<MinistryArea | null>(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<MinistryArea | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [selectedArea, setSelectedArea] = useState<MinistryArea | null>(null);
  const [areaSearch, setAreaSearch] = useState('');
  const [viewingMember, setViewingMember] = useState<Member | null>(null);
  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [cardMember, setCardMember] = useState<Member | null>(null);
  const [waMember, setWaMember] = useState<Member | null>(null);
  const [memberFormOpen, setMemberFormOpen] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [removeImage, setRemoveImage] = useState(false);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([accountsApi.ministryAreas(), accountsApi.members()])
      .then(([areasData, membersData]) => {
        setAreas(areasData);
        setMembers(membersData);
        const countByArea: Record<number, number> = {};
        for (const m of membersData) {
          for (const a of m.ministry_areas_display) {
            countByArea[a.id] = (countByArea[a.id] || 0) + 1;
          }
        }
        setCounts(countByArea);
      })
      .catch(() => {
        setAreas([]);
        setCounts({});
        setMembers([]);
      })
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const form = useForm<{ name: string }>({
    initialValues: { name: '' },
    validate: {
      name: (v) => (v.trim().length ? null : t.membersPage.areaName),
    },
  });

  const openCreate = () => {
    setEditing(null);
    form.setValues({ name: '' });
    form.resetDirty();
    setImageFile(null);
    setImagePreview(null);
    setRemoveImage(false);
    setOpened(true);
  };

  const openEdit = (a: MinistryArea) => {
    setEditing(a);
    form.setValues({ name: a.name });
    form.resetDirty();
    setImageFile(null);
    setImagePreview(a.image || null);
    setRemoveImage(false);
    setOpened(true);
  };

  const handleSave = async () => {
    const valid = form.validate();
    if (valid.hasErrors) return;
    setSaving(true);
    try {
      const name = toUpperCamelWords(form.values.name);
      if (imageFile) {
        const fd = new FormData();
        fd.append('name', name);
        fd.append('image', imageFile);
        if (editing) await accountsApi.updateMinistryArea(editing.id, fd);
        else await accountsApi.createMinistryArea(fd);
      } else if (removeImage && editing) {
        await accountsApi.updateMinistryArea(editing.id, { name, image: null } as any);
      } else {
        const payload: any = { name };
        if (editing) await accountsApi.updateMinistryArea(editing.id, payload);
        else await accountsApi.createMinistryArea(payload);
      }
      fb.success(t.membersPage.areaSaved);
      setOpened(false);
      load();
    } catch (err: any) {
      const data = err?.response?.data;
      const msg = data?.name?.[0] || data?.detail || data?.image?.[0];
      fb.error(msg || t.overview);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!toDelete) return;
    setDeleting(true);
    try {
          await accountsApi.deleteMinistryArea(toDelete.id);
          fb.success(t.membersPage.areaDeleted);
          setToDelete(null);
          load();
        } catch (err) {
          fb.fromError(err, t.common.toast.deleteFailed);
        } finally {
          setDeleting(false);
        }
  };

  const filteredAreaMembers = selectedArea
    ? members.filter((m) => {
        const inArea = (m.ministry_areas_display || []).some((a) => a.id === selectedArea.id);
        if (!inArea) return false;
        const q = areaSearch.trim().toLowerCase();
        if (!q) return true;
        return (m.name || '').toLowerCase().includes(q) || (m.phone || '').includes(q) || (m.email || '').toLowerCase().includes(q);
      })
    : [];

  const openMemberActions = (m: Member) => {
    setViewingMember(m);
  };

  const cards = areas.map((a) => (
    <Card
      key={a.id}
      withBorder
      shadow="sm"
      p="md"
      data-testid={`area-card-${a.id}`}
      style={{ cursor: 'pointer' }}
      onClick={() => { setSelectedArea(a); setAreaSearch(''); }}
    >
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <Group gap="sm" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
          <Avatar src={a.image || null} size="lg" radius="xl" color="teal">
            <IconBuildingChurch size={20} />
          </Avatar>
          <Box style={{ minWidth: 0 }}>
            <Text fw={600} truncate>
              {a.name}
            </Text>
            <Text size="xs" c="dimmed">
              {String(counts[a.id] ?? 0)} {t.membersPage.areaMembersCount}
            </Text>
          </Box>
        </Group>
        <Menu shadow="md" width={180} position="bottom-end">
          <Menu.Target>
            <ActionIcon variant="subtle" data-testid={`area-menu-${a.id}`} onClick={(e) => e.stopPropagation()}>
              <IconDotsVertical size={16} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item
              leftSection={<IconPencil size={14} />}
              onClick={(e) => { e.stopPropagation(); openEdit(a); }}
              data-testid={`area-edit-${a.id}`}
            >
              {t.common.edit}
            </Menu.Item>
            <Menu.Item
              leftSection={<IconTrash size={14} />}
              color="red"
              onClick={(e) => { e.stopPropagation(); setToDelete(a); }}
              data-testid={`area-delete-${a.id}`}
            >
              {t.common.delete}
            </Menu.Item>
          </Menu.Dropdown>
        </Menu>
      </Group>
    </Card>
  ));

  return (
    <>
      <Group gap="xs" mb="md" justify="flex-end">
        <Button
          leftSection={<IconPlus size={16} />}
          onClick={openCreate}
          data-testid="areas-new"
        >
          {t.membersPage.addArea}
        </Button>
      </Group>
        <Card withBorder shadow="sm" p={0}>
          {loading ? (
            <SkeletonEntityCards count={6} cols={{ base: 1, sm: 2, md: 3 }} />
          ) : areas.length === 0 ? (
          <EmptyState
            variant="center"
            color="teal"
            icon={<IconBuildingChurch size={24} />}
            title={t.membersPage.areasEmpty}
          />
        ) : (
          <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }}>{cards}</SimpleGrid>
        )}
      </Card>

      <Modal
        opened={opened}
        onClose={() => setOpened(false)}
        title={editing ? t.membersPage.editArea : t.membersPage.addArea}
        centered
      >
        <form onSubmit={form.onSubmit(handleSave)}>
          <Stack gap="md">
            <TextInput
              label={t.membersPage.areaName}
              required
              data-testid="area-name"
              placeholder={t.membersPage.areaName}
              {...form.getInputProps('name')}
            />
            <Stack gap={6}>
              <Text size="sm" fw={500}>{t.membersPage.areaImage}</Text>
              <Group gap="sm" align="center">
                <Avatar src={imagePreview} size={56} radius="md" color="teal">
                  <IconBuildingChurch size={24} />
                </Avatar>
                <Stack gap={6} style={{ flex: 1 }}>
                  <FileInput
                    accept="image/png,image/jpeg,image/webp"
                    placeholder={t.membersPage.areaImage}
                    value={imageFile}
                    onChange={(file: File | null) => {
                      setImageFile(file);
                      setRemoveImage(false);
                      if (file) setImagePreview(URL.createObjectURL(file));
                      else setImagePreview(editing?.image || null);
                    }}
                    clearable
                    data-testid="area-image"
                  />
                  <Text size="xs" c="dimmed">{t.membersPage.areaImageHint}</Text>
                </Stack>
              </Group>
              {imagePreview && !imageFile && (
                <Button variant="subtle" color="red" size="xs" onClick={() => { setImagePreview(null); setRemoveImage(true); }}>
                  {t.common.delete}
                </Button>
              )}
            </Stack>
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setOpened(false)}>
                {t.common.cancel}
              </Button>
              <Button type="submit" loading={saving} data-testid="area-submit">
                {t.common.save}
              </Button>
            </Group>
          </Stack>
        </form>
      </Modal>

      <Modal
        opened={!!selectedArea}
        onClose={() => { setSelectedArea(null); setAreaSearch(''); }}
        title={selectedArea ? `${t.membersPage.areaMembersTitle} ? ${selectedArea.name}` : t.membersPage.areaMembersTitle}
        fullScreen={isMobile}
        size="xl"
        centered={!isMobile}
      >
        <Stack gap="md">
          <TextInput
            placeholder={t.membersPage.areaMembersSearch}
            leftSection={<IconSearch size={16} />}
            value={areaSearch}
            onChange={(e) => setAreaSearch(e.currentTarget.value)}
            data-testid="area-members-search"
          />
          {filteredAreaMembers.length === 0 ? (
            <Text c="dimmed" ta="center" py="lg">{areaSearch.trim() ? t.membersPage.areaMembersEmptySearch : t.membersPage.areaMembersEmpty}</Text>
          ) : isMobile ? (
            <Stack gap="sm">
              {filteredAreaMembers.map((m) => (
                <Card key={m.id} withBorder p="sm" radius="md">
                  <Group justify="space-between" wrap="nowrap">
                    <Group gap="sm" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
                      <Avatar src={m.photo || null} radius="xl" color="blue">{m.name?.charAt(0)?.toUpperCase()}</Avatar>
                      <Box style={{ minWidth: 0 }}>
                        <Text fw={600} truncate>{m.name}</Text>
                        <Text size="xs" c="dimmed" truncate>{m.phone || m.email || '?'}</Text>
                      </Box>
                    </Group>
                    <Menu shadow="md" width={200} position="bottom-end">
                      <Menu.Target><ActionIcon variant="subtle"><IconDotsVertical size={16} /></ActionIcon></Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Item leftSection={<IconUser size={14} />} onClick={() => setViewingMember(m)}>{t.membersPage.viewProfile}</Menu.Item>
                        <Menu.Item leftSection={<IconPencil size={14} />} onClick={() => { setEditingMember(m); setMemberFormOpen(true); }}>{t.common.edit}</Menu.Item>
                        <Menu.Item leftSection={<IconId size={14} />} onClick={() => setCardMember(m)}>{t.membersPage.viewCard}</Menu.Item>
                        <Menu.Item leftSection={<IconBrandWhatsapp size={14} />} color="green" disabled={!m.phone} onClick={() => setWaMember(m)}>{t.membersPage.sendWhatsApp}</Menu.Item>
                      </Menu.Dropdown>
                    </Menu>
                  </Group>
                </Card>
              ))}
            </Stack>
          ) : (
            <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
              {filteredAreaMembers.map((m) => (
                <Card key={m.id} withBorder p="md" radius="md">
                  <Group justify="space-between" align="flex-start" wrap="nowrap">
                    <Group gap="sm" wrap="nowrap" style={{ minWidth: 0, flex: 1 }}>
                      <Avatar src={m.photo || null} size="lg" radius="xl" color="blue">{m.name?.charAt(0)?.toUpperCase()}</Avatar>
                      <Box style={{ minWidth: 0 }}>
                        <Text fw={600} truncate>{m.name}</Text>
                        <Text size="xs" c="dimmed" truncate>{m.phone || '?'}</Text>
                        <Text size="xs" c="dimmed" truncate>{m.email || '?'}</Text>
                      </Box>
                    </Group>
                    <Menu shadow="md" width={200} position="bottom-end">
                      <Menu.Target><ActionIcon variant="subtle"><IconDotsVertical size={16} /></ActionIcon></Menu.Target>
                      <Menu.Dropdown>
                        <Menu.Item leftSection={<IconUser size={14} />} onClick={() => setViewingMember(m)}>{t.membersPage.viewProfile}</Menu.Item>
                        <Menu.Item leftSection={<IconPencil size={14} />} onClick={() => { setEditingMember(m); setMemberFormOpen(true); }}>{t.common.edit}</Menu.Item>
                        <Menu.Item leftSection={<IconId size={14} />} onClick={() => setCardMember(m)}>{t.membersPage.viewCard}</Menu.Item>
                        <Menu.Item leftSection={<IconBrandWhatsapp size={14} />} color="green" disabled={!m.phone} onClick={() => setWaMember(m)}>{t.membersPage.sendWhatsApp}</Menu.Item>
                      </Menu.Dropdown>
                    </Menu>
                  </Group>
                </Card>
              ))}
            </SimpleGrid>
          )}
        </Stack>
      </Modal>

      <MemberFormModal
        opened={memberFormOpen || !!viewingMember}
        onClose={() => { setMemberFormOpen(false); setEditingMember(null); setViewingMember(null); }}
        member={editingMember ?? viewingMember}
        areas={areas}
        churchName={(cardData.config as any).churchName || (cardData.profile as any)?.name || church?.name || ''}
        cardConfig={cardData.config}
        churchContact={cardData.contact}
        members={members}
        viewOnly={!!viewingMember && !memberFormOpen}
        onEdit={() => { setEditingMember(viewingMember); setViewingMember(null); setMemberFormOpen(true); }}
        onSave={async (payload, isEdit) => {
          const res = isEdit && editingMember
            ? await accountsApi.updateMember(editingMember.id, payload)
            : await accountsApi.createMember(payload);
          await load();
          return res;
        }}
      />
      <MemberCardModal
        opened={!!cardMember}
        onClose={() => setCardMember(null)}
        member={cardMember}
        churchName={(cardData.config as any).churchName || (cardData.profile as any)?.name || church?.name || ''}
        logoUrl={((cardData.profile as any)?.logo ?? (cardData.config as any).logo_url ?? (cardData.config as any).logo ?? null)}
        config={cardData.config}
        churchContact={cardData.contact}
      />
      <SendWhatsAppModal
        opened={!!waMember}
        onClose={() => setWaMember(null)}
        member={waMember}
      />

      <Modal
        opened={!!toDelete}
        onClose={() => setToDelete(null)}
        title={t.membersPage.areaDeleteTitle}
        centered
      >
        <Stack gap="md">
          <Text>{t.membersPage.areaDeleteBody.replace('{name}', toDelete?.name || '')}</Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setToDelete(null)}>
              {t.common.cancel}
            </Button>
            <Button
              color="red"
              loading={deleting}
              onClick={handleDelete}
              data-testid="area-delete-confirm"
            >
              {t.common.delete}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </>
  );
}

const VALID_MEMBERS_TABS = [
  'members',
  'areas',
  'config',
  'alerts',
  'submissions',
  'locations',
  'import',
];

export default function MembersPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const { church } = useCurrentChurch();
  const cardData = useChurchCardConfig();
  const [tab, setTab] = useState<string | null>('members');
  const [importVersion, setImportVersion] = useState(0);

  useEffect(() => {
    const q = router.query.tab;
    if (typeof q === 'string') {
      const normalized = q === 'transfers' ? 'alerts' : q;
      if (VALID_MEMBERS_TABS.includes(normalized)) {
        setTab(normalized);
      }
    }
  }, [router.query.tab]);

  const handleTabChange = (value: string | null) => {
    setTab(value);
    if (value) {
      router.push(
        { pathname: router.pathname, query: { ...router.query, tab: value } },
        undefined,
        { shallow: true }
      );
    }
  };

  const handleRenewValidity = async (date: string | null) => {
    // PATCH com um único campo: reenviar a resposta inteira do GET devolvia o
    // logo como URL e derrubava o PUT com 400.
    await accountsApi.patchProfile({ card_valid_until: date });
    cardData.refresh();
  };

  return (
    <AuthGuard roles={['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'TESOUREIRO']}>
      <Layout>
        <PageHeader title={t.membersPage.title} description={t.membersPage.subtitle}>
          <Tabs
            value={tab}
            onChange={handleTabChange}
            variant="default"
            style={{ maxWidth: '100%', minWidth: 0 }}
          >
            <Group
              gap={0}
              wrap="nowrap"
              className="no-scrollbar"
              style={{
                overflowX: 'auto',
                scrollbarWidth: 'none',
                maxWidth: '100%',
                WebkitOverflowScrolling: 'touch',
              }}
            >
              <Tabs.List>
              <Tabs.Tab
                value="members"
                data-testid="tab-members"
                leftSection={<IconUsersGroup size={16} />}
              >
                {t.membersPage.tabsMembers}
              </Tabs.Tab>
              <Tabs.Tab
                value="areas"
                data-testid="tab-areas"
                leftSection={<IconHierarchy2 size={16} />}
              >
                {t.membersPage.tabsAreas}
              </Tabs.Tab>
              <Tabs.Tab
                value="locations"
                data-testid="tab-locations"
                leftSection={<IconMapPin size={16} />}
              >
                {t.memberMap.tabTitle}
              </Tabs.Tab>
              <Tabs.Tab
                value="alerts"
                data-testid="tab-alerts"
                leftSection={<IconAlertTriangle size={16} />}
              >
                {t.memberAlerts.title}
              </Tabs.Tab>
              <Tabs.Tab
                value="submissions"
                data-testid="tab-submissions"
                leftSection={<IconClockCheck size={16} />}
              >
                {t.memberSubmissions.tabTitle}
              </Tabs.Tab>
              <Tabs.Tab
                value="import"
                data-testid="tab-import"
                leftSection={<IconFileSpreadsheet size={16} />}
              >
                {t.membersPage.tabsImport}
              </Tabs.Tab>
              <Tabs.Tab
                value="config"
                data-testid="tab-card-config"
                leftSection={<IconSettings size={16} />}
              >
                {t.membersPage.tabsCardConfig}
              </Tabs.Tab>
              </Tabs.List>
            </Group>
          </Tabs>
        </PageHeader>

        {tab === 'members' ? (
          <MembersTab
            key={importVersion}
            churchName={church?.name || ''}
            cardConfig={cardData.config}
            churchContact={cardData.contact}
            logoUrl={cardData.profile?.logo ?? null}
            onRenewValidity={handleRenewValidity}
            onGoToImport={() => handleTabChange('import')}
          />
        ) : tab === 'areas' ? (
          <AreasTab />
        ) : tab === 'config' ? (
          <CardConfigTab churchName={church?.name || ''} data={cardData} />
        ) : tab === 'alerts' ? (
          <MemberAlertsTab
            churchName={church?.name || ''}
            cardConfig={cardData.config}
            churchContact={cardData.contact}
          />
        ) : tab === 'submissions' ? (
          <SubmissionsTab />
        ) : tab === 'locations' ? (
          <MemberLocationsTab />
        ) : (
          <MemberImportTab onImported={() => setImportVersion((v) => v + 1)} />
        )}
      </Layout>
    </AuthGuard>
  );
}