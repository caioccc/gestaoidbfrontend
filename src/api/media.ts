import apiClient from './client';
import type { MediaAsset, MediaListResponse } from '../types';

export interface MediaListParams {
  search?: string;
  kind?: string;
  source?: string;
  ordering?: string;
  page?: number;
  page_size?: number;
}

export const mediaApi = {
  list: (params?: MediaListParams): Promise<MediaListResponse> =>
    apiClient
      .get('/api/media/assets/', { params: { ...params, paginate: '1' } })
      .then((r) => r.data),

  allResponse: (params?: MediaListParams): Promise<MediaListResponse> =>
    apiClient
      .get('/api/media/assets/', { params })
      .then((r) => r.data),

  all: (params?: MediaListParams): Promise<MediaAsset[]> =>
    apiClient
      .get('/api/media/assets/', { params })
      .then((r) => (Array.isArray(r.data) ? r.data : r.data.results ?? [])),

  upload: (file: File): Promise<MediaAsset> => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient
      .post('/api/media/assets/', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      .then((r) => r.data);
  },

  remove: (id: string): Promise<void> =>
    apiClient.delete(`/api/media/assets/${id}/`).then(() => undefined),
};
