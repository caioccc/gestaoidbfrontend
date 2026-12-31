import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { hasMinimumTouchTarget } from '../../test/schedulingA11y';
import {
  schedulingCollaboratorFixture,
  schedulingDepartmentDetailFixture,
  schedulingOverviewFixture,
  schedulingPendingActivityFixture,
} from '../../test/schedulingFixtures';

const apiMocks = vi.hoisted(() => ({
  getDepartment: vi.fn(),
  overview: vi.fn(),
  leaderCandidates: vi.fn(),
  updateDepartment: vi.fn(),
  deleteFunction: vi.fn(),
  deleteTeam: vi.fn(),
  deleteFunctionPermanently: vi.fn(),
  deleteTeamPermanently: vi.fn(),
  deleteCollaboratorPermanently: vi.fn(),
  updateFunction: vi.fn(),
  updateTeam: vi.fn(),
  updateCollaborator: vi.fn(),
  createCollaborator: vi.fn(),
  searchCandidates: vi.fn(),
  confirmOnBehalf: vi.fn(),
  undoConfirmOnBehalf: vi.fn(),
  copyPreview: vi.fn(),
  copyCandidates: vi.fn(),
  copyScale: vi.fn(),
}));

const routerState = vi.hoisted(() => ({
  query: { id: '1' } as Record<string, string>,
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas/departamento/[id]',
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
    getDepartment: apiMocks.getDepartment,
    overview: apiMocks.overview,
    updateDepartment: apiMocks.updateDepartment,
    createTeam: vi.fn(),
    updateTeam: apiMocks.updateTeam,
    deleteTeam: apiMocks.deleteTeam,
    createFunction: vi.fn(),
    updateFunction: apiMocks.updateFunction,
    deleteFunction: apiMocks.deleteFunction,
    deleteFunctionPermanently: apiMocks.deleteFunctionPermanently,
    deleteTeamPermanently: apiMocks.deleteTeamPermanently,
    deleteCollaboratorPermanently: apiMocks.deleteCollaboratorPermanently,
    updateCollaborator: apiMocks.updateCollaborator,
    createCollaborator: apiMocks.createCollaborator,
    previewImport: vi.fn(),
    commitImport: vi.fn(),
    searchCandidates: apiMocks.searchCandidates,
    leaderCandidates: apiMocks.leaderCandidates,
    confirmOnBehalf: apiMocks.confirmOnBehalf,
    undoConfirmOnBehalf: apiMocks.undoConfirmOnBehalf,
    copyPreview: apiMocks.copyPreview,
    copyCandidates: apiMocks.copyCandidates,
    copyScale: apiMocks.copyScale,
  },
  toSchedulingApiError: (error: { status?: number; detail?: string }) => ({
    code: 'scheduling.request_failed',
    detail: error?.detail ?? 'Não foi possível concluir a operação.',
    status: error?.status ?? null,
  }),
}));

import EscalaDepartamentoPage from '../../pages/escalas/departamento/[id]';

