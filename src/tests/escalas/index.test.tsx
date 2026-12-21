import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import {
  schedulingActivityDetailFixture,
  schedulingActivityFixture,
  schedulingExportPreviewFixture,
  schedulingNoScaleActivityFixture,
  schedulingPendingActivityFixture,
} from '../../test/schedulingFixtures';

const routerMock = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  query: { month: '2026-12' },
}));

const apiMocks = vi.hoisted(() => ({
  overview: vi.fn(),
  createActivity: vi.fn(),
  exportPreview: vi.fn(),
  exportPdf: vi.fn(),
  exportText: vi.fn(),
  listDepartments: vi.fn(),
  getDepartment: vi.fn(),
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas',
    query: routerMock.query,
    push: routerMock.push,
    replace: routerMock.replace,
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
    overview: apiMocks.overview,
    createActivity: apiMocks.createActivity,
    exportPreview: apiMocks.exportPreview,
    exportPdf: apiMocks.exportPdf,
    exportText: apiMocks.exportText,
    listDepartments: apiMocks.listDepartments,
    getDepartment: apiMocks.getDepartment,
  },
  schedulingListItems: (data: unknown) => (
    Array.isArray(data) ? data : (data as { results: unknown[] }).results
  ),
  toSchedulingApiError: (error: { status?: number } | null) => ({
    code: 'scheduling.request_failed',
    detail: 'Não foi possível concluir a operação.',
    status: error?.status ?? null,
  }),
}));

import EscalasPage from '../../pages/escalas/index';

const OVERVIEW = {
  month: '2026-12',
  scope: { type: 'church' as const, department: null },
  version: 2,
  updated_at: '2026-12-10T21:00:00Z',
  summary: { activities: 3, attention: 1, ready: 1 },
  activities: [
    schedulingActivityFixture,
    schedulingPendingActivityFixture,
    schedulingNoScaleActivityFixture,
  ],
};

