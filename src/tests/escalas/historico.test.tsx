import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';

const apiMocks = vi.hoisted(() => ({
  listLegacy: vi.fn(),
}));

const routerState = vi.hoisted(() => ({
  query: {} as Record<string, string>,
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas/historico',
    query: routerState.query,
    push: vi.fn(),
  }),
}));
vi.mock('next/link', async () => {
  const ReactModule = await import('react');
  return {
    default: ({
      href,
      children,
      ...props
    }: {
      href: string;
      children: React.ReactNode;
    }) =>
      ReactModule.createElement('a', { href, ...props }, children),
  };
});
vi.mock('../../components/AuthGuard', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('../../components/Layout', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    listLegacy: apiMocks.listLegacy,
  },
  schedulingListItems: (data: unknown) => (
    Array.isArray(data) ? data : (data as { results: unknown[] }).results
  ),
  toSchedulingApiError: (error: { status?: number; detail?: string } | null) => ({
    code: error?.status === 403
      ? 'scheduling.scope_denied'
      : 'scheduling.request_failed',
    detail: error?.detail ?? 'Não foi possível concluir a operação.',
    status: error?.status ?? null,
  }),
}));

import HistoricoEscalasPage from '../../pages/escalas/historico';

const LEGACY_FIXTURE = {
  id: 7,
  date: '2026-11-01',
  time: '18:30',
  theme: 'Culto Legado Fictício',
  is_published: true,
  created_by_name: 'Criador Fictício',
  imported_at: '2026-12-01T12:00:00Z',
  assignments: [
    {
      id: 1,
      ministry_name: 'Mídia',
      role_name: 'Fotografia',
      user_name: 'Pessoa Legada Fictícia',
      status: 'CONFIRMED',
      notes: 'Observação legada fictícia.',
    },
  ],
};

describe('página Histórico', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routerState.query = {};
    apiMocks.listLegacy.mockResolvedValue([LEGACY_FIXTURE]);
  });

  it('mostra escalas legadas somente leitura com aviso de que não geram pendências', async () => {
    renderWithProviders(<HistoricoEscalasPage />);

    expect(
      screen.getByRole('heading', { name: /Histórico/i }),
    ).toBeTruthy();
    expect(await screen.findByText('Culto Legado Fictício')).toBeTruthy();
    expect(
      screen.getByText(/não geram pendências nem confirmações/i),
    ).toBeTruthy();
    expect(screen.getByText(/Pessoa Legada Fictícia/)).toBeTruthy();
    expect(screen.getByText(/Fotografia/)).toBeTruthy();
    expect(screen.getByText(/Publicada/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /editar/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /excluir/i })).toBeNull();
    expect(screen.queryByRole('button', { name: /publicar/i })).toBeNull();
  });

  it('filtra por mês e mostra estado vazio calmo', async () => {
    apiMocks.listLegacy.mockResolvedValueOnce([]);
    renderWithProviders(<HistoricoEscalasPage />);

    expect(
      await screen.findByText(/Nenhuma escala antiga encontrada/i),
    ).toBeTruthy();

    fireEvent.change(screen.getByLabelText(/Mês/i), {
      target: { value: '2026-11' },
    });

    await waitFor(() => {
      expect(apiMocks.listLegacy).toHaveBeenCalledWith({ month: '2026-11' });
    });
    expect(await screen.findByText('Culto Legado Fictício')).toBeTruthy();
  });

  it('mostra mensagem calma quando o usuário não pode ver o histórico', async () => {
    apiMocks.listLegacy.mockRejectedValue({ status: 403 });

    renderWithProviders(<HistoricoEscalasPage />);

    expect(
      await screen.findByText(/O histórico fica com quem gerencia as escalas/i),
    ).toBeTruthy();
  });

  it('mostra erro calmo e permite tentar novamente', async () => {
    apiMocks.listLegacy
      .mockRejectedValueOnce({ status: 500 })
      .mockResolvedValueOnce([LEGACY_FIXTURE]);

    renderWithProviders(<HistoricoEscalasPage />);

    expect(
      await screen.findByText(/Não foi possível carregar o histórico/i),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Tentar novamente/i }));
    expect(await screen.findByText('Culto Legado Fictício')).toBeTruthy();
  });

  it('não mostra Igreja/Departamento ao membro que entra pelas próprias escalas', async () => {
    routerState.query = { entry: 'member' };
    renderWithProviders(<HistoricoEscalasPage />);

    const navigation = screen.getAllByRole('navigation', {
      name: /Navegação de escalas/i,
    })[0];
    const labels = within(navigation)
      .getAllByRole('link')
      .map((link) => link.textContent);
    expect(labels).not.toContain('Igreja');
    expect(labels).not.toContain('Departamento');
    expect(
      within(navigation)
        .getByRole('link', { name: /Histórico/i })
        .getAttribute('href'),
    ).toBe('/escalas/historico?entry=member');
  });
});
