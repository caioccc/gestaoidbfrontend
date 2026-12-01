import axios from 'axios';
import type {
  PublicCardLinkExchange,
  PublicCardPayload,
} from '../types';

/**
 * Cliente público da carteirinha. Nunca usa o interceptor autenticado nem
 * redireciona para /login: o cookie HttpOnly é a credencial.
 */
const cardLinksClient = axios.create({
  baseURL: '/api/public/card',
  withCredentials: true,
  timeout: 20000,
  headers: { Accept: 'application/json' },
});

export const cardLinksApi = {
  exchange: (token: string): Promise<PublicCardLinkExchange> =>
    cardLinksClient.post('/exchange', { token }).then((r) => r.data),

  confirm: (birthDate: string): Promise<PublicCardPayload> =>
    cardLinksClient
      .post('/confirm', { birth_date: birthDate })
      .then((r) => r.data),

  session: (): Promise<PublicCardPayload> =>
    cardLinksClient.get('/session').then((r) => r.data),

  close: (): Promise<{ ok: boolean }> =>
    cardLinksClient.post('/close').then((r) => r.data),
};

export default cardLinksApi;
