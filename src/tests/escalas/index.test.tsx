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
  confirmOnBehalf: vi.fn(),
  undoConfirmOnBehalf: vi.fn(),
  acknowledgePending: vi.fn(),
  undoPendingAcknowledgment: vi.fn(),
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
    confirmOnBehalf: apiMocks.confirmOnBehalf,
    undoConfirmOnBehalf: apiMocks.undoConfirmOnBehalf,
    acknowledgePending: apiMocks.acknowledgePending,
    undoPendingAcknowledgment: apiMocks.undoPendingAcknowledgment,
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
      screen.getByRole('heading', { name: /Agenda da igreja/i }),
    ).toBeTruthy();
    expect(screen.getByLabelText('Mês')).toBeTruthy();
    expect(
      await screen.findByText('1 atividade precisa de atenção'),
    ).toBeTruthy();
    expect(await screen.findByText('Culto da Noite Fictício')).toBeTruthy();
    expect(screen.getByText('Escala completa')).toBeTruthy();
    expect(screen.getAllByText('Falta 1 confirmação').length)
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
    const { container } = renderWithProviders(<EscalasPage />);

    await screen.findByText('Culto da Manhã Fictício');
    const cards = screen.getAllByRole('article');
    expect(cards.map((card) => card.getAttribute('aria-label'))).toEqual([
      'Culto da Manhã Fictício',
    ]);
    const compactLinks = Array.from(
      container.querySelectorAll('.sched-compact-list a'),
    ).map((link) => link.getAttribute('aria-label'));
    expect(compactLinks).toEqual([
      'Ver atividade: Aviso Geral Fictício',
      'Ver escala: Culto da Noite Fictício',
    ]);

    fireEvent.click(screen.getByText('Precisam de atenção'));
    expect(screen.queryByText('Culto da Noite Fictício')).toBeNull();
    expect(screen.getByText('Culto da Manhã Fictício')).toBeTruthy();
    expect(screen.getAllByRole('article')).toHaveLength(1);
  });

  it('deixa só a primeira pendência aberta e recolhe as demais', async () => {
    apiMocks.overview.mockResolvedValue({
      ...OVERVIEW,
      summary: { activities: 3, attention: 2, ready: 0 },
      activities: [
        schedulingPendingActivityFixture,
        {
          ...schedulingPendingActivityFixture,
          id: 104,
          date: '2026-12-21',
          title: 'Culto da Tarde Fictício',
        },
        schedulingActivityFixture,
      ],
    });
    renderWithProviders(<EscalasPage />);

    await screen.findByText('Culto da Tarde Fictício');
    const cards = screen.getAllByRole('article');
    expect(cards.map((card) => card.getAttribute('aria-label'))).toEqual([
      'Culto da Manhã Fictício',
      'Culto da Tarde Fictício',
    ]);
    const [first, second] = cards;
    expect(
      within(first).getByRole('button', { name: /ocultar detalhes/i })
        .getAttribute('aria-expanded'),
    ).toBe('true');
    expect(within(first).getByText('Departamentos')).toBeTruthy();

    const secondToggle = within(second).getByRole('button', {
      name: /ver detalhes/i,
    });
    expect(secondToggle.getAttribute('aria-expanded')).toBe('false');
    expect(within(second).queryByText('Departamentos')).toBeNull();

    fireEvent.click(secondToggle);
    expect(
      within(second).getByRole('button', { name: /ocultar detalhes/i })
        .getAttribute('aria-expanded'),
    ).toBe('true');
    expect(within(second).getByText('Departamentos')).toBeTruthy();
  });

  it('mostra o filtro sempre e explica quando nada precisa de atenção', async () => {
    apiMocks.overview.mockResolvedValue({
      ...OVERVIEW,
      summary: { activities: 2, attention: 0, ready: 1 },
      activities: [
        schedulingActivityFixture,
        schedulingNoScaleActivityFixture,
      ],
    });
    renderWithProviders(<EscalasPage />);

    await screen.findByText('Culto da Noite Fictício');
    expect(screen.getByText('Todas')).toBeTruthy();
    expect(screen.getByText('Precisam de atenção')).toBeTruthy();
    fireEvent.click(screen.getByText('Precisam de atenção'));
    expect((await screen.findAllByText('Nada pendente neste mês.')).length)
      .toBeGreaterThanOrEqual(1);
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

    expect(await screen.findByText('Escala completa')).toBeTruthy();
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
    expect((await screen.findAllByText(/Versão 2/)).length)
      .toBeGreaterThanOrEqual(1);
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
        name: /Agenda da igreja/i,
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
    fireEvent.click(screen.getByRole('button', { name: 'Mês seguinte' }));

    await waitFor(() => {
      expect(apiMocks.overview).toHaveBeenCalledWith({ month: '2027-01' });
    });
  });

  it('cria atividade avulsa sem pedir escala ou funções de culto', async () => {
    apiMocks.createActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      id: 301,
      title: 'Culto Simplificado Fictício',
      duplicate_warning: null,
    });
    renderWithProviders(<EscalasPage />);

    await screen.findByText('Culto da Noite Fictício');
    fireEvent.click(
      screen.getByRole('button', { name: /nova atividade/i }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByRole('switch')).toBeNull();
    expect(within(dialog).queryByText('Funções de culto')).toBeNull();
    fireEvent.change(within(dialog).getByLabelText(/Título/), {
      target: { value: 'Culto Simplificado Fictício' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /salvar atividade/i }),
    );

    await waitFor(() => expect(apiMocks.createActivity).toHaveBeenCalled());
    const payload = apiMocks.createActivity.mock.calls[0][0];
    expect(payload).toMatchObject({
      title: 'Culto Simplificado Fictício',
      requires_scale: false,
    });
    expect(payload.service_roles).toBeUndefined();
  });

  it('confirma presença em um toque no cartão da agenda e permite desfazer', async () => {
    apiMocks.confirmOnBehalf.mockResolvedValue({});
    apiMocks.undoConfirmOnBehalf.mockResolvedValue({});
    const pendingActivity = {
      ...schedulingPendingActivityFixture,
      departments: schedulingPendingActivityFixture.departments.map(
        (department) => (
          department.id === 1
            ? {
              ...department,
              positions: department.positions.map((position) => ({
                ...position,
                people: position.people.map((person) => ({
                  ...person,
                  participation: 501,
                  can_update_status: true,
                })),
              })),
            }
            : department
        ),
      ),
    };
    apiMocks.overview.mockResolvedValue({
      ...OVERVIEW,
      summary: { activities: 1, attention: 1, ready: 0 },
      activities: [pendingActivity],
    });
    renderWithProviders(<EscalasPage />);

    const confirmButton = await screen.findByRole('button', {
      name: 'Confirmar presença de Pessoa Fictícia 3',
    });
    fireEvent.click(confirmButton);
    await waitFor(() => {
      expect(apiMocks.confirmOnBehalf).toHaveBeenCalledWith(501);
    });
    expect(await screen.findByText('Presença confirmada.')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: 'Desfazer: Pessoa Fictícia 3' }),
    );
    await waitFor(() => {
      expect(apiMocks.undoConfirmOnBehalf).toHaveBeenCalledWith(501);
    });
    expect(await screen.findByText('Confirmação desfeita.')).toBeTruthy();
  });
});

