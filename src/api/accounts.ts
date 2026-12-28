import apiClient from './client';
import {
  AccountingCategoryOption,
  AlertsResponse,
  BirthdayMember,
  CalendarPublicLink,
  CertificateIssueData,
  CertificateTemplate,
  CertificateType,
  Church,
  ChurchMembership,
  ChurchMinutes,
  EcclesiasticalCertificate,
  CertificateFieldKey,
  CertificateFieldLayout,
  DiscipleOption,
  Loan,
  LoginResponse,
  MaterialItem,
  Member,
  MemberDocument,
  MemberInvite,
  MemberGeocodeBatchPayload,
  MemberGeocodeResult,
  MemberLocationsPayload,
  MemberQrRegenerateResponse,
  MemberImportInspection,
  MemberImportResult,
  MemberSubmission,
  MemberSubmissionStatus,
  MemberTransfer,
  MinistryArea,
  MeetingType,
  PendingChurch,
  PublicFormCompletionLink,
  PublicFormMeta,
  PublicInviteMeta,
  PublicInviteSignupResult,
  PublicMinutesPayload,
  PublicQrValidation,
  PublicSubmissionResult,
  ResponsibleUserPayload,
  Role,
  StorageLocation,
  TransferTargetChurch,
  User,
  WorshipService,
  WorshipServiceType,
  ChurchLinksConfig,
  ChurchPublicLink,
  PublicChurchLinksPayload,
  GrowthGroup,
  GrowthGroupMembership,
  GrowthGroupPayload,
  GrowthGroupStats,
  GrowthGroupWeekday,
  MessageTemplate,
  PreparedWhatsApp,
  SecretaryActions,
  PastoralVisit,
  PastoralVisitPayload,
  PastoralVisitCompletePayload,
  PastoralVisitStatus,
  PastoralVisitSummary,
  PrayerRequest,
  PrayerRequestAssignee,
  PrayerRequestPayload,
PrayerRequestStatus,
PrayerRequestCategory,
PrayerRequestPreferredPeriod,
  PrayerVisitPreparedPayload,
  SundaySchoolAttendanceInput,
  SundaySchoolCategory,
  SundaySchoolClass,
  SundaySchoolClassPayload,
  SundaySchoolEnrollment,
  SundaySchoolEnrollmentPayload,
  SundaySchoolMonthlyReport,
  SundaySchoolSession,
  SundaySchoolSessionPayload,
  SundaySchoolSummary,
  SundaySchoolWhatsAppRow,
} from '../types';
import type {
  StaffCardLinkCreatePayload,
  StaffCardLinkCreated,
  StaffCardLinkOptions,
  StaffCardLinkRevoked,
  StaffCardLinkSent,
} from '../types';

export interface MaterialItemPayload {
  name: string;
  description?: string;
  location?: number | null;
  photo?: File | null;
  manual?: File | null;
}

export interface CertificateTemplatePayload {
  name: string;
  certificate_type: CertificateType;
  layout_mode: 'SYSTEM_DEFAULT' | 'CUSTOM_IMAGE' | 'BASE_PDF';
  default_verse?: string;
  is_active?: boolean;
  background_image?: File | null;
  base_pdf?: File | null;
  remove_background_image?: boolean;
  remove_base_pdf?: boolean;
  fields_layout?: Record<CertificateFieldKey, CertificateFieldLayout> | null;
}

export interface WorshipServicePayload {
  date: string;
  time?: string | null;
  service_type?: WorshipServiceType;
  presider?: string;
  preacher?: string;
  theme?: string;
  scripture?: string;
  visitors?: number;
  conversions?: number;
  offering?: string | number;
  notes?: string;
}

export interface ChurchMinutesPayload {
  title: string;
  meeting_type: MeetingType;
  meeting_date: string;
  location?: string;
  recorder?: string;
  participants?: string;
  content: string;
}

export interface LoanPayload {
  item: number;
  member?: number | null;
  borrower_name?: string;
  borrower_phone?: string;
  borrowed_at: string;
  expected_return: string;
  notes?: string;
}

export type RegisterChurchType = 'INDEPENDENT' | 'CONGREGATION';

export interface RegisterPayload {
  email: string;
  password: string;
  name: string;
  church_name: string;
  church_type: RegisterChurchType;
  parent_church?: number;
  role: Role;
  pastor_name?: string;
  phone?: string;
  cep?: string;
  street?: string;
  number?: string;
  neighborhood?: string;
  city: string;
  state: string;
  latitude?: number | null;
  longitude?: number | null;
}

export interface AddChurchUserPayload {
  email: string;
  name?: string;
  role: Role;
  member?: number | null;
  password: string;
  password2: string;
}

export interface UpdateChurchUserPayload {
  role?: Role;
  member?: number | null;
}

export interface CreateChurchPayload {
  name: string;
  church_type?: 'INDEPENDENT' | 'CONGREGATION';
  parent_church?: number;
  accounting_category: string;
  city: string;
  state: string;
  cep?: string;
  phone?: string;
  street?: string;
  number?: string;
  neighborhood?: string;
  pastor_name?: string;
  pastoral_prebenda_percent?: string;
  responsible_user?: ResponsibleUserPayload;
}

export type ChurchUpdatePayload = Partial<Church> & {
  responsible_user?: ResponsibleUserPayload | null;
};

export interface MemberListParams {
  page?: number;
  page_size?: number;
  search?: string;
  status?: string;
  area?: string;
  education?: string;
  marital_status?: string;
  church_entry?: string;
  photo?: 'with' | 'without';
  card_status?: string;
  lifecycle_stage?: string;
  discipler?: string;
  unassigned?: '1';
}

export interface MemberListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: Member[];
}

export interface MemberAlertListParams {
  page?: number;
  page_size?: number;
  search?: string;
}

/** Envelope padrão das listagens paginadas no servidor. */
export interface PaginatedResponse<T> {
  count: number;
  next: string | null;
  previous: string | null;
  results: T[];
}

export interface MaterialListParams {
  page?: number;
  page_size?: number;
  search?: string;
  location?: number;
}

export interface LoanListParams {
  page?: number;
  page_size?: number;
  status?: string;
  item?: number;
}

export interface MinutesListParams {
  page?: number;
  page_size?: number;
  start_date?: string;
  end_date?: string;
  meeting_type?: string;
  search?: string;
}

export interface CertificateListParams {
  page?: number;
  page_size?: number;
  type?: string;
  year?: string;
  search?: string;
}

export interface MemberSubmissionListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: MemberSubmission[];
}

export interface MemberSubmissionListParams {
  status?: MemberSubmissionStatus;
  page?: number;
  page_size?: number;
}

export interface WorshipServiceListResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: WorshipService[];
}

export interface WorshipServiceListParams {
  start_date?: string;
  end_date?: string;
  service_type?: WorshipServiceType;
  search?: string;
  page?: number;
  page_size?: number;
}

