import apiClient from './client';
import type {
  DepartmentMember,
  Schedule,
  ScheduleActivity,
  ScheduleAllocation,
  ScheduleAttendanceReport,
  ScheduleAttendanceStatus,
  ScheduleConflict,
  ScheduleDepartment,
  ScheduleNotification,
  ScheduleRecurrenceReport,
  ScheduleRevision,
  ScheduleRole,
  ScheduleSwap,
  ScheduleWhatsappLink,
  Unavailability,
} from '../types';

export const schedulesApi = {
  // Departamentos
  departments: (params?: Record<string, unknown>): Promise<ScheduleDepartment[]> =>
    apiClient.get('/api/schedules/departments/', { params }).then((r) => r.data),

  createDepartment: (payload: {
    name: string;
    color?: string;
    is_active?: boolean;
  }): Promise<ScheduleDepartment> =>
    apiClient.post('/api/schedules/departments/', payload).then((r) => r.data),

  updateDepartment: (
    id: number,
    payload: Partial<ScheduleDepartment>,
  ): Promise<ScheduleDepartment> =>
    apiClient.patch(`/api/schedules/departments/${id}/`, payload).then((r) => r.data),

  deleteDepartment: (id: number): Promise<void> =>
    apiClient.delete(`/api/schedules/departments/${id}/`).then(() => undefined),

  // Funções
  roles: (params: { department: number }): Promise<ScheduleRole[]> =>
    apiClient.get('/api/schedules/roles/', { params }).then((r) => r.data),

  createRole: (payload: {
    department: number;
    name: string;
  }): Promise<ScheduleRole> =>
    apiClient.post('/api/schedules/roles/', payload).then((r) => r.data),

  deleteRole: (id: number): Promise<void> =>
    apiClient.delete(`/api/schedules/roles/${id}/`).then(() => undefined),

  // Colaboradores
  members: (params: { department: number }): Promise<DepartmentMember[]> =>
    apiClient.get('/api/schedules/members/', { params }).then((r) => r.data),

  createMember: (payload: {
    department: number;
    member: number;
    level?: string;
    status?: string;
  }): Promise<DepartmentMember> =>
    apiClient.post('/api/schedules/members/', payload).then((r) => r.data),

  updateMember: (
    id: number,
    payload: Partial<DepartmentMember>,
  ): Promise<DepartmentMember> =>
    apiClient.patch(`/api/schedules/members/${id}/`, payload).then((r) => r.data),

  deleteMember: (id: number): Promise<void> =>
    apiClient.delete(`/api/schedules/members/${id}/`).then(() => undefined),

  // Atividades
  activities: (params: {
    department: number;
    month?: string;
  }): Promise<ScheduleActivity[]> =>
    apiClient.get('/api/schedules/activities/', { params }).then((r) => r.data),

  createActivity: (payload: {
    department: number;
    title: string;
    start_at: string;
    end_at?: string | null;
    location?: string;
    notes?: string;
  }): Promise<ScheduleActivity> =>
    apiClient.post('/api/schedules/activities/', payload).then((r) => r.data),

  updateActivity: (
    id: number,
    payload: Partial<ScheduleActivity>,
  ): Promise<ScheduleActivity> =>
    apiClient.patch(`/api/schedules/activities/${id}/`, payload).then((r) => r.data),

  deleteActivity: (id: number): Promise<void> =>
    apiClient.delete(`/api/schedules/activities/${id}/`).then(() => undefined),

  // Escalas
  schedules: (params: {
    department: number;
    month?: string;
  }): Promise<Schedule[]> =>
    apiClient.get('/api/schedules/schedules/', { params }).then((r) => r.data),

  createSchedule: (payload: {
    department: number;
    activity: number;
    period_start: string;
    period_end: string;
    notes?: string;
  }): Promise<Schedule> =>
    apiClient.post('/api/schedules/schedules/', payload).then((r) => r.data),

  updateSchedule: (
    id: number,
    payload: Partial<Schedule>,
  ): Promise<Schedule> =>
    apiClient.patch(`/api/schedules/schedules/${id}/`, payload).then((r) => r.data),

  deleteSchedule: (id: number): Promise<void> =>
    apiClient.delete(`/api/schedules/schedules/${id}/`).then(() => undefined),

  publishSchedule: (id: number, reason?: string): Promise<ScheduleRevision> =>
    apiClient
      .post(`/api/schedules/schedules/${id}/publish/`, { reason })
      .then((r) => r.data),

  revisions: (params: { schedule: number }): Promise<ScheduleRevision[]> =>
    apiClient.get('/api/schedules/revisions/', { params }).then((r) => r.data),

  whatsappLinks: (id: number): Promise<{ links: ScheduleWhatsappLink[] }> =>
    apiClient
      .get(`/api/schedules/schedules/${id}/whatsapp-links/`)
      .then((r) => r.data),

  // Alocações
  allocations: (params?: Record<string, unknown>): Promise<ScheduleAllocation[]> =>
    apiClient.get('/api/schedules/allocations/', { params }).then((r) => r.data),

  myAllocations: (params?: { upcoming?: boolean }): Promise<ScheduleAllocation[]> =>
    apiClient
      .get('/api/schedules/allocations/mine/', {
        params: params?.upcoming ? { upcoming: 1 } : {},
      })
      .then((r) => r.data),

  createAllocation: (payload: {
    schedule: number;
    department_member: number;
    role: number;
    notes?: string;
  }): Promise<ScheduleAllocation> =>
    apiClient.post('/api/schedules/allocations/', payload).then((r) => r.data),

  deleteAllocation: (id: number): Promise<void> =>
    apiClient.delete(`/api/schedules/allocations/${id}/`).then(() => undefined),

  confirmAllocation: (
    id: number,
    status: 'CONFIRMED' | 'DECLINED',
  ): Promise<ScheduleAllocation> =>
    apiClient
      .post(`/api/schedules/allocations/${id}/confirm/`, { status })
      .then((r) => r.data),

  setAttendance: (
    id: number,
    status: ScheduleAttendanceStatus,
  ): Promise<ScheduleAllocation> =>
    apiClient
      .post(`/api/schedules/allocations/${id}/attendance/`, { status })
      .then((r) => r.data),

  conflicts: (
    id: number,
  ): Promise<{ conflicts: ScheduleConflict[]; has_blocking: boolean }> =>
    apiClient
      .get(`/api/schedules/allocations/${id}/conflicts/`)
      .then((r) => r.data),

  // Trocas
  swaps: (params?: Record<string, unknown>): Promise<ScheduleSwap[]> =>
    apiClient.get('/api/schedules/swaps/', { params }).then((r) => r.data),

  createSwap: (payload: {
    allocation: number;
    substitute?: number | null;
    reason?: string;
  }): Promise<ScheduleSwap> =>
    apiClient.post('/api/schedules/swaps/', payload).then((r) => r.data),

  acceptSwap: (id: number, note?: string): Promise<{ swap: ScheduleSwap; conflicts: ScheduleConflict[] }> =>
    apiClient.post(`/api/schedules/swaps/${id}/accept/`, { note }).then((r) => r.data),

  declineSwap: (id: number, note?: string): Promise<ScheduleSwap> =>
    apiClient.post(`/api/schedules/swaps/${id}/decline/`, { note }).then((r) => r.data),

  cancelSwap: (id: number, note?: string): Promise<ScheduleSwap> =>
    apiClient.post(`/api/schedules/swaps/${id}/cancel/`, { note }).then((r) => r.data),

  approveSwap: (id: number, note?: string): Promise<{ swap: ScheduleSwap; conflicts: ScheduleConflict[] }> =>
    apiClient.post(`/api/schedules/swaps/${id}/approve/`, { note }).then((r) => r.data),

  // Indisponibilidades
  unavailabilities: (params?: Record<string, unknown>): Promise<Unavailability[]> =>
    apiClient
      .get('/api/schedules/unavailabilities/', { params })
      .then((r) => r.data),

  createUnavailability: (payload: {
    department_member: number;
    start_at: string;
    end_at: string;
    reason?: string;
  }): Promise<Unavailability> =>
    apiClient
      .post('/api/schedules/unavailabilities/', payload)
      .then((r) => r.data),

  deleteUnavailability: (id: number): Promise<void> =>
    apiClient
      .delete(`/api/schedules/unavailabilities/${id}/`)
      .then(() => undefined),

  // Recorrência
  generateRecurrence: (payload: {
    department: number;
    title: string;
    start_date: string;
    end_date: string;
    weekdays: number[];
    start_time: string;
    duration_minutes?: number;
    location?: string;
    dry_run?: boolean;
  }): Promise<ScheduleRecurrenceReport> =>
    apiClient
      .post('/api/schedules/recurrence/', payload)
      .then((r) => r.data),

  // Relatórios
  attendanceReport: (params: {
    department: number;
    month?: string;
  }): Promise<ScheduleAttendanceReport> =>
    apiClient
      .get('/api/schedules/reports/attendance/', { params })
      .then((r) => r.data),

  attendanceReportExport: (params: {
    department: number;
    month?: string;
    format: 'csv' | 'pdf';
  }): Promise<Blob> =>
    apiClient
      .get('/api/schedules/reports/attendance/', {
        params: {
          department: params.department,
          month: params.month,
          export: params.format,
        },
        responseType: 'blob',
      })
      .then((r) => r.data),

  // Notificações
  notifications: (params?: {
    unread?: boolean;
    type?: string;
    schedule?: number;
  }): Promise<ScheduleNotification[]> =>
    apiClient
      .get('/api/schedules/notifications/', {
        params: params?.unread ? { ...params, unread: 1 } : params,
      })
      .then((r) => r.data),

  notificationsUnreadCount: (): Promise<{ count: number }> =>
    apiClient
      .get('/api/schedules/notifications/unread-count/')
      .then((r) => r.data),

  markNotificationRead: (id: number): Promise<ScheduleNotification> =>
    apiClient
      .post(`/api/schedules/notifications/${id}/read/`)
      .then((r) => r.data),

  markAllNotificationsRead: (): Promise<{ updated: number }> =>
    apiClient
      .post('/api/schedules/notifications/read-all/')
      .then((r) => r.data),
};