describe('página do departamento', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routerState.query = { id: '1' };
    apiMocks.getDepartment.mockResolvedValue(
      schedulingDepartmentDetailFixture,
    );
    apiMocks.overview.mockResolvedValue(schedulingOverviewFixture);
    apiMocks.leaderCandidates.mockResolvedValue([
      { id: 9, name: 'Liderança Fictícia' },
    ]);
    apiMocks.updateDepartment.mockResolvedValue(
      schedulingDepartmentDetailFixture,
    );
    apiMocks.deleteFunction.mockResolvedValue({});
    apiMocks.deleteTeam.mockResolvedValue({});
    apiMocks.deleteFunctionPermanently.mockResolvedValue({});
    apiMocks.deleteTeamPermanently.mockResolvedValue({});
    apiMocks.deleteCollaboratorPermanently.mockResolvedValue({});
    apiMocks.updateFunction.mockResolvedValue({});
    apiMocks.updateTeam.mockResolvedValue({});
    apiMocks.updateCollaborator.mockResolvedValue({});
    apiMocks.createCollaborator.mockResolvedValue({ id: 9 });
    apiMocks.searchCandidates.mockResolvedValue({
      collaborators: [],
      directory: [],
    });
    apiMocks.copyPreview.mockResolvedValue({
      code: '',
      has_previous: true,
      previous: {
        id: 41,
        title: 'Culto Anterior Fictício',
        date: '2026-12-07',
        start_time: '09:00',
      },
      source: {
        id: 41,
        title: 'Culto Anterior Fictício',
        date: '2026-12-07',
        start_time: '09:00',
      },
      can_manage_service_roles: false,
      departments: [{
        id: 1,
        name: 'Mídia Fictícia',
        color: '#228be6',
        positions_count: 1,
        people_count: 1,
        items: [{
          kind: 'team',
          team: 2,
          name: 'Câmera',
          already_present: false,
          positions_count: 1,
          people_count: 1,
          has_group_assignment: false,
          positions: [{
            function: 10,
            function_name: 'Fotografia',
            required_count: 1,
            people: ['Pessoa Fictícia'],
          }],
        }],
      }],
      service_roles: [],
      skipped: [],
      has_copyable: true,
    });
    apiMocks.copyCandidates.mockResolvedValue({
      month: '2026-12',
      latest_id: 41,
      results: [],
    });
    apiMocks.copyScale.mockResolvedValue({
      id: 7,
      activity: 101,
      status: 'DRAFT',
      status_label: 'Rascunho',
      version: 0,
      published_at: null,
      updated_at: null,
      exists: true,
      notes: '',
      sections: [],
      service_roles: [],
      can_manage: true,
      source: {
        id: 41,
        title: 'Culto Anterior Fictício',
        date: '2026-12-07',
        start_time: '09:00',
      },
      applied: {
        created: true,
        positions: 1,
        people: 1,
        group_assignments: 0,
        department_assignments: 0,
        service_roles: 0,
        order_copied: false,
      },
      skipped: [],
    });
  });

  it('mostra o departamento, a escala do período e a ação de edição', async () => {
    renderWithProviders(<EscalaDepartamentoPage />);

    expect(
      await screen.findByRole('heading', { name: /Mídia Fictícia/i }),
    ).toBeTruthy();
    expect(await screen.findByText('Culto da Noite Fictício')).toBeTruthy();
    const editLink = screen.getByRole('link', { name: /editar escala/i });
    expect(editLink.getAttribute('href'))
      .toBe('/escalas/atividade/101?edit=1&from=department:1');
    expect(
      screen.getByRole('button', { name: /nova atividade/i }),
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: /escalas da igreja/i }))
      .toBeNull();
    expect(screen.getByRole('link', { name: /^Escalas$/i }).getAttribute('href'))
      .toBe('/escalas');
    const nav = screen.getAllByRole('navigation', {
      name: /Navegação de escalas/i,
    })[0];
    expect(
      within(nav).getByRole('link', { name: /^Departamentos$/i })
        .getAttribute('href'),
    ).toBe('/escalas/departamentos');
    expect(apiMocks.getDepartment).toHaveBeenCalledWith(1);
    expect(apiMocks.overview).toHaveBeenCalledWith({
      month: expect.any(String),
      scope: 'department:1',
      department: 1,
    });
  });

  it('mostra mês e Nova atividade só na aba Escala', async () => {
    renderWithProviders(<EscalaDepartamentoPage />);

    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    expect(screen.getByLabelText('Mês')).toBeTruthy();
    expect(screen.getByRole('button', { name: /nova atividade/i }))
      .toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /estrutura/i }));
    expect(screen.queryByLabelText('Mês')).toBeNull();
    expect(screen.queryByRole('button', { name: /nova atividade/i })).toBeNull();
  });

  it('lista pessoas com conta e funções na aba de pessoas', async () => {
    renderWithProviders(<EscalaDepartamentoPage />);

    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /pessoas/i }));

    expect(await screen.findByText('Pessoa Fictícia')).toBeTruthy();
    expect(screen.queryByText(/acesso ao app/i)).toBeNull();
    expect(screen.getAllByText(/Fotografia/).length).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByRole('button', { name: /adicionar pessoa/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /importar da igreja/i }),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Pessoas' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Câmera' })).toBeTruthy();
    expect(screen.getByText('por função: Fotografia')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: 'Sem grupo' })).toBeNull();
  });

  it('fecha o modal ao salvar pessoa manual e mostra a pessoa na lista', async () => {
    const created = {
      id: 9,
      department: 1,
      member: null,
      name: 'Pessoa Manual Fictícia',
      manual_name: 'Pessoa Manual Fictícia',
      manual_phone: '',
      source: 'MANUAL' as const,
      has_account: false,
      is_active: true,
      photo_url: null,
      functions: [],
    };
    apiMocks.getDepartment
      .mockResolvedValueOnce(schedulingDepartmentDetailFixture)
      .mockResolvedValue({
        ...schedulingDepartmentDetailFixture,
        collaborators: [
          ...(schedulingDepartmentDetailFixture.collaborators ?? []),
          created,
        ],
      });

    renderWithProviders(<EscalaDepartamentoPage />);

    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /pessoas/i }));
    fireEvent.click(
      await screen.findByRole('button', { name: /adicionar pessoa/i }),
    );
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('radio', { name: 'Cadastro manual' }),
    );
    fireEvent.change(await within(dialog).findByLabelText('Nome'), {
      target: { value: 'Pessoa Manual Fictícia' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /salvar pessoa/i }),
    );

    await waitFor(() => expect(apiMocks.createCollaborator).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByText('Pessoa Manual Fictícia')).toBeTruthy();
  });

  it('mostra em Sem grupo quem não tem grupo nem função e quem tem funções de grupos diferentes', async () => {
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      teams: [
        ...schedulingDepartmentDetailFixture.teams!,
        {
          id: 3,
          department: 1,
          name: 'Transmissão',
          is_active: true,
          sort_order: 1,
        },
      ],
      functions: [
        ...schedulingDepartmentDetailFixture.functions!,
        {
          id: 12,
          department: 1,
          team: 3,
          name: 'Transmissão',
          is_active: true,
          sort_order: 2,
        },
      ],
      collaborators: [
        ...schedulingDepartmentDetailFixture.collaborators!,
        {
          id: 8,
          department: 1,
          team: null,
          member: 44,
          name: 'Pessoa Sem Grupo Fictícia',
          source: 'MEMBER',
          is_active: true,
          photo_url: null,
          functions: [],
        },
        {
          id: 9,
          department: 1,
          team: null,
          member: 45,
          name: 'Pessoa Dois Grupos Fictícia',
          source: 'MEMBER',
          is_active: true,
          photo_url: null,
          functions: [
            { function: 10, is_active: true },
            { function: 12, is_active: true },
          ],
        },
      ],
    });
    renderWithProviders(<EscalaDepartamentoPage />);

    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /pessoas/i }));

    expect(
      await screen.findByRole('heading', { name: 'Sem grupo' }),
    ).toBeTruthy();
    expect(
      screen.getByText('Pessoas sem grupo definido e sem função de grupo.'),
    ).toBeTruthy();
    expect(screen.getByText('Pessoa Sem Grupo Fictícia')).toBeTruthy();
    expect(screen.getByText('Pessoa Dois Grupos Fictícia')).toBeTruthy();
  });

  it('mostra o status do departamento como principal e o global como secundário', async () => {
    apiMocks.overview.mockResolvedValue({
      ...schedulingOverviewFixture,
      activities: [
        {
          ...schedulingOverviewFixture.activities[0],
          status: 'OPEN_SLOTS',
          status_label: 'Faltam pessoas',
          coverage: {
            required: 3,
            filled: 2,
            confirmed: 2,
            pending_confirmation: 0,
          },
          departments: [
            {
              ...schedulingOverviewFixture.activities[0].departments[0],
              status: 'READY',
              status_label: 'Escala completa',
            },
          ],
        },
      ],
    });

    renderWithProviders(<EscalaDepartamentoPage />);

    await screen.findByText('Culto da Noite Fictício');
    const card = screen.getByRole('article', {
      name: 'Culto da Noite Fictício',
    });
    expect(within(card).getByText('Escala completa')).toBeTruthy();
    expect(
      within(card).getByTestId('department-activity-activity-status').textContent,
    ).toBe('Na igreja: Falta 1 pessoa');
    expect(screen.queryByText('Faltam pessoas')).toBeNull();
    expect(screen.getByText('Nada pendente neste mês.')).toBeTruthy();
    expect(screen.queryByText('Precisam de atenção')).toBeNull();
  });

  it('usa o status do departamento na atenção e no filtro, sem filtro quando tudo está em atenção', async () => {
    apiMocks.overview.mockResolvedValue({
      ...schedulingOverviewFixture,
      summary: { activities: 1, attention: 1, ready: 0 },
      activities: [
        {
          ...schedulingOverviewFixture.activities[0],
          status: 'READY',
          status_label: 'Escala completa',
          departments: [
            {
              ...schedulingOverviewFixture.activities[0].departments[0],
              status: 'OPEN_SLOTS',
              status_label: 'Faltam pessoas',
              attention_details: ['Fotografia — vaga aberta.'],
            },
          ],
        },
      ],
    });

    renderWithProviders(<EscalaDepartamentoPage />);

    const card = await screen.findByRole('article', {
      name: 'Culto da Noite Fictício',
    });
    expect(within(card).getByText('Falta 1 pessoa')).toBeTruthy();
    expect(
      within(card).queryByTestId('department-activity-activity-status'),
    ).toBeNull();
    expect(screen.getByText('1 atividade precisa de atenção')).toBeTruthy();
    expect(screen.queryByText('Precisam de atenção')).toBeNull();
  });

  it('mostra o organograma com liderança e líderes de grupo na Estrutura', async () => {
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      leaders: [
        {
          id: 9,
          name: 'Liderança Fictícia',
          member_id: 50,
          photo_url: null,
        },
      ],
      teams: [
        {
          ...schedulingDepartmentDetailFixture.teams![0],
          leaders: [{ id: 10, name: 'Liderança do Grupo Fictícia' }],
        },
      ],
    });

    renderWithProviders(<EscalaDepartamentoPage />);
    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /estrutura/i }));

    expect(await screen.findByRole('heading', { name: 'Estrutura' }))
      .toBeTruthy();
    const orgChart = await screen.findByRole('region', {
      name: 'Organograma',
    });
    expect(within(orgChart).getByText('Liderança do departamento'))
      .toBeTruthy();
    expect(within(orgChart).getByText('Liderança Fictícia')).toBeTruthy();
    expect(within(orgChart).getByText('Liderança do Grupo Fictícia'))
      .toBeTruthy();
    const grid = orgChart.querySelector('.sched-org-grid');
    expect(grid?.children).toHaveLength(2);

    const editShortcut = within(orgChart).getByRole('button', {
      name: 'Editar grupo Câmera',
    });
    expect(hasMinimumTouchTarget(editShortcut)).toBe(true);
    fireEvent.click(editShortcut);
    expect(await screen.findByRole('dialog')).toBeTruthy();
  });

  it('explica quando o departamento e o grupo ainda não têm liderança', async () => {
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      leaders: [],
    });

    renderWithProviders(<EscalaDepartamentoPage />);
    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /estrutura/i }));

    const orgChart = await screen.findByRole('region', {
      name: 'Organograma',
    });
    expect(
      within(orgChart).getAllByText('Sem liderança definida').length,
    ).toBeGreaterThanOrEqual(1);
  });

  it('mostra a contagem em frase na Estrutura e adiciona pessoa a uma função', async () => {
    renderWithProviders(<EscalaDepartamentoPage />);

    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /estrutura/i }));
    expect(await screen.findByRole('heading', { name: 'Estrutura' }))
      .toBeTruthy();
    expect(screen.getByTestId('structure-count-label').textContent)
      .toBe('1 grupo ativo · 2 funções ativas');

    fireEvent.click(
      screen.getByRole('button', { name: 'Adicionar pessoa: Mesa de som' }),
    );
    expect(screen.getByText('Pessoas do departamento')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Pessoa Fictícia' }));

    await waitFor(() => expect(apiMocks.updateCollaborator).toHaveBeenCalledWith(
      7,
      {
        functions: [
          { function: 10, is_primary: true, in_rotation: true },
          { function: 11, is_primary: false, in_rotation: true },
        ],
      },
    ));
    expect(
      await screen.findByText('Pessoa Fictícia agora faz parte de Mesa de som.'),
    ).toBeTruthy();
    expect(apiMocks.getDepartment).toHaveBeenCalledTimes(2);
  });

  it('pede confirmação ao desativar função e move para a seção de desativados', async () => {
    renderWithProviders(<EscalaDepartamentoPage />);

    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /estrutura/i }));
    expect(await screen.findByText('Fotografia')).toBeTruthy();
    expect(screen.queryByText(/requer capacitação|exige competência/i))
      .toBeNull();
    fireEvent.click(
      screen.getAllByRole('button', { name: /desativar função/i })[0],
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Desativar a função Fotografia?'),
    ).toBeTruthy();
    expect(apiMocks.deleteFunction).not.toHaveBeenCalled();
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      functions: schedulingDepartmentDetailFixture.functions!.map(
        (item) => (item.id === 10 ? { ...item, is_active: false } : item),
      ),
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /^desativar$/i }),
    );
    expect(apiMocks.deleteFunction).toHaveBeenCalledWith(10);
    expect(
      await screen.findByRole('button', {
        name: /funções desativadas · 1/i,
      }),
    ).toBeTruthy();
    expect(screen.queryByText('Fotografia')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', {
        name: /funções desativadas · 1/i,
      }),
    );
    expect(await screen.findByText('Fotografia')).toBeTruthy();
    expect(screen.getByText('Inativa')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /reativar função/i }),
    );
    await waitFor(() => expect(apiMocks.updateFunction).toHaveBeenCalledWith(
      10, { is_active: true },
    ));
  });

  it('move o grupo desativado para a seção separada e permite reativá-lo', async () => {
    renderWithProviders(<EscalaDepartamentoPage />);

    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /estrutura/i }));
    expect((await screen.findAllByText('Câmera')).length)
      .toBeGreaterThanOrEqual(1);
    fireEvent.click(
      screen.getByRole('button', { name: /desativar grupo/i }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Desativar o grupo Câmera?'),
    ).toBeTruthy();
    expect(apiMocks.deleteTeam).not.toHaveBeenCalled();
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      teams: schedulingDepartmentDetailFixture.teams!.map(
        (team) => (team.id === 2 ? { ...team, is_active: false } : team),
      ),
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /^desativar$/i }),
    );
    expect(apiMocks.deleteTeam).toHaveBeenCalledWith(2);
    const toggle = await screen.findByRole('button', {
      name: /grupos desativados · 1/i,
    });
    expect(screen.queryByText('Câmera')).toBeNull();
    fireEvent.click(toggle);
    expect(await screen.findByText('Câmera')).toBeTruthy();
    expect(screen.getByText('Inativo')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /reativar grupo/i }),
    );
    await waitFor(() => expect(apiMocks.updateTeam).toHaveBeenCalledWith(
      2, { is_active: true },
    ));
  });

  it('exclui definitivamente uma função desativada com confirmação e mensagem calma no bloqueio', async () => {
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      functions: schedulingDepartmentDetailFixture.functions!.map(
        (item) => (item.id === 10 ? { ...item, is_active: false } : item),
      ),
    });
    renderWithProviders(<EscalaDepartamentoPage />);

    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /estrutura/i }));
    fireEvent.click(
      await screen.findByRole('button', {
        name: /funções desativadas · 1/i,
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /excluir definitivamente/i }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(
        'Excluir definitivamente a função Fotografia?',
      ),
    ).toBeTruthy();
    expect(apiMocks.deleteFunctionPermanently).not.toHaveBeenCalled();

    apiMocks.deleteFunctionPermanently.mockRejectedValueOnce({
      status: 409,
      detail: 'Já existe uma função com este nome no departamento.',
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /excluir definitivamente/i }),
    );
    expect(await within(dialog).findByText('Não é possível excluir agora'))
      .toBeTruthy();
    expect(
      within(dialog).getByText(
        'Já existe uma função com este nome no departamento.',
      ),
    ).toBeTruthy();

    apiMocks.deleteFunctionPermanently.mockResolvedValueOnce({});
    fireEvent.click(
      within(dialog).getByRole('button', { name: /excluir definitivamente/i }),
    );
    await waitFor(() => expect(
      apiMocks.deleteFunctionPermanently,
    ).toHaveBeenCalledWith(10));
  });

  it('exclui definitivamente um grupo desativado pelo fluxo próprio', async () => {
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      teams: schedulingDepartmentDetailFixture.teams!.map(
        (team) => ({ ...team, is_active: false }),
      ),
    });
    renderWithProviders(<EscalaDepartamentoPage />);

    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /estrutura/i }));
    fireEvent.click(
      await screen.findByRole('button', {
        name: /grupos desativados · 1/i,
      }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /excluir definitivamente/i }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(
        'Excluir definitivamente o grupo Câmera?',
      ),
    ).toBeTruthy();
    fireEvent.click(
      within(dialog).getByRole('button', { name: /excluir definitivamente/i }),
    );
    await waitFor(() => expect(
      apiMocks.deleteTeamPermanently,
    ).toHaveBeenCalledWith(2));
  });

  it('separa pessoas desativadas e permite reativar ou excluir definitivamente', async () => {
    const inactivePerson = {
      ...schedulingDepartmentDetailFixture.collaborators![0],
      id: 8,
      name: 'Pessoa Desativada Fictícia',
      is_active: false,
      functions: [],
    };
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      collaborators: [
        ...schedulingDepartmentDetailFixture.collaborators!,
        inactivePerson,
      ],
    });
    renderWithProviders(<EscalaDepartamentoPage />);

    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /pessoas/i }));
    expect(await screen.findByText('Pessoa Fictícia')).toBeTruthy();
    expect(screen.queryByText('Pessoa Desativada Fictícia')).toBeNull();
    const toggle = screen.getByRole('button', {
      name: /pessoas desativadas \(1\)/i,
    });
    fireEvent.click(toggle);
    expect(await screen.findByText('Pessoa Desativada Fictícia'))
      .toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /reativar pessoa/i }));
    await waitFor(() => expect(
      apiMocks.updateCollaborator,
    ).toHaveBeenCalledWith(8, { is_active: true }));

    fireEvent.click(
      await screen.findByRole('button', { name: /excluir definitivamente/i }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(
        'Excluir definitivamente a pessoa Pessoa Desativada Fictícia?',
      ),
    ).toBeTruthy();
    fireEvent.click(
      within(dialog).getByRole('button', { name: /excluir definitivamente/i }),
    );
    await waitFor(() => expect(
      apiMocks.deleteCollaboratorPermanently,
    ).toHaveBeenCalledWith(8));
  });

  it('permite escolher a cor do departamento por amostras visuais', async () => {
    renderWithProviders(<EscalaDepartamentoPage />);

    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /configurações/i }));
    const group = await screen.findByRole('radiogroup', { name: /cor/i });
    expect(within(group).getByRole('radio', { name: 'Azul' })
      .getAttribute('aria-checked')).toBe('true');
    fireEvent.click(within(group).getByRole('radio', { name: 'Roxo' }));
    fireEvent.click(
      screen.getByRole('button', { name: /salvar configurações/i }),
    );
    expect(apiMocks.updateDepartment).toHaveBeenCalledWith(
      1,
      expect.objectContaining({ color: '#7048e8' }),
    );
  });

  it('explica com calma quando o departamento está fora do escopo', async () => {
    apiMocks.getDepartment.mockRejectedValue({ status: 403 });

    renderWithProviders(<EscalaDepartamentoPage />);

    expect(
      await screen.findByText(/não está no seu escopo/i),
    ).toBeTruthy();
    expect(screen.queryByText('Culto da Noite Fictício')).toBeNull();
  });

  it('configura a função para os cultos no modal e mostra o resumo na linha', async () => {
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      functions: [
        {
          id: 10,
          department: 1,
          team: 2,
          name: 'Fotografia',
          is_active: true,
          sort_order: 0,
          used_in_activities: false,
          default_required_count: 1,
          rotation_enabled: true,
        },
        {
          id: 11,
          department: 1,
          team: null,
          name: 'Mesa de som',
          is_active: true,
          sort_order: 1,
          used_in_activities: true,
          default_required_count: 2,
          rotation_enabled: true,
        },
      ],
      collaborators: [
        {
          ...schedulingCollaboratorFixture,
          functions: [{ function: 10, is_primary: true, in_rotation: true }],
        },
        {
          id: 8,
          department: 1,
          member: 43,
          name: 'Outra Pessoa Fictícia',
          source: 'MEMBER',
          has_account: true,
          is_active: true,
          photo_url: null,
          functions: [
            { function: 10, is_primary: false, in_rotation: true },
          ],
        },
      ],
    });

    renderWithProviders(<EscalaDepartamentoPage />);
    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /estrutura/i }));
    expect(await screen.findByText('Fotografia')).toBeTruthy();
    expect(screen.getByTestId('function-rotation-summary-11').textContent)
      .toBe('2 vagas por culto · Sugere pessoas');
    expect(screen.queryByTestId('function-rotation-summary-10')).toBeNull();

    fireEvent.click(
      screen.getAllByRole('button', { name: 'Editar' })[0],
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Vagas no culto')).toBeTruthy();
    const usedSwitch = within(dialog).getByRole('switch', {
      name: /criar vaga no culto/i,
    });
    expect(usedSwitch).toHaveProperty('checked', false);
    expect(within(dialog).queryByLabelText(/vagas por culto/i)).toBeNull();
    expect(within(dialog).queryByRole('switch', {
      name: /sugerir pessoas/i,
    })).toBeNull();
    fireEvent.click(usedSwitch);
    expect(within(dialog).getByLabelText(/vagas por culto/i)).toHaveProperty(
      'value',
      '2',
    );
    fireEvent.change(
      within(dialog).getByLabelText(/vagas por culto/i),
      { target: { value: '3' } },
    );
    fireEvent.click(within(dialog).getByRole('switch', {
      name: /sugerir pessoas/i,
    }));
    fireEvent.click(within(dialog).getByRole('button', {
      name: /salvar função/i,
    }));

    await waitFor(() => expect(apiMocks.updateFunction).toHaveBeenCalledWith(
      10,
      {
        name: 'Fotografia',
        team: 2,
        used_in_activities: true,
        default_required_count: 3,
        rotation_enabled: false,
      },
    ));
    expect(await screen.findByText('Função salva.')).toBeTruthy();
  });

  it('grava Participa das sugestões pelo chip da pessoa preservando os vínculos', async () => {
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      functions: [
        {
          id: 10,
          department: 1,
          team: 2,
          name: 'Fotografia',
          is_active: true,
          sort_order: 0,
          used_in_activities: true,
          default_required_count: 2,
          rotation_enabled: true,
        },
        {
          id: 11,
          department: 1,
          team: null,
          name: 'Mesa de som',
          is_active: true,
          sort_order: 1,
          used_in_activities: true,
          default_required_count: 1,
          rotation_enabled: false,
        },
      ],
      collaborators: [{
        ...schedulingCollaboratorFixture,
        functions: [
          { function: 10, is_primary: true, in_rotation: true },
          { function: 11, is_primary: false, in_rotation: false },
        ],
      }],
    });

    renderWithProviders(<EscalaDepartamentoPage />);
    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /estrutura/i }));
    const chips = await screen.findAllByRole('button', {
      name: 'Participa das sugestões: Pessoa Fictícia',
    });
    expect(chips).toHaveLength(1);
    expect(chips[0].getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByText('Mesa de som')).toBeTruthy();
    expect(screen.getByText(
      '1 vaga por culto · Escolha manual',
    )).toBeTruthy();

    fireEvent.click(chips[0]);
    await waitFor(() => expect(apiMocks.updateCollaborator).toHaveBeenCalledWith(
      7,
      {
        functions: [
          { function: 10, is_primary: true, in_rotation: false },
          { function: 11, is_primary: false, in_rotation: false },
        ],
      },
    ));
    expect(
      await screen.findByText('Sugestões atualizadas para Pessoa Fictícia.'),
    ).toBeTruthy();
    expect(apiMocks.getDepartment).toHaveBeenCalledTimes(2);
  });

  it('lista pessoas da função uma por linha e remove direto na Estrutura', async () => {
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      functions: [
        {
          id: 10,
          department: 1,
          team: 2,
          name: 'Fotografia',
          is_active: true,
          sort_order: 0,
          used_in_activities: true,
          default_required_count: 2,
          rotation_enabled: true,
        },
        {
          id: 11,
          department: 1,
          team: null,
          name: 'Mesa de som',
          is_active: true,
          sort_order: 1,
          used_in_activities: false,
          default_required_count: 1,
          rotation_enabled: true,
        },
      ],
      collaborators: [
        {
          ...schedulingCollaboratorFixture,
          functions: [
            { function: 10, is_primary: true, in_rotation: true },
            { function: 11, is_primary: false, in_rotation: false },
          ],
        },
        {
          id: 8,
          department: 1,
          member: 43,
          name: 'Outra Pessoa Fictícia',
          source: 'MEMBER',
          has_account: true,
          is_active: true,
          photo_url: null,
          functions: [
            { function: 10, is_primary: true, in_rotation: false },
          ],
        },
      ],
    });

    renderWithProviders(<EscalaDepartamentoPage />);
    await screen.findByRole('heading', { name: /Mídia Fictícia/i });
    fireEvent.click(screen.getByRole('tab', { name: /estrutura/i }));
    const list = await screen.findByTestId('function-people-10');
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText('Pessoa Fictícia')).toBeTruthy();
    expect(within(rows[1]).getByText('Outra Pessoa Fictícia')).toBeTruthy();
    expect(within(rows[1]).getByRole('button', {
      name: 'Participa das sugestões: Outra Pessoa Fictícia',
    }).getAttribute('aria-pressed')).toBe('false');

    fireEvent.click(within(rows[0]).getByRole('button', {
      name: 'Remover Pessoa Fictícia de Fotografia',
    }));
    await waitFor(() => expect(apiMocks.updateCollaborator).toHaveBeenCalledWith(
      7,
      {
        functions: [
          { function: 11, is_primary: false, in_rotation: false },
        ],
      },
    ));
    expect(
      await screen.findByText('Pessoa Fictícia saiu de Fotografia.'),
    ).toBeTruthy();
    expect(apiMocks.getDepartment).toHaveBeenCalledTimes(2);
  });
});


