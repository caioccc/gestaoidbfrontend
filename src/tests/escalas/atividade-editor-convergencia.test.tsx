import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import {
  schedulingActivityDetailFixture,
  schedulingDepartmentDetailFixture,
  schedulingScaleFixture,
} from '../../test/schedulingFixtures';
import type {
  SchedulingActivityDetail,
  SchedulingServiceRoleView,
} from '../../types/scheduling';

const apiMocks = vi.hoisted(() => ({
  getActivity: vi.fn(),
  getScale: vi.fn(),
  listDepartments: vi.fn(),
  getDepartment: vi.fn(),
  searchCandidates: vi.fn(),
  saveScale: vi.fn(),
  publishScale: vi.fn(),
  reorderActivity: vi.fn(),
  reverseActivityRoles: vi.fn(),
  updateActivity: vi.fn(),
  searchServiceRolePeople: vi.fn(),
  suggestRotation: vi.fn(),
  copyPreview: vi.fn(),
  copyCandidates: vi.fn(),
  copyScale: vi.fn(),
  overview: vi.fn(),
  createCollaborator: vi.fn(),
  updateCollaborator: vi.fn(),
  previewImport: vi.fn(),
  commitImport: vi.fn(),
  confirmOnBehalf: vi.fn(),
  undoConfirmOnBehalf: vi.fn(),
  noticeAbsence: vi.fn(),
  confirmGroupAssignment: vi.fn(),
  noticeGroupAssignmentAbsence: vi.fn(),
  confirmDepartmentAssignment: vi.fn(),
  noticeDepartmentAssignmentAbsence: vi.fn(),
  acknowledgePending: vi.fn(),
  undoPendingAcknowledgment: vi.fn(),
}));

