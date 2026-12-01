import { beforeEach, describe, expect, it, vi } from 'vitest';

const instance = vi.hoisted(() => ({
  post: vi.fn(),
  get: vi.fn(),
  defaults: {},
}));

vi.mock('axios', () => ({
  default: {
    create: vi.fn(() => instance),
  },
}));

import cardLinksApi from './cardLinks';

describe('cardLinksApi', () => {
  beforeEach(() => {
    instance.post.mockReset();
    instance.get.mockReset();
  });

  it('usa a rota pública first-party e envia o token somente no corpo', async () => {
    instance.post.mockResolvedValue({ data: { state: 'CONFIRMATION_REQUIRED' } });

    await cardLinksApi.exchange('TOKEN_SEGREDO');

    expect(instance.post).toHaveBeenCalledWith('/exchange', {
      token: 'TOKEN_SEGREDO',
    });
  });

  it('confirma, reabre e encerra a sessão pelos endpoints públicos', async () => {
    instance.post.mockResolvedValueOnce({ data: { cards: [] } });
    await cardLinksApi.confirm('1985-04-12');
    expect(instance.post).toHaveBeenCalledWith('/confirm', {
      birth_date: '1985-04-12',
    });

    instance.get.mockResolvedValue({ data: { cards: [] } });
    await cardLinksApi.session();
    expect(instance.get).toHaveBeenCalledWith('/session');

    instance.post.mockResolvedValueOnce({ data: { ok: true } });
    await cardLinksApi.close();
    expect(instance.post).toHaveBeenCalledWith('/close');
  });
});