export const accountsApi = {
  login: (email: string, password: string): Promise<LoginResponse> =>
    apiClient.post('/api/accounts/login/', { email, password }).then((r) => r.data),

  refresh: (refresh: string): Promise<{ access: string }> =>
    apiClient
      .post('/api/accounts/token/refresh/', { refresh })
      .then((r) => r.data),

  register: (payload: RegisterPayload): Promise<{ detail: string; church_id: number; user: User }> =>
    apiClient.post('/api/accounts/register/', payload).then((r) => r.data),

  getProfile: (): Promise<any> =>
    apiClient.get('/api/accounts/profile/').then((r) => r.data),

  me: (options?: { silent?: boolean }): Promise<{ user: User }> =>
    apiClient
      .get('/api/accounts/me/', options?.silent ? { silentAuth: true } : undefined)
      .then((r) => r.data),

  updateProfile: (payload: Record<string, any>): Promise<any> =>
    apiClient.put('/api/accounts/profile/', payload).then((r) => r.data),

  /** Atualiza só os campos enviados (partial=True no backend). Use para
   *  formulários que cuidam de um recorte do perfil — evita reenviar a
   *  resposta inteira do GET e sobrescrever edições feitas em outra tela. */
  patchProfile: (payload: Record<string, any>): Promise<any> =>
    apiClient.patch('/api/accounts/profile/', payload).then((r) => r.data),

  resetPassword: (newPassword: string): Promise<{ detail: string }> =>
    apiClient
      .post('/api/accounts/profile/reset-password/', { new_password: newPassword })
      .then((r) => r.data),

  switchChurch: (churchId: number): Promise<{ user: User; detail: string }> =>
    apiClient
      .post('/api/accounts/switch-church/', { church_id: churchId })
      .then((r) => r.data),

  searchParentChurches: (q?: string): Promise<Church[]> =>
    apiClient
      .get('/api/accounts/churches/search-parents/', {
        params: q ? { q } : {},
      })
      .then((r) => r.data),

  churches: (): Promise<Church[]> =>
    apiClient.get('/api/accounts/churches/').then((r) => r.data),

  createChurch: (payload: CreateChurchPayload): Promise<Church> =>
    apiClient.post('/api/accounts/churches/', payload).then((r) => r.data),

  updateChurch: (id: number, payload: ChurchUpdatePayload): Promise<Church> =>
    apiClient.patch(`/api/accounts/churches/${id}/`, payload).then((r) => r.data),

  deleteChurch: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/churches/${id}/`).then((r) => r.data),

  churchUsers: (churchId: number): Promise<ChurchMembership[]> =>
    apiClient.get(`/api/accounts/churches/${churchId}/users/`).then((r) => r.data),

  addChurchUser: (churchId: number, payload: AddChurchUserPayload): Promise<ChurchMembership> =>
    apiClient.post(`/api/accounts/churches/${churchId}/users/`, payload).then((r) => r.data),

  updateChurchUser: (
    churchId: number,
    membershipId: number,
    payload: UpdateChurchUserPayload,
  ): Promise<ChurchMembership> =>
    apiClient
      .patch(`/api/accounts/churches/${churchId}/users/${membershipId}/`, payload)
      .then((r) => r.data),

  removeChurchUser: (churchId: number, membershipId: number): Promise<void> =>
    apiClient.delete(`/api/accounts/churches/${churchId}/users/${membershipId}/`).then((r) => r.data),

  getUserPermissions: (churchId: number, membershipId: number): Promise<import('../types').MembershipPermissionsResponse> =>
    apiClient
      .get(`/api/accounts/churches/${churchId}/users/${membershipId}/permissions/`)
      .then((r) => r.data),

  updateUserPermissions: (
    churchId: number,
    membershipId: number,
    overrides: { code: string; allowed: boolean }[],
  ): Promise<import('../types').MembershipPermissionsResponse> =>
    apiClient
      .patch(`/api/accounts/churches/${churchId}/users/${membershipId}/permissions/`, { overrides })
      .then((r) => r.data),

  pendingCongregations: (): Promise<PendingChurch[]> =>
    apiClient.get('/api/accounts/pending-congregations/').then((r) => r.data),

  approveCongregation: (id: number, accountingCategory: string): Promise<any> =>
    apiClient
      .post(`/api/accounts/pending-congregations/${id}/approve/`, {
        accounting_category: accountingCategory,
      })
      .then((r) => r.data),

  rejectCongregation: (id: number): Promise<any> =>
    apiClient.post(`/api/accounts/pending-congregations/${id}/reject/`).then((r) => r.data),

  accountingCategories: (): Promise<{
    categories: AccountingCategoryOption[];
    custom_allowed: boolean;
  }> => apiClient.get('/api/accounts/accounting-categories/').then((r) => r.data),

  members: (params?: MemberListParams): Promise<Member[]> =>
    apiClient.get('/api/accounts/members/', { params }).then((r) => r.data),

  member: (id: number): Promise<Member> =>
    apiClient.get(`/api/accounts/members/${id}/`).then((r) => r.data),

  churchMembers: (churchId: number): Promise<Member[]> =>
    apiClient.get(`/api/accounts/churches/${churchId}/members/`).then((r) => r.data),

    membersPage: (params?: MemberListParams): Promise<MemberListResponse> =>
      apiClient
        .get('/api/accounts/members/', { params: { ...(params || {}), paginate: 1 } })
        .then((r) => r.data),

  memberAlerts: (params?: MemberAlertListParams): Promise<MemberListResponse> =>
    apiClient.get('/api/accounts/members/alerts/', { params }).then((r) => r.data),

  cardLinkOptions: (memberId: number): Promise<StaffCardLinkOptions> =>
    apiClient
      .get(`/api/accounts/members/${memberId}/card-link/options/`)
      .then((r) => r.data),

  createCardLink: (
    memberId: number,
    payload: StaffCardLinkCreatePayload,
  ): Promise<StaffCardLinkCreated> =>
    apiClient
      .post(`/api/accounts/members/${memberId}/card-link/`, payload)
      .then((r) => r.data),

  markCardLinkSent: (linkId: number): Promise<StaffCardLinkSent> =>
    apiClient
      .post(`/api/accounts/card-links/${linkId}/mark-sent/`)
      .then((r) => r.data),

  revokeCardLink: (linkId: number): Promise<StaffCardLinkRevoked> =>
    apiClient
      .post(`/api/accounts/card-links/${linkId}/revoke/`)
      .then((r) => r.data),

    disciplers: (): Promise<DiscipleOption[]> =>
      apiClient.get('/api/accounts/members/disciplers/').then((r) => r.data),

  messageTemplates: (): Promise<MessageTemplate[]> =>
    apiClient.get('/api/accounts/message-templates/').then((r) => r.data),

  createMessageTemplate: (payload: Partial<MessageTemplate>): Promise<MessageTemplate> =>
    apiClient.post('/api/accounts/message-templates/', payload).then((r) => r.data),

  updateMessageTemplate: (
    id: number,
    payload: Partial<MessageTemplate>,
  ): Promise<MessageTemplate> =>
    apiClient.patch(`/api/accounts/message-templates/${id}/`, payload).then((r) => r.data),

  deleteMessageTemplate: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/message-templates/${id}/`).then(() => undefined),

  prepareWhatsapp: (
    id: number,
    payload: {
      template_id?: number;
      custom_text?: string;
      category?: string;
    },
  ): Promise<PreparedWhatsApp> =>
    apiClient
      .post(`/api/accounts/members/${id}/prepare-whatsapp/`, payload)
      .then((r) => r.data),

  formCompletionLink: (
    id: number,
    regenerate = false,
  ): Promise<PublicFormCompletionLink> =>
    (regenerate
      ? apiClient.post(`/api/accounts/members/${id}/form-completion-link/`)
      : apiClient.get(`/api/accounts/members/${id}/form-completion-link/`)
    ).then((r) => r.data),

  regenerateQr: (id: number): Promise<MemberQrRegenerateResponse> =>
    apiClient
      .post(`/api/accounts/members/${id}/qr/regenerate/`)
      .then((r) => r.data),

  setMemberStage: (id: number, stage: string): Promise<{ id: number; lifecycle_stage: string }> =>
    apiClient
      .patch(`/api/accounts/members/${id}/stage/`, { lifecycle_stage: stage })
      .then((r) => r.data),

  secretaryActions: (): Promise<SecretaryActions> =>
    apiClient.get('/api/accounts/secretary-actions/').then((r) => r.data),

  pastoralVisits: (params?: {
    year?: number;
    month?: number;
    status?: PastoralVisitStatus;
    type?: string;
  }): Promise<PastoralVisit[]> =>
    apiClient.get('/api/accounts/pastoral-visits/', { params }).then((r) => r.data),

  createPastoralVisit: (payload: PastoralVisitPayload): Promise<PastoralVisit> =>
    apiClient.post('/api/accounts/pastoral-visits/', payload).then((r) => r.data),

  deletePastoralVisit: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/pastoral-visits/${id}/`).then(() => undefined),

  completePastoralVisit: (id: number, payload: PastoralVisitCompletePayload): Promise<PastoralVisit> =>
    apiClient.post(`/api/accounts/pastoral-visits/${id}/complete/`, payload).then((r) => r.data),

  cancelPastoralVisit: (id: number): Promise<PastoralVisit> =>
    apiClient.post(`/api/accounts/pastoral-visits/${id}/cancel/`).then((r) => r.data),

  pastoralVisitSummary: (year: number, month: number): Promise<PastoralVisitSummary> =>
    apiClient
      .get('/api/accounts/pastoral-visits/summary/', { params: { year, month } })
      .then((r) => r.data),

  pastoralVisitMemberSnapshot: (memberId: number): Promise<{
    id: number;
    name: string;
    phone: string;
    street: string;
    number: string;
    neighborhood: string;
    city: string;
    state: string;
    cep: string;
  }> =>
    apiClient
      .post('/api/accounts/pastoral-visits/snapshot-member/', { member: memberId })
      .then((r) => r.data),

  prayerRequests: (params?: {
    status?: PrayerRequestStatus;
    category?: PrayerRequestCategory;
    wants_visit?: boolean;
    preferred_period?: PrayerRequestPreferredPeriod;
    q?: string;
    paginate?: 0 | 1;
    page?: number;
  }): Promise<PrayerRequest[]> =>
    apiClient.get('/api/accounts/prayer-requests/', { params }).then((r) => r.data),

  prayerRequestsPage: (params?: {
    status?: PrayerRequestStatus;
    category?: PrayerRequestCategory;
    wants_visit?: boolean;
    preferred_period?: PrayerRequestPreferredPeriod;
    q?: string;
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<PrayerRequest>> =>
    apiClient
      .get('/api/accounts/prayer-requests/', {
        params: { ...(params || {}), paginate: 1 },
      })
      .then((r) => r.data),

  prayerRequest: (id: number): Promise<PrayerRequest> =>
    apiClient.get(`/api/accounts/prayer-requests/${id}/`).then((r) => r.data),

  prayerRequestAssignees: (): Promise<PrayerRequestAssignee[]> =>
    apiClient.get('/api/accounts/prayer-requests/assignable-users/').then((r) => r.data),

  updatePrayerRequest: (id: number, payload: Partial<PrayerRequestPayload>): Promise<PrayerRequest> =>
    apiClient.patch(`/api/accounts/prayer-requests/${id}/`, payload).then((r) => r.data),

  createPrayerRequest: (payload: PrayerRequestPayload): Promise<PrayerRequest> =>
    apiClient.post('/api/accounts/prayer-requests/', payload).then((r) => r.data),

  deletePrayerRequest: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/prayer-requests/${id}/`).then(() => undefined),

  preparePrayerWhatsApp: (id: number): Promise<PrayerVisitPreparedPayload> =>
    apiClient.post(`/api/accounts/prayer-requests/${id}/prepare-whatsapp/`).then((r) => r.data),

  printPrayerSheet: (): Promise<Blob> =>
    apiClient
      .get('/api/accounts/prayer-requests/print-sheet/', { responseType: 'blob' })
      .then((r) => r.data),

  publicCreatePrayerRequest: (slug: string, payload: PrayerRequestPayload): Promise<PrayerRequest> =>
    apiClient
      .post(`/api/accounts/public/churches/${slug}/prayer-requests/`, payload)
      .then((r) => r.data),

  publicVisitorMeta: (slug: string): Promise<import('../types').PublicVisitorMeta> =>
    apiClient
      .get(`/api/accounts/public/churches/${slug}/visitantes/`)
      .then((r) => r.data),

  publicCreateVisitor: (
    slug: string,
    payload: import('../types').PublicVisitorPayload,
  ): Promise<{ id: number; name: string }> =>
    apiClient
      .post(`/api/accounts/public/churches/${slug}/visitantes/`, payload)
      .then((r) => r.data),

  sundaySchoolClasses: (params?: { year?: number; month?: number }): Promise<SundaySchoolClass[]> =>
    apiClient.get('/api/accounts/sunday-school/classes/', { params }).then((r) => r.data),

  sundaySchoolSummary: (params?: { year?: number; month?: number }): Promise<SundaySchoolSummary> =>
    apiClient
      .get('/api/accounts/sunday-school/classes/summary/', { params })
      .then((r) => r.data),

  createSundaySchoolClass: (payload: SundaySchoolClassPayload): Promise<SundaySchoolClass> =>
    apiClient.post('/api/accounts/sunday-school/classes/', payload).then((r) => r.data),

  updateSundaySchoolClass: (id: number, payload: Partial<SundaySchoolClassPayload>): Promise<SundaySchoolClass> =>
    apiClient.patch(`/api/accounts/sunday-school/classes/${id}/`, payload).then((r) => r.data),

  deleteSundaySchoolClass: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/sunday-school/classes/${id}/`).then(() => undefined),

  sundaySchoolStudents: (classId: number, q?: string): Promise<SundaySchoolEnrollment[]> =>
    apiClient
      .get(`/api/accounts/sunday-school/classes/${classId}/students/`, {
        params: q ? { q } : {},
      })
      .then((r) => r.data),

  createSundaySchoolStudent: (
    classId: number,
    payload: SundaySchoolEnrollmentPayload,
  ): Promise<SundaySchoolEnrollment> =>
    apiClient
      .post(`/api/accounts/sunday-school/classes/${classId}/students/`, payload)
      .then((r) => r.data),

  updateSundaySchoolStudent: (
    classId: number,
    enrollmentId: number,
    payload: SundaySchoolEnrollmentPayload,
  ): Promise<SundaySchoolEnrollment> =>
    apiClient
      .patch(`/api/accounts/sunday-school/classes/${classId}/students/`, {
        enrollment_id: enrollmentId,
        ...payload,
      })
      .then((r) => r.data),

  deleteSundaySchoolStudent: (classId: number, enrollmentId: number): Promise<void> =>
    apiClient
      .delete(`/api/accounts/sunday-school/classes/${classId}/students/`, {
        params: { enrollment_id: enrollmentId },
      })
      .then(() => undefined),

  sundaySchoolSession: (classId: number, date: string): Promise<SundaySchoolSession> =>
    apiClient
      .get('/api/accounts/sunday-school/sessions/', {
        params: { class_id: classId, date },
      })
      .then((r) => r.data),

  sundaySchoolSessions: (params?: { class_id?: number; year?: number; month?: number }): Promise<SundaySchoolSession[]> =>
    apiClient
      .get('/api/accounts/sunday-school/sessions/', { params })
      .then((r) => r.data),

  saveSundaySchoolSession: (payload: SundaySchoolSessionPayload): Promise<SundaySchoolSession> =>
    apiClient.post('/api/accounts/sunday-school/sessions/', payload).then((r) => r.data),

  deleteSundaySchoolSession: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/sunday-school/sessions/${id}/`).then(() => undefined),

  prepareSundaySchoolWhatsApp: (
    classId: number,
    payload: { kind?: string; topic?: string },
  ): Promise<{ class_id: number; class_name: string; rows: SundaySchoolWhatsAppRow[] }> =>
    apiClient
      .post(`/api/accounts/sunday-school/classes/${classId}/prepare-whatsapp/`, payload)
      .then((r) => r.data),

  sundaySchoolMonthlyReport: (params: {
    year: number;
    month: number;
    class_id?: number;
  }): Promise<SundaySchoolMonthlyReport> =>
    apiClient.get('/api/accounts/sunday-school/monthly-report/', { params }).then((r) => r.data),

  printSundaySchoolReport: (params: {
    year: number;
    month: number;
    class_id?: number;
  }): Promise<Blob> =>
    apiClient
      .get('/api/accounts/sunday-school/monthly-report/pdf/', {
        params,
        responseType: 'blob',
      })
      .then((r) => r.data),

  storageLocations: (): Promise<StorageLocation[]> =>
    apiClient.get('/api/accounts/storage-locations/').then((r) => r.data),

  storageLocationsPage: (params?: {
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<StorageLocation>> =>
    apiClient
      .get('/api/accounts/storage-locations/', {
        params: { ...(params || {}), paginate: 1 },
      })
      .then((r) => r.data),

  createStorageLocation: (payload: { name: string }): Promise<StorageLocation> =>
    apiClient
      .post('/api/accounts/storage-locations/', payload)
      .then((r) => r.data),

  updateStorageLocation: (id: number, payload: { name: string }): Promise<StorageLocation> =>
    apiClient
      .patch(`/api/accounts/storage-locations/${id}/`, payload)
      .then((r) => r.data),

  deleteStorageLocation: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/storage-locations/${id}/`).then(() => undefined),

  materials: (): Promise<MaterialItem[]> =>
    apiClient.get('/api/accounts/materials/').then((r) => r.data),

  materialsPage: (params?: MaterialListParams): Promise<PaginatedResponse<MaterialItem>> =>
    apiClient
      .get('/api/accounts/materials/', { params: { ...(params || {}), paginate: 1 } })
      .then((r) => r.data),

  createMaterial: (payload: MaterialItemPayload): Promise<MaterialItem> =>
    apiClient.post('/api/accounts/materials/', materialFormData(payload)).then((r) => r.data),

  updateMaterial: (id: number, payload: MaterialItemPayload): Promise<MaterialItem> =>
    apiClient.patch(`/api/accounts/materials/${id}/`, materialFormData(payload)).then((r) => r.data),

  deleteMaterial: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/materials/${id}/`).then(() => undefined),

  loans: (): Promise<Loan[]> =>
    apiClient.get('/api/accounts/loans/').then((r) => r.data),

  loansPage: (params?: LoanListParams): Promise<PaginatedResponse<Loan>> =>
    apiClient
      .get('/api/accounts/loans/', { params: { ...(params || {}), paginate: 1 } })
      .then((r) => r.data),

  createLoan: (payload: LoanPayload): Promise<Loan> =>
    apiClient.post('/api/accounts/loans/', payload).then((r) => r.data),

  updateLoan: (id: number, payload: Partial<LoanPayload>): Promise<Loan> =>
    apiClient.patch(`/api/accounts/loans/${id}/`, payload).then((r) => r.data),

  deleteLoan: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/loans/${id}/`).then(() => undefined),

  returnLoan: (id: number): Promise<Loan> =>
    apiClient.post(`/api/accounts/loans/${id}/return/`).then((r) => r.data),

  createMember: (payload: Partial<Member>): Promise<Member> =>
    apiClient.post('/api/accounts/members/', payload).then((r) => r.data),

  updateMember: (id: number, payload: Partial<Member>): Promise<Member> =>
    apiClient.patch(`/api/accounts/members/${id}/`, payload).then((r) => r.data),

  deleteMember: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/members/${id}/`).then((r) => r.data),

  memberDeclaration: (id: number): Promise<Blob> =>
    apiClient
      .get(`/api/accounts/members/${id}/declaration/`, { responseType: 'blob' })
      .then((r) => r.data),

  createChurchMember: (churchId: number, payload: Partial<Member>): Promise<Member> =>
    apiClient.post(`/api/accounts/churches/${churchId}/members/`, payload).then((r) => r.data),

  updateChurchMember: (churchId: number, id: number, payload: Partial<Member>): Promise<Member> =>
    apiClient.patch(`/api/accounts/churches/${churchId}/members/${id}/`, payload).then((r) => r.data),

  deleteChurchMember: (churchId: number, id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/churches/${churchId}/members/${id}/`).then((r) => r.data),

  churchMinistryAreas: (churchId: number): Promise<MinistryArea[]> =>
    apiClient.get(`/api/accounts/churches/${churchId}/ministry-areas/`).then((r) => r.data),

  createChurchMinistryArea: (churchId: number, payload: Partial<MinistryArea> | FormData): Promise<MinistryArea> =>
    apiClient.post(`/api/accounts/churches/${churchId}/ministry-areas/`, payload).then((r) => r.data),

  updateChurchMinistryArea: (churchId: number, id: number, payload: Partial<MinistryArea> | FormData): Promise<MinistryArea> =>
    apiClient.patch(`/api/accounts/churches/${churchId}/ministry-areas/${id}/`, payload).then((r) => r.data),

  deleteChurchMinistryArea: (churchId: number, id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/churches/${churchId}/ministry-areas/${id}/`).then((r) => r.data),

  ministryAreas: (): Promise<MinistryArea[]> =>
    apiClient.get('/api/accounts/ministry-areas/').then((r) => r.data),

  createMinistryArea: (payload: Partial<MinistryArea> | FormData): Promise<MinistryArea> =>
    apiClient.post('/api/accounts/ministry-areas/', payload).then((r) => r.data),

  updateMinistryArea: (id: number, payload: Partial<MinistryArea> | FormData): Promise<MinistryArea> =>
    apiClient.patch(`/api/accounts/ministry-areas/${id}/`, payload).then((r) => r.data),

  deleteMinistryArea: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/ministry-areas/${id}/`).then((r) => r.data),

  allChurches: (): Promise<PendingChurch[]> =>
    apiClient.get('/api/accounts/admin/churches/').then((r) => r.data),

  pendingChurches: (): Promise<PendingChurch[]> =>
    apiClient.get('/api/accounts/admin/pending-churches/').then((r) => r.data),

  approveChurch: (id: number): Promise<any> =>
    apiClient.post(`/api/accounts/admin/churches/${id}/approve/`).then((r) => r.data),

  rejectChurch: (id: number): Promise<any> =>
    apiClient.post(`/api/accounts/admin/churches/${id}/reject/`).then((r) => r.data),

  getChurchProfile: (id: number): Promise<any> =>
    apiClient.get(`/api/accounts/admin/churches/${id}/profile/`).then((r) => r.data),

  updateChurchProfile: (id: number, payload: Record<string, any>): Promise<any> =>
    apiClient.put(`/api/accounts/admin/churches/${id}/profile/`, payload).then((r) => r.data),

  getChurchProfileForSede: (id: number): Promise<any> =>
    apiClient.get(`/api/accounts/churches/${id}/profile/`).then((r) => r.data),

  updateChurchProfileForSede: (id: number, payload: Record<string, any>): Promise<any> =>
    apiClient.put(`/api/accounts/churches/${id}/profile/`, payload).then((r) => r.data),

  resetAdminChurchPassword: (id: number, newPassword: string): Promise<{ detail: string }> =>
    apiClient
      .post(`/api/accounts/admin/churches/${id}/reset-password/`, { new_password: newPassword })
      .then((r) => r.data),

  clearChurchData: (id: number): Promise<{ detail: string; deleted: Record<string, number> }> =>
    apiClient.post(`/api/accounts/admin/churches/${id}/clear-data/`).then((r) => r.data),

  importMembersInspect: (file: File): Promise<MemberImportInspection> => {
    const fd = new FormData();
    fd.append('file', file);
    return apiClient
      .post('/api/accounts/members/import-inspect/', fd)
      .then((r) => r.data);
  },

  importMembers: (
    file: File,
    mapping: Record<string, string>,
    dryRun: boolean,
  ): Promise<MemberImportResult> => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('mapping', JSON.stringify(mapping));
    if (dryRun) fd.append('dry_run', '1');
    return apiClient
      .post('/api/accounts/members/import/', fd)
      .then((r) => r.data);
  },

  alerts: (): Promise<AlertsResponse> =>
    apiClient.get('/api/accounts/alerts/').then((r) => r.data),

  memberTransfers: (): Promise<MemberTransfer[]> =>
    apiClient.get('/api/accounts/transfers/').then((r) => r.data),

  incomingTransfers: (): Promise<MemberTransfer[]> =>
    apiClient.get('/api/accounts/transfers/incoming/').then((r) => r.data),

  createMemberTransfer: (
    memberId: number,
    targetChurchId: number,
  ): Promise<MemberTransfer> =>
    apiClient
      .post('/api/accounts/transfers/', {
        member_id: memberId,
        target_church_id: targetChurchId,
      })
      .then((r) => r.data),

  receiveTransfer: (id: number): Promise<MemberTransfer> =>
    apiClient
      .post(`/api/accounts/transfers/${id}/receive/`)
      .then((r) => r.data),

  cancelTransfer: (id: number): Promise<MemberTransfer> =>
    apiClient
      .post(`/api/accounts/transfers/${id}/cancel/`)
      .then((r) => r.data),

  transferTargetChurches: (q?: string): Promise<TransferTargetChurch[]> =>
    apiClient
      .get('/api/accounts/churches/search-transfers/', {
        params: q ? { q } : {},
      })
      .then((r) => r.data),

  memberDocuments: (memberId: number): Promise<MemberDocument[]> =>
    apiClient
      .get(`/api/accounts/members/${memberId}/documents/`)
      .then((r) => r.data),

  uploadMemberDocument: (
    memberId: number,
    formData: FormData,
  ): Promise<MemberDocument> =>
    apiClient
      .post(`/api/accounts/members/${memberId}/documents/`, formData)
      .then((r) => r.data),

  deleteMemberDocument: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/documents/${id}/`).then(() => undefined),

  documentDownload: (id: number): Promise<Blob> =>
    apiClient
      .get(`/api/accounts/documents/${id}/download/`, {
        responseType: 'blob',
      })
      .then((r) => r.data),

  memberReport: (status?: string): Promise<Blob> =>
    apiClient
      .get('/api/accounts/members/report/', {
        params: status ? { status } : {},
        responseType: 'blob',
      })
      .then((r) => r.data),

  birthdays: (month: number, status?: string): Promise<BirthdayMember[]> =>
    apiClient
      .get('/api/accounts/birthdays/', {
        params: { month, ...(status ? { status } : {}) },
      })
      .then((r) => r.data),

  memberLocations: (): Promise<MemberLocationsPayload> =>
    apiClient.get('/api/accounts/members/locations/').then((r) => r.data),

  geocodeMember: (
    id: number,
    force = false
  ): Promise<MemberGeocodeResult> =>
    apiClient
      .post(`/api/accounts/members/${id}/geocode/`, { force })
      .then((r) => r.data),

  geocodeMembers: (
    memberIds: number[],
    force = false
  ): Promise<MemberGeocodeBatchPayload> =>
    apiClient
      .post('/api/accounts/members/locations/geocode/', {
        member_ids: memberIds,
        force,
      })
      .then((r) => r.data),

  geocodeChurch: (force = false): Promise<MemberGeocodeResult> =>
    apiClient
      .post('/api/accounts/church/geocode/', { force })
      .then((r) => r.data),

  calendarPublicLink: (): Promise<CalendarPublicLink> =>
    apiClient.get('/api/accounts/calendar/public-link/').then((r) => r.data),

  regenerateCalendarPublicLink: (): Promise<CalendarPublicLink> =>
    apiClient.post('/api/accounts/calendar/public-link/regenerate/').then((r) => r.data),

  worshipServices: (params?: {
    start_date?: string;
    end_date?: string;
    service_type?: WorshipServiceType;
    search?: string;
  }): Promise<WorshipService[]> =>
    apiClient.get('/api/accounts/cultos/', { params }).then((r) => r.data),

  worshipServicesPage: (params?: WorshipServiceListParams): Promise<WorshipServiceListResponse> =>
    apiClient
      .get('/api/accounts/cultos/', { params: { ...params, paginate: '1' } })
      .then((r) => r.data),

  createWorshipService: (payload: WorshipServicePayload): Promise<WorshipService> =>
    apiClient.post('/api/accounts/cultos/', payload).then((r) => r.data),

  updateWorshipService: (
    id: number,
    payload: Partial<WorshipServicePayload>,
  ): Promise<WorshipService> =>
    apiClient.patch(`/api/accounts/cultos/${id}/`, payload).then((r) => r.data),

  deleteWorshipService: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/cultos/${id}/`).then(() => undefined),

  minutes: (params?: {
    start_date?: string;
    end_date?: string;
    meeting_type?: MeetingType;
    search?: string;
  }): Promise<ChurchMinutes[]> =>
    apiClient.get('/api/accounts/minutes/', { params }).then((r) => r.data),

  minutesPage: (
    params?: MinutesListParams & { meeting_type?: MeetingType }
  ): Promise<PaginatedResponse<ChurchMinutes>> =>
    apiClient
      .get('/api/accounts/minutes/', { params: { ...(params || {}), paginate: 1 } })
      .then((r) => r.data),

  createMinutes: (payload: ChurchMinutesPayload, pdf?: File | null): Promise<ChurchMinutes> => {
    const fd = new FormData();
    appendMinutesPayload(fd, payload);
    if (pdf) fd.append('pdf', pdf);
    return apiClient.post('/api/accounts/minutes/', fd).then((r) => r.data);
  },

  updateMinutes: (
    id: number,
    payload: Partial<ChurchMinutesPayload>,
    pdf?: File | null,
  ): Promise<ChurchMinutes> => {
    const fd = new FormData();
    appendMinutesPayload(fd, payload);
    if (pdf) fd.append('pdf', pdf);
    return apiClient.patch(`/api/accounts/minutes/${id}/`, fd).then((r) => r.data);
  },

  deleteMinutes: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/minutes/${id}/`).then(() => undefined),

  removeMinutesPdf: (id: number): Promise<ChurchMinutes> => {
    const fd = new FormData();
    fd.append('remove_pdf', 'true');
    return apiClient.patch(`/api/accounts/minutes/${id}/`, fd).then((r) => r.data);
  },

  regenerateMinutesHash: (id: number): Promise<ChurchMinutes> =>
    apiClient
      .post(`/api/accounts/minutes/${id}/regenerate-hash/`)
      .then((r) => r.data),

  minutesPdfDownload: (id: number): Promise<Blob> =>
    apiClient
      .get(`/api/accounts/minutes/${id}/pdf/`, { responseType: 'blob' })
      .then((r) => r.data),

  churchMemberFormLink: (): Promise<{ hash: string; url: string }> =>
    apiClient.get('/api/accounts/members/form/public-link/').then((r) => r.data),

  churchMemberFormLinkRegenerate: (): Promise<{ hash: string; url: string }> =>
    apiClient.post('/api/accounts/members/form/public-link/').then((r) => r.data),

  memberSubmissions: (
    params?: MemberSubmissionListParams,
  ): Promise<MemberSubmissionListResponse> =>
    apiClient
      .get('/api/accounts/member-submissions/', {
        params: { ...(params || {}), paginate: 1 },
      })
      .then((r) => r.data),

  updateMemberSubmission: (
    id: number,
    payload: Record<string, unknown>,
  ): Promise<MemberSubmission> =>
    apiClient
      .patch(`/api/accounts/member-submissions/${id}/`, { data: payload })
      .then((r) => r.data),

  reviewMemberSubmission: (
    id: number,
    action: 'approve' | 'reject',
    notes?: string,
  ): Promise<MemberSubmission> =>
    apiClient
      .post(`/api/accounts/member-submissions/${id}/review/`, {
        action,
        ...(notes ? { notes } : {}),
      })
      .then((r) => r.data),

  certificateTemplates: (): Promise<CertificateTemplate[]> =>
    apiClient.get('/api/accounts/certificate-templates/').then((r) => r.data),

  createCertificateTemplate: (payload: CertificateTemplatePayload): Promise<CertificateTemplate> =>
    apiClient
      .post('/api/accounts/certificate-templates/', certificateTemplateFormData(payload))
      .then((r) => r.data),

  updateCertificateTemplate: (
    id: number,
    payload: CertificateTemplatePayload,
  ): Promise<CertificateTemplate> =>
    apiClient
      .patch(`/api/accounts/certificate-templates/${id}/`, certificateTemplateFormData(payload))
      .then((r) => r.data),

  deleteCertificateTemplate: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/certificate-templates/${id}/`).then(() => undefined),

  certificateTemplatesPage: (params?: {
    page?: number;
    page_size?: number;
  }): Promise<PaginatedResponse<CertificateTemplate>> =>
    apiClient
      .get('/api/accounts/certificate-templates/', {
        params: { ...(params || {}), paginate: 1 },
      })
      .then((r) => r.data),

  certificates: (
    params?: { type?: CertificateType; year?: string; search?: string },
  ): Promise<EcclesiasticalCertificate[]> =>
    apiClient.get('/api/accounts/certificates/', { params }).then((r) => r.data),

  certificatesPage: (
    params?: CertificateListParams & { type?: CertificateType },
  ): Promise<PaginatedResponse<EcclesiasticalCertificate>> =>
    apiClient
      .get('/api/accounts/certificates/', { params: { ...(params || {}), paginate: 1 } })
      .then((r) => r.data),

  issueCertificate: (
    payload: CertificateIssueData,
    template: number | null,
    generatedPdf?: File | null,
  ): Promise<EcclesiasticalCertificate> =>
    apiClient
      .post('/api/accounts/certificates/', certificateIssueFormData(payload, template, generatedPdf))
      .then((r) => r.data),

  certificatePdfDownload: (id: number): Promise<Blob> =>
    apiClient
      .get(`/api/accounts/certificates/${id}/pdf/`, { responseType: 'blob' })
      .then((r) => r.data),

  deleteCertificate: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/certificates/${id}/`).then(() => undefined),
};

