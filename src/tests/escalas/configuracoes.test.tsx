import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { hasMinimumTouchTarget } from '../../test/schedulingA11y';

const apiMocks = vi.hoisted(() => ({
  getSettings: vi.fn(),
  updateSettings: vi.fn(),
}));

const routerState = vi.hoisted(() => ({
  query: {} as Record<string, string>,
  replace: vi.fn(),
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas/configuracoes',
    query: routerState.query,
    push: vi.fn(),
    replace: routerState.replace,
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
vi.mock('../../components/scheduling/ScopeManager', () => ({
  default: () => <div data-testid="scope-manager-stub">Escopos</div>,
}));
vi.mock('../../api/scheduling', () => ({
  schedulingApi: apiMocks,
  toSchedulingApiError: (error: { status?: number; detail?: string } | null) => ({
    code: error?.status === 403
      ? 'scheduling.scope_denied'
      : 'scheduling.request_failed',
    detail: error?.detail ?? 'Não foi possível concluir a operação.',
    status: error?.status ?? null,
  }),
}));

import ConfiguracoesEscalasPage from '../../pages/escalas/configuracoes';

const SETTINGS_FIXTURE = {
  pdf_columns: [
    { key: 'date', label: 'Data', visible: true, order: 0 },
    { key: 'time', label: 'Horário', visible: true, order: 1 },
    { key: 'activity', label: 'Atividade', visible: false, order: 2 },
  ],
  verse: 'O Senhor é meu pastor (fictício).',
  verse_reference: 'Sl 23:1',
  verse_translation: 'Tradução Fictícia',
  footer_message: 'Mensagem fictícia.',
  contact_text: 'Secretaria: (83) 0000-0000',
  confirmation_required_default: true,
  updated_at: '2026-12-20T12:00:00Z',
};

describe('página Configurações de escalas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routerState.query = {};
    apiMocks.getSettings.mockResolvedValue(SETTINGS_FIXTURE);
    apiMocks.updateSettings.mockImplementation(
      (payload: Record<string, unknown>) => Promise.resolve({
        ...SETTINGS_FIXTURE,
        ...payload,
      }),
    );
  });

  it('mostra o cabeçalho e carrega o formulário da igreja', async () => {
    renderWithProviders(<ConfiguracoesEscalasPage />);

    expect(
      screen.getByRole('heading', { name: /Configurações/i }),
    ).toBeTruthy();
    expect(
      (await screen.findByLabelText(/Versículo/i) as HTMLInputElement).value,
    ).toBe('O Senhor é meu pastor (fictício).');
    expect(
      (screen.getByLabelText(/Contato institucional/i) as HTMLInputElement)
        .value,
    ).toBe('Secretaria: (83) 0000-0000');
    expect(screen.getByLabelText(/Referência/i)).toBeTruthy();
    expect(screen.getByLabelText(/Tradução/i)).toBeTruthy();
    expect(screen.getByLabelText(/Mensagem do rodapé/i)).toBeTruthy();
    expect(
      screen.getByLabelText(/Confirmação obrigatória por padrão/i),
    ).toBeTruthy();
    expect(screen.getByText('Data')).toBeTruthy();
    expect(screen.getByText('Atividade')).toBeTruthy();
    expect(screen.queryByTestId('scope-manager-stub')).toBeNull();
    const save = screen.getByRole('button', { name: /Salvar configurações/i });
    expect(hasMinimumTouchTarget(save)).toBe(true);

    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual([
      'Igreja',
      'Lideranças e escopos',
    ]);
    fireEvent.click(screen.getByRole('tab', {
      name: 'Lideranças e escopos',
    }));
    expect(await screen.findByTestId('scope-manager-stub')).toBeTruthy();
    expect(screen.queryByLabelText(/Versículo/i)).toBeNull();
  });

  it('salva textos e colunas do PDF com a ordem e visibilidade atuais', async () => {
    renderWithProviders(<ConfiguracoesEscalasPage />);
    await screen.findByLabelText(/Versículo/i);

    fireEvent.change(screen.getByLabelText(/Versículo/i), {
      target: { value: 'Texto revisado fictício.' },
    });
    fireEvent.change(screen.getByLabelText(/Contato institucional/i), {
      target: { value: 'Secretaria: (83) 0000-1111' },
    });
    fireEvent.click(screen.getByLabelText(/Mostrar Situação/i));
    fireEvent.click(
      screen.getByRole('button', { name: /Mover Data para baixo/i }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /Salvar configurações/i }),
    );

    await waitFor(() => {
      expect(apiMocks.updateSettings).toHaveBeenCalledTimes(1);
    });
    const payload = apiMocks.updateSettings.mock.calls[0][0];
    expect(payload.verse).toBe('Texto revisado fictício.');
    expect(payload.contact_text).toBe('Secretaria: (83) 0000-1111');
    expect(payload.verse_reference).toBe('Sl 23:1');
    expect(payload.verse_translation).toBe('Tradução Fictícia');
    expect(payload.footer_message).toBe('Mensagem fictícia.');
    expect(payload.confirmation_required_default).toBe(true);
    expect(payload.pdf_columns).toEqual([
      { key: 'time', label: 'Horário', visible: true, order: 0 },
      { key: 'date', label: 'Data', visible: true, order: 1 },
      { key: 'activity', label: 'Atividade', visible: false, order: 2 },
      { key: 'departments', label: 'Departamentos e funções', visible: false, order: 3 },
      { key: 'service_roles', label: 'Funções de culto', visible: false, order: 4 },
      { key: 'status', label: 'Situação', visible: true, order: 5 },
    ]);
    expect(await screen.findByText('Configurações salvas.')).toBeTruthy();
  });

  it('mostra mensagem calma quando o usuário não gerencia a igreja', async () => {
    apiMocks.getSettings.mockRejectedValue({ status: 403 });

    renderWithProviders(<ConfiguracoesEscalasPage />);

    expect(
      await screen.findByText(/ficam com a gestão da igreja/i),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Salvar configurações/i }),
    ).toBeNull();
    expect(screen.queryByTestId('scope-manager-stub')).toBeNull();
    expect(screen.queryByRole('tab')).toBeNull();
  });

  it('mostra erro calmo ao falhar o salvamento e mantém o formulário', async () => {
    apiMocks.updateSettings.mockRejectedValue({
      status: 400,
      detail: 'Coluna do PDF inválida.',
    });

    renderWithProviders(<ConfiguracoesEscalasPage />);
    await screen.findByLabelText(/Versículo/i);
    fireEvent.click(
      screen.getByRole('button', { name: /Salvar configurações/i }),
    );

    expect(await screen.findByText('Coluna do PDF inválida.')).toBeTruthy();
    expect(screen.getByLabelText(/Versículo/i)).toBeTruthy();
  });

  it('persiste a aba na URL ao alternar e abre direto pela URL ao recarregar', async () => {
    const first = renderWithProviders(<ConfiguracoesEscalasPage />);
    await screen.findByLabelText(/Versículo/i);

    fireEvent.click(screen.getByRole('tab', {
      name: 'Lideranças e escopos',
    }));
    expect(routerState.replace).toHaveBeenCalledWith(
      {
        pathname: '/escalas/configuracoes',
        query: { aba: 'escopos' },
      },
      undefined,
      { shallow: true },
    );
    first.unmount();

    routerState.query = { aba: 'escopos' };
    renderWithProviders(<ConfiguracoesEscalasPage />);

    expect(await screen.findByTestId('scope-manager-stub')).toBeTruthy();
    expect(
      (screen.getByRole('tab', { name: 'Lideranças e escopos' })
        .getAttribute('aria-selected')),
    ).toBe('true');
    expect(screen.queryByLabelText(/Versículo/i)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Igreja' }));
    expect(routerState.replace).toHaveBeenLastCalledWith(
      {
        pathname: '/escalas/configuracoes',
        query: {},
      },
      undefined,
      { shallow: true },
    );
  });

  it('aceita o endereço antigo ?tab=scopes sem quebrar', async () => {
    routerState.query = { tab: 'scopes' };
    renderWithProviders(<ConfiguracoesEscalasPage />);

    expect(await screen.findByTestId('scope-manager-stub')).toBeTruthy();
  });
});
