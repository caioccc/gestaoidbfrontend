import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import {
  schedulingActivityDetailFixture,
  schedulingCandidatesFixture,
  schedulingDepartmentDetailFixture,
  schedulingScaleFixture,
} from '../../test/schedulingFixtures';

const apiMocks = vi.hoisted(() => ({
  getActivity: vi.fn(),
  getScale: vi.fn(),
  listDepartments: vi.fn(),
  getDepartment: vi.fn(),
  searchCandidates: vi.fn(),
  saveScale: vi.fn(),
  publishScale: vi.fn(),
  reorderActivityGroups: vi.fn(),
  reorderActivity: vi.fn(),
  searchServiceRolePeople: vi.fn(),
  suggestRotation: vi.fn(),
  copyScale: vi.fn(),
  copyPreview: vi.fn(),
  copyCandidates: vi.fn(),
  overview: vi.fn(),
  createCollaborator: vi.fn(),
  updateCollaborator: vi.fn(),
  previewImport: vi.fn(),
  commitImport: vi.fn(),
}));

const routerQuery = vi.hoisted(
  () => ({ id: '101', edit: '1' } as Record<string, string>),
);
const routerMock = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas/atividade/[id]',
    query: routerQuery,
    push: routerMock.push,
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
    getActivity: apiMocks.getActivity,
    getScale: apiMocks.getScale,
    listDepartments: apiMocks.listDepartments,
    getDepartment: apiMocks.getDepartment,
    searchCandidates: apiMocks.searchCandidates,
    saveScale: apiMocks.saveScale,
    publishScale: apiMocks.publishScale,
    reorderActivityGroups: apiMocks.reorderActivityGroups,
    reorderActivity: apiMocks.reorderActivity,
    searchServiceRolePeople: apiMocks.searchServiceRolePeople,
    suggestRotation: apiMocks.suggestRotation,
    copyScale: apiMocks.copyScale,
    copyPreview: apiMocks.copyPreview,
    copyCandidates: apiMocks.copyCandidates,
    overview: apiMocks.overview,
    createCollaborator: apiMocks.createCollaborator,
    updateCollaborator: apiMocks.updateCollaborator,
    previewImport: apiMocks.previewImport,
    commitImport: apiMocks.commitImport,
  },
  schedulingListItems: (data: unknown) => (
    Array.isArray(data) ? data : (data as { results: unknown[] }).results
  ),
  toSchedulingApiError: (error: {
    status?: number;
    code?: string;
    detail?: string;
  }) => ({
    code: error?.code ?? 'scheduling.request_failed',
    detail: error?.detail ?? 'Não foi possível concluir a operação.',
    status: error?.status ?? null,
  }),
}));

import EscalaAtividadePage from '../../pages/escalas/atividade/[id]';

const PEOPLE_BY_DEPARTMENT = {
  collaborators: [
    {
      id: 7, department: 1, member: 42, name: 'Pessoa Fictícia',
      source: 'MEMBER', has_account: true, is_active: true,
      team: 2, team_name: 'Câmera', photo_url: null,
      functions: [{
        function: 10, function_name: 'Fotografia', is_primary: true,
        is_active: true,
      }],
    },
    {
      id: 8, department: 1, member: 43, name: 'Pessoa do Som',
      source: 'MEMBER', has_account: true, is_active: true,
      team: 3, team_name: 'Som', photo_url: null,
      functions: [{
        function: 12, function_name: 'Operador de som', is_primary: true,
        is_active: true,
      }],
    },
    {
      id: 9, department: 1, member: 44, name: 'Pessoa Sem Função',
      source: 'MEMBER', has_account: true, is_active: true,
      team: null, team_name: '', photo_url: null, functions: [],
    },
    {
      id: 10, department: 1, member: 45,
      name: 'Pessoa Sem Função no Grupo',
      source: 'MEMBER', has_account: true, is_active: true,
      team: 2, team_name: 'Câmera', photo_url: null, functions: [],
    },
  ],
  directory: [],
};