const routerState = vi.hoisted(() => ({
  query: { id: '101', edit: '1' } as Record<string, string>,
  push: vi.fn(),
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas/atividade/[id]',
    query: routerState.query,
    push: routerState.push,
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
    }) => ReactModule.createElement('a', { href, ...props }, children),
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
    reorderActivity: apiMocks.reorderActivity,
    updateActivity: apiMocks.updateActivity,
    searchServiceRolePeople: apiMocks.searchServiceRolePeople,
    suggestRotation: apiMocks.suggestRotation,
    copyPreview: apiMocks.copyPreview,
    copyCandidates: apiMocks.copyCandidates,
    copyScale: apiMocks.copyScale,
    overview: apiMocks.overview,
    createCollaborator: apiMocks.createCollaborator,
    updateCollaborator: apiMocks.updateCollaborator,
    previewImport: apiMocks.previewImport,
    commitImport: apiMocks.commitImport,
    confirmOnBehalf: apiMocks.confirmOnBehalf,
    undoConfirmOnBehalf: apiMocks.undoConfirmOnBehalf,
    noticeAbsence: apiMocks.noticeAbsence,
    confirmGroupAssignment: apiMocks.confirmGroupAssignment,
    noticeGroupAssignmentAbsence: apiMocks.noticeGroupAssignmentAbsence,
    confirmDepartmentAssignment: apiMocks.confirmDepartmentAssignment,
    noticeDepartmentAssignmentAbsence: apiMocks.noticeDepartmentAssignmentAbsence,
    acknowledgePending: apiMocks.acknowledgePending,
    undoPendingAcknowledgment: apiMocks.undoPendingAcknowledgment,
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

const MEDIA_DEPARTMENT = schedulingDepartmentDetailFixture;

function baseActivity(
  overrides: Partial<SchedulingActivityDetail> = {},
): SchedulingActivityDetail {
  return {
    ...schedulingActivityDetailFixture,
    can_manage_scale: true,
    can_manage_service_roles: true,
    can_reorder_groups: false,
    departments: [],
    service_roles: [],
    order_items: [],
    ...overrides,
  };
}

function baseScale(overrides: Record<string, unknown> = {}) {
  return {
    ...schedulingScaleFixture,
    sections: [],
    service_roles: [],
    order_items: [],
    ...overrides,
  };
}

function roleView(
  overrides: Partial<SchedulingServiceRoleView> = {},
): SchedulingServiceRoleView {
  return {
    id: 9,
    name: 'Preletor',
    person: 'Pessoa Fictícia 6',
    has_responsible: true,
    is_visitor: false,
    in_worship_order: true,
    member_id: 145,
    member_name: 'Pessoa Fictícia 6',
    team_id: null,
    department_id: null,
    assigned_member_id: null,
    manual_name: '',
    notes: '',
    presentation_order: 1,
    target_type: 'MEMBER',
    department_name: '',
    assigned_member_name: '',
    ...overrides,
  };
}

describe('editor convergente na página da atividade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routerState.query = { id: '101', edit: '1' };
    apiMocks.getActivity.mockResolvedValue(baseActivity());
    apiMocks.getScale.mockResolvedValue(baseScale());
    apiMocks.listDepartments.mockResolvedValue([MEDIA_DEPARTMENT]);
    apiMocks.getDepartment.mockResolvedValue(MEDIA_DEPARTMENT);
    apiMocks.searchCandidates.mockResolvedValue({
      collaborators: [],
      directory: [],
    });
    apiMocks.searchServiceRolePeople.mockResolvedValue([]);
    apiMocks.suggestRotation.mockResolvedValue({ items: [] });
    apiMocks.reorderActivity.mockResolvedValue({
      activity: 101,
      version: 1,
      order_items: [],
    });
    apiMocks.saveScale.mockResolvedValue(baseScale());
    apiMocks.publishScale.mockResolvedValue({
      ...baseScale(),
      status: 'PUBLISHED',
      status_label: 'Publicada',
      version: 1,
      warnings: [],
      official_url: 'https://exemplo.invalid/escalas',
    });
    apiMocks.updateActivity.mockImplementation(
      async (_id: number, payload: {
        service_roles?: Array<Record<string, unknown>>;
      }) => baseActivity({
        service_roles: (payload.service_roles ?? []).map((role, index) => ({
          id: 100 + index,
          name: String(role.name ?? ''),
          person: role.member ? 'Pessoa Fictícia 6' : '',
          member_id: (role.member as number | null) ?? null,
          team_id: (role.team as number | null) ?? null,
          department_id: (role.department as number | null) ?? null,
          assigned_member_id: (role.assigned_member as number | null) ?? null,
          assigned_manual_name: String(role.assigned_manual_name ?? ''),
          manual_name: String(role.manual_name ?? ''),
          notes: String(role.notes ?? ''),
          in_worship_order: role.in_worship_order !== false,
          has_responsible: true,
        })) as never,
      }),
    );
  });

  it('mantém o cabeçalho e a trilha ao editar no lugar e conclui a edição', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByText(/Você está editando a escala/i),
    ).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Culto da Noite Fictício' }),
    ).toBeTruthy();
    expect(
      screen.getByRole('navigation', { name: 'Trilha de navegação' }),
    ).toBeTruthy();
    expect(
      screen.queryByRole('heading', { name: /editar escala/i }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'Concluir edição' }),
    );
    await waitFor(() => expect(routerState.push).toHaveBeenCalledWith(
      '/escalas/atividade/101',
    ));
  });

  it('concluir edição vindo do departamento volta para o departamento', async () => {
    routerState.query = { id: '101', edit: '1', from: 'department:1' };
    apiMocks.getActivity.mockResolvedValue(baseActivity({
      departments: [schedulingActivityDetailFixture.departments[0]],
    }));
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(screen.getByRole('button', { name: 'Concluir edição' }));
    await waitFor(() => expect(routerState.push).toHaveBeenCalledWith(
      '/escalas/departamento/1',
    ));
  });

  it('pede decisão ao concluir com alterações não salvas', async () => {
    apiMocks.getActivity.mockResolvedValue(baseActivity({
      service_roles: [roleView()],
    }));
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    const row = screen.getByTestId('service-role-moment-row');
    fireEvent.click(within(row).getByRole('button', { name: 'Editar' }));
    fireEvent.change(screen.getByLabelText('Nome da função'), {
      target: { value: 'Preletor Atualizado' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Concluir edição' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Concluir edição?')).toBeTruthy();
    expect(within(dialog).getByText('Você tem alterações não salvas.'))
      .toBeTruthy();
    expect(within(dialog).getByRole('button', {
      name: 'Salvar e concluir',
    })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Descartar' }))
      .toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', {
      name: 'Continuar editando',
    }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText(/Você está editando a escala/i)).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Concluir edição' }));
    const again = await screen.findByRole('dialog');
    fireEvent.click(within(again).getByRole('button', {
      name: 'Salvar e concluir',
    }));
    await waitFor(() => expect(apiMocks.updateActivity).toHaveBeenCalled());
    expect(apiMocks.updateActivity.mock.calls[0][1]).toMatchObject({
      service_roles: [expect.objectContaining({
        id: 9,
        name: 'Preletor Atualizado',
        people: [{ member: 145 }],
      })],
    });
    await waitFor(() => expect(routerState.push).toHaveBeenCalledWith(
      '/escalas/atividade/101',
    ));
  });

  it('adiciona função sugerida, busca pessoa da igreja e salva funções antes da escala', async () => {
    const calls: string[] = [];
    apiMocks.getScale.mockResolvedValue(baseScale({
      id: null,
      exists: false,
    }));
    apiMocks.searchServiceRolePeople.mockResolvedValue([{
      id: 50,
      name: 'Ana Fictícia',
      photo_url: null,
      is_visitor: false,
    }]);
    apiMocks.updateActivity.mockImplementation(async () => {
      calls.push('patch');
      return baseActivity({
        service_roles: [roleView({
          id: 77,
          name: 'Preletor',
          person: 'Ana Fictícia',
          member_id: 50,
          member_name: 'Ana Fictícia',
        })],
      });
    });
    apiMocks.saveScale.mockImplementation(async () => {
      calls.push('put');
      return baseScale({
        exists: true,
        order_items: [{
          kind: 'SERVICE_ROLE',
          team: null,
          service_role: 77,
          name: 'Preletor',
          order: 1,
        }],
      });
    });
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao culto' }));
    const panel = await screen.findByTestId('add-to-service-panel');
    expect(within(panel).getByRole('button', { name: 'Adicionar Dirigente' }))
      .toBeTruthy();
    expect(within(panel).getByRole('button', { name: 'Adicionar Preletor' }))
      .toBeTruthy();
    expect(within(panel).getByRole('button', { name: 'Adicionar Ofertório' }))
      .toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', {
      name: 'Adicionar Preletor',
    }));
    const editor = await screen.findByTestId('service-role-inline-editor');
    expect(within(editor).getByDisplayValue('Preletor')).toBeTruthy();
    expect(within(editor).getByRole('switch', {
      name: /Entra na ordem do culto/i,
    })).toHaveProperty('checked', true);

    fireEvent.change(within(editor).getByLabelText('Buscar pessoa da igreja'), {
      target: { value: 'ana' },
    });
    await waitFor(() => expect(apiMocks.searchServiceRolePeople)
      .toHaveBeenCalledWith(101, 'ana'));
    fireEvent.click(await within(editor).findByRole('button', {
      name: 'Ana Fictícia',
    }));
    expect(within(editor).getByText('Ana Fictícia')).toBeTruthy();

    // Adiciona um departamento e uma vaga para deixar a escala alterada.
    fireEvent.click(within(panel).getByRole('button', {
      name: 'Mídia Fictícia',
    }));
    expect(await screen.findByTestId('editor-department-1')).toBeTruthy();
    expect(within(panel).getByRole('button', {
      name: /Mídia Fictícia.*Na escala/i,
    })).toBeTruthy();
    const block = await screen.findByTestId('group-block-2');
    fireEvent.click(within(block).getByRole('button', { name: 'Fotografia' }));

    fireEvent.click(screen.getByRole('button', { name: /salvar alterações/i }));
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalled());
    expect(calls).toEqual(['patch', 'put']);
    expect(apiMocks.updateActivity.mock.calls[0][1]).toMatchObject({
      service_roles: [{
        name: 'Preletor',
        people: [{ member: 50 }],
        in_worship_order: true,
      }],
    });
    const payload = apiMocks.saveScale.mock.calls[0][1];
    expect(payload.moment_order).toEqual(expect.arrayContaining([
      { kind: 'SERVICE_ROLE', id: 77 },
      { kind: 'TEAM', id: 2 },
    ]));
    expect(
      await screen.findByText('Rascunho salvo — ainda não publicado.'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ver atividade' }));
    expect(routerState.push).toHaveBeenCalledWith('/escalas/atividade/101');
  });

  it('salva só as funções quando a escala não mudou', async () => {
    apiMocks.getActivity.mockResolvedValue(baseActivity({
      service_roles: [roleView()],
    }));
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    const row = screen.getByTestId('service-role-moment-row');
    fireEvent.click(within(row).getByRole('button', { name: 'Editar' }));
    fireEvent.change(screen.getByLabelText('Nome da função'), {
      target: { value: 'Preletor Atualizado' },
    });
    fireEvent.click(screen.getByRole('button', { name: /salvar alterações/i }));

    await waitFor(() => expect(apiMocks.updateActivity).toHaveBeenCalled());
    expect(apiMocks.saveScale).not.toHaveBeenCalled();
    expect(apiMocks.updateActivity.mock.calls[0][1]).toMatchObject({
      service_roles: [expect.objectContaining({
        id: 9,
        name: 'Preletor Atualizado',
      })],
    });
    expect(await screen.findByText('Funções de culto salvas.')).toBeTruthy();
  });

  it('valida nome vazio e duplicado sem descartar a função', async () => {
    apiMocks.getActivity.mockResolvedValue(baseActivity({
      service_roles: [roleView()],
    }));
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao culto' }));
    const panel = await screen.findByTestId('add-to-service-panel');
    const panelInput = within(panel).getByLabelText('Nome da função');
    fireEvent.click(within(panel).getByRole('button', { name: 'Adicionar' }));
    expect(within(panel).getByText('Informe o nome da função para adicionar.'))
      .toBeTruthy();
    fireEvent.change(panelInput, { target: { value: 'Preletor' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Adicionar' }));
    expect(within(panel).getByText(
      'Já existe uma função de culto com este nome. Escolha outro nome.',
    )).toBeTruthy();

    fireEvent.change(panelInput, { target: { value: 'Dirigente' } });
    fireEvent.click(within(panel).getByRole('button', { name: 'Adicionar' }));
    const editor = await screen.findByTestId('service-role-inline-editor');
    const nameInput = within(editor).getByLabelText('Nome da função');
    fireEvent.change(nameInput, { target: { value: '' } });
    fireEvent.click(within(editor).getByRole('button', { name: 'Concluir' }));
    expect(within(editor).getByText('Informe o nome da função para adicionar.'))
      .toBeTruthy();
    expect(within(editor).getByLabelText('Nome da função')).toBeTruthy();
    fireEvent.change(nameInput, { target: { value: 'Preletor' } });
    expect(within(editor).getByText(
      'Já existe uma função de culto com este nome. Escolha outro nome.',
    )).toBeTruthy();
  });

  it('switch Entra na ordem do culto só move a função ao clicar em Concluir', async () => {
    apiMocks.getActivity.mockResolvedValue(baseActivity({
      service_roles: [roleView()],
    }));
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    expect(screen.queryByTestId('editor-outside-order')).toBeNull();
    expect(screen.getByTestId('editor-order-subtitle').textContent)
      .toBe('Ordem');
    const row = screen.getByTestId('service-role-moment-row');
    expect(row.textContent).toContain('1º');
    fireEvent.click(within(row).getByRole('button', { name: 'Editar' }));
    const toggle = screen.getByRole('switch', {
      name: /Entra na ordem do culto/i,
    });
    expect(toggle).toHaveProperty('checked', true);
    fireEvent.click(toggle);

    // A ordem visível permanece estável durante a edição, mesmo alternando.
    expect(screen.queryByTestId('editor-outside-order')).toBeNull();
    expect(screen.getByTestId('service-role-moment-row').textContent)
      .toContain('1º');
    expect(screen.getByTestId('service-role-inline-editor')).toBeTruthy();
    fireEvent.click(screen.getByRole('switch', {
      name: /Entra na ordem do culto/i,
    }));
    expect(screen.getByTestId('service-role-moment-row').textContent)
      .toContain('1º');
    fireEvent.click(screen.getByRole('switch', {
      name: /Entra na ordem do culto/i,
    }));
    expect(screen.queryByTestId('editor-outside-order')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));
    const outside = await screen.findByTestId('editor-outside-order');
    expect(within(outside).getByText('Fora da ordem')).toBeTruthy();
    expect(within(outside).getByTestId('service-role-moment-row')
      .textContent).toContain('Preletor');
    fireEvent.click(screen.getByRole('button', { name: /salvar alterações/i }));
    await waitFor(() => expect(apiMocks.updateActivity).toHaveBeenCalled());
    expect(apiMocks.updateActivity.mock.calls[0][1].service_roles[0])
      .toMatchObject({ name: 'Preletor', in_worship_order: false });
  });

  it('remove função de culto direto no rascunho, sem modal', async () => {
    apiMocks.getActivity.mockResolvedValue(baseActivity({
      service_roles: [roleView()],
    }));
    apiMocks.getScale.mockResolvedValue(baseScale({ id: null, exists: false }));
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    const row = screen.getByTestId('service-role-moment-row');
    fireEvent.click(within(row).getByRole('button', { name: 'Editar' }));
    const editor = await screen.findByTestId('service-role-inline-editor');
    fireEvent.click(within(editor).getByRole('button', {
      name: /remover função de culto/i,
    }));
    expect(screen.queryByRole('dialog')).toBeNull();
    await waitFor(() => expect(screen.queryByTestId(
      'service-role-moment-row',
    )).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: /salvar alterações/i }));
    await waitFor(() => expect(apiMocks.updateActivity).toHaveBeenCalled());
    expect(apiMocks.updateActivity.mock.calls[0][1]).toEqual({
      service_roles: [],
    });
  });

  it('reordena direto por POST order quando só tem permissão de reordenar', async () => {
    apiMocks.getActivity.mockResolvedValue(baseActivity({
      can_manage_scale: false,
      can_manage_service_roles: true,
      can_reorder_groups: true,
      service_roles: [
        roleView({ id: 9, name: 'Preletor', presentation_order: 1 }),
        roleView({
          id: 10,
          name: 'Ofertório',
          member_id: null,
          member_name: '',
          target_type: 'DEPARTMENT',
          department_id: 5,
          department_name: 'Missões',
          presentation_order: 2,
        }),
      ],
    }));
    apiMocks.getScale.mockResolvedValue(baseScale({
      exists: true,
      order_items: [
        {
          kind: 'SERVICE_ROLE',
          team: null,
          service_role: 9,
          name: 'Preletor',
          order: 1,
        },
        {
          kind: 'SERVICE_ROLE',
          team: null,
          service_role: 10,
          name: 'Ofertório',
          order: 2,
        },
      ],
    }));
    apiMocks.reorderActivity.mockRejectedValueOnce({
      status: 400,
      code: 'scheduling.request_failed',
      detail: 'A escala ainda não foi montada.',
    });
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    expect(screen.getByText(/A escala é editada pela liderança/i))
      .toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: 'Mover Preletor para baixo' }),
    );
    expect(await screen.findByText(
      'A escala ainda não foi montada. Monte ou salve a escala antes de mudar a ordem.',
    )).toBeTruthy();
    expect(
      screen.getAllByTestId('service-role-moment-row')[0].textContent,
    ).toContain('Preletor');

    fireEvent.click(
      screen.getByRole('button', { name: 'Mover Preletor para baixo' }),
    );
    await waitFor(() => expect(apiMocks.reorderActivity).toHaveBeenCalledTimes(2));
    expect(apiMocks.reorderActivity).toHaveBeenLastCalledWith(101, [
      { kind: 'SERVICE_ROLE', id: 10 },
      { kind: 'SERVICE_ROLE', id: 9 },
    ]);
    expect(
      screen.getAllByTestId('service-role-moment-row')[0].textContent,
    ).toContain('Ofertório');
    expect(apiMocks.saveScale).not.toHaveBeenCalled();
  });

  it('mostra funções em leitura e esconde setas sem permissão', async () => {
    apiMocks.getActivity.mockResolvedValue(baseActivity({
      can_manage_scale: true,
      can_manage_service_roles: false,
      can_reorder_groups: false,
      service_roles: [roleView()],
    }));
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    expect(screen.getByText(
      'Funções de culto são definidas pela liderança do culto e da igreja.',
    )).toBeTruthy();
    expect(screen.getByText('A ordem é definida por quem dirige o culto.'))
      .toBeTruthy();
    expect(screen.queryByRole('button', {
      name: /mover .* para (cima|baixo)/i,
    })).toBeNull();
    const row = screen.getByTestId('service-role-moment-row');
    expect(within(row).queryByRole('button', { name: /editar/i })).toBeNull();
  });

  it('não entra no editor quem não pode editar escala nem funções', async () => {
    apiMocks.getActivity.mockResolvedValue(baseActivity({
      can_manage_scale: false,
      can_manage_service_roles: false,
    }));
    renderWithProviders(<EscalaAtividadePage />);

    expect(await screen.findByText('Você não pode editar esta atividade'))
      .toBeTruthy();
    expect(screen.queryByText(/Você está editando a escala/i)).toBeNull();
    expect(apiMocks.getScale).not.toHaveBeenCalled();
  });

  it('quem só edita funções salva só funções e não vê publicar', async () => {
    apiMocks.getActivity.mockResolvedValue(baseActivity({
      can_manage_scale: false,
      can_manage_service_roles: true,
      service_roles: [roleView()],
    }));
    apiMocks.getScale.mockResolvedValue(baseScale({
      exists: true,
      service_roles: [{
        id: 9,
        name: 'Preletor',
        sort_order: 0,
        member: 145,
        member_name: 'Pessoa Fictícia 6',
        team: null,
        team_name: '',
        department: null,
        department_name: '',
        assigned_member: null,
        assigned_member_name: '',
        manual_name: '',
        notes: '',
        in_worship_order: true,
        presentation_order: 1,
      }],
      order_items: [{
        kind: 'SERVICE_ROLE',
        team: null,
        service_role: 9,
        name: 'Preletor',
        order: 1,
      }],
    }));
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    expect(screen.queryByRole('button', { name: /publicar escala/i }))
      .toBeNull();
    const row = screen.getByTestId('service-role-moment-row');
    fireEvent.click(within(row).getByRole('button', { name: 'Editar' }));
    fireEvent.change(screen.getByLabelText('Nome da função'), {
      target: { value: 'Preletor Atualizado' },
    });
    fireEvent.click(screen.getByRole('button', { name: /salvar alterações/i }));
    await waitFor(() => expect(apiMocks.updateActivity).toHaveBeenCalled());
    expect(apiMocks.saveScale).not.toHaveBeenCalled();
    expect(apiMocks.updateActivity.mock.calls[0][1]).toEqual({
      service_roles: [expect.objectContaining({
        id: 9,
        name: 'Preletor Atualizado',
        people: [{ member: 145 }],
      })],
    });
  });

  it('erro ao salvar a escala depois das funções mantém a edição e as alterações', async () => {
    apiMocks.getScale.mockResolvedValue(baseScale({
      id: null,
      exists: false,
    }));
    apiMocks.updateActivity.mockImplementation(async () => baseActivity({
      service_roles: [roleView({
        id: 77,
        name: 'Preletor',
        person: 'Pessoa Manual',
        target_type: 'MANUAL',
        member_id: null,
        member_name: '',
        manual_name: 'Pessoa Manual',
      })],
    }));
    apiMocks.saveScale.mockRejectedValueOnce({
      status: 500,
      code: 'scheduling.request_failed',
      detail: 'Falha ao salvar a escala.',
    });
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ao culto' }));
    const panel = await screen.findByTestId('add-to-service-panel');
    fireEvent.click(within(panel).getByRole('button', {
      name: 'Adicionar Preletor',
    }));
    const editor = await screen.findByTestId('service-role-inline-editor');
    fireEvent.click(within(editor).getByRole('button', {
      name: 'Não está no cadastro? Informar nome',
    }));
    fireEvent.change(within(editor).getByLabelText('Nome'), {
      target: { value: 'Pessoa Manual' },
    });
    fireEvent.click(within(editor).getByRole('button', { name: 'Adicionar' }));
    expect(within(editor).getByText('Pessoa Manual')).toBeTruthy();
    fireEvent.click(within(panel).getByRole('button', {
      name: 'Mídia Fictícia',
    }));
    const block = await screen.findByTestId('group-block-2');
    fireEvent.click(within(block).getByRole('button', { name: 'Fotografia' }));

    fireEvent.click(screen.getByRole('button', { name: /salvar alterações/i }));
    expect(await screen.findByText('Não foi possível salvar a escala.'))
      .toBeTruthy();
    expect(screen.getByText('Falha ao salvar a escala.')).toBeTruthy();
    expect(screen.getByText(/Você está editando a escala/i)).toBeTruthy();
    expect(await screen.findByTestId('editor-department-1')).toBeTruthy();
    expect(screen.getAllByText('Preletor').length).toBeGreaterThanOrEqual(1);
    expect(apiMocks.updateActivity).toHaveBeenCalledTimes(1);

    apiMocks.saveScale.mockResolvedValue(baseScale({
      id: 9,
      exists: true,
      order_items: [
        { kind: 'TEAM', team: 2, service_role: null, name: 'Câmera', order: 1 },
        { kind: 'SERVICE_ROLE', team: null, service_role: 77, name: 'Preletor', order: 2 },
      ],
    }));
    fireEvent.click(screen.getByRole('button', { name: /salvar alterações/i }));
    await waitFor(() => expect(apiMocks.saveScale).toHaveBeenCalledTimes(2));
    expect(apiMocks.updateActivity).toHaveBeenCalledTimes(1);
    expect(apiMocks.saveScale.mock.calls[1][1].moment_order)
      .toEqual(expect.arrayContaining([
        { kind: 'SERVICE_ROLE', id: 77 },
      ]));
  });

  it('publicar confirma e volta ao modo de leitura no mesmo ponto', async () => {
    apiMocks.getActivity.mockResolvedValue(baseActivity({
      service_roles: [roleView()],
    }));
    apiMocks.getScale.mockResolvedValue(baseScale({
      status: 'DRAFT',
      exists: true,
    }));
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    fireEvent.click(screen.getByRole('button', { name: /publicar escala/i }));
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText('Publicar esta escala?'))
      .toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', {
      name: 'Publicar escala',
    }));
    await waitFor(() => expect(apiMocks.publishScale).toHaveBeenCalledWith(101));
    await waitFor(() => expect(routerState.push).toHaveBeenCalledWith(
      '/escalas/atividade/101',
    ));
  });

  it('explica que a ordem do culto está vazia mesmo com função fora da ordem', async () => {
    apiMocks.getActivity.mockResolvedValue(baseActivity({
      service_roles: [roleView({
        name: 'Dirigente',
        person: 'Departamento · Mídia',
        target_type: 'DEPARTMENT',
        department_name: 'Mídia',
        department_id: 1,
        member_id: null,
        member_name: '',
        in_worship_order: false,
        presentation_order: null,
      })],
    }));
    apiMocks.getScale.mockResolvedValue(baseScale({
      id: null,
      exists: false,
      sections: [],
    }));
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText(/Você está editando a escala/i);
    expect(screen.getByTestId('editor-outside-order').textContent)
      .toContain('Dirigente');
    expect(screen.getByTestId('editor-moments-empty').textContent).toBe(
      'A ordem do culto ainda está vazia. Adicione grupos ou funções em '
      + '“Adicionar ao culto”.',
    );
  });

});