function appendMinutesPayload(fd: FormData, payload: Record<string, any>): void {
  Object.entries(payload).forEach(([key, value]) => {
    if (value === undefined || value === null) return;
    fd.append(key, typeof value === 'object' ? JSON.stringify(value) : String(value));
  });
}

const FILE_EXT_BY_TYPE: Record<string, string> = {
  'image/webp': '.webp',
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/gif': '.gif',
  'image/avif': '.avif',
  'application/pdf': '.pdf',
};

function fileWithName(file: File | null | undefined, fallback: string): File | undefined {
  if (!file) return undefined;
  if (file.name && file.name.trim()) return file;
  const ext = FILE_EXT_BY_TYPE[file.type] ?? '';
  return new File([file], `${fallback}${ext}`, { type: file.type });
}

function certificateTemplateFormData(payload: CertificateTemplatePayload): FormData {
  const fd = new FormData();
  fd.append('name', payload.name);
  fd.append('certificate_type', payload.certificate_type);
  fd.append('layout_mode', payload.layout_mode);
  if (payload.default_verse) fd.append('default_verse', payload.default_verse);
  if (payload.is_active != null) fd.append('is_active', payload.is_active ? 'true' : 'false');
  const background = fileWithName(payload.background_image, 'background');
  const basePdf = fileWithName(payload.base_pdf, 'base');
  if (background) fd.append('background_image', background);
  if (basePdf) fd.append('base_pdf', basePdf);
  if (payload.remove_background_image) fd.append('remove_background_image', 'true');
  if (payload.remove_base_pdf) fd.append('remove_base_pdf', 'true');
  if (payload.fields_layout) fd.append('fields_layout', JSON.stringify(payload.fields_layout));
  return fd;
}

