// Cliente tipado do módulo de escalas.
// O tratamento de erro devolve apenas código/mensagem do contrato, nunca
// corpo completo de resposta, telefone ou qualquer outro dado pessoal.
import axios from 'axios';
import apiClient from './client';
import type {
  SchedulingAbsenceNotice,
  SchedulingAbsenceNoticeReason,
  SchedulingAbsencePayload,
  SchedulingAbsenceResponse,
  SchedulingActivityDetail,
  SchedulingActivityOrderResponse,
  SchedulingActivityPayload,
  SchedulingCollaborator,
  SchedulingCollaboratorPayload,
  SchedulingCandidates,
  SchedulingCopyCandidates,
  SchedulingCopyPayload,
  SchedulingCopyPreview,
  SchedulingCopyResult,
  SchedulingCopySelection,
  SchedulingCreatedActivity,
  SchedulingDepartment,
  SchedulingDepartmentFunction,
  SchedulingDepartmentPayload,
  SchedulingDepartmentRoleEntry,
  SchedulingDepartmentRolePayload,
  SchedulingErrorPayload,
  SchedulingMyScheduleExport,
  SchedulingMyScheduleItem,
  SchedulingScopeUser,
  SchedulingParticipationStatusResponse,
  SchedulingExportFormat,
  SchedulingExportPreview,
  SchedulingExportText,
  SchedulingDepartmentAssignmentStatusResponse,
  SchedulingGroupAssignmentStatusResponse,
  SchedulingGroupOrderResponse,
  SchedulingHealth,
  SchedulingImportCommitPayload,
  SchedulingImportPreview,
  SchedulingImportResult,
  SchedulingLegacyScale,
  SchedulingList,
  SchedulingOverview,
  SchedulingParticipation,
  SchedulingPendingAcknowledgmentPayload,
  SchedulingPendingAcknowledgmentResponse,
  SchedulingScale,
  SchedulingScalePayload,
  SchedulingRotationRequestItem,
  SchedulingRotationSuggestions,
  SchedulingScopeParam,
  SchedulingServiceRolePerson,
  SchedulingUseScaleCandidate,
  SchedulingSector,
  SchedulingSectorRoleEntry,
  SchedulingSectorRolePayload,
  SchedulingSettings,
  SchedulingTeam,
} from '../types/scheduling';

export interface SchedulingApiError {
  code: string;
  detail: string;
  status: number | null;
}

const FALLBACK_CODE = 'scheduling.request_failed';
const FALLBACK_DETAIL = 'Não foi possível concluir a operação.';

/** Extrai a primeira mensagem legível de um erro de validação do DRF. */
function extractSafeDetail(value: unknown): string | null {
  if (typeof value === 'string') {
    return value.trim() ? value : null;
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = extractSafeDetail(item);
      if (found) return found;
    }
    return null;
  }
  if (value && typeof value === 'object') {
    for (const item of Object.values(value as Record<string, unknown>)) {
      const found = extractSafeDetail(item);
      if (found) return found;
    }
  }
  return null;
}

/** Converte qualquer erro em um envelope seguro, sem vazar o payload bruto. */
export function toSchedulingApiError(error: unknown): SchedulingApiError {
  if (axios.isAxiosError(error)) {
    const payload = error.response?.data as
      | Partial<SchedulingErrorPayload>
      | undefined;
    const extracted = extractSafeDetail(payload);
    return {
      code:
        typeof payload?.code === 'string' ? payload.code : FALLBACK_CODE,
      detail:
        typeof payload?.detail === 'string'
          ? payload.detail
          : (extracted ?? FALLBACK_DETAIL),
      status: error.response?.status ?? null,
    };
  }
  return { code: FALLBACK_CODE, detail: FALLBACK_DETAIL, status: null };
}

/** Aceita listas paginadas do DRF ou arrays simples. */
export function schedulingListItems<T>(data: SchedulingList<T>): T[] {
  return Array.isArray(data) ? data : data.results;
}

type QueryParams = Record<string, string | number | boolean | null | undefined>;

function get<T>(url: string, params?: QueryParams): Promise<T> {
  return apiClient.get<T>(url, { params }).then((response) => response.data);
}

function post<T>(url: string, payload?: unknown): Promise<T> {
  return apiClient.post<T>(url, payload).then((response) => response.data);
}

function put<T>(url: string, payload?: unknown): Promise<T> {
  return apiClient.put<T>(url, payload).then((response) => response.data);
}

function patch<T>(url: string, payload?: unknown): Promise<T> {
  return apiClient.patch<T>(url, payload).then((response) => response.data);
}