describe('ciência de pendências conhecidas (US8) na agenda', () => {
  const activePending = {
    id: 11,
    active: true,
    acknowledged_by_name: 'Liderança Fictícia',
    acknowledged_at: '2026-12-21T15:30:00Z',
    reason_category: 'NO_SUBSTITUTE',
    invalidated_at: null,
    invalidated_reason: '',
    undone_at: null,
    scope_department: null,
  };
  const invalidatedPending = {
    ...activePending,
    active: false,
    invalidated_at: '2026-12-22T10:00:00Z',
    invalidated_reason: 'state_changed',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.exportPreview.mockResolvedValue(schedulingExportPreviewFixture);
    apiMocks.listDepartments.mockResolvedValue([]);
    apiMocks.acknowledgePending.mockResolvedValue({
      activity: {
        ...schedulingActivityDetailFixture,
        pending_acknowledgment: activePending,
        can_acknowledge_pending: true,
      },
      pending_acknowledgment: activePending,
      version: 2,
    });
    apiMocks.undoPendingAcknowledgment.mockResolvedValue({
      activity: {
        ...schedulingActivityDetailFixture,
        pending_acknowledgment: null,
        can_acknowledge_pending: true,
      },
      pending_acknowledgment: null,
      version: 2,
    });
  });

  it('mostra a ciência ativa no cartão com responsável/data e estado real, e permite desfazer', async () => {
    const withActive = {
      ...schedulingPendingActivityFixture,
      pending_acknowledgment: activePending,
      can_acknowledge_pending: true,
    };
    const withoutActive = {
      ...schedulingPendingActivityFixture,
      pending_acknowledgment: null,
      can_acknowledge_pending: true,
    };
    apiMocks.overview
      .mockResolvedValueOnce({
        ...OVERVIEW,
        summary: { activities: 1, attention: 1, ready: 0 },
        activities: [withActive],
      })
      .mockResolvedValueOnce({
        ...OVERVIEW,
        summary: { activities: 1, attention: 1, ready: 0 },
        activities: [withoutActive],
      });
    renderWithProviders(<EscalasPage />);

    const pendingState = await screen.findByTestId('pending-acknowledgment');
    expect(
      within(pendingState).getByText('Ciência registrada: segue com pendências'),
    ).toBeTruthy();
    expect(within(pendingState).getByText(/Liderança Fictícia/)).toBeTruthy();
    expect(within(pendingState).getByText(/21\/12\/2026.*12:30/)).toBeTruthy();
    // O estado real continua visível, nunca "Escala completa".
    expect(screen.getAllByText('Falta 1 confirmação').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Escala completa')).toBeNull();

    const undo = within(pendingState).getByRole('button', {
      name: /desfazer registro/i,
    });
    fireEvent.click(undo);

    await waitFor(() => expect(apiMocks.undoPendingAcknowledgment)
      .toHaveBeenCalledWith(102));
    expect(await screen.findByRole('button', {
      name: /seguir com as pendências/i,
    })).toBeTruthy();
  });

  it('oferece registrar a ciência no cartão com modal calmo e recarrega a agenda', async () => {
    const withoutActive = {
      ...schedulingPendingActivityFixture,
      pending_acknowledgment: null,
      can_acknowledge_pending: true,
    };
    const withActive = {
      ...schedulingPendingActivityFixture,
      pending_acknowledgment: activePending,
      can_acknowledge_pending: true,
    };
    apiMocks.overview
      .mockResolvedValueOnce({
        ...OVERVIEW,
        summary: { activities: 1, attention: 1, ready: 0 },
        activities: [withoutActive],
      })
      .mockResolvedValueOnce({
        ...OVERVIEW,
        summary: { activities: 1, attention: 1, ready: 0 },
        activities: [withActive],
      });
    renderWithProviders(<EscalasPage />);

    const offer = await screen.findByRole('button', {
      name: /seguir com as pendências/i,
    });
    fireEvent.click(offer);
    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toMatch(/não preenche a vaga/i);
    expect(dialog.textContent).toMatch(/continua visível/i);
    // Cliques no modal (em portal) não podem alternar o cartão atrás dele.
    const card = screen.getByRole('article', {
      name: 'Culto da Manhã Fictício',
    });
    expect(within(card).getByText('Departamentos')).toBeTruthy();
    fireEvent.click(within(dialog).getByText(/Você está registrando/));
    expect(within(card).getByText('Departamentos')).toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', {
      name: /^confirmar e seguir$/i,
    }));

    await waitFor(() => expect(apiMocks.acknowledgePending)
      .toHaveBeenCalledWith(102, {}));
    await waitFor(() => expect(apiMocks.overview).toHaveBeenCalledTimes(2));
    const pendingState = await screen.findByTestId('pending-acknowledgment');
    expect(
      await within(pendingState).findByText('Ciência registrada: segue com pendências'),
    ).toBeTruthy();
    expect(screen.getAllByText('Falta 1 confirmação').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Escala completa')).toBeNull();
  });

  it('não oferece a ciência para quem não gerencia o escopo', async () => {
    apiMocks.overview.mockResolvedValue({
      ...OVERVIEW,
      summary: { activities: 1, attention: 1, ready: 0 },
      activities: [{
        ...schedulingPendingActivityFixture,
        pending_acknowledgment: null,
        can_acknowledge_pending: false,
      }],
    });
    renderWithProviders(<EscalasPage />);

    await screen.findByText('Culto da Manhã Fictício');
    expect(screen.queryByText(/seguir com as pendências/i))
      .toBeNull();
    expect(screen.queryByText(/desfazer registro/i)).toBeNull();
  });

  it('reflete a invalidação automática na recarga silenciosa da agenda', async () => {
    const pendingActivity = {
      ...schedulingPendingActivityFixture,
      pending_acknowledgment: activePending,
      can_acknowledge_pending: true,
      departments: schedulingPendingActivityFixture.departments.map(
        (department) => (
          department.id === 1
            ? {
              ...department,
              positions: department.positions.map((position) => ({
                ...position,
                people: position.people.map((person) => ({
                  ...person,
                  participation: 501,
                  can_update_status: true,
                })),
              })),
            }
            : department
        ),
      ),
    };
    const invalidatedActivity = {
      ...pendingActivity,
      pending_acknowledgment: invalidatedPending,
    };
    apiMocks.overview
      .mockResolvedValueOnce({
        ...OVERVIEW,
        summary: { activities: 1, attention: 1, ready: 0 },
        activities: [pendingActivity],
      })
      .mockResolvedValueOnce({
        ...OVERVIEW,
        summary: { activities: 1, attention: 1, ready: 0 },
        activities: [invalidatedActivity],
      });
    apiMocks.confirmOnBehalf.mockResolvedValue({});
    renderWithProviders(<EscalasPage />);

    expect(
      await screen.findByText('Ciência registrada: segue com pendências'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {
      name: /ver detalhes: culto da manhã fictício/i,
    }));
    fireEvent.click(await screen.findByRole('button', {
      name: 'Confirmar presença de Pessoa Fictícia 3',
    }));

    await waitFor(() => expect(apiMocks.confirmOnBehalf)
      .toHaveBeenCalledWith(501));
    expect(await screen.findByRole('button', {
      name: /seguir com as pendências/i,
    })).toBeTruthy();
    expect(screen.queryByText(/^Ciência registrada: segue com pendências$/)).toBeNull();
  });
});

