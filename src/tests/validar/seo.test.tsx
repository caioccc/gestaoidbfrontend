import React from 'react';
import { createRequire } from 'node:module';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { publicQrValidationFixture } from '../fixtures/publicQrValidation';

const router = vi.hoisted(() => ({
  isReady: true,
  query: { code: 'ABCD1234' } as Record<string, string>,
  push: vi.fn(),
}));
vi.mock('next/router', () => ({ useRouter: () => router }));

// O mock deixa o React 19 hoistear <title>/<meta> para document.head.
vi.mock('next/head', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const validate = vi.hoisted(() => vi.fn());
vi.mock('../../api/accounts', () => ({
  publicQrApi: { validate },
}));
vi.mock('../../components/QrScannerModal', () => ({ default: () => null }));

import QrValidationResultPage from '../../pages/validar/[code]';
import QrValidationIndexPage from '../../pages/validar';
import robotsHandler from '../../pages/api/seo/robots';
import sitemapHandler from '../../pages/api/seo/sitemap';

function mockResponse() {
  const res = {
    setHeader: vi.fn(),
    status: vi.fn(),
    send: vi.fn(),
  };
  res.status.mockReturnValue(res);
  return res;
}

describe('blindagem de indexação', () => {
  beforeEach(() => {
    localStorage.clear();
    validate.mockReset();
    validate.mockResolvedValue(publicQrValidationFixture);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('marca a página de resultado como noindex', async () => {
    renderWithProviders(<QrValidationResultPage />);
    await screen.findByText('Maria S.');

    await waitFor(() => {
      expect(
        document.head.querySelector('meta[name="robots"]'),
      ).toHaveAttribute('content', 'noindex,nofollow,noarchive,nosnippet');
    });
  });

  it('marca a landing de validação como noindex', async () => {
    renderWithProviders(<QrValidationIndexPage />);

    await waitFor(() => {
      expect(
        document.head.querySelector('meta[name="robots"]'),
      ).toHaveAttribute('content', 'noindex,nofollow,noarchive,nosnippet');
    });
  });

  it('configura os headers de proteção no next.config.js ativo', async () => {
    const require = createRequire(import.meta.url);
    const nextConfig = require('../../../next.config.js');
    const rules = await nextConfig.headers();
    const bySource = Object.fromEntries(
      rules.map((rule: { source: string; headers: { key: string; value: string }[] }) => [
        rule.source,
        rule.headers,
      ]),
    );

    for (const source of ['/validar', '/validar/:path*']) {
      expect(bySource[source]).toContainEqual({
        key: 'X-Robots-Tag',
        value: 'noindex, nofollow, noarchive, nosnippet',
      });
      expect(bySource[source]).toContainEqual({
        key: 'Referrer-Policy',
        value: 'no-referrer',
      });
    }
    for (const source of ['/validar', '/validar/:path*']) {
      expect(bySource[source]).toContainEqual({
        key: 'Cache-Control',
        value: 'no-store',
      });
    }
  });

  it('bloqueia /validar, /cartao e /perfil no robots.txt', () => {
    const res = mockResponse();

    robotsHandler({ method: 'GET' } as never, res as never);

    const body = res.send.mock.calls[0][0] as string;
    expect(body).toContain('Disallow: /validar');
    expect(body).toContain('Disallow: /validar/');
    expect(body).toContain('Disallow: /cartao/');
    expect(body).toContain('Disallow: /perfil/');
  });

  it('rejeita métodos diferentes de GET no robots.txt', () => {
    const res = mockResponse();

    robotsHandler({ method: 'POST' } as never, res as never);

    expect(res.status).toHaveBeenCalledWith(405);
    expect(res.send).toHaveBeenCalledWith('Method Not Allowed');
  });

  it('não lista as rotas públicas de identidade no sitemap', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => [] }),
    );
    const res = mockResponse();

    await sitemapHandler({ method: 'GET' } as never, res as never);

    const body = res.send.mock.calls[0][0] as string;
    expect(body).not.toContain('/validar');
    expect(body).not.toContain('/cartao');
    expect(body).not.toContain('/perfil');
    expect(body).not.toContain('/visitante');
  });

  it('inclui as igrejas públicas habilitadas no sitemap', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => [
          { slug: 'idbcen', updated_at: '2026-01-02T00:00:00Z' },
        ],
      }),
    );
    const res = mockResponse();

    await sitemapHandler({ method: 'GET' } as never, res as never);

    const body = res.send.mock.calls[0][0] as string;
    expect(body).toContain('https://idbcen.com.br/p/idbcen');
    expect(body).toContain('<lastmod>2026-01-02</lastmod>');
    expect(body).not.toContain('/p/links/visitante');
  });
});