describe('página do departamento para liderança de grupo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.overview.mockResolvedValue(schedulingOverviewFixture);
    apiMocks.leaderCandidates.mockResolvedValue([]);
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      can_manage: false,
      managed_team_ids: [2],
      teams: [
        {
          id: 2,
          department: 1,
          name: 'Siloé',
          is_active: true,
          sort_order: 0,
          can_manage: true,
          leaders: [{ id: 9, name: 'Liderança do Siloé' }],
        },
        {
          id: 3,
          department: 1,
          name: 'Águia da Paz',
          is_active: true,
          sort_order: 1,
          can_manage: false,
          leaders: [{ id: 10, name: 'Liderança da Águia' }],
        },
      ],
      functions: [
        {
          id: 10,
          department: 1,
          team: 2,
          name: 'Vocal',
          is_active: true,
          sort_order: 0,
        },
        {
          id: 12,
          department: 1,
          team: 3,
          name: 'Vocal',
          is_active: true,
          sort_order: 0,
        },
      ],
      collaborators: [
        {
          id: 7,
          department: 1,
          team: 2,
          team_name: 'Siloé',
          member: 42,
          name: 'Pessoa do Siloé',
          source: 'MEMBER',
          has_account: true,
          is_active: true,
          photo_url: null,
          functions: [{ function: 10, is_primary: true, is_active: true }],
        },
        {
          id: 8,
          department: 1,
          team: 3,
          team_name: 'Águia da Paz',
          member: 43,
          name: 'Pessoa da Águia',
          source: 'MEMBER',
          has_account: true,
          is_active: true,
          photo_url: null,
          functions: [{ function: 12, is_primary: true, is_active: true }],
        },
      ],
    });
  });

  it('mostra o foco no próprio grupo, sem Configurações e sem pessoas de outros grupos', async () => {
    renderWithProviders(<EscalaDepartamentoPage />);

    expect(await screen.findByText(/Liderança do grupo: Siloé/))
      .toBeTruthy();
    expect(screen.getByText(/Gerencie as pessoas e as funções do seu grupo/))
      .toBeTruthy();
    expect(screen.queryByRole('tab', { name: /configurações/i })).toBeNull();
    expect(
      screen.getByRole('link', { name: /editar escala do grupo/i }),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: /pessoas/i }));
    expect(await screen.findByText('Pessoa do Siloé')).toBeTruthy();
    expect(screen.queryByText('Pessoa da Águia')).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: /estrutura/i }));
    expect((await screen.findAllByText('Siloé')).length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Águia da Paz')).toBeNull();
    expect(
      screen.queryByRole('button', { name: /editar grupo/i }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /excluir definitivamente/i }),
    ).toBeNull();
  });

  it('confirma presença em um toque no cartão do departamento e permite desfazer', async () => {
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
      ...schedulingOverviewFixture,
      summary: { activities: 1, attention: 1, ready: 0 },
      activities: [pendingActivity],
    });
    renderWithProviders(<EscalaDepartamentoPage />);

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