describe('editor da escala na página da atividade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    delete routerQuery.slot;
    routerQuery.id = '101';
    routerQuery.edit = '1';
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
    });
    apiMocks.getScale.mockResolvedValue(schedulingScaleFixture);
    apiMocks.listDepartments.mockResolvedValue([
      schedulingDepartmentDetailFixture,
    ]);
    apiMocks.getDepartment.mockResolvedValue(
      schedulingDepartmentDetailFixture,
    );
    apiMocks.searchCandidates.mockResolvedValue(schedulingCandidatesFixture);
    apiMocks.createCollaborator.mockResolvedValue({ id: 9 });
    apiMocks.updateCollaborator.mockResolvedValue({ id: 7 });
    apiMocks.previewImport.mockResolvedValue({});
    apiMocks.commitImport.mockResolvedValue({});
    apiMocks.saveScale.mockImplementation(async () => ({
      ...schedulingScaleFixture,
      sections: schedulingScaleFixture.sections,
    }));
    apiMocks.reorderActivityGroups.mockResolvedValue({
      activity: 101,
      version: 1,
      group_order: [],
    });
    apiMocks.reorderActivity.mockResolvedValue({
      activity: 101,
      version: 1,
      order_items: [],
    });
    apiMocks.searchServiceRolePeople.mockResolvedValue([]);
    apiMocks.suggestRotation.mockResolvedValue({ items: [] });
    apiMocks.overview.mockResolvedValue({
      month: '2026-12',
      scope: { type: 'department', department: 1 },
      version: 1,
      updated_at: null,
      summary: { activities: 0, attention: 0, ready: 0 },
      activities: [],
    });
    apiMocks.publishScale.mockResolvedValue({
      ...schedulingScaleFixture,
      status: 'PUBLISHED',
      status_label: 'Publicada',
      version: 1,
      warnings: ['Mídia Fictícia: Fotografia — aguardando confirmação.'],
      official_url: 'https://exemplo.invalid/escalas',
    });
  });

  it('carrega a escala por toque, sem o formulário legado', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByText(/Você está editando a escala/i),
    ).toBeTruthy();
    expect(screen.getAllByText('Mídia Fictícia').length)
      .toBeGreaterThanOrEqual(1);
    const block = screen.getByTestId('group-block-2');
    expect(within(block).getAllByText('Fotografia').length)
      .toBeGreaterThanOrEqual(1);
    const personName = within(block).getByText('Pessoa Fictícia');
    expect(personName).toBeTruthy();
    expect(within(block).getAllByText('Aguardando confirmação').length)
      .toBeGreaterThanOrEqual(1);
    // Mesmo desenho da listagem: avatar maior, pessoa em linha própria.
    const personRow = personName.closest('li');
    expect(personRow?.className).toContain('sched-person-row');
    expect(personRow?.querySelector('.sched-avatar')).toBeTruthy();
    expect(personRow?.querySelector('.sched-avatar--xs')).toBeNull();
    expect(
      within(block).getByRole('button', {
        name: 'Remover vaga de Fotografia',
      }),
    ).toBeTruthy();
    expect(screen.getByText('Momentos do culto')).toBeTruthy();
    expect(
      screen.getByText('A ordem é definida por quem dirige o culto.'),
    ).toBeTruthy();
    expect(screen.queryByText(/servidor/i)).toBeNull();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ações do departamento Mídia Fictícia',
      }),
    );
    expect(await screen.findByRole('menuitem', {
      name: 'Adicionar pessoa ao departamento',
    })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /publicar escala/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /salvar alterações/i }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /copiar de outra atividade/i }),
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: /concluir edição/i }),
    ).toBeTruthy();
    // Sem formulário legado: função/grupo/vagas/pessoas não são campos.
    expect(screen.queryByLabelText('Pessoas')).toBeNull();
    expect(screen.queryByLabelText('Grupo')).toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(apiMocks.getScale).toHaveBeenCalledWith(101);
  });

  it('publicar em escala nova salva o rascunho antes de pedir confirmação', async () => {
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      exists: false,
      status: 'DRAFT',
      status_label: 'Rascunho',
      version: 0,
    });

    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(
      screen.getByRole('button', { name: /publicar escala/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalledTimes(1));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: /publicar escala/i }),
    );
    await waitFor(() => expect(apiMocks.publishScale).toHaveBeenCalledWith(101));
  });

  it('salva as alterações do rascunho com a escala por toque', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    const block = screen.getByTestId('group-block-2');
    fireEvent.click(
      within(block).getByRole('button', { name: 'Fotografia' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );

    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalled());
    expect(
      await screen.findByText('Rascunho salvo — ainda não publicado.'),
    ).toBeTruthy();
    expect(apiMocks.saveScale).toHaveBeenCalledTimes(1);
    const [activityId, payload] = apiMocks.saveScale.mock.calls[0];
    expect(activityId).toBe(101);
    expect(payload.departments[0]).toMatchObject({
      department: 1,
      positions: [
        {
          id: 4,
          function: 10,
          team: 2,
          required_count: 2,
          collaborators: [7],
        },
      ],
    });
    expect(payload.service_roles).toBeUndefined();
  });

  it('publica com aviso de pendência, sem dizer que está escala completa', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(
      screen.getByRole('button', { name: /publicar escala/i }),
    );
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: /publicar escala/i }),
    );

    expect(
      await screen.findByText(/escala publicada com pendências/i),
    ).toBeTruthy();
    expect(
      screen.getAllByText(/aguardando confirmação/i).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Escala completa')).toBeNull();
  });

  it('salva sem exceção de capacitação e não oferece continuar mesmo assim', async () => {
    apiMocks.saveScale.mockRejectedValueOnce({
      status: 422,
      code: 'scheduling.competency_required',
      detail: 'A função Fotografia exige competência.',
    });

    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    expect(screen.queryByText(/capacitação|competência/i)).toBeNull();
    const block = screen.getByTestId('group-block-2');
    fireEvent.click(
      within(block).getByRole('button', { name: 'Fotografia' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );

    expect(
      await screen.findByText('Não foi possível salvar a escala.'),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /continuar mesmo assim/i }),
    ).toBeNull();
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.acknowledge_competency).toBeUndefined();
  });

  it('explica que a edição de escala publicada vale imediatamente', async () => {
    const published = {
      ...schedulingScaleFixture,
      status: 'PUBLISHED' as const,
      status_label: 'Publicada',
      version: 2,
    };
    apiMocks.getScale.mockResolvedValue(published);
    apiMocks.saveScale.mockResolvedValue(published);

    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    expect(
      screen.getByText(/passam a valer para quem consulta assim que você salva/i),
    ).toBeTruthy();
    expect(screen.getByText('Publicada · versão 2')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /publicar escala/i }),
    ).toBeNull();
    const block = screen.getByTestId('group-block-2');
    fireEvent.click(
      within(block).getByRole('button', { name: 'Fotografia' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );

    expect(
      await screen.findByText('Alterações salvas na escala publicada.'),
    ).toBeTruthy();
    const [activityId, payload] = apiMocks.saveScale.mock.calls[0];
    expect(activityId).toBe(101);
    expect(payload.partial).toBeUndefined();
    expect(payload.service_roles).toBeUndefined();
  });

  it('remove departamento da escala direto no rascunho, sem modal', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ações do departamento Mídia Fictícia',
      }),
    );
    fireEvent.click(await screen.findByRole('menuitem', {
      name: /remover departamento da escala/i,
    }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(screen.queryByTestId(
      'editor-department-1',
    )).toBeNull());
  });

  it('remove vaga direto no rascunho, sem modal', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(
      screen.getByRole('button', { name: 'Remover vaga de Fotografia' }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Remover vaga de Fotografia' }),
    ).toBeNull();
    expect(screen.queryByText('Pessoa Fictícia')).toBeNull();
  });

  it('departamento dirigente abre e edita seções de outros departamentos', async () => {
    const mediaDetail = {
      ...schedulingDepartmentDetailFixture,
      can_manage: true,
    };
    const missionsDetail = {
      ...schedulingDepartmentDetailFixture,
      id: 4,
      name: 'Missões Fictícia',
      can_manage: false,
      managed_team_ids: [],
      teams: [],
      functions: [
        {
          id: 20,
          department: 4,
          team: null,
          name: 'Logística',
          is_active: true,
          sort_order: 0,
        },
      ],
      collaborators: [],
    };
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
      can_manage_all_scale: true,
    });
    apiMocks.listDepartments.mockResolvedValue([mediaDetail, missionsDetail]);
    apiMocks.getDepartment.mockImplementation((departmentId: number) => (
      Promise.resolve(departmentId === 4 ? missionsDetail : mediaDetail)
    ));
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      sections: [
        ...schedulingScaleFixture.sections,
        {
          id: 4,
          department: 4,
          department_name: 'Missões Fictícia',
          notes: '',
          positions: [],
        },
      ],
    });

    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByText(/Você está editando a escala/i),
    ).toBeTruthy();
    expect(screen.getByText('Missões Fictícia')).toBeTruthy();
    expect(apiMocks.getDepartment).toHaveBeenCalledWith(4);
    expect(
      screen.getAllByRole('button', { name: /ações do departamento/i }),
    ).toHaveLength(2);
  });

  it('abre a lista de pessoas compatíveis, busca por nome e oferece ver todas', async () => {
    const departmentWithTeams = {
      ...schedulingDepartmentDetailFixture,
      teams: [
        ...(schedulingDepartmentDetailFixture.teams ?? []),
        {
          id: 3,
          department: 1,
          name: 'Som',
          is_active: true,
          sort_order: 1,
        },
      ],
      functions: [
        { id: 10, department: 1, team: 2, name: 'Fotografia', is_active: true, sort_order: 0 },
        { id: 12, department: 1, team: 3, name: 'Operador de som', is_active: true, sort_order: 1 },
        { id: 11, department: 1, team: null, name: 'Mesa de som', is_active: true, sort_order: 2 },
      ],
    };
    apiMocks.listDepartments.mockResolvedValue([departmentWithTeams]);
    apiMocks.getDepartment.mockResolvedValue(departmentWithTeams);
    apiMocks.searchCandidates.mockResolvedValue(PEOPLE_BY_DEPARTMENT);
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      sections: [{
        ...schedulingScaleFixture.sections[0],
        positions: [{
          ...schedulingScaleFixture.sections[0].positions[0],
          function: 10,
          function_name: 'Fotografia',
          team: 2,
          team_name: 'Câmera',
          participations: [],
        }],
      }],
    });

    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);

    fireEvent.click(
      screen.getByRole('button', { name: 'Escolher pessoa: Fotografia' }),
    );
    expect(
      screen.getByText('Pessoas do grupo Câmera'),
    ).toBeTruthy();
    const pickChip = (name: string) => screen.queryByRole('button', {
      name,
    });
    expect(pickChip('Pessoa Fictícia')).toBeTruthy();
    // Qualquer pessoa do grupo aparece, mesmo sem vínculo com a função.
    expect(pickChip('Pessoa Sem Função no Grupo')).toBeTruthy();
    expect(pickChip('Pessoa do Som')).toBeNull();
    expect(pickChip('Pessoa Sem Função')).toBeNull();

    const search = screen.getByPlaceholderText('Buscar pelo nome');
    fireEvent.change(search, { target: { value: 'ninguém' } });
    expect(screen.getByText('Nenhum resultado encontrado.')).toBeTruthy();
    fireEvent.change(search, { target: { value: '' } });

    const showAll = screen.getByRole('button', {
      name: 'Ver todas as pessoas do departamento',
    });
    expect(showAll.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(showAll);
    expect(showAll.getAttribute('aria-pressed')).toBe('true');
    expect(pickChip('Pessoa do Som')).toBeTruthy();
    expect(pickChip('Pessoa Sem Função')).toBeTruthy();

    fireEvent.click(pickChip('Pessoa do Som') as HTMLElement);
    expect(screen.queryByText('Pessoas do grupo Câmera')).toBeNull();
    const block = screen.getByTestId('group-block-2');
    expect(within(block).getByText('Pessoa do Som')).toBeTruthy();
    expect(within(block).getAllByText('Aguardando confirmação').length)
      .toBeGreaterThanOrEqual(1);

    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalled());
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.departments[0].positions[0].collaborators).toEqual([8]);
  });

  it('remove uma pessoa da vaga e deixa o lugar aberto', async () => {
    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Remover Pessoa Fictícia de Fotografia',
      }),
    );
    expect(
      screen.getByRole('button', { name: 'Escolher pessoa: Fotografia' }),
    ).toBeTruthy();
    expect(screen.queryByText('Pessoa Fictícia')).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalled());
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.departments[0].positions[0]).toMatchObject({
      id: 4,
      function: 10,
      team: 2,
      required_count: 1,
      collaborators: [],
    });
  });

  it('remove uma vaga aberta sem apagar a função nem as pessoas', async () => {
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      sections: [{
        ...schedulingScaleFixture.sections[0],
        positions: [{
          ...schedulingScaleFixture.sections[0].positions[0],
          required_count: 3,
        }],
      }],
    });

    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);

    const block = screen.getByTestId('group-block-2');
    expect(
      within(block).getAllByRole('button', {
        name: 'Escolher pessoa: Fotografia',
      }),
    ).toHaveLength(2);

    fireEvent.click(
      within(block).getAllByRole('button', {
        name: 'Remover vaga aberta de Fotografia',
      })[0],
    );
    expect(
      within(block).getAllByRole('button', {
        name: 'Escolher pessoa: Fotografia',
      }),
    ).toHaveLength(1);
    expect(within(block).getByText('Pessoa Fictícia')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalled());
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.departments[0].positions[0]).toMatchObject({
      id: 4,
      required_count: 2,
      collaborators: [7],
    });
  });

  it('adiciona vaga pelos chips de função e mais pessoas na mesma função', async () => {
    const departmentWithTeams = {
      ...schedulingDepartmentDetailFixture,
      teams: [
        ...(schedulingDepartmentDetailFixture.teams ?? []),
        {
          id: 3,
          department: 1,
          name: 'Som',
          is_active: true,
          sort_order: 1,
        },
      ],
      functions: [
        { id: 10, department: 1, team: 2, name: 'Fotografia', is_active: true, sort_order: 0 },
        { id: 12, department: 1, team: 3, name: 'Operador de som', is_active: true, sort_order: 1 },
        { id: 11, department: 1, team: null, name: 'Mesa de som', is_active: true, sort_order: 2 },
      ],
    };
    apiMocks.listDepartments.mockResolvedValue([departmentWithTeams]);
    apiMocks.getDepartment.mockResolvedValue(departmentWithTeams);
    apiMocks.searchCandidates.mockResolvedValue(PEOPLE_BY_DEPARTMENT);
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      sections: [{
        ...schedulingScaleFixture.sections[0],
        positions: [],
      }],
    });

    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);

    expect(screen.getByTestId('group-block-2')).toBeTruthy();
    expect(screen.getByTestId('group-block-3')).toBeTruthy();
    expect(screen.getByTestId('group-block-none')).toBeTruthy();
    expect(
      within(screen.getByTestId('group-block-2')).getByText('Câmera'),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('group-block-3')).getByText('Som'),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('group-block-none')).getByText('Sem grupo'),
    ).toBeTruthy();

    fireEvent.click(
      within(screen.getByTestId('group-block-2')).getByRole('button', {
        name: 'Fotografia',
      }),
    );
    expect(
      within(screen.getByTestId('group-block-2')).getByRole('button', {
        name: 'Escolher pessoa: Fotografia',
      }),
    ).toBeTruthy();

    // Mais pessoas na mesma função: outro toque na função abre mais uma vaga.
    fireEvent.click(
      within(screen.getByTestId('group-block-2')).getByRole('button', {
        name: 'Fotografia',
      }),
    );
    expect(
      within(screen.getByTestId('group-block-2')).getAllByRole('button', {
        name: 'Escolher pessoa: Fotografia',
      }),
    ).toHaveLength(2);

    fireEvent.click(
      within(screen.getByTestId('group-block-3')).getByRole('button', {
        name: 'Operador de som',
      }),
    );
    fireEvent.click(
      within(screen.getByTestId('group-block-none')).getByRole('button', {
        name: 'Mesa de som',
      }),
    );
    expect(
      within(screen.getByTestId('group-block-3')).getByRole('button', {
        name: 'Escolher pessoa: Operador de som',
      }),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('group-block-none')).getByRole('button', {
        name: 'Escolher pessoa: Mesa de som',
      }),
    ).toBeTruthy();
    expect(screen.getByText('Momentos do culto')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalled());
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.departments[0].positions).toEqual([
      { function: 10, team: 2, required_count: 2, sort_order: 0, collaborators: [] },
      { function: 12, team: 3, required_count: 1, sort_order: 1, collaborators: [] },
      { function: 11, team: null, required_count: 1, sort_order: 2, collaborators: [] },
    ]);
  });

  it('escala o grupo sem duplicar e envia group_assignments', async () => {
    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);

    fireEvent.click(
      screen.getByRole('button', { name: 'Escalar grupo: Câmera' }),
    );
    const block = screen.getByTestId('group-block-2');
    expect(within(block).getAllByText('Aguardando confirmação').length)
      .toBeGreaterThanOrEqual(1);
    expect(
      within(block).getByRole('button', { name: /remover grupo/i }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: 'Escalar grupo: Câmera' }),
    ).toBeNull();
    expect(screen.getAllByText('Aguardando confirmação').length)
      .toBeGreaterThanOrEqual(1);

    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalled());
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.departments[0].group_assignments).toEqual([{ team: 2 }]);
  });

  it('remove grupo do culto direto, levando vagas e grupo-unidade para Departamentos', async () => {
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      sections: [{
        ...schedulingScaleFixture.sections[0],
        group_assignments: [{
          id: 88,
          team: 2,
          team_name: 'Câmera',
          status: 'PENDING',
          status_label: 'Aguardando confirmação',
          source: 'APP',
        }],
      }],
    });

    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);

    fireEvent.click(
      screen.getByRole('button', { name: 'Remover grupo: Câmera' }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Remover grupo: Câmera' }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Remover vaga de Fotografia' }),
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Escalar grupo: Câmera' }),
    ).toBeTruthy();
    expect(screen.getByTestId('editor-department-1')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalled());
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.departments[0].positions).toEqual([]);
    expect(payload.departments[0].group_assignments).toEqual([]);
  });

  it('remove grupo com vagas sem grupo-unidade e devolve o bloco para Departamentos', async () => {
    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);

    expect(screen.getByTestId('moment-team-2')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Remover grupo: Câmera' }),
    );
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByTestId('moment-team-2')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Remover vaga de Fotografia' }),
    ).toBeNull();
    const departmentCard = screen.getByTestId('editor-department-1');
    expect(within(departmentCard).getByTestId('group-block-2')).toBeTruthy();
    expect(within(departmentCard).getByText('Câmera')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Escalar grupo: Câmera' }),
    ).toBeTruthy();
  });

  it('mostra a ordem com setas e arrastar só para quem pode reordenar', async () => {
    const departmentWithTeams = {
      ...schedulingDepartmentDetailFixture,
      teams: [
        ...(schedulingDepartmentDetailFixture.teams ?? []),
        {
          id: 3,
          department: 1,
          name: 'Som',
          is_active: true,
          sort_order: 1,
        },
      ],
      functions: [
        { id: 10, department: 1, team: 2, name: 'Fotografia', is_active: true, sort_order: 0 },
        { id: 12, department: 1, team: 3, name: 'Operador de som', is_active: true, sort_order: 1 },
      ],
    };
    apiMocks.listDepartments.mockResolvedValue([departmentWithTeams]);
    apiMocks.getDepartment.mockResolvedValue(departmentWithTeams);
    apiMocks.searchCandidates.mockResolvedValue(PEOPLE_BY_DEPARTMENT);
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
      can_reorder_groups: true,
      service_roles: [],
    });
    const twoGroupScale = {
      ...schedulingScaleFixture,
      service_roles: [],
      can_reorder_groups: true,
      sections: [{
        ...schedulingScaleFixture.sections[0],
        positions: [
          ...schedulingScaleFixture.sections[0].positions,
          {
            id: 5,
            function: 12,
            function_name: 'Operador de som',
            team: 3,
            team_name: 'Som',
            required_count: 1,
            sort_order: 1,
            notes: '',
            participations: [],
          },
        ],
      }],
    };
    apiMocks.getScale.mockResolvedValue(twoGroupScale);

    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);

    expect(
      screen.getByText(/Use as setas para mudar a ordem dos Momentos do culto/i),
    ).toBeTruthy();
    expect(screen.queryByText(/servidor/i)).toBeNull();
    expect(screen.getByTestId('moment-team-2').textContent).toContain('1º');
    expect(screen.getByTestId('moment-team-3').textContent).toContain('2º');
    expect(
      screen.getByRole('button', { name: 'Arrastar Câmera para reordenar' }),
    ).toBeTruthy();
    expect(
      screen.queryByTestId('order-strip'),
    ).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: 'Mover Som para cima' }),
    );
    expect(screen.getByTestId('moment-team-3').textContent).toContain('1º');
    expect(screen.getByTestId('moment-team-2').textContent).toContain('2º');
    expect(screen.getByText('Som agora é o 1º momento.')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalled());
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.moment_order).toEqual([
      { kind: 'TEAM', id: 3 },
      { kind: 'TEAM', id: 2 },
    ]);
  });

  it('mostra Fora da ordem e permite reordenar a sequência com funções de culto', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
      can_manage_service_roles: true,
      can_reorder_groups: true,
      departments: [],
      service_roles: [
        {
          id: 9,
          name: 'Preletor',
          person: 'Pessoa Fictícia 6',
          target_type: 'MEMBER',
          member_id: 145,
          in_worship_order: true,
          presentation_order: 1,
          has_responsible: true,
        },
        {
          id: 10,
          name: 'Ofertório',
          person: 'Departamento · Missões',
          target_type: 'DEPARTMENT',
          department_name: 'Missões',
          department_id: 5,
          in_worship_order: true,
          presentation_order: 2,
          has_responsible: true,
        },
        {
          id: 8,
          name: 'Dirigente',
          person: 'Departamento · Missões',
          target_type: 'DEPARTMENT',
          department_name: 'Missões',
          department_id: 5,
          in_worship_order: false,
          presentation_order: null,
          has_responsible: true,
        },
      ],
    });
    apiMocks.getScale.mockResolvedValue({
      id: null,
      activity: 101,
      status: 'DRAFT',
      status_label: 'Rascunho',
      version: 0,
      published_at: null,
      updated_at: null,
      exists: false,
      notes: '',
      sections: [],
      service_roles: [],
      can_manage: true,
      can_reorder_groups: true,
      order_items: [],
    });
    apiMocks.listDepartments.mockResolvedValue([]);

    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    const outside = screen.getByTestId('editor-outside-order');
    expect(within(outside).getByText('Fora da ordem')).toBeTruthy();
    expect(within(outside).getByText('Dirigente')).toBeTruthy();
    expect(
      screen.getAllByTestId('service-role-moment-row').length,
    ).toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Preletor')).toBeTruthy();
    expect(screen.getByText('Ofertório')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: 'Mover Preletor para baixo' }),
    );
    expect(screen.getByText('Preletor agora é o 2º momento.')).toBeTruthy();
  });

  it('não mostra setas de ordem quando só há leitura', async () => {
    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);

    expect(
      screen.queryByRole('button', { name: /mover .* para (cima|baixo)/i }),
    ).toBeNull();
    expect(
      screen.getByText('A ordem é definida por quem dirige o culto.'),
    ).toBeTruthy();
  });

  it('mostra o escopo do grupo, o aviso de contexto e sem cópia no editor', async () => {
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      can_manage: false,
      managed_team_ids: [2],
    });

    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByText(/Você está editando a escala do grupo Câmera/i),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Você está editando a escala do grupo Câmera. As alterações valem para quem consulta assim que você salvar.',
      ),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Grupo')).toBeNull();
    expect(screen.queryByText('Adicionar departamento')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ações do departamento Mídia Fictícia',
      }),
    );
    expect(await screen.findByRole('menuitem', {
      name: 'Adicionar pessoa ao grupo',
    })).toBeTruthy();
    expect(screen.queryByText(/sem conta/i)).toBeNull();
    expect(
      screen.queryByRole('button', { name: /copiar de outra atividade/i }),
    ).toBeNull();
  });

  it('salva sem erro ao remover o último departamento quando há funções de culto', async () => {
    apiMocks.saveScale.mockResolvedValue({
      ...schedulingScaleFixture,
      sections: [],
    });
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ações do departamento Mídia Fictícia',
      }),
    );
    fireEvent.click(await screen.findByRole('menuitem', {
      name: /remover departamento da escala/i,
    }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(
      screen.queryByTestId('editor-department-1'),
    ).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalledTimes(1));
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.departments).toEqual([]);
    expect(
      screen.queryByText('Remover a escala desta atividade?'),
    ).toBeNull();
    expect(
      screen.queryByText(/esta lista não pode estar vazia/i),
    ).toBeNull();
  });

  it('pede confirmação ao salvar quando não sobra departamento nem função de culto', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
      service_roles: [],
    });
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      service_roles: [],
    });
    apiMocks.saveScale.mockResolvedValue({
      ...schedulingScaleFixture,
      id: null,
      exists: false,
      sections: [],
      service_roles: [],
    });
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ações do departamento Mídia Fictícia',
      }),
    );
    fireEvent.click(await screen.findByRole('menuitem', {
      name: /remover departamento da escala/i,
    }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );

    const confirmTitle = await screen.findByText(
      'Remover a escala desta atividade?',
    );
    const dialog = confirmTitle.closest('[role="dialog"]') as HTMLElement;
    expect(dialog).toBeTruthy();
    expect(within(dialog).getByText(
      'A atividade volta a “Escala não montada”.',
    )).toBeTruthy();
    expect(apiMocks.saveScale).not.toHaveBeenCalled();
    fireEvent.click(
      within(dialog).getByRole('button', { name: /remover escala/i }),
    );

    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalledTimes(1));
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.departments).toEqual([]);
    expect(
      await screen.findByText('Escala removida desta atividade.'),
    ).toBeTruthy();
    expect(
      screen.queryByText(/esta lista não pode estar vazia/i),
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: /publicar escala/i }),
    ).toHaveProperty('disabled', true);
  });

  it('adiciona dois departamentos em sequência no editor', async () => {
    const louvorDepartment = {
      ...schedulingDepartmentDetailFixture,
      id: 2,
      name: 'Louvor Fictício',
      teams: [],
      functions: [],
      collaborators: [],
    };
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
      departments: [],
      service_roles: [],
    });
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      id: null,
      exists: false,
      sections: [],
    });
    apiMocks.listDepartments.mockResolvedValue([
      schedulingDepartmentDetailFixture,
      louvorDepartment,
    ]);
    apiMocks.getDepartment.mockImplementation(async (departmentId: number) => (
      departmentId === 2
        ? louvorDepartment
        : schedulingDepartmentDetailFixture
    ));

    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao culto' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Mídia Fictícia' }),
    );
    expect(
      screen.getByTestId('editor-department-1'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Louvor Fictício' }));
    expect(
      await screen.findByTestId('editor-department-2'),
    ).toBeTruthy();
    expect(
      screen.getByTestId('editor-department-1'),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalledTimes(1));
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(
      payload.departments.map(
        (department: { department: number }) => department.department,
      ),
    ).toEqual([1, 2]);
  });

  it('mostra o estado vazio quando o grupo não tem funções e adiciona pessoa manual', async () => {
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      can_manage: false,
      managed_team_ids: [2],
      functions: [],
    });
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      sections: [{
        ...schedulingScaleFixture.sections[0],
        positions: [],
      }],
    });
    const baseCandidate = schedulingCandidatesFixture.collaborators[0];
    const newCandidate = {
      ...baseCandidate,
      id: 9,
      member: null,
      name: 'Pessoa Manual Fictícia',
      source: 'MANUAL' as const,
      has_account: false,
      team: 2,
      team_name: 'Câmera',
      functions: [],
    };
    let calls = 0;
    apiMocks.searchCandidates.mockImplementation(async () => {
      calls += 1;
      return calls === 1
        ? {
          collaborators: [{ ...baseCandidate, team: 2, team_name: 'Câmera' }],
          directory: [],
        }
        : {
          collaborators: [
            { ...baseCandidate, team: 2, team_name: 'Câmera' },
            newCandidate,
          ],
          directory: [],
        };
    });

    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByText(/Você está editando a escala do grupo Câmera/i),
    ).toBeTruthy();
    expect(
      screen.getByText('Mídia Fictícia ainda sem vagas'),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', {
        name: /cadastrar funções em mídia fictícia/i,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /concluir edição/i }),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Ações do departamento Mídia Fictícia',
      }),
    );
    fireEvent.click(await screen.findByRole('menuitem', {
      name: 'Adicionar pessoa ao grupo',
    }));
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

    await waitFor(() => expect(apiMocks.createCollaborator).toHaveBeenCalledWith(
      1,
      {
        manual_name: 'Pessoa Manual Fictícia',
        manual_phone: '',
        team: 2,
        functions: [],
      },
    ));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(await screen.findByText('Pessoa salva.')).toBeTruthy();
    await waitFor(() => expect(apiMocks.searchCandidates).toHaveBeenCalledTimes(2));
  });

  it('mantém a vaga aberta para substituir pessoa com ausência avisada', async () => {
    apiMocks.searchCandidates.mockResolvedValue(PEOPLE_BY_DEPARTMENT);
    const basePosition = schedulingScaleFixture.sections[0].positions[0];
    const baseParticipation = basePosition.participations[0];
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      sections: [{
        ...schedulingScaleFixture.sections[0],
        positions: [{
          ...basePosition,
          required_count: 2,
          participations: [
            {
              ...baseParticipation,
              id: 55,
              collaborator: 7,
              collaborator_name: 'Pessoa Fictícia',
              status: 'CONFIRMED',
              status_label: 'Confirmada',
            },
            {
              ...baseParticipation,
              id: 56,
              collaborator: 99,
              collaborator_name: 'Pessoa Ausente',
              status: 'ABSENCE_NOTICED',
              status_label: 'Ausência avisada',
            },
          ],
        }],
      }],
    });

    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);

    const block = screen.getByTestId('group-block-2');
    expect(within(block).getByText('Ausência avisada')).toBeTruthy();
    expect(
      within(block).queryByText(/convite|aceite|aprovação|cobertura/i),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /convidar|aprovar|aceitar|recusar/i }),
    ).toBeNull();
    // A vaga não fica duplicada como placeholder: a substituição fica na
    // própria linha da pessoa ausente.
    expect(
      within(block).queryByRole('button', {
        name: 'Escolher pessoa: Fotografia',
      }),
    ).toBeNull();
    fireEvent.click(
      within(block).getByRole('button', {
        name: 'Escalar substituto: Pessoa Ausente',
      }),
    );
    expect(screen.getByText('Pessoas do grupo Câmera')).toBeTruthy();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Pessoa Sem Função no Grupo' }),
    );
    expect(
      within(block).queryByRole('button', {
        name: 'Escolher pessoa: Fotografia',
      }),
    ).toBeNull();
    // O registro anterior fica preservado no backend; na vaga aparece a
    // pessoa nova com a nota "Substituindo <nome>".
    expect(within(block).queryByText('Ausência avisada')).toBeNull();
    expect(within(block).queryByText('Pessoa Ausente')).toBeNull();
    expect(
      within(block).getByText('Substituindo Pessoa Ausente'),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalled());
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.departments[0].positions[0]).toMatchObject({
      required_count: 2,
      collaborators: [7, 10],
      substitutions: [{ original: 99, substitute: 10 }],
    });
  });

  it('abre o seletor da vaga aberta ao vir do detalhe com slot', async () => {
    routerQuery.slot = '4';
    apiMocks.searchCandidates.mockResolvedValue(PEOPLE_BY_DEPARTMENT);
    const basePosition = schedulingScaleFixture.sections[0].positions[0];
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      sections: [{
        ...schedulingScaleFixture.sections[0],
        positions: [{
          ...basePosition,
          required_count: 2,
        }],
      }],
    });

    renderWithProviders(<EscalaAtividadePage />);

    expect(await screen.findByText('Pessoas do grupo Câmera')).toBeTruthy();
    expect(
      await screen.findByRole('button', { name: 'Pessoa Sem Função no Grupo' }),
    ).toBeTruthy();
  });
});
