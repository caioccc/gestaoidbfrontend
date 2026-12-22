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
  copyScale: vi.fn(),
  overview: vi.fn(),
  createCollaborator: vi.fn(),
  updateCollaborator: vi.fn(),
  previewImport: vi.fn(),
  commitImport: vi.fn(),
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas/atividade/[id]',
    query: { id: '101', edit: '1' },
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
    getActivity: apiMocks.getActivity,
    getScale: apiMocks.getScale,
    listDepartments: apiMocks.listDepartments,
    getDepartment: apiMocks.getDepartment,
    searchCandidates: apiMocks.searchCandidates,
    saveScale: apiMocks.saveScale,
    publishScale: apiMocks.publishScale,
    copyScale: apiMocks.copyScale,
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

describe('editor da escala na página da atividade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it('carrega funções, vagas e pessoas da escala', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByRole('heading', { name: /editar escala/i }),
    ).toBeTruthy();
    expect(screen.getByText('Mídia Fictícia')).toBeTruthy();
    expect(screen.getByDisplayValue('Fotografia')).toBeTruthy();
    expect(screen.getByDisplayValue('Câmera')).toBeTruthy();
    expect(screen.getAllByText('Pessoa Fictícia').length)
      .toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByRole('button', { name: /salvar rascunho/i }),
    ).toHaveLength(1);
    expect(
      screen.queryByRole('button', { name: /salvar esta seção/i }),
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: /adicionar pessoa ao departamento/i }),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /publicar escala/i }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('link', { name: /voltar para a escala do mês/i }),
    ).toBeNull();
    expect(
      screen.getByRole('link', { name: /voltar para a atividade/i }),
    ).toBeTruthy();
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

    await screen.findByRole('heading', { name: /montar escala/i });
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

  it('salva o rascunho com funções, vagas e pessoas', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /editar escala/i });
    fireEvent.click(
      screen.getByRole('button', { name: /salvar rascunho/i }),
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
          required_count: 1,
          collaborators: [7],
        },
      ],
    });
    expect(payload.service_roles).toBeUndefined();
  });

  it('publica com aviso de pendência, sem dizer que está tudo pronto', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /editar escala/i });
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
      screen.getByText(/aguardando confirmação/i),
    ).toBeTruthy();
    expect(screen.queryByText('Tudo pronto')).toBeNull();
  });

  it('salva sem exceção de capacitação e não oferece continuar mesmo assim', async () => {
    apiMocks.saveScale.mockRejectedValueOnce({
      status: 422,
      code: 'scheduling.competency_required',
      detail: 'A função Fotografia exige competência.',
    });

    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /editar escala/i });
    expect(screen.queryByText(/capacitação|competência/i)).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: /salvar rascunho/i }),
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

    await screen.findByRole('heading', { name: /editar escala/i });
    expect(
      screen.getByText(/passam a valer para quem consulta assim que você salva/i),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /publicar escala/i }),
    ).toBeNull();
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

  it('pede confirmação com verbo específico ao remover departamento da escala', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /editar escala/i });
    fireEvent.click(
      screen.getByRole('button', { name: /remover departamento/i }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Remover Mídia Fictícia da escala?'),
    ).toBeTruthy();
    fireEvent.click(
      within(dialog).getByRole('button', { name: /cancelar/i }),
    );
    expect(screen.getByDisplayValue('Fotografia')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /remover departamento/i }),
    );
    const confirmDialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(confirmDialog).getByRole('button', {
        name: /remover departamento/i,
      }),
    );
    expect(screen.queryByDisplayValue('Fotografia')).toBeNull();
  });

  it('pede confirmação com verbo específico ao remover vaga', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /editar escala/i });
    fireEvent.click(screen.getByRole('button', { name: /remover vaga/i }));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Remover a vaga de Fotografia?'),
    ).toBeTruthy();
    fireEvent.click(
      within(dialog).getByRole('button', { name: /remover vaga/i }),
    );
    expect(screen.queryByDisplayValue('Fotografia')).toBeNull();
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
      await screen.findByRole('heading', { name: /editar escala/i }),
    ).toBeTruthy();
    expect(screen.getByText('Missões Fictícia')).toBeTruthy();
    expect(apiMocks.getDepartment).toHaveBeenCalledWith(4);
    expect(
      screen.getAllByRole('button', { name: /remover departamento/i }),
    ).toHaveLength(2);
  });

  it('filtra pessoas pela função/grupo da vaga e oferece ver todas', async () => {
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
          participations: [{
            ...schedulingScaleFixture.sections[0].positions[0].participations[0],
            collaborator: 7,
            collaborator_name: 'Pessoa Fictícia',
          }],
        }],
      }],
    });
    apiMocks.searchCandidates.mockResolvedValue({
      collaborators: [
        {
          id: 7, department: 1, member: 42, name: 'Pessoa Fictícia',
          source: 'MEMBER', has_account: true, is_active: true,
          team: 2, team_name: 'Câmera', photo_url: null,
          functions: [{ function: 10, function_name: 'Fotografia', is_primary: true, is_active: true }],
        },
        {
          id: 8, department: 1, member: 43, name: 'Pessoa do Som',
          source: 'MEMBER', has_account: true, is_active: true,
          team: 3, team_name: 'Som', photo_url: null,
          functions: [{ function: 12, function_name: 'Operador de som', is_primary: true, is_active: true }],
        },
        {
          id: 9, department: 1, member: 44, name: 'Pessoa Sem Função',
          source: 'MEMBER', has_account: true, is_active: true,
          team: null, team_name: '', photo_url: null, functions: [],
        },
      ],
      directory: [],
    });

    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByRole('heading', { name: /editar escala/i });

    const toggle = screen.getByRole('checkbox', {
      name: /ver todas as pessoas do departamento/i,
    });
    expect(toggle).toBeTruthy();
    const peopleInput = screen.getAllByLabelText('Pessoas')
      .find((element) => element.tagName === 'INPUT') as HTMLInputElement;
    const optionTexts = () => Array.from(
      document.querySelectorAll('[role="option"]'),
    ).map((element) => element.textContent);
    fireEvent.click(peopleInput);
    expect(screen.getAllByText('Pessoa Fictícia · Câmera').length)
      .toBeGreaterThanOrEqual(1);
    expect(optionTexts()).not.toContain('Pessoa do Som · Som');
    expect(optionTexts()).not.toContain('Pessoa Sem Função');

    fireEvent.click(toggle);
    fireEvent.click(peopleInput);
    await waitFor(() => expect(optionTexts())
      .toContain('Pessoa do Som · Som'));
    expect(optionTexts()).toContain('Pessoa Sem Função');
  });

  it('preenche o grupo ao escolher uma função de grupo', async () => {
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
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      sections: [{
        ...schedulingScaleFixture.sections[0],
        positions: [{
          ...schedulingScaleFixture.sections[0].positions[0],
          function: 11,
          function_name: 'Mesa de som',
          team: null,
          team_name: '',
          participations: [],
        }],
      }],
    });

    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByRole('heading', { name: /editar escala/i });

    const functionInput = screen.getByDisplayValue('Mesa de som');
    fireEvent.click(functionInput);
    const option = Array.from(
      document.querySelectorAll('[role="option"]'),
    ).find((element) => element.textContent === 'Operador de som');
    expect(option).toBeTruthy();
    fireEvent.click(option as Element);

    await waitFor(() => (
      expect((screen.getByDisplayValue('Som') as HTMLInputElement).value)
        .toBe('Som')
    ));
  });

  it('adiciona grupo inteiro e envia group_assignments ao salvar', async () => {
    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByRole('heading', { name: /editar escala/i });

    fireEvent.click(
      screen.getByRole('button', { name: /adicionar grupo inteiro/i }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /salvar rascunho/i }),
    );

    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalled());
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.departments[0].group_assignments).toEqual([{ team: 2 }]);
  });

  it('remove grupo inteiro com confirmação e verbos específicos', async () => {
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
    await screen.findByRole('heading', { name: /editar escala/i });

    fireEvent.click(
      screen.getByRole('button', { name: /remover grupo.*câmera/i }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Remover o grupo Câmera da escala?'),
    ).toBeTruthy();
    fireEvent.click(
      within(dialog).getByRole('button', { name: /remover grupo/i }),
    );
    expect(
      screen.queryByRole('button', { name: /remover grupo.*câmera/i }),
    ).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: /salvar rascunho/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalled());
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.departments[0].group_assignments).toEqual([]);
  });

  it('mostra o escopo do grupo e explica o que copiar da escala anterior', async () => {
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      can_manage: false,
      managed_team_ids: [2],
    });

    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByRole('heading', { name: /editar escala do grupo/i }),
    ).toBeTruthy();
    expect(
      screen.getByText(/edita apenas as vagas e pessoas do seu grupo/i),
    ).toBeTruthy();
    expect(screen.getByText('Mostrando apenas o grupo Câmera.'))
      .toBeTruthy();
    expect(screen.getByText('Grupo: Câmera')).toBeTruthy();
    expect(screen.queryByLabelText('Grupo')).toBeNull();
    expect(screen.queryByText('Adicionar departamento')).toBeNull();
    expect(
      screen.getByRole('button', { name: /adicionar pessoa ao grupo/i }),
    ).toBeTruthy();
    expect(
      screen.queryByText(/sem conta/i),
    ).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: /copiar escala anterior/i }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(/voltam como aguardando confirmação/i),
    ).toBeTruthy();
  });

  it('adiciona pessoa manual ao grupo e mostra a pessoa na lista do editor', async () => {
    apiMocks.getDepartment.mockResolvedValue({
      ...schedulingDepartmentDetailFixture,
      can_manage: false,
      managed_team_ids: [2],
      functions: [],
    });
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      sections: [
        {
          ...schedulingScaleFixture.sections[0],
          positions: [],
        },
      ],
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
      await screen.findByRole('heading', { name: /editar escala do grupo/i }),
    ).toBeTruthy();
    expect(screen.getByText('Pessoas do grupo')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /adicionar pessoa ao grupo/i }),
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
    expect(
      await screen.findByText('Pessoa Manual Fictícia · Câmera'),
    ).toBeTruthy();
    expect(await screen.findByText('Pessoa salva.')).toBeTruthy();
  });
});
