import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import {
  schedulingActivityDetailFixture,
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

const configuredDepartment = {
  ...schedulingDepartmentDetailFixture,
  id: 1,
  name: 'Louvor Fictício',
  can_manage: true,
  teams: [
    {
      id: 2,
      department: 1,
      name: 'Câmera',
      is_active: true,
      sort_order: 0,
    },
    {
      id: 3,
      department: 1,
      name: 'Grupo Inativo',
      is_active: false,
      sort_order: 1,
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
    {
      id: 12,
      department: 1,
      team: null,
      name: 'Não usada',
      is_active: true,
      sort_order: 2,
      used_in_activities: false,
      default_required_count: 1,
      rotation_enabled: true,
    },
    {
      id: 13,
      department: 1,
      team: null,
      name: 'Inativa',
      is_active: false,
      sort_order: 3,
      used_in_activities: true,
      default_required_count: 3,
      rotation_enabled: true,
    },
    {
      id: 14,
      department: 1,
      team: 3,
      name: 'Grupo inativo',
      is_active: true,
      sort_order: 4,
      used_in_activities: true,
      default_required_count: 4,
      rotation_enabled: true,
    },
  ],
  collaborators: [],
};

const secondDepartment = {
  ...schedulingDepartmentDetailFixture,
  id: 2,
  name: 'Mídia Fictícia',
  can_manage: true,
  teams: [],
  functions: [
    {
      id: 20,
      department: 2,
      team: null,
      name: 'Fotografia',
      is_active: true,
      sort_order: 0,
      used_in_activities: true,
      default_required_count: 1,
      rotation_enabled: true,
    },
  ],
  collaborators: [],
};

const emptyScale = {
  ...schedulingScaleFixture,
  id: null,
  exists: false,
  sections: [],
  service_roles: [],
};

describe('editor de escala — rodízio de pessoas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routerQuery.id = '101';
    routerQuery.edit = '1';
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
      can_manage_service_roles: false,
      departments: [],
      service_roles: [],
    });
    apiMocks.getScale.mockResolvedValue(emptyScale);
    apiMocks.listDepartments.mockResolvedValue([configuredDepartment]);
    apiMocks.getDepartment.mockImplementation(
      async (departmentId: number) => (
        departmentId === 2 ? secondDepartment : configuredDepartment
      ),
    );
    apiMocks.searchCandidates.mockResolvedValue({
      collaborators: [],
      directory: [],
    });
    apiMocks.suggestRotation.mockResolvedValue({ items: [] });
    apiMocks.saveScale.mockImplementation(async () => schedulingScaleFixture);
    apiMocks.publishScale.mockResolvedValue(schedulingScaleFixture);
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
    apiMocks.overview.mockResolvedValue({
      month: '2026-12',
      scope: { type: 'department', department: 1 },
      version: 1,
      updated_at: null,
      summary: { activities: 0, attention: 0, ready: 0 },
      activities: [],
    });
    apiMocks.createCollaborator.mockResolvedValue({ id: 9 });
    apiMocks.updateCollaborator.mockResolvedValue({ id: 7 });
    apiMocks.previewImport.mockResolvedValue({});
    apiMocks.commitImport.mockResolvedValue({});
    apiMocks.copyScale.mockResolvedValue({});
    apiMocks.copyPreview.mockRejectedValue(new Error('sem origem'));
    apiMocks.copyCandidates.mockResolvedValue({
      month: '2026-12',
      latest_id: null,
      results: [],
    });
  });

  it('adiciona departamento com vagas das funções usadas e preenche pelo rodízio', async () => {
    apiMocks.suggestRotation.mockResolvedValue({
      items: [{
        function: 10,
        rotation_enabled: true,
        suggested: [
          { collaborator_id: 21, name: 'Pessoa Rodízio A' },
          { collaborator_id: 22, name: 'Pessoa Rodízio B' },
        ],
      }],
    });

    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao culto' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Louvor Fictício' }),
    );

    await waitFor(() => expect(apiMocks.suggestRotation).toHaveBeenCalledWith(
      101,
      {
        department: 1,
        items: [{
          function: 10,
          count: 2,
          exclude_collaborator_ids: [],
        }],
      },
    ));
    expect(await screen.findByText('Pessoa Rodízio A')).toBeTruthy();
    expect(screen.getByText('Pessoa Rodízio B')).toBeTruthy();
    expect(screen.getByText('Sugestões preencheram 2 vagas.')).toBeTruthy();

    const group = screen.getByTestId('group-block-2');
    expect(within(group).getAllByText('Aguardando confirmação')).toHaveLength(
      2,
    );
    const ungrouped = screen.getByTestId('group-block-none');
    expect(within(ungrouped).getAllByText('Mesa de som').length)
      .toBeGreaterThanOrEqual(1);
    expect(within(ungrouped).getByRole('button', {
      name: 'Escolher pessoa: Mesa de som',
    })).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalledTimes(1));
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    const section = payload.departments[0];
    expect(section.department).toBe(1);
    expect(
      section.positions.map((position: {
        function: number;
        required_count: number;
        team: number | null;
        collaborators: number[];
      }) => ({
        function: position.function,
        required_count: position.required_count,
        team: position.team,
        collaborators: position.collaborators,
      })),
    ).toEqual([
      { function: 10, required_count: 2, team: 2, collaborators: [21, 22] },
      { function: 11, required_count: 1, team: null, collaborators: [] },
    ]);
  });

  it('aumentar a quantidade completa pelo rodízio mantendo quem já está', async () => {
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      service_roles: [],
      sections: [{
        id: 3,
        department: 1,
        department_name: 'Louvor Fictício',
        notes: '',
        positions: [{
          id: 4,
          function: 10,
          function_name: 'Vocal',
          team: 2,
          team_name: 'Câmera',
          required_count: 2,
          sort_order: 0,
          notes: '',
          participations: [{
            id: 55,
            collaborator: 21,
            collaborator_name: 'Pessoa Confirmada',
            collaborator_photo: null,
            status: 'CONFIRMED',
            status_label: 'Confirmada',
            source: 'LEADER',
          }],
        }],
      }],
    });
    apiMocks.suggestRotation.mockResolvedValue({
      items: [{
        function: 10,
        rotation_enabled: true,
        suggested: [
          { collaborator_id: 22, name: 'Pessoa Rodízio C' },
          { collaborator_id: 23, name: 'Pessoa Rodízio D' },
        ],
      }],
    });

    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);
    const group = screen.getByTestId('group-block-2');
    fireEvent.click(within(group).getByRole('button', { name: 'Vocal' }));

    await waitFor(() => expect(apiMocks.suggestRotation).toHaveBeenCalledWith(
      101,
      {
        department: 1,
        items: [{
          function: 10,
          count: 2,
          exclude_collaborator_ids: [21],
        }],
      },
    ));
    expect(await screen.findByText('Pessoa Confirmada')).toBeTruthy();
    expect(await screen.findByText('Pessoa Rodízio C')).toBeTruthy();
    expect(screen.getByText('Pessoa Rodízio D')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalledTimes(1));
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.departments[0].positions[0]).toMatchObject({
      id: 4,
      function: 10,
      required_count: 3,
      collaborators: [21, 22, 23],
    });
  });

  it('aumentar quantidade com pessoa ausente completa só a vaga nova', async () => {
    apiMocks.getScale.mockResolvedValue({
      ...schedulingScaleFixture,
      service_roles: [],
      sections: [{
        id: 3,
        department: 1,
        department_name: 'Louvor Fictício',
        notes: '',
        positions: [{
          id: 4,
          function: 10,
          function_name: 'Vocal',
          team: 2,
          team_name: 'Câmera',
          required_count: 2,
          sort_order: 0,
          notes: '',
          participations: [
            {
              id: 55,
              collaborator: 21,
              collaborator_name: 'Pessoa Confirmada',
              collaborator_photo: null,
              status: 'CONFIRMED',
              status_label: 'Confirmada',
              source: 'LEADER',
            },
            {
              id: 56,
              collaborator: 22,
              collaborator_name: 'Pessoa Ausente',
              collaborator_photo: null,
              status: 'ABSENCE_NOTICED',
              status_label: 'Ausência avisada',
              source: 'LEADER',
            },
          ],
        }],
      }],
    });
    apiMocks.suggestRotation.mockResolvedValue({
      items: [{
        function: 10,
        rotation_enabled: true,
        suggested: [
          { collaborator_id: 23, name: 'Pessoa Rodízio E' },
        ],
      }],
    });

    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);
    const group = screen.getByTestId('group-block-2');
    fireEvent.click(within(group).getByRole('button', { name: 'Vocal' }));

    await waitFor(() => expect(apiMocks.suggestRotation).toHaveBeenCalledWith(
      101,
      {
        department: 1,
        items: [{
          function: 10,
          count: 1,
          exclude_collaborator_ids: [21, 22],
        }],
      },
    ));
    expect(await screen.findByText('Pessoa Rodízio E')).toBeTruthy();
    expect(screen.getByText('Pessoa Ausente')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalledTimes(1));
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.departments[0].positions[0]).toMatchObject({
      id: 4,
      function: 10,
      required_count: 3,
      collaborators: [21, 22, 23],
    });
  });

  it('remover pessoa sugerida deixa a vaga aberta, sem novo preenchimento', async () => {
    apiMocks.suggestRotation.mockResolvedValue({
      items: [{
        function: 10,
        rotation_enabled: true,
        suggested: [
          { collaborator_id: 21, name: 'Pessoa Rodízio A' },
          { collaborator_id: 22, name: 'Pessoa Rodízio B' },
        ],
      }],
    });

    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao culto' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Louvor Fictício' }),
    );
    expect(await screen.findByText('Pessoa Rodízio A')).toBeTruthy();
    expect(apiMocks.suggestRotation).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', {
      name: 'Remover Pessoa Rodízio A de Vocal',
    }));
    await waitFor(() => expect(
      screen.queryByText('Pessoa Rodízio A'),
    ).toBeNull());
    expect(screen.getByText('Pessoa Rodízio B')).toBeTruthy();
    expect(screen.getByRole('button', {
      name: 'Escolher pessoa: Vocal',
    })).toBeTruthy();
    expect(apiMocks.suggestRotation).toHaveBeenCalledTimes(1);
  });

  it('falha do rodízio mantém as vagas abertas e permite salvar', async () => {
    apiMocks.suggestRotation.mockRejectedValue(new Error('indisponível'));

    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao culto' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Louvor Fictício' }),
    );

    await waitFor(() => expect(apiMocks.suggestRotation).toHaveBeenCalled());
    expect(screen.getAllByRole('button', {
      name: 'Escolher pessoa: Vocal',
    })).toHaveLength(2);
    expect(screen.getByRole('button', {
      name: 'Escolher pessoa: Mesa de som',
    })).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: /salvar alterações/i }),
    );
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalledTimes(1));
    const [, payload] = apiMocks.saveScale.mock.calls[0];
    expect(payload.departments[0].positions.map(
      (position: { collaborators: number[] }) => position.collaborators,
    )).toEqual([[], []]);
  });

  it('exclui do pedido quem já está no rascunho ao adicionar outro departamento', async () => {
    apiMocks.listDepartments.mockResolvedValue([
      configuredDepartment,
      secondDepartment,
    ]);
    apiMocks.suggestRotation.mockImplementation(
      async (
        _activityId: number,
        payload: {
          department: number;
          items: Array<{
            function: number;
            count: number;
            exclude_collaborator_ids: number[];
          }>;
        },
      ) => {
        if (payload.department === 1) {
          return {
            items: [{
              function: 10,
              rotation_enabled: true,
              suggested: [
                { collaborator_id: 21, name: 'Pessoa Rodízio A' },
                { collaborator_id: 22, name: 'Pessoa Rodízio B' },
              ],
            }],
          };
        }
        return {
          items: [{
            function: 20,
            rotation_enabled: true,
            suggested: [
              { collaborator_id: 23, name: 'Pessoa Rodízio E' },
            ],
          }],
        };
      },
    );

    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao culto' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Louvor Fictício' }),
    );
    expect(await screen.findByText('Pessoa Rodízio A')).toBeTruthy();
    expect(screen.getByText('Pessoa Rodízio B')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: 'Mídia Fictícia' }),
    );
    await waitFor(() => expect(apiMocks.suggestRotation).toHaveBeenCalledTimes(
      2,
    ));
    expect(apiMocks.suggestRotation.mock.calls[1]).toEqual([
      101,
      {
        department: 2,
        items: [{
          function: 20,
          count: 1,
          exclude_collaborator_ids: [21, 22],
        }],
      },
    ]);
    expect(await screen.findByText('Pessoa Rodízio E')).toBeTruthy();
    expect(screen.getByTestId('editor-department-1')).toBeTruthy();
    expect(screen.getByTestId('editor-department-2')).toBeTruthy();
  });
});