describe('atividades já realizadas no departamento', () => {
  it('não mostra cobrança, edição ou ações para atividades que já aconteceram, mas permite expandir detalhes', async () => {
    const occurred = {
      ...schedulingOverviewFixture.activities[0],
      has_occurred: true,
      status: 'OPEN_SLOTS' as const,
      status_label: 'Falta 1 pessoa',
      pending_acknowledgment: {
        id: 9,
        active: true,
        acknowledged_by_name: 'Liderança Fictícia',
        acknowledged_at: '2026-12-21T15:30:00Z',
        reason_category: 'NO_SUBSTITUTE',
        invalidated_at: null,
        invalidated_reason: '',
      },
      departments: [{
        ...schedulingOverviewFixture.activities[0].departments[0],
        status: 'OPEN_SLOTS' as const,
        status_label: 'Falta 1 pessoa',
        positions: schedulingOverviewFixture.activities[0]
          .departments[0].positions.map((position) => ({
            ...position,
            state: 'OPEN' as const,
            people: position.people.map((person) => ({
              ...person,
              can_update_status: false,
            })),
          })),
      }],
    };
    apiMocks.overview.mockResolvedValue({
      ...schedulingOverviewFixture,
      summary: { activities: 1, attention: 0, ready: 0 },
      activities: [occurred],
    });
    renderWithProviders(<EscalaDepartamentoPage />);

    await screen.findByText('Culto da Noite Fictício');
    expect(screen.queryAllByRole('article')).toHaveLength(0);
    expect(screen.queryByText('Precisam de atenção')).toBeNull();
    expect(screen.queryByText(/pode completar|Escalar pessoa|Editar escala/i))
      .toBeNull();
    expect(screen.getByText('Nada pendente neste mês.')).toBeTruthy();
    expect(
      screen.getByText(
        'Esta atividade já aconteceu; o registro fica somente para consulta.',
      ),
    ).toBeTruthy();
    const link = screen.getByRole('link', {
      name: /ver escala: culto da noite fictício/i,
    });
    expect(link.getAttribute('href')).toBe(
      '/escalas/atividade/101?from=department:1',
    );
    const compactItem = link.closest('.sched-compact-item') as HTMLElement;
    expect(compactItem.textContent).toContain('Falta 1 pessoa');
    expect(compactItem.textContent).not.toContain('Ciência registrada');

    const toggle = screen.getByRole('button', {
      name: /ver detalhes: culto da noite fictício/i,
    });
    fireEvent.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(
      screen.getByRole('button', {
        name: /ocultar detalhes: culto da noite fictício/i,
      }),
    ).toBeTruthy();
    expect(
      screen.queryByText(/pode completar|Escalar pessoa|Editar escala/i),
    ).toBeNull();
    expect(screen.queryAllByRole('article')).toHaveLength(0);
  });
});