function certificateIssueFormData(
  payload: CertificateIssueData,
  template: number | null,
  generatedPdf?: File | null,
): FormData {
  const fd = new FormData();
  fd.append('certificate_type', payload.certificate_type);
  fd.append('recipient_name', payload.recipient_name);
  if (payload.member != null) fd.append('member', String(payload.member));
  fd.append('event_date', payload.event_date);
  fd.append('officiant_name', payload.officiant_name);
  if (payload.father_name) fd.append('father_name', payload.father_name);
  if (payload.mother_name) fd.append('mother_name', payload.mother_name);
  if (payload.scripture_verse) fd.append('scripture_verse', payload.scripture_verse);
  if (payload.registry_book) fd.append('registry_book', payload.registry_book);
  if (payload.registry_page) fd.append('registry_page', payload.registry_page);
  if (payload.registry_number) fd.append('registry_number', payload.registry_number);
  if (template != null) fd.append('template', String(template));
  const generated = fileWithName(generatedPdf, 'certificate');
  if (generated) fd.append('generated_pdf', generated);
  return fd;
}

function materialFormData(payload: MaterialItemPayload): FormData {
  const fd = new FormData();
  fd.append('name', payload.name);
  if (payload.description) fd.append('description', payload.description);
  if (payload.location != null) fd.append('location', String(payload.location));
  if (payload.photo) fd.append('photo', payload.photo);
  if (payload.manual) fd.append('manual', payload.manual);
  return fd;
}