describe('atividades já realizadas na agenda (decisão 2026-12-30)', () => {
  const activePending = {
    id: 11,
    active: true,
    acknowledged_by_name: 'Liderança Fictícia',
    acknowledged_at: '2026-12-21T15:30:00Z',
    reason_category: 'NO_SUBSTITUTE',
    invalidated_at: null,
    invalidated_reason: '',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.exportPreview.mockResolvedValue(schedulingExportPreviewFixture);
    apiMocks.listDepartments.mockResolvedValue([]);
  });

  it('deixa de contar como atenção ativa e mostra o estado real na linha compacta', async () => {
    const occurred = {
      ...schedulingPendingActivityFixture,
      has_occurred: true,
      pending_acknowledgment: activePending,
      can_acknowledge_pending: false,
      departments: schedulingPendingActivityFixture.departments.map(
        (department) => ({
          ...department,
          positions: department.positions.map((position) => ({
            ...position,
            people: position.people.map((person) => ({
              ...person,
              can_update_status: false,
            })),
          })),
          group_assignments: (department.group_assignments ?? []).map(
            (group) => ({ ...group, can_update_status: false }),
          ),
        }),
      ),
    };
    apiMocks.overview.mockResolvedValue({
      ...OVERVIEW,
      summary: { activities: 1, attention: 0, ready: 0 },
      activities: [occurred],
    });
    const { container } = renderWithProviders(<EscalasPage />);

    expect(await screen.findByText('Culto da Manhã Fictício')).toBeTruthy();
    expect(screen.getAllByText('Nada pendente neste mês.').length)
      .toBeGreaterThanOrEqual(1);
    expect(container.querySelector('.sched-summary--info')).toBeNull();
    expect(container.querySelector('.sched-summary--warn')).toBeNull();
    expect(container.querySelector('.sched-summary--good')).toBeTruthy();
    expect(screen.queryAllByRole('article')).toHaveLength(0);
    expect(screen.queryByText(/pode completar esta vaga/i)).toBeNull();
    expect(screen.queryByRole('button', {
      name: /confirmar presença/i,
    })).toBeNull();
    expect(screen.queryByText(/seguir com as pendências/i))
      .toBeNull();
    expect(screen.queryByText(/Ciência registrada/i)).toBeNull();
    const compact = screen.getByRole('link', {
      name: /ver escala: culto da manhã fictício/i,
    }).closest('.sched-compact-item') as HTMLElement;
    expect(compact.textContent).toContain('Falta 1 confirmação');
    expect(compact.textContent).toContain(
      'Esta atividade já aconteceu; o registro fica somente para consulta.',
    );
    expect(compact.textContent).not.toContain('Liderança Fictícia');
    expect(screen.getByRole('button', {
      name: /ver detalhes: culto da manhã fictício/i,
    })).toBeTruthy();
  });

  it('expande os detalhes de uma atividade já realizada na própria listagem', async () => {
    apiMocks.overview.mockResolvedValue({
      ...OVERVIEW,
      summary: { activities: 1, attention: 0, ready: 0 },
      activities: [{
        ...schedulingPendingActivityFixture,
        has_occurred: true,
        pending_acknowledgment: null,
        can_acknowledge_pending: false,
      }],
    });
    renderWithProviders(<EscalasPage />);

    const toggle = await screen.findByRole('button', {
      name: /ver detalhes: culto da manhã fictício/i,
    });
    fireEvent.click(toggle);

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button', {
      name: /ocultar detalhes: culto da manhã fictício/i,
    })).toBeTruthy();
    const details = document.getElementById(
      'compact-details-102',
    ) as HTMLElement;
    expect(details).toBeTruthy();
    expect(within(details).getByText('Departamentos')).toBeTruthy();
    expect(within(details).getByText('Apoio')).toBeTruthy();
    expect(within(details).getAllByText('Pessoa Fictícia 3').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.queryAllByRole('article')).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', {
      name: /ocultar detalhes: culto da manhã fictício/i,
    }));
    expect(document.getElementById('compact-details-102')).toBeNull();
  });

  it('mostra escala não montada, e não falta de pessoa, em atividade realizada sem escala', async () => {
    apiMocks.overview.mockResolvedValue({
      ...OVERVIEW,
      summary: { activities: 1, attention: 0, ready: 0 },
      activities: [{
        ...schedulingPendingActivityFixture,
        requires_scale: true,
        has_occurred: true,
        status: 'OPEN_SLOTS',
        status_label: 'Falta 1 pessoa',
        departments: [],
        service_roles: [],
        attention: ['Escala ainda não montada.'],
        coverage: {
          required: 0, filled: 0, confirmed: 0, pending_confirmation: 0,
        },
        pending_acknowledgment: null,
        can_acknowledge_pending: false,
      }],
    });
    renderWithProviders(<EscalasPage />);

    const compact = (await screen.findByRole('link', {
      name: /ver escala: culto da manhã fictício/i,
    })).closest('.sched-compact-item') as HTMLElement;
    expect(compact.textContent).toContain('Escala não montada');
    expect(compact.textContent).not.toContain('Falta 1 pessoa');
  });

  it('mostra a nota de consulta quando a atividade já aconteceu sem ciência', async () => {
    apiMocks.overview.mockResolvedValue({
      ...OVERVIEW,
      summary: { activities: 1, attention: 0, ready: 0 },
      activities: [{
        ...schedulingPendingActivityFixture,
        has_occurred: true,
        pending_acknowledgment: null,
        can_acknowledge_pending: false,
      }],
    });
    renderWithProviders(<EscalasPage />);

    const compact = (await screen.findByRole('link', {
      name: /ver escala: culto da manhã fictício/i,
    })).closest('.sched-compact-item') as HTMLElement;
    expect(compact.textContent).toContain(
      'Esta atividade já aconteceu; o registro fica somente para consulta.',
    );
    expect(compact.textContent).toContain('Falta 1 confirmação');
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });
});