function remove<T>(url: string): Promise<T> {
  return apiClient.delete<T>(url).then((response) => response.data);
}

const BASE = '/api/scheduling';

export const schedulingApi = {
  health: () => get<SchedulingHealth>(`${BASE}/health/`),

  overview: (params: {
    month: string;
    scope?: SchedulingScopeParam;
    department?: number;
    view?: 'list' | 'calendar';
  }) => get<SchedulingOverview>(`${BASE}/overview/`, params),

  getActivity: (id: number) =>
    get<SchedulingActivityDetail>(`${BASE}/activities/${id}/`),
  createActivity: (payload: SchedulingActivityPayload) =>
    post<SchedulingCreatedActivity>(`${BASE}/activities/`, payload),
  updateActivity: (id: number, payload: Partial<SchedulingActivityPayload>) =>
    patch<SchedulingActivityDetail>(`${BASE}/activities/${id}/`, payload),
  cancelActivity: (id: number) =>
    post<SchedulingActivityDetail>(`${BASE}/activities/${id}/cancel/`),

  getScale: (activityId: number) =>
    get<SchedulingScale>(`${BASE}/activities/${activityId}/scale/`),
  saveScale: (activityId: number, payload: SchedulingScalePayload) =>
    put<SchedulingScale>(
      `${BASE}/activities/${activityId}/scale/`,
      payload,
    ),
  publishScale: (activityId: number) =>
    post<SchedulingScale>(
      `${BASE}/activities/${activityId}/scale/publish/`,
    ),
  suggestRotation: (
    activityId: number,
    payload: {
      department: number;
      items: SchedulingRotationRequestItem[];
    },
  ) => post<SchedulingRotationSuggestions>(
    `${BASE}/activities/${activityId}/rotation-suggestions/`,
    payload,
  ),
  copyPreview: (
    activityId: number,
    source: 'latest' | number = 'latest',
    includePeople = true,
  ) => get<SchedulingCopyPreview>(
    `${BASE}/activities/${activityId}/scale/copy-preview/`,
    { source: String(source), include_people: includePeople },
  ),
  copyCandidates: (activityId: number, month?: string) =>
    get<SchedulingCopyCandidates>(
      `${BASE}/activities/${activityId}/scale/copy-candidates/`,
      month ? { month } : undefined,
    ),
  copyScale: (
    activityId: number,
    sourceActivityId: number,
    payload?: {
      include_people?: boolean;
      selection?: SchedulingCopySelection;
    },
  ) =>
    post<SchedulingCopyResult>(
      `${BASE}/activities/${activityId}/scale/copy-from/${sourceActivityId}/`,
      (payload ?? {}) as SchedulingCopyPayload,
    ),
  reorderActivityGroups: (activityId: number, teams: number[]) =>
    post<SchedulingGroupOrderResponse>(
      `${BASE}/activities/${activityId}/group-order/`,
      { teams },
    ),
  reorderActivity: (
    activityId: number,
    items: Array<{ kind: 'TEAM' | 'SERVICE_ROLE'; id: number }>,
  ) => post<SchedulingActivityOrderResponse>(
    `${BASE}/activities/${activityId}/order/`,
    { items },
  ),
  searchServiceRolePeople: (activityId: number, search = '') =>
    get<SchedulingServiceRolePerson[]>(
      `${BASE}/service-role-people/`,
      { activity: activityId, search },
    ),
  useScaleCandidates: (activityId: number) =>
    get<SchedulingUseScaleCandidate[]>(
      `${BASE}/activities/${activityId}/scale/use-candidates/`,
    ),

  listDepartments: (params?: { scope?: SchedulingScopeParam }) =>
    get<SchedulingList<SchedulingDepartment>>(
      `${BASE}/departments/`,
      params,
    ),
  getDepartment: (id: number) =>
    get<SchedulingDepartment>(`${BASE}/departments/${id}/`),
  createDepartment: (payload: SchedulingDepartmentPayload) =>
    post<SchedulingDepartment>(`${BASE}/departments/`, payload),
  updateDepartment: (id: number, payload: SchedulingDepartmentPayload) =>
    patch<SchedulingDepartment>(`${BASE}/departments/${id}/`, payload),
  deleteDepartment: (id: number) =>
    remove<void>(`${BASE}/departments/${id}/`),
  deleteDepartmentPermanently: (id: number) =>
    remove<void>(`${BASE}/departments/${id}/?permanent=true`),
  listSectors: () =>
    get<SchedulingList<SchedulingSector>>(`${BASE}/sectors/`),
  leaderCandidates: (departmentId: number) =>
    get<Array<{ id: number; name: string }>>(
      `${BASE}/departments/${departmentId}/leader-candidates/`,
    ),

  listTeams: (departmentId: number) =>
    get<SchedulingList<SchedulingTeam>>(
      `${BASE}/departments/${departmentId}/teams/`,
    ),
  createTeam: (payload: Partial<SchedulingTeam>) =>
    post<SchedulingTeam>(`${BASE}/teams/`, payload),
  updateTeam: (id: number, payload: Partial<SchedulingTeam>) =>
    patch<SchedulingTeam>(`${BASE}/teams/${id}/`, payload),
  deleteTeam: (id: number) => remove<void>(`${BASE}/teams/${id}/`),
  deleteTeamPermanently: (id: number) =>
    remove<void>(`${BASE}/teams/${id}/?permanent=true`),

  listFunctions: (departmentId: number) =>
    get<SchedulingList<SchedulingDepartmentFunction>>(
      `${BASE}/departments/${departmentId}/functions/`,
    ),
  createFunction: (payload: Partial<SchedulingDepartmentFunction>) =>
    post<SchedulingDepartmentFunction>(`${BASE}/functions/`, payload),
  updateFunction: (
    id: number,
    payload: Partial<SchedulingDepartmentFunction>,
  ) => patch<SchedulingDepartmentFunction>(`${BASE}/functions/${id}/`, payload),
  deleteFunction: (id: number) => remove<void>(`${BASE}/functions/${id}/`),
  deleteFunctionPermanently: (id: number) =>
    remove<void>(`${BASE}/functions/${id}/?permanent=true`),

  listCollaborators: (departmentId: number) =>
    get<SchedulingList<SchedulingCollaborator>>(
      `${BASE}/departments/${departmentId}/collaborators/`,
    ),
  createCollaborator: (
    departmentId: number,
    payload: SchedulingCollaboratorPayload,
  ) =>
    post<SchedulingCollaborator>(
      `${BASE}/departments/${departmentId}/collaborators/`,
      payload,
    ),
  updateCollaborator: (
    id: number,
    payload: Partial<SchedulingCollaboratorPayload>,
  ) =>
    patch<SchedulingCollaborator>(
      `${BASE}/collaborators/${id}/`,
      payload,
    ),
  deleteCollaborator: (id: number) =>
    remove<void>(`${BASE}/collaborators/${id}/`),
  deleteCollaboratorPermanently: (id: number) =>
    remove<void>(`${BASE}/collaborators/${id}/?permanent=true`),

  searchCandidates: (departmentId: number, search = '') =>
    get<SchedulingCandidates>(
      `${BASE}/departments/${departmentId}/candidates/`,
      { search },
    ),

  previewImport: (
    departmentId: number,
    payload: { ministry_areas?: number[]; include_inactive?: boolean },
  ) =>
    post<SchedulingImportPreview>(
      `${BASE}/departments/${departmentId}/import-members/preview/`,
      payload,
    ),
  commitImport: (
    departmentId: number,
    payload: SchedulingImportCommitPayload,
  ) =>
    post<SchedulingImportResult>(
      `${BASE}/departments/${departmentId}/import-members/commit/`,
      payload,
    ),

  mySchedule: () =>
    get<SchedulingMyScheduleItem[]>(`${BASE}/my-schedule/`),
  confirmOnBehalf: (participationId: number) =>
    post<SchedulingParticipationStatusResponse>(
      `${BASE}/participations/${participationId}/confirm-on-behalf/`,
    ),
  undoConfirmOnBehalf: (participationId: number) =>
    post<SchedulingParticipationStatusResponse>(
      `${BASE}/participations/${participationId}/confirm-on-behalf/`,
      { undo: true },
    ),
  noticeAbsence: (
    participationId: number,
    payload: SchedulingAbsencePayload,
  ) =>
    post<SchedulingAbsenceResponse>(
      `${BASE}/participations/${participationId}/absence/`,
      payload,
    ),
  confirmGroupAssignment: (assignmentId: number, undo = false) =>
    post<SchedulingGroupAssignmentStatusResponse>(
      `${BASE}/group-assignments/${assignmentId}/confirm/`,
      undo ? { undo: true } : undefined,
    ),
  noticeGroupAssignmentAbsence: (
    assignmentId: number,
    payload: SchedulingAbsencePayload,
  ) =>
    post<SchedulingAbsenceResponse>(
      `${BASE}/group-assignments/${assignmentId}/absence/`,
      payload,
    ),
  confirmDepartmentAssignment: (assignmentId: number, undo = false) =>
    post<SchedulingDepartmentAssignmentStatusResponse>(
      `${BASE}/department-assignments/${assignmentId}/confirm/`,
      undo ? { undo: true } : undefined,
    ),
  noticeDepartmentAssignmentAbsence: (
    assignmentId: number,
    payload: SchedulingAbsencePayload,
  ) =>
    post<SchedulingAbsenceResponse>(
      `${BASE}/department-assignments/${assignmentId}/absence/`,
      payload,
    ),

  listAbsenceNotices: (params?: {
    status?: string;
    department?: number;
    month?: string;
  }) =>
    get<SchedulingList<SchedulingAbsenceNotice>>(
      `${BASE}/absence-notices/`,
      params,
    ),
  getAbsenceNoticeReason: (id: number) =>
    get<SchedulingAbsenceNoticeReason>(
      `${BASE}/absence-notices/${id}/reason/`,
    ),

  acknowledgePending: (
    activityId: number,
    payload: SchedulingPendingAcknowledgmentPayload = {},
  ) =>
    post<SchedulingPendingAcknowledgmentResponse>(
      `${BASE}/activities/${activityId}/pending-acknowledgment/`,
      payload,
    ),
  undoPendingAcknowledgment: (activityId: number) =>
    post<SchedulingPendingAcknowledgmentResponse>(
      `${BASE}/activities/${activityId}/pending-acknowledgment/`,
      { undo: true },
    ),

  exportPreview: (params: {
    month: string;
    scope?: SchedulingScopeParam;
    department?: number;
  }) => get<SchedulingExportPreview>(`${BASE}/exports/monthly/preview/`, params),
  exportPdf: (params: {
    month: string;
    scope?: SchedulingScopeParam;
    department?: number;
    format?: SchedulingExportFormat;
  }) =>
    apiClient
      .get<Blob>(`${BASE}/exports/monthly/pdf/`, {
        params: {
          month: params.month,
          scope: params.scope,
          department: params.department,
          pdf_format: params.format ?? 'cards',
        },
        responseType: 'blob',
      })
      .then((response) => response.data),
  exportText: (params: {
    month: string;
    scope?: SchedulingScopeParam;
    department?: number;
  }) =>
    get<SchedulingExportText>(
      `${BASE}/exports/monthly/text/`,
      params,
    ),
  myScheduleExport: () =>
    get<SchedulingMyScheduleExport>(`${BASE}/my-schedule/export/`),

  listDepartmentRoles: () =>
    get<SchedulingList<SchedulingDepartmentRoleEntry>>(
      `${BASE}/department-roles/`,
    ),
  createDepartmentRole: (payload: SchedulingDepartmentRolePayload) =>
    post<SchedulingDepartmentRoleEntry>(
      `${BASE}/department-roles/`,
      payload,
    ),
  updateDepartmentRole: (
    id: number,
    payload: Partial<SchedulingDepartmentRolePayload>,
  ) =>
    patch<SchedulingDepartmentRoleEntry>(
      `${BASE}/department-roles/${id}/`,
      payload,
    ),
  deleteDepartmentRole: (id: number) =>
    remove<void>(`${BASE}/department-roles/${id}/`),

  listSectorRoles: () =>
    get<SchedulingList<SchedulingSectorRoleEntry>>(
      `${BASE}/sector-roles/`,
    ),
  createSectorRole: (payload: SchedulingSectorRolePayload) =>
    post<SchedulingSectorRoleEntry>(`${BASE}/sector-roles/`, payload),
  updateSectorRole: (
    id: number,
    payload: Partial<SchedulingSectorRolePayload>,
  ) =>
    patch<SchedulingSectorRoleEntry>(
      `${BASE}/sector-roles/${id}/`,
      payload,
    ),
  deleteSectorRole: (id: number) =>
    remove<void>(`${BASE}/sector-roles/${id}/`),
  searchScopeUsers: (search: string) =>
    get<SchedulingScopeUser[]>(`${BASE}/scope-users/`, { search }),

  listLegacy: (params?: { month?: string; department?: number }) =>
    get<SchedulingList<SchedulingLegacyScale>>(`${BASE}/legacy/`, params),
  getLegacy: (id: number) =>
    get<SchedulingLegacyScale>(`${BASE}/legacy/${id}/`),

  getSettings: () => get<SchedulingSettings>(`${BASE}/settings/`),
  updateSettings: (payload: Partial<SchedulingSettings>) =>
    patch<SchedulingSettings>(`${BASE}/settings/`, payload),
};

export default schedulingApi;