export const publicMinutesApi = {
  get: (hash: string): Promise<PublicMinutesPayload> =>
    apiClient
      .get(`/api/accounts/public/minutes/${hash}/`)
      .then((r) => r.data),

  pdfUrl: (hash: string): string =>
    `${apiClient.defaults.baseURL}/api/accounts/public/minutes/${hash}/pdf/`,
};

export const publicQrApi = {
  validate: (code: string, context?: string | null): Promise<PublicQrValidation> =>
    apiClient
      .get(`/api/accounts/public/qr/${encodeURIComponent(code)}/validate/`, {
        params: context ? { context } : undefined,
      })
      .then((r) => r.data),
};

export const publicFormApi = {
  get: (hash: string): Promise<PublicFormMeta> =>
    apiClient
      .get(`/api/accounts/public/forms/${hash}/`)
      .then((r) => r.data),

  submit: (hash: string, data: Record<string, unknown>): Promise<PublicSubmissionResult> =>
    apiClient
      .post(`/api/accounts/public/forms/${hash}/`, { data })
      .then((r) => r.data),
};

export const churchLinksApi = {
  list: (): Promise<ChurchPublicLink[]> =>
    apiClient.get('/api/accounts/church-links/').then((r) => r.data),

  create: (data: Partial<ChurchPublicLink>): Promise<ChurchPublicLink> =>
    apiClient.post('/api/accounts/church-links/', data).then((r) => r.data),

  update: (id: number, data: Partial<ChurchPublicLink>): Promise<ChurchPublicLink> =>
    apiClient.patch(`/api/accounts/church-links/${id}/`, data).then((r) => r.data),

  remove: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/church-links/${id}/`).then((r) => r.data),

  reorder: (order: number[]): Promise<{ status: string }> =>
    apiClient.post('/api/accounts/church-links/reorder/', { order }).then((r) => r.data),

  config: (): Promise<ChurchLinksConfig> =>
    apiClient.get('/api/accounts/church-links/config/').then((r) => r.data),

  updateConfig: (data: Partial<ChurchLinksConfig>): Promise<ChurchLinksConfig> =>
    apiClient.patch('/api/accounts/church-links/config/', data).then((r) => r.data),
};

export const publicLinksApi = {
  get: (slug: string): Promise<PublicChurchLinksPayload> =>
    apiClient
      .get(`/api/accounts/public/churches/${slug}/links/`)
      .then((r) => r.data),

  click: (id: number): Promise<void> =>
    apiClient
      .post(`/api/accounts/public/links/${id}/click/`)
      .then((r) => r.data),
};

export interface PublicGrowthGroupChurch {
  name: string;
  city: string;
  neighborhood?: string | null;
  state: string;
  theme_color: string;
  logo?: string | null;
}

export interface PublicGrowthGroup {
  id: number;
  name: string;
  category: string;
  category_display: string;
  weekday: GrowthGroupWeekday;
  weekday_display: string;
  time: string | null;
  leader_name: string;
  host_name: string | null;
  leader_phone: string | null;
  neighborhood: string | null;
  city: string;
  state: string;
  full_address: string | null;
  latitude: number | null;
  longitude: number | null;
  radius_meters: number | null;
  is_full: boolean;
  whatsapp_url: string | null;
  maps_url: string | null;
}

export interface PublicGrowthGroupsPayload {
  church: PublicGrowthGroupChurch;
  growth_groups: PublicGrowthGroup[];
}

export const publicGrowthGroupsApi = {
  get: (slug: string): Promise<PublicGrowthGroupsPayload> =>
    apiClient
      .get(`/api/accounts/public/churches/${slug}/growth-groups/`)
      .then((r) => r.data),
};

export interface GrowthGroupListParams {
  search?: string;
  weekday?: GrowthGroupWeekday | '';
}

export const growthGroupsApi = {
  list: (params?: GrowthGroupListParams): Promise<GrowthGroup[]> =>
    apiClient.get('/api/accounts/growth-groups/', { params }).then((r) => r.data),

  create: (payload: GrowthGroupPayload): Promise<GrowthGroup> =>
    apiClient.post('/api/accounts/growth-groups/', payload).then((r) => r.data),

  update: (id: number, payload: Partial<GrowthGroupPayload>): Promise<GrowthGroup> =>
    apiClient.patch(`/api/accounts/growth-groups/${id}/`, payload).then((r) => r.data),

  remove: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/growth-groups/${id}/`).then(() => undefined),

  stats: (): Promise<GrowthGroupStats> =>
    apiClient.get('/api/accounts/growth-groups/stats/').then((r) => r.data),

  mine: (): Promise<GrowthGroupMembership[]> =>
    apiClient.get('/api/accounts/growth-groups/mine/').then((r) => r.data),

  join: (id: number): Promise<GrowthGroupMembership> =>
    apiClient.post(`/api/accounts/growth-groups/${id}/join/`, {}).then((r) => r.data),

  leave: (id: number): Promise<GrowthGroupMembership> =>
    apiClient.post(`/api/accounts/growth-groups/${id}/leave/`, {}).then((r) => r.data),

  membersOfGroup: (id: number): Promise<GrowthGroupMembership[]> =>
    apiClient
      .get(`/api/accounts/growth-groups/${id}/members/`)
      .then((r) => r.data),

  memberGroups: (memberId: number): Promise<GrowthGroupMembership[]> =>
    apiClient
      .get('/api/accounts/growth-groups/member-groups/', {
        params: { member: memberId },
      })
      .then((r) => r.data),

  syncMemberGroups: (
    memberId: number,
    groupIds: number[],
  ): Promise<GrowthGroupMembership[]> =>
    apiClient
      .post('/api/accounts/growth-groups/sync-member/', {
        member: memberId,
        groups: groupIds,
      })
      .then((r) => r.data),

  syncGroupMembers: (
    groupId: number,
    memberIds: number[],
  ): Promise<GrowthGroupMembership[]> =>
    apiClient
      .post(`/api/accounts/growth-groups/${groupId}/members/sync/`, {
        members: memberIds,
      })
      .then((r) => r.data),

  addGuest: (groupId: number, payload: { guest_name: string; guest_birth_date?: string | null }): Promise<GrowthGroupMembership> =>
    apiClient.post(`/api/accounts/growth-groups/${groupId}/guests/`, payload).then((r) => r.data),

  updateGuest: (groupId: number, membershipId: number, payload: { guest_name: string; guest_birth_date?: string | null }): Promise<GrowthGroupMembership> =>
    apiClient.patch(`/api/accounts/growth-groups/${groupId}/guests/${membershipId}/`, payload).then((r) => r.data),

  removeGuest: (groupId: number, membershipId: number): Promise<void> =>
    apiClient.delete(`/api/accounts/growth-groups/${groupId}/guests/${membershipId}/`).then(() => undefined),

  removeMemberFromGroup: (groupId: number, memberId: number): Promise<void> =>
    apiClient.post(`/api/accounts/growth-groups/${groupId}/members/${memberId}/leave/`).then(() => undefined),
};

