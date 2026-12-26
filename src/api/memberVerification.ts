import apiClient from './client';

export type LinkCategory = 'CPF' | 'ANTECEDENTES' | 'OUTRO';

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
  links: (): Promise<ConsultationLink[]> => apiClient.get(LINKS).then((r) => r.data),
  addLink: (data: Omit<ConsultationLink, 'id' | 'is_active'>) =>
    apiClient.post(LINKS, data).then((r) => r.data),
  updateLink: (id: number, data: Partial<ConsultationLink>) =>
    apiClient.patch(`${LINKS}${id}/`, data).then((r) => r.data),
  removeLink: (id: number) => apiClient.delete(`${LINKS}${id}/`),
};