describe('repetir a última escala no departamento', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.getDepartment.mockResolvedValue(
      schedulingDepartmentDetailFixture,
    );
    apiMocks.overview.mockResolvedValue({
      ...schedulingOverviewFixture,
      summary: { activities: 1, attention: 1, ready: 0 },
      activities: [{
        ...schedulingPendingActivityFixture,
        id: 101,
        title: 'Culto da Noite Fictício',
        date: '2026-12-13',
      }],
    });
    apiMocks.searchCandidates.mockResolvedValue({
      collaborators: [],
      directory: [],
    });
    apiMocks.copyPreview.mockResolvedValue({
      code: '',
      has_previous: true,
      previous: {
        id: 41,
        title: 'Culto Anterior Fictício',
        date: '2026-12-07',
        start_time: '09:00',
      },
      source: {
        id: 41,
        title: 'Culto Anterior Fictício',
        date: '2026-12-07',
        start_time: '09:00',
      },
      can_manage_service_roles: false,
      departments: [{
        id: 1,
        name: 'Mídia Fictícia',
        color: '#228be6',
        positions_count: 1,
        people_count: 1,
        items: [{
          kind: 'team',
          team: 2,
          name: 'Câmera',
          already_present: false,
          positions_count: 1,
          people_count: 1,
          has_group_assignment: false,
          positions: [{
            function: 10,
            function_name: 'Fotografia',
            required_count: 1,
            people: ['Pessoa Fictícia'],
          }],
        }],
      }],
      service_roles: [],
      skipped: [],
      has_copyable: true,
    });
    apiMocks.copyCandidates.mockResolvedValue({
      month: '2026-12',
      latest_id: 41,
      results: [],
    });
    apiMocks.copyScale.mockResolvedValue({
      id: 7,
      activity: 101,
      status: 'DRAFT',
      status_label: 'Rascunho',
      version: 0,
      published_at: null,
      updated_at: null,
      exists: true,
      notes: '',
      sections: [],
      service_roles: [],
      can_manage: true,
      source: {
        id: 41,
        title: 'Culto Anterior Fictício',
        date: '2026-12-07',
        start_time: '09:00',
      },
      applied: {
        created: true,
        positions: 1,
        people: 1,
        group_assignments: 0,
        department_assignments: 0,
        service_roles: 0,
        order_copied: false,
      },
      skipped: [],
    });
  });

  it('destaca Repetir no cartão futuro, abre a prévia e mostra a faixa pós-cópia', async () => {
    renderWithProviders(<EscalaDepartamentoPage />);
    await screen.findByText('Culto da Noite Fictício');

    const repeat = screen.getByRole('button', {
      name: /repetir a última escala/i,
    });
    expect(repeat.getAttribute('data-variant')).toBe('filled');
    const edit = screen.getByRole('link', { name: /editar escala/i });
    expect(edit.getAttribute('data-variant')).toBe('default');

    fireEvent.click(repeat);
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(apiMocks.copyPreview).toHaveBeenCalledWith(
      101, 'latest', true,
    ));
    await within(dialog).findByText('07/12 · Culto Anterior Fictício');
    fireEvent.click(within(dialog).getByRole('button', { name: /^Copiar$/ }));

    await waitFor(() => expect(apiMocks.copyScale).toHaveBeenCalled());
    const band = await screen.findByTestId('copy-context-band');
    expect(band.getAttribute('role')).toBe('status');
    expect(band.textContent).toContain(
      'Rascunho criado a partir de 07/12 · Culto Anterior Fictício. Revise as pessoas e publique.',
    );
    const openActivity = within(band).getByRole('link', {
      name: /abrir atividade/i,
    });
    expect(openActivity.getAttribute('href')).toBe(
      '/escalas/atividade/101?from=department:1',
    );
  });

  it('não oferece Repetir quando a escala do departamento está completa', async () => {
    apiMocks.overview.mockResolvedValue(schedulingOverviewFixture);
    renderWithProviders(<EscalaDepartamentoPage />);
    await screen.findByText('Culto da Noite Fictício');

    expect(screen.queryByRole('button', {
      name: /repetir a última escala/i,
    })).toBeNull();
    expect(screen.getByRole('link', { name: /editar escala/i })).toBeTruthy();
  });

  it('abre a aba Estrutura e oferece voltar à edição da atividade', async () => {
    routerState.query = {
      id: '1',
      tab: 'structure',
      returnTo: '/escalas/atividade/101?edit=1&from=department:1',
    };
    renderWithProviders(<EscalaDepartamentoPage />);

    const tab = await screen.findByRole('tab', { name: 'Estrutura' });
    expect(tab.getAttribute('aria-selected')).toBe('true');
    const back = await screen.findByRole('link', {
      name: /voltar para a edição da atividade/i,
    });
    expect(back.getAttribute('href')).toBe(
      '/escalas/atividade/101?edit=1&from=department:1',
    );
  });

  it('ignora aba e returnTo inválidos', async () => {
    routerState.query = {
      id: '1',
      tab: 'invalida',
      returnTo: 'https://exemplo.test/escalas/atividade/101',
    };
    renderWithProviders(<EscalaDepartamentoPage />);

    await screen.findByText('Culto da Noite Fictício');
    expect(screen.getByRole('tab', { name: 'Estrutura' })
      .getAttribute('aria-selected')).toBe('false');
    expect(screen.queryByRole('link', {
      name: /voltar para a edição da atividade/i,
    })).toBeNull();
  });
});