export interface MemberInviteCreatePayload {
  label?: string;
  max_uses?: number | null;
  expires_at?: string | null;
}


export const gcMaterialsApi = {
  list: (params?: Record<string, any>): Promise<any> =>
    apiClient.get('/api/accounts/gc-materials/', { params }).then((r) => r.data),
  create: (form: FormData): Promise<any> =>
    apiClient.post('/api/accounts/gc-materials/', form, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  update: (id: number, form: FormData): Promise<any> =>
    apiClient.patch(`/api/accounts/gc-materials/${id}/`, form, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data),
  remove: (id: number): Promise<void> =>
    apiClient.delete(`/api/accounts/gc-materials/${id}/`).then(() => undefined),
};

export const gcMeetingReportsApi = {
  list: (params?: Record<string, any>) => apiClient.get('/api/accounts/gc-meeting-reports/', { params }).then(r=>r.data),
  create: (payload: any) => apiClient.post('/api/accounts/gc-meeting-reports/', payload).then(r=>r.data),
  update: (id: number, payload: any) => apiClient.patch(`/api/accounts/gc-meeting-reports/${id}/`, payload).then(r=>r.data),
  remove: (id: number) => apiClient.delete(`/api/accounts/gc-meeting-reports/${id}/`).then(() => undefined),
  summary: (params?: Record<string, any>) => apiClient.get('/api/accounts/gc-meeting-reports/summary/', { params }).then(r=>r.data),
};

export const gcNoticesApi = {
  list: (params?: Record<string, any>) => apiClient.get('/api/accounts/gc-notices/', { params }).then(r=>r.data),
  create: (payload: any) => apiClient.post('/api/accounts/gc-notices/', payload).then(r=>r.data),
  update: (id: number, payload: any) => apiClient.patch(`/api/accounts/gc-notices/${id}/`, payload).then(r=>r.data),
  remove: (id: number) => apiClient.delete(`/api/accounts/gc-notices/${id}/`).then(()=>undefined),
  ack: (id: number) => apiClient.post(`/api/accounts/gc-notices/${id}/ack/`, {}).then(r=>r.data),
  reads: (id: number) => apiClient.get(`/api/accounts/gc-notices/${id}/reads/`).then(r=>r.data),
};

export const memberInvitesApi = {
  list: (all = false): Promise<MemberInvite[]> =>
    apiClient
      .get('/api/accounts/member-invites/', { params: all ? { all: '1' } : undefined })
      .then((r) => r.data),

  create: (payload: MemberInviteCreatePayload): Promise<MemberInvite> =>
    apiClient.post('/api/accounts/member-invites/', payload).then((r) => r.data),

  regenerate: (id: number): Promise<MemberInvite> =>
    apiClient.post(`/api/accounts/member-invites/${id}/regenerate/`).then((r) => r.data),

  toggle: (id: number): Promise<MemberInvite> =>
    apiClient.post(`/api/accounts/member-invites/${id}/toggle/`).then((r) => r.data),
};

export const publicInviteApi = {
  meta: (token: string): Promise<PublicInviteMeta> =>
    apiClient.get(`/api/accounts/public/invite/${token}/`).then((r) => r.data),

  signup: (
    token: string,
    payload: {
      name: string;
      phone: string;
      birth_date?: string | null;
      notes?: string;
    },
  ): Promise<PublicInviteSignupResult> =>
    apiClient.post(`/api/accounts/public/invite/${token}/`, payload).then((r) => r.data),
};