describe('página Escalas (igreja)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.overview.mockResolvedValue(OVERVIEW);
    apiMocks.exportPreview.mockResolvedValue(schedulingExportPreviewFixture);
    apiMocks.listDepartments.mockResolvedValue([]);
    apiMocks.createActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      duplicate_warning: {
        code: 'scheduling.activity_duplicate',
        detail:
          'Já existe uma atividade com este título, data e horário. '
          + 'Confira se não é a mesma programação.',
      },
    });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn().mockReturnValue('blob:ficticio'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    });
  });

  it('carrega o mês, a faixa de atenção e a lista por exceção', async () => {
    renderWithProviders(<EscalasPage />);

    expect(
      screen.getByRole('heading', { name: /Escalas da igreja/i }),
    ).toBeTruthy();
    expect(screen.getByLabelText('Mês')).toBeTruthy();
    expect(
      await screen.findByText('1 atividade precisa de atenção'),
    ).toBeTruthy();
    expect(await screen.findByText('Culto da Noite Fictício')).toBeTruthy();
    expect(screen.getByText('Tudo pronto')).toBeTruthy();
    expect(screen.getAllByText('Aguardando confirmação').length)
      .toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByRole('link', { name: /ver escala/i })[0]
        .getAttribute('href'),
    ).toBe('/escalas/atividade/102');
    expect(
      screen.getByRole('button', { name: /nova atividade/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /exportar/i }),
    ).toBeTruthy();
    expect(apiMocks.overview).toHaveBeenCalledWith({ month: '2026-12' });
  });

  it('ordena pendências primeiro e filtra só o que precisa de atenção', async () => {
    renderWithProviders(<EscalasPage />);

    await screen.findByText('Culto da Manhã Fictício');
    const cards = screen.getAllByRole('article');
    expect(cards.map((card) => card.getAttribute('aria-label'))).toEqual([
      'Culto da Manhã Fictício',
      'Culto da Noite Fictício',
      'Aviso Geral Fictício',
    ]);

    fireEvent.click(screen.getByText('Precisam de atenção'));
    expect(screen.queryByText('Culto da Noite Fictício')).toBeNull();
    expect(screen.getByText('Culto da Manhã Fictício')).toBeTruthy();
  });

  it('mostra carregamento enquanto busca o mês', () => {
    apiMocks.overview.mockReturnValue(new Promise(() => undefined));

    renderWithProviders(<EscalasPage />);

    expect(screen.getAllByText('Carregando...').length)
      .toBeGreaterThanOrEqual(1);
  });

  it('mostra erro calmo e permite tentar novamente', async () => {
    apiMocks.overview
      .mockRejectedValueOnce(new Error('falhou'))
      .mockResolvedValueOnce(OVERVIEW);

    renderWithProviders(<EscalasPage />);

    expect(
      await screen.findByText('Não foi possível carregar a escala do mês.'),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /tentar novamente/i }),
    );

    expect(await screen.findByText('Culto da Noite Fictício')).toBeTruthy();
  });

  it('mostra um mês vazio sem quebrar a página', async () => {
    apiMocks.overview.mockResolvedValue({
      ...OVERVIEW,
      summary: { activities: 0, attention: 0, ready: 0 },
      activities: [],
      updated_at: null,
    });

    renderWithProviders(<EscalasPage />);

    expect(
      await screen.findByText('Nenhuma atividade neste mês'),
    ).toBeTruthy();
  });

  it('alterna entre lista e calendário', async () => {
    renderWithProviders(<EscalasPage />);

    await screen.findByText('Culto da Noite Fictício');
    fireEvent.click(screen.getByText('Calendário'));

    expect(await screen.findByTestId('month-calendar-grid')).toBeTruthy();
    fireEvent.click(screen.getByText('Lista'));

    expect(await screen.findByText('Tudo pronto')).toBeTruthy();
  });

  it('avisa sobre possível duplicidade ao criar atividade avulsa', async () => {
    renderWithProviders(<EscalasPage />);

    await screen.findByText('Culto da Noite Fictício');
    fireEvent.click(
      screen.getByRole('button', { name: /nova atividade/i }),
    );
    fireEvent.change(await screen.findByLabelText(/Título/), {
      target: { value: 'Atividade Duplicada Fictícia' },
    });
    fireEvent.click(
      await screen.findByRole('button', { name: /salvar atividade/i }),
    );

    expect(
      await screen.findByText('Atividade criada com um aviso'),
    ).toBeTruthy();
    expect(
      screen.getByText(/Já existe uma atividade com este título/),
    ).toBeTruthy();
    expect(apiMocks.createActivity).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'Atividade Duplicada Fictícia' }),
    );
  });

  it('abre a folha de exportação com a prévia do mês', async () => {
    renderWithProviders(<EscalasPage />);

    await screen.findByText('Culto da Noite Fictício');
    fireEvent.click(screen.getByRole('button', { name: /exportar/i }));

    expect(await screen.findByText('Exportar escala')).toBeTruthy();
    expect(await screen.findByText('Versão 2')).toBeTruthy();
    expect(apiMocks.exportPreview).toHaveBeenCalledWith(
      expect.objectContaining({ month: '2026-12' }),
    );
  });

  it('exporta no escopo do departamento quando a visão é de liderança', async () => {
    apiMocks.overview.mockResolvedValue({
      ...OVERVIEW,
      scope: {
        type: 'department' as const,
        department: 1,
        department_name: 'Mídia Fictícia',
      },
      activities: [schedulingPendingActivityFixture],
    });
    renderWithProviders(<EscalasPage />);

    expect(
      await screen.findByRole('heading', {
        name: /Departamento · Mídia Fictícia/i,
      }),
    ).toBeTruthy();
    await screen.findAllByText('Culto da Manhã Fictício');
    fireEvent.click(screen.getByRole('button', { name: /exportar/i }));

    expect(await screen.findByText('Exportar escala')).toBeTruthy();
    expect(apiMocks.exportPreview).toHaveBeenCalledWith(
      expect.objectContaining({
        month: '2026-12',
        scope: 'department:1',
        department: 1,
      }),
    );
    // A criação avulsa ainda não envia departamentos na US1; para a
    // liderança de escopo, o botão só entra quando o fluxo da US2 existir.
    expect(
      screen.queryByRole('button', { name: /nova atividade/i }),
    ).toBeNull();
  });

  it('encaminha quem só tem acesso às próprias escalas para Minhas escalas', async () => {
    apiMocks.overview.mockRejectedValue({ status: 403 });
    renderWithProviders(<EscalasPage />);

    await waitFor(() => {
      expect(routerMock.replace).toHaveBeenCalledWith(
        '/escalas/minhas?entry=member',
      );
    });
    expect(screen.queryByRole('button', { name: /exportar/i })).toBeNull();
    expect(
      screen.queryByRole('button', { name: /nova atividade/i }),
    ).toBeNull();
    expect(screen.queryByLabelText('Mês')).toBeNull();
  });

  it('busca o mês escolhido no seletor', async () => {
    renderWithProviders(<EscalasPage />);

    await screen.findByText('Culto da Noite Fictício');
    fireEvent.change(screen.getByLabelText('Mês'), {
      target: { value: '01' },
    });

    await waitFor(() => {
      expect(apiMocks.overview).toHaveBeenCalledWith({ month: '2026-01' });
    });
  });

  it('permite incluir funções de culto ao criar uma atividade avulsa', async () => {
    renderWithProviders(<EscalasPage />);

    await screen.findByText('Culto da Noite Fictício');
    fireEvent.click(
      screen.getByRole('button', { name: /nova atividade/i }),
    );
    fireEvent.change(await screen.findByLabelText(/Título/), {
      target: { value: 'Culto com Funções Fictícias' },
    });
    fireEvent.click(
      screen.getByRole('switch', { name: /funções de culto/i }),
    );
    const dialog = await screen.findByRole('dialog');
    fireEvent.change(
      await within(dialog).findByLabelText('Nome da função'),
      { target: { value: 'Dirigente do culto' } },
    );
    fireEvent.click(within(dialog).getByLabelText('Exercida por'));
    fireEvent.click(await screen.findByText('Nome manual'));
    fireEvent.change(within(dialog).getByLabelText('Informar nome'), {
      target: { value: 'Pessoa Fictícia' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /salvar atividade/i }),
    );

    await waitFor(() => expect(apiMocks.createActivity).toHaveBeenCalled());
    expect(apiMocks.createActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Culto com Funções Fictícias',
        service_roles: [
          expect.objectContaining({
            name: 'Dirigente do culto',
            manual_name: 'Pessoa Fictícia',
          }),
        ],
      }),
    );
  });
});
