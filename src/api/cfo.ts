import apiClient from './client';
import type {
  CFOAssessmentGrades,
  CFOAttendanceRecord,
  CFOAvaliacao,
  CFOCertificate,
  CFOCertificateTemplate,
  CFOCurso,
  CFODashboard,
  CFODisciplina,
  CFOEnrollment,
  CFOEnrollmentDocumentType,
  CFOEnrollmentLinkInfo,
  CFOGradeRecord,
  CFOLesson,
  CFOLessonAttendance,
  CFOLessonRoster,
  CFOMaterial,
  CFOMembership,
  CFONotice,
  CFOPolo,
  CFOPublicEnrollmentMeta,
  CFOPublicEnrollmentResult,
  CFOStudentBulletin,
  CFOStudentReport,
  CFOTurma,
  CFOTurmaDisciplina,
  Paginated,
} from '../types';

type Params = Record<string, unknown>;

const unwrap = <T,>(response: { data: T }): T => response.data;

const list = <T,>(url: string, params?: Params) =>
  apiClient.get<T>(url, { params }).then(unwrap);

export const cfoApi = {
  dashboard: (params?: Params): Promise<CFODashboard> =>
    apiClient.get('/api/cfo/dashboard/', { params }).then(unwrap),

  polos: {
    list: (params?: Params) => list<Paginated<CFOPolo>>('/api/cfo/polos/', params),
    all: (params?: Params) =>
      list<CFOPolo[]>('/api/cfo/polos/', { ...params, paginate: 0 }),
    create: (payload: Partial<CFOPolo>) =>
      apiClient.post<CFOPolo>('/api/cfo/polos/', payload).then(unwrap),
    update: (id: number, payload: Partial<CFOPolo>) =>
      apiClient.patch<CFOPolo>(`/api/cfo/polos/${id}/`, payload).then(unwrap),
    remove: (id: number) => apiClient.delete(`/api/cfo/polos/${id}/`).then(unwrap),
  },

  cursos: {
    list: (params?: Params) => list<Paginated<CFOCurso>>('/api/cfo/cursos/', params),
    all: (params?: Params) =>
      list<CFOCurso[]>('/api/cfo/cursos/', { ...params, paginate: 0 }),
    create: (payload: Partial<CFOCurso>) =>
      apiClient.post<CFOCurso>('/api/cfo/cursos/', payload).then(unwrap),
    update: (id: number, payload: Partial<CFOCurso>) =>
      apiClient.patch<CFOCurso>(`/api/cfo/cursos/${id}/`, payload).then(unwrap),
    remove: (id: number) => apiClient.delete(`/api/cfo/cursos/${id}/`).then(unwrap),
    seedDefaults: () =>
      apiClient.post<{ created: number }>('/api/cfo/cursos/seed-defaults/').then(unwrap),
  },

  turmas: {
    list: (params?: Params) => list<Paginated<CFOTurma>>('/api/cfo/turmas/', params),
    all: (params?: Params) =>
      list<CFOTurma[]>('/api/cfo/turmas/', { ...params, paginate: 0 }),
    get: (id: number) => apiClient.get<CFOTurma>(`/api/cfo/turmas/${id}/`).then(unwrap),
    create: (payload: Partial<CFOTurma>) =>
      apiClient.post<CFOTurma>('/api/cfo/turmas/', payload).then(unwrap),
    update: (id: number, payload: Partial<CFOTurma>) =>
      apiClient.patch<CFOTurma>(`/api/cfo/turmas/${id}/`, payload).then(unwrap),
    remove: (id: number) => apiClient.delete(`/api/cfo/turmas/${id}/`).then(unwrap),
  },

  disciplinas: {
    list: (params?: Params) =>
      list<Paginated<CFODisciplina>>('/api/cfo/disciplinas/', params),
    all: (params?: Params) =>
      list<CFODisciplina[]>('/api/cfo/disciplinas/', { ...params, paginate: 0 }),
    create: (payload: Partial<CFODisciplina>) =>
      apiClient.post<CFODisciplina>('/api/cfo/disciplinas/', payload).then(unwrap),
    update: (id: number, payload: Partial<CFODisciplina>) =>
      apiClient.patch<CFODisciplina>(`/api/cfo/disciplinas/${id}/`, payload).then(unwrap),
    remove: (id: number) =>
      apiClient.delete(`/api/cfo/disciplinas/${id}/`).then(unwrap),
  },

  ofertas: {
    list: (params?: Params) =>
      list<Paginated<CFOTurmaDisciplina>>('/api/cfo/ofertas/', params),
    all: (params?: Params) =>
      list<CFOTurmaDisciplina[]>('/api/cfo/ofertas/', { ...params, paginate: 0 }),
    create: (payload: Partial<CFOTurmaDisciplina>) =>
      apiClient.post<CFOTurmaDisciplina>('/api/cfo/ofertas/', payload).then(unwrap),
    update: (id: number, payload: Partial<CFOTurmaDisciplina>) =>
      apiClient.patch<CFOTurmaDisciplina>(`/api/cfo/ofertas/${id}/`, payload).then(unwrap),
    remove: (id: number) =>
      apiClient.delete(`/api/cfo/ofertas/${id}/`).then(unwrap),
    config: (
      id: number,
      payload: {
        calculation_method?: CFOTurmaDisciplina['calculation_method'];
        passing_grade?: number | string;
      },
    ) =>
      apiClient
        .post<CFOTurmaDisciplina>(`/api/cfo/ofertas/${id}/config/`, payload)
        .then(unwrap),
  },

  avaliacoes: {
    list: (params?: Params) =>
      list<Paginated<CFOAvaliacao>>('/api/cfo/avaliacoes/', params),
    all: (params?: Params) =>
      list<CFOAvaliacao[]>('/api/cfo/avaliacoes/', { ...params, paginate: 0 }),
    create: (payload: Partial<CFOAvaliacao>) =>
      apiClient.post<CFOAvaliacao>('/api/cfo/avaliacoes/', payload).then(unwrap),
    update: (id: number, payload: Partial<CFOAvaliacao>) =>
      apiClient.patch<CFOAvaliacao>(`/api/cfo/avaliacoes/${id}/`, payload).then(unwrap),
    remove: (id: number) =>
      apiClient.delete(`/api/cfo/avaliacoes/${id}/`).then(unwrap),
    publish: (id: number) =>
      apiClient.post<CFOAvaliacao>(`/api/cfo/avaliacoes/${id}/publish/`).then(unwrap),
    unpublish: (id: number) =>
      apiClient.post<CFOAvaliacao>(`/api/cfo/avaliacoes/${id}/unpublish/`).then(unwrap),
    grades: (id: number): Promise<CFOAssessmentGrades> =>
      apiClient.get(`/api/cfo/avaliacoes/${id}/notas/`).then(unwrap),
    saveGrades: (id: number, records: CFOGradeRecord[] | Array<{ enrollment: number; value: string | null }>) =>
      apiClient
        .post<{ saved: number; records: CFOGradeRecord[] }>(
          `/api/cfo/avaliacoes/${id}/notas/`,
          { records },
        )
        .then(unwrap),
  },

  equipe: {
    list: (params?: Params) =>
      list<Paginated<CFOMembership>>('/api/cfo/equipe/', params),
    all: (params?: Params) =>
      list<CFOMembership[]>('/api/cfo/equipe/', { ...params, paginate: 0 }),
    create: (payload: Partial<CFOMembership>) =>
      apiClient.post<CFOMembership>('/api/cfo/equipe/', payload).then(unwrap),
    update: (id: number, payload: Partial<CFOMembership>) =>
      apiClient.patch<CFOMembership>(`/api/cfo/equipe/${id}/`, payload).then(unwrap),
    remove: (id: number) => apiClient.delete(`/api/cfo/equipe/${id}/`).then(unwrap),
  },

  matriculas: {
    list: (params?: Params) =>
      list<Paginated<CFOEnrollment>>('/api/cfo/matriculas/', params),
    all: (params?: Params) =>
      list<CFOEnrollment[]>('/api/cfo/matriculas/', { ...params, paginate: 0 }),
    get: (id: number) =>
      apiClient.get<CFOEnrollment>(`/api/cfo/matriculas/${id}/`).then(unwrap),
    create: (payload: Partial<CFOEnrollment> | FormData) =>
      apiClient.post<CFOEnrollment>('/api/cfo/matriculas/', payload).then(unwrap),
    update: (id: number, payload: Partial<CFOEnrollment> | FormData) =>
      apiClient.patch<CFOEnrollment>(`/api/cfo/matriculas/${id}/`, payload).then(unwrap),
    remove: (id: number) =>
      apiClient.delete(`/api/cfo/matriculas/${id}/`).then(unwrap),
    approve: (id: number) =>
      apiClient.post<CFOEnrollment>(`/api/cfo/matriculas/${id}/approve/`).then(unwrap),
    reject: (id: number, reason: string) =>
      apiClient
        .post<CFOEnrollment>(`/api/cfo/matriculas/${id}/reject/`, { reason })
        .then(unwrap),
    lock: (id: number) =>
      apiClient.post<CFOEnrollment>(`/api/cfo/matriculas/${id}/lock/`).then(unwrap),
    conclude: (id: number) =>
      apiClient.post<CFOEnrollment>(`/api/cfo/matriculas/${id}/conclude/`).then(unwrap),
    mine: () => apiClient.get<CFOEnrollment[]>('/api/cfo/matriculas/me/').then(unwrap),
    publicLink: (): Promise<CFOEnrollmentLinkInfo> =>
      apiClient.get('/api/cfo/matriculas/public-link/').then(unwrap),
    downloadAttachment: (enrollmentId: number, attachmentId: number) =>
      apiClient
        .get<Blob>(
          `/api/cfo/matriculas/${enrollmentId}/attachments/${attachmentId}/download/`,
          { responseType: 'blob' },
        )
        .then(unwrap),
    boletim: (enrollmentId: number): Promise<CFOStudentBulletin> =>
      apiClient.get(`/api/cfo/matriculas/${enrollmentId}/boletim/`).then(unwrap),
  },

  publicEnrollment: {
    meta: (token: string): Promise<CFOPublicEnrollmentMeta> =>
      apiClient
        .get(`/api/cfo/public/requerimento/${token}/`, { silentAuth: true })
        .then(unwrap),
    submit: (
      token: string,
      data: Record<string, string | number | boolean | null | undefined>,
      documents?: Partial<Record<CFOEnrollmentDocumentType, File>>,
    ): Promise<CFOPublicEnrollmentResult> => {
      const form = new FormData();
      Object.entries(data).forEach(([key, value]) => {
        if (value === null || value === undefined) return;
        form.append(key, String(value));
      });
      Object.entries(documents ?? {}).forEach(([key, file]) => {
        if (file) form.append(`document_${key}`, file);
      });
      return apiClient
        .post<CFOPublicEnrollmentResult>(
          `/api/cfo/public/requerimento/${token}/`,
          form,
          { silentAuth: true },
        )
        .then(unwrap);
    },
  },

  aulas: {
    list: (params?: Params) => list<Paginated<CFOLesson>>('/api/cfo/aulas/', params),
    all: (params?: Params) =>
      list<CFOLesson[]>('/api/cfo/aulas/', { ...params, paginate: 0 }),
    create: (payload: Partial<CFOLesson>) =>
      apiClient.post<CFOLesson>('/api/cfo/aulas/', payload).then(unwrap),
    update: (id: number, payload: Partial<CFOLesson>) =>
      apiClient.patch<CFOLesson>(`/api/cfo/aulas/${id}/`, payload).then(unwrap),
    remove: (id: number) => apiClient.delete(`/api/cfo/aulas/${id}/`).then(unwrap),
    roster: (turma: number | string) =>
      apiClient.get<CFOLessonRoster>('/api/cfo/aulas/roster/', { params: { turma } }).then(unwrap),
    attendance: (id: number) =>
      apiClient.get<CFOLessonAttendance>(`/api/cfo/aulas/${id}/attendance/`).then(unwrap),
    saveAttendance: (id: number, records: CFOAttendanceRecord[]) =>
      apiClient
        .post<{ saved: number }>(`/api/cfo/aulas/${id}/attendance/`, { records })
        .then(unwrap),
  },

  materiais: {
    list: (params?: Params) =>
      list<Paginated<CFOMaterial>>('/api/cfo/materiais/', params),
    create: (payload: Partial<CFOMaterial> & { file?: File }) => {
      const form = new FormData();
      Object.entries(payload).forEach(([key, value]) => {
        if (value === null || value === undefined) return;
        if (key === 'file' && value instanceof File) form.append('file', value);
        else form.append(key, String(value));
      });
      return apiClient
        .post<CFOMaterial>('/api/cfo/materiais/', form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        .then(unwrap);
    },
    update: (id: number, payload: Partial<CFOMaterial> & { file?: File }) => {
      const form = new FormData();
      Object.entries(payload).forEach(([key, value]) => {
        if (value === null || value === undefined) return;
        if (key === 'file' && value instanceof File) form.append('file', value);
        else form.append(key, String(value));
      });
      return apiClient
        .patch<CFOMaterial>(`/api/cfo/materiais/${id}/`, form, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        .then(unwrap);
    },
    remove: (id: number) =>
      apiClient.delete(`/api/cfo/materiais/${id}/`).then(unwrap),
  },

  avisos: {
    list: (params?: Params) => list<Paginated<CFONotice>>('/api/cfo/avisos/', params),
    all: (params?: Params) =>
      list<CFONotice[]>('/api/cfo/avisos/', { ...params, paginate: 0 }),
    create: (payload: Partial<CFONotice>) =>
      apiClient.post<CFONotice>('/api/cfo/avisos/', payload).then(unwrap),
    update: (id: number, payload: Partial<CFONotice>) =>
      apiClient.patch<CFONotice>(`/api/cfo/avisos/${id}/`, payload).then(unwrap),
    remove: (id: number) => apiClient.delete(`/api/cfo/avisos/${id}/`).then(unwrap),
    markRead: (id: number) =>
      apiClient.post(`/api/cfo/avisos/${id}/read/`).then(unwrap),
    reads: (id: number) =>
      apiClient
        .get<Array<{ id: number; user: number; user_name: string; read_at: string }>>(
          `/api/cfo/avisos/${id}/reads/`,
        )
        .then(unwrap),
  },

  modelosCertificado: {
    list: (params?: Params) =>
      list<Paginated<CFOCertificateTemplate>>('/api/cfo/modelos-certificado/', params),
    all: (params?: Params) =>
      list<CFOCertificateTemplate[]>('/api/cfo/modelos-certificado/', {
        ...params,
        paginate: 0,
      }),
    create: (payload: Record<string, unknown>) =>
      apiClient
        .post<CFOCertificateTemplate>('/api/cfo/modelos-certificado/', payload)
        .then(unwrap),
    update: (id: number, payload: Record<string, unknown>) =>
      apiClient
        .patch<CFOCertificateTemplate>(`/api/cfo/modelos-certificado/${id}/`, payload)
        .then(unwrap),
    remove: (id: number) =>
      apiClient.delete(`/api/cfo/modelos-certificado/${id}/`).then(unwrap),
  },

  certificados: {
    list: (params?: Params) =>
      list<Paginated<CFOCertificate>>('/api/cfo/certificados/', params),
    issue: (payload: {
      enrollment: number;
      template?: number | null;
      director_name?: string;
      verse?: string;
      completion_date?: string;
    }) => apiClient.post<CFOCertificate>('/api/cfo/certificados/', payload).then(unwrap),
    batchIssue: (payload: {
      enrollments: number[];
      template?: number | null;
      director_name?: string;
      completion_date?: string;
    }) =>
      apiClient
        .post<{ created: CFOCertificate[]; skipped: Array<{ enrollment: number; reason: string }> }>(
          '/api/cfo/certificados/batch-issue/',
          payload,
        )
        .then(unwrap),
    cancel: (id: number) =>
      apiClient.post<CFOCertificate>(`/api/cfo/certificados/${id}/cancel/`).then(unwrap),
    remove: (id: number) =>
      apiClient.delete(`/api/cfo/certificados/${id}/`).then(unwrap),
    validate: (code: string) =>
      apiClient
        .get<Partial<CFOCertificate> & { is_valid: boolean }>(
          `/api/cfo/certificados/validar/${code}/`,
          { silentAuth: true },
        )
        .then(unwrap),
  },

  relatorios: {
    get: (params?: Params) =>
      apiClient.get('/api/cfo/relatorios/', { params }).then(unwrap),
    pdf: (params?: Params) =>
      apiClient
        .get('/api/cfo/relatorios/pdf/', { params, responseType: 'blob' })
        .then(unwrap),
    student: (enrollmentId: number): Promise<CFOStudentReport> =>
      apiClient
        .get(`/api/cfo/relatorios/alunos/${enrollmentId}/`)
        .then(unwrap),
    studentPdf: (enrollmentId: number) =>
      apiClient
        .get<Blob>(`/api/cfo/relatorios/alunos/${enrollmentId}/pdf/`, {
          responseType: 'blob',
        })
        .then(unwrap),
  },
};
