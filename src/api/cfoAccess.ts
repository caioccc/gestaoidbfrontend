import apiClient from './client';

export type InviteResult = 'sent' | 'no_email' | 'inactive' | 'email_failed';

export interface CFOHomeData {
  professor: {
    pending_calls: { id: number; title: string; date: string; turma_name: string }[];
    pending_grades: {
      id: number; title: string; turma_name: string; disciplina: string;
      missing: number; unpublished: boolean;
    }[];
  };
  student: {
    id: number; turma_name: string; attendance_rate: number | null; lessons_recorded: number;
    grades: { disciplina: string; average: number | string | null; status: string }[];
  }[];
}

export const cfoAccessApi = {
  home: (): Promise<CFOHomeData> => apiClient.get('/api/cfo/home/').then((r) => r.data),
  invite: (id: number): Promise<{ invite: InviteResult }> =>
    apiClient.post(`/api/cfo/matriculas/${id}/invite/`).then((r) => r.data),
  setPassword: (uid: string, token: string, password: string): Promise<{ email: string }> =>
    apiClient.post('/api/cfo/public/definir-senha/', { uid, token, password }).then((r) => r.data),
};
