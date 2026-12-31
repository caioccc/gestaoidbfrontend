import apiClient from './client';

const url = (churchId: number) => `/api/accounts/churches/${churchId}/features/`;

export const featuresApi = {
  get: (churchId: number): Promise<string[]> =>
    apiClient.get(url(churchId)).then((r) => r.data.disabled_features),
  save: (churchId: number, disabled: string[]): Promise<string[]> =>
    apiClient.put(url(churchId), { disabled_features: disabled }).then((r) => r.data.disabled_features),
};
