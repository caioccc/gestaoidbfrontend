import apiClient from './client';

export type VerificationStatus = 'PENDENTE' | 'EM_ANALISE' | 'VERIFICADO' | 'RESSALVA';
export type LinkCategory = 'CPF' | 'ANTECEDENTES' | 'OUTRO';

export interface Verification {
  status: VerificationStatus;
  basic_data_checked: boolean;
  cpf_checked: boolean;
  records_checked: boolean;
  records_checked_on: string | null;
  notes: string;
  updated_at?: string | null;
}

export interface VerificationResponse extends Verification {
  history: {
    id: number;
    actor_name: string;
    actor_role: string;
    action: 'VIEW' | 'SAVE';
    summary: string;
    created_at: string;
  }[];
}

export interface ConsultationLink {
  id: number;
  category: LinkCategory;
  title: string;
  description: string;
  url: string;
  is_active: boolean;
}

const LINKS = '/api/accounts/consultation-links/';

export const memberVerificationApi = {
  get: (memberId: number): Promise<VerificationResponse> =>
    apiClient.get(`/api/accounts/members/${memberId}/verification/`).then((r) => r.data),
  save: (memberId: number, data: Verification): Promise<VerificationResponse> =>
    apiClient.put(`/api/accounts/members/${memberId}/verification/`, data).then((r) => r.data),
  links: (): Promise<ConsultationLink[]> => apiClient.get(LINKS).then((r) => r.data),
  addLink: (data: Omit<ConsultationLink, 'id' | 'is_active'>) =>
    apiClient.post(LINKS, data).then((r) => r.data),
  updateLink: (id: number, data: Partial<ConsultationLink>) =>
    apiClient.patch(`${LINKS}${id}/`, data).then((r) => r.data),
  removeLink: (id: number) => apiClient.delete(`${LINKS}${id}/`),
};
