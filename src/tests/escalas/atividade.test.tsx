import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { hasMinimumTouchTarget } from '../../test/schedulingA11y';
import {
  schedulingActivityDetailFixture,
  schedulingDepartmentDetailFixture,
} from '../../test/schedulingFixtures';

const apiMocks = vi.hoisted(() => ({
  getActivity: vi.fn(),
  confirmOnBehalf: vi.fn(),
  undoConfirmOnBehalf: vi.fn(),
  noticeAbsence: vi.fn(),
  confirmGroupAssignment: vi.fn(),
  noticeGroupAssignmentAbsence: vi.fn(),
  updateActivity: vi.fn(),
  listDepartments: vi.fn(),
  getDepartment: vi.fn(),
}));

const routerState = vi.hoisted(() => ({
  query: { id: '101' } as Record<string, string>,
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas/atividade/[id]',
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
    getActivity: apiMocks.getActivity,
    confirmOnBehalf: apiMocks.confirmOnBehalf,
    undoConfirmOnBehalf: apiMocks.undoConfirmOnBehalf,
    noticeAbsence: apiMocks.noticeAbsence,
    confirmGroupAssignment: apiMocks.confirmGroupAssignment,
    noticeGroupAssignmentAbsence: apiMocks.noticeGroupAssignmentAbsence,
    updateActivity: apiMocks.updateActivity,
    listDepartments: apiMocks.listDepartments,
    getDepartment: apiMocks.getDepartment,
  },
  schedulingListItems: (data: unknown) => (
    Array.isArray(data) ? data : (data as { results: unknown[] }).results
  ),
  toSchedulingApiError: () => ({
    code: 'scheduling.request_failed',
    detail: 'Não foi possível concluir a operação.',
    status: null,
  }),
}));

import EscalaAtividadePage from '../../pages/escalas/atividade/[id]';

describe('página de detalhe da atividade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routerState.query = { id: '101' };
    apiMocks.getActivity.mockResolvedValue(schedulingActivityDetailFixture);
    apiMocks.confirmOnBehalf.mockResolvedValue({ id: 55, status: 'CONFIRMED' });
    apiMocks.undoConfirmOnBehalf.mockResolvedValue({ id: 55, status: 'PENDING' });
    apiMocks.noticeAbsence.mockResolvedValue({
      id: 3,
      status: 'OPEN',
      status_label: 'Aberto',
      created_at: '2026-12-21T15:30:00Z',
      requested_by_name: 'Liderança Fictícia',
      owner_name: 'Liderança Fictícia',
    });
    apiMocks.confirmGroupAssignment.mockResolvedValue({ id: 77, status: 'CONFIRMED' });
    apiMocks.noticeGroupAssignmentAbsence.mockResolvedValue({
      id: 4,
      status: 'OPEN',
      status_label: 'Aberto',
      created_at: '2026-12-21T16:45:00Z',
      requested_by_name: 'Liderança Fictícia',
      owner_name: 'Liderança Fictícia',
    });
    apiMocks.listDepartments.mockResolvedValue([
      schedulingDepartmentDetailFixture,
    ]);
    apiMocks.getDepartment.mockResolvedValue(
      schedulingDepartmentDetailFixture,
    );
  });

  it('mostra a atividade, as pessoas e a versão em modo somente leitura', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByRole('heading', {
        name: /Culto da Noite Fictício/i,
      }),
    ).toBeTruthy();
    expect(
      (await screen.findAllByText('Aguardando confirmação')).length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/13\/12\/2026/)).toBeTruthy();
    expect(screen.getByText('Templo Fictício')).toBeTruthy();
    expect(
      screen.getByText(/1 confirmação pendente/i),
    ).toBeTruthy();
    expect(screen.getAllByText('Mídia Fictícia').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Fotografia')).toBeTruthy();
    expect(screen.getByText('1 vaga')).toBeTruthy();
    expect(screen.getAllByText('Pessoa Fictícia').length)
      .toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('PF').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/Cobertura/)).toBeNull();
    expect(screen.queryByText('1/1')).toBeNull();
    const roleRows = screen.getAllByTestId('service-role-row');
    expect(roleRows).toHaveLength(3);
    expect(within(roleRows[0]).getByText('Dirigente do culto')).toBeTruthy();
    expect(within(roleRows[0]).getByText('Departamento')).toBeTruthy();
    expect(within(roleRows[0]).getByText('Missões')).toBeTruthy();
    expect(
      within(roleRows[0]).getByText('Pessoa Fictícia'),
    ).toBeTruthy();
    expect(within(roleRows[1]).getByText('Preletor')).toBeTruthy();
    expect(within(roleRows[1]).getByText('Pessoa')).toBeTruthy();
    expect(
      within(roleRows[1]).getByText('Pessoa Visitante Fictícia'),
    ).toBeTruthy();
    expect(within(roleRows[2]).getByText('Ofertório')).toBeTruthy();
    expect(within(roleRows[2]).getByText('Grupo')).toBeTruthy();
    expect(within(roleRows[2]).getByText('Transmissão')).toBeTruthy();
    expect(screen.getByText(/Versão 2/)).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /voltar para a escala do mês/i })
        .getAttribute('href'),
    ).toBe('/escalas');
    expect(
      screen.queryByRole('button', { name: /editar|publicar|cancelar/i }),
    ).toBeNull();
    expect(apiMocks.getActivity).toHaveBeenCalledWith(101);
  });

  it('mostra vaga aberta sem contagem quando a posição não está preenchida', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      departments: [
        {
          ...schedulingActivityDetailFixture.departments[0],
          positions: [
            {
              ...schedulingActivityDetailFixture.departments[0].positions[0],
              required: 1,
              filled: 0,
              state: 'OPEN',
              state_label: 'vaga aberta',
              people: [],
            },
          ],
        },
      ],
    });

    renderWithProviders(<EscalaAtividadePage />);

    expect(await screen.findByText('Vaga aberta')).toBeTruthy();
    expect(screen.queryByText('1/1')).toBeNull();
    expect(screen.queryByText(/confirmadas/)).toBeNull();
  });

  it('mostra a pessoa e um placeholder de vaga na posição parcial', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      departments: [
        {
          ...schedulingActivityDetailFixture.departments[0],
          positions: [
            {
              ...schedulingActivityDetailFixture.departments[0].positions[0],
              required: 2,
              state: 'OPEN',
              state_label: 'vaga aberta',
            },
          ],
        },
      ],
    });

    renderWithProviders(<EscalaAtividadePage />);

    expect(await screen.findByText('Vaga aberta')).toBeTruthy();
    expect(screen.getByText('2 vagas')).toBeTruthy();
    expect(screen.getAllByText('Pessoa Fictícia').length)
      .toBeGreaterThanOrEqual(2);
    expect(
      screen.getAllByText('Aguardando confirmação').length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('equipe incompleta')).toBeNull();
  });

  it('mostra a foto do membro quando houver', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      departments: [
        {
          ...schedulingActivityDetailFixture.departments[0],
          positions: [
            {
              ...schedulingActivityDetailFixture.departments[0].positions[0],
              people: [
                {
                  ...schedulingActivityDetailFixture.departments[0]
                    .positions[0].people[0],
                  photo_url: 'data:image/png;base64,foto-ficticia',
                },
              ],
            },
          ],
        },
      ],
    });

    renderWithProviders(<EscalaAtividadePage />);

    const avatar = await screen.findByTestId('avatar-55');
    expect(
      avatar.querySelector('img')?.getAttribute('src'),
    ).toBe('data:image/png;base64,foto-ficticia');
  });

  it('mostra erro calmo e permite tentar novamente', async () => {
    apiMocks.getActivity
      .mockRejectedValueOnce(new Error('falhou'))
      .mockResolvedValueOnce(schedulingActivityDetailFixture);

    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByText('Não foi possível carregar a atividade.'),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /tentar novamente/i }),
    );

    expect(
      await screen.findByRole('heading', { name: /Culto da Noite Fictício/i }),
    ).toBeTruthy();
  });

  it('mostra atividade sem escala e sem funções sem quebrar', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      requires_scale: false,
      status: 'NO_SCALE',
      status_label: 'Não precisa de escala',
      scale: null,
      attention: [],
      departments: [],
      service_roles: [],
      description: '',
      location: '',
    });

    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByRole('heading', { name: /Culto da Noite Fictício/i }),
    ).toBeTruthy();
    expect(screen.getByText('Não precisa de escala')).toBeTruthy();
    expect(screen.queryByText(/Versão 2/)).toBeNull();
    expect(screen.queryByText('Sem observações.')).toBeNull();
    expect(screen.queryByText('Funções de culto')).toBeNull();
  });

  it('volta para o departamento de origem quando a atividade foi aberta por ele', async () => {
    routerState.query = { id: '101', from: 'department:1' };

    renderWithProviders(<EscalaAtividadePage />);

    const back = await screen.findByRole('link', {
      name: /voltar para o departamento Mídia Fictícia/i,
    });
    expect(back.getAttribute('href')).toBe('/escalas/departamento/1');
  });
});


describe('confirmação pela liderança no detalhe da atividade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routerState.query = { id: '101' };
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
      departments: [
        {
          ...schedulingActivityDetailFixture.departments[0],
          positions: [
            {
              ...schedulingActivityDetailFixture.departments[0].positions[0],
              people: [
                {
                  ...schedulingActivityDetailFixture.departments[0]
                    .positions[0].people[0],
                  can_update_status: true,
                },
              ],
            },
          ],
        },
      ],
    });
  });

  it('confirma presença em nome da pessoa e permite desfazer', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    const actions = await screen.findByRole('group', {
      name: 'Ações de Pessoa Fictícia',
    });
    const confirmButton = within(actions).getByRole('button', {
      name: 'Confirmar presença de Pessoa Fictícia',
    });
    const absenceButton = within(actions).getByRole('button', {
      name: 'Registrar ausência de Pessoa Fictícia',
    });
    expect(hasMinimumTouchTarget(confirmButton)).toBe(true);
    expect(hasMinimumTouchTarget(absenceButton)).toBe(true);
    fireEvent.click(confirmButton);
    expect(apiMocks.confirmOnBehalf).toHaveBeenCalledWith(55);
    expect(await screen.findByText('Presença confirmada.')).toBeTruthy();
    const toast = screen.getByTestId('scheduling-action-toast');
    expect(toast.style.position).toBe('fixed');
    expect(toast.getAttribute('aria-live')).toBe('polite');

    fireEvent.click(
      within(toast).getByRole('button', { name: /desfazer/i }),
    );
    expect(apiMocks.undoConfirmOnBehalf).toHaveBeenCalledWith(55);
    expect(await screen.findByText('Confirmação desfeita.')).toBeTruthy();
  });

  it('registra ausência com motivo opcional', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Registrar ausência de Pessoa Fictícia',
      }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Registrar ausência de Pessoa Fictícia'),
    ).toBeTruthy();
    expect(within(dialog).getByLabelText(/motivo/i)).toBeTruthy();
    expect(dialog.textContent).not.toMatch(/colegas|substitut/i);
    fireEvent.change(
      within(dialog).getByLabelText(/motivo/i),
      { target: { value: 'Compromisso familiar' } },
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: /registrar ausência/i }),
    );

    expect(apiMocks.noticeAbsence).toHaveBeenCalledWith(55, {
      reason: 'Compromisso familiar',
    });
    expect(await screen.findByText('Ausência registrada.')).toBeTruthy();
    expect(await within(dialog).findByText('Ausência registrada')).toBeTruthy();
    expect(
      within(dialog).getByText('Liderança Fictícia'),
    ).toBeTruthy();
    expect(within(dialog).getByText(/21\/12\/2026/)).toBeTruthy();
  });

  it('envia ausência sem motivo e exibe o comprovante com data, hora e responsável', async () => {
    renderWithProviders(<EscalaAtividadePage />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: 'Registrar ausência de Pessoa Fictícia',
      }),
    );
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: /registrar ausência/i }),
    );

    expect(apiMocks.noticeAbsence).toHaveBeenCalledWith(55, {});
    expect(await within(dialog).findByText('Ausência registrada')).toBeTruthy();
    expect(
      within(dialog).getByText('Liderança Fictícia'),
    ).toBeTruthy();
    expect(within(dialog).getByText(/21\/12\/2026.*12:30/)).toBeTruthy();
  });

  it('permite desfazer uma confirmação registrada e registrar ausência depois', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
      departments: [
        {
          ...schedulingActivityDetailFixture.departments[0],
          positions: [
            {
              ...schedulingActivityDetailFixture.departments[0].positions[0],
              people: [
                {
                  ...schedulingActivityDetailFixture.departments[0]
                    .positions[0].people[0],
                  status: 'CONFIRMED',
                  status_label: 'Confirmada',
                  source: 'LEADER',
                  can_update_status: true,
                },
              ],
            },
          ],
        },
      ],
    });
    renderWithProviders(<EscalaAtividadePage />);

    expect(await screen.findByText('Confirmado pela liderança')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Desfazer confirmação de Pessoa Fictícia',
      }),
    );
    await waitFor(() => expect(apiMocks.undoConfirmOnBehalf)
      .toHaveBeenCalledWith(55));
    expect(await screen.findByText('Confirmação desfeita.')).toBeTruthy();
    expect(
      screen.getByRole('button', {
        name: 'Registrar ausência de Pessoa Fictícia',
      }),
    ).toBeTruthy();
  });

  it('não mostra ações de confirmação quando can_update_status é falso', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: false,
      departments: [
        {
          ...schedulingActivityDetailFixture.departments[0],
          positions: [
            {
              ...schedulingActivityDetailFixture.departments[0].positions[0],
              people: [
                {
                  ...schedulingActivityDetailFixture.departments[0]
                    .positions[0].people[0],
                  can_update_status: false,
                },
              ],
            },
          ],
          group_assignments: [{
            id: 77,
            team: 2,
            team_name: 'Câmera',
            status: 'PENDING' as const,
            status_label: 'Aguardando confirmação',
            state: 'PENDING' as const,
            state_label: 'aguardando confirmação',
            source: 'APP' as const,
            can_update_status: false,
          }],
        },
      ],
    });
    renderWithProviders(<EscalaAtividadePage />);

    expect((await screen.findAllByText('Pessoa Fictícia')).length)
      .toBeGreaterThan(0);
    expect(screen.getByText('Grupo Câmera')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /confirmar presença/i }))
      .toBeNull();
    expect(screen.queryByRole('button', { name: /registrar ausência/i }))
      .toBeNull();
    expect(screen.queryByRole('button', { name: /desfazer/i })).toBeNull();
  });

  it('mostra Desfazer e Registrar ausência para grupo confirmado pela liderança', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      departments: [{
        ...schedulingActivityDetailFixture.departments[0],
        positions: [],
        group_assignments: [{
          id: 77,
          team: 2,
          team_name: 'Câmera',
          status: 'CONFIRMED' as const,
          status_label: 'Confirmado',
          state: 'CONFIRMED' as const,
          state_label: 'confirmado',
          source: 'LEADER' as const,
          can_update_status: true,
        }],
      }],
    });
    renderWithProviders(<EscalaAtividadePage />);

    expect(await screen.findByText('Grupo Câmera')).toBeTruthy();
    expect(screen.getByText('Confirmado pela liderança')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Desfazer confirmação de Grupo Câmera',
      }),
    );
    await waitFor(() => expect(apiMocks.confirmGroupAssignment)
      .toHaveBeenCalledWith(77, true));
  });

  it('mostra grupo escalado como unidade e confirma com desfazer', async () => {
    const detailWithGroup = {
      ...schedulingActivityDetailFixture,
      departments: [{
        ...schedulingActivityDetailFixture.departments[0],
        positions: [],
        group_assignments: [{
          id: 77,
          team: 2,
          team_name: 'Câmera',
          status: 'PENDING' as const,
          status_label: 'Aguardando confirmação',
          state: 'PENDING' as const,
          state_label: 'aguardando confirmação',
          source: 'APP' as const,
          can_update_status: true,
        }],
      }],
    };
    apiMocks.getActivity.mockResolvedValue(detailWithGroup);
    renderWithProviders(<EscalaAtividadePage />);

    expect(await screen.findByText('Grupo Câmera')).toBeTruthy();
    expect(screen.queryByText('Nenhuma função definida.')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', {
        name: /confirmar presença.*grupo câmera/i,
      }),
    );
    await waitFor(() => expect(apiMocks.confirmGroupAssignment)
      .toHaveBeenCalledWith(77));
    const undo = await screen.findByRole('button', { name: /desfazer/i });
    fireEvent.click(undo);
    await waitFor(() => expect(apiMocks.confirmGroupAssignment)
      .toHaveBeenCalledWith(77, true));
  });

  it('registra ausência do grupo como unidade com motivo opcional', async () => {
    const detailWithGroup = {
      ...schedulingActivityDetailFixture,
      departments: [{
        ...schedulingActivityDetailFixture.departments[0],
        positions: [],
        group_assignments: [{
          id: 77,
          team: 2,
          team_name: 'Câmera',
          status: 'PENDING' as const,
          status_label: 'Aguardando confirmação',
          state: 'PENDING' as const,
          state_label: 'aguardando confirmação',
          source: 'APP' as const,
          can_update_status: true,
        }],
      }],
    };
    apiMocks.getActivity.mockResolvedValue(detailWithGroup);
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByText('Grupo Câmera');
    fireEvent.click(
      screen.getByRole('button', {
        name: /registrar ausência.*grupo câmera/i,
      }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/registrar ausência de grupo câmera/i))
      .toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText(/motivo/i), {
      target: { value: 'Compromisso fictício' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /registrar ausência/i }),
    );
    await waitFor(() => expect(apiMocks.noticeGroupAssignmentAbsence)
      .toHaveBeenCalledWith(77, { reason: 'Compromisso fictício' }));
  });

  it('mostra a marca de confirmado pelo líder', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      departments: [
        {
          ...schedulingActivityDetailFixture.departments[0],
          positions: [
            {
              ...schedulingActivityDetailFixture.departments[0].positions[0],
              people: [
                {
                  ...schedulingActivityDetailFixture.departments[0]
                    .positions[0].people[0],
                  status: 'CONFIRMED',
                  status_label: 'Confirmada',
                  source: 'LEADER',
                },
              ],
            },
          ],
        },
      ],
    });

    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByText('Confirmado pela liderança'),
    ).toBeTruthy();
  });

  it('abre o modal de funções de culto com Dirigente padrão quando não há funções', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_service_roles: true,
      service_roles: [],
    });
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /Culto da Noite Fictício/i });
    fireEvent.click(
      screen.getByRole('button', { name: /editar funções de culto/i }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByDisplayValue('Dirigente')).toBeTruthy();
  });

  it('permite à gestão da igreja editar as funções de culto do evento', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_service_roles: true,
    });
    apiMocks.updateActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_service_roles: true,
    });
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /Culto da Noite Fictício/i });
    fireEvent.click(
      screen.getByRole('button', { name: /editar funções de culto/i }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Funções de culto')).toBeTruthy();
    expect(within(dialog).getByText('Informar nome')).toBeTruthy();
    expect(
      within(dialog).getByText('Pessoa responsável (opcional)'),
    ).toBeTruthy();
    expect(within(dialog).getByDisplayValue('Dirigente do culto')).toBeTruthy();
    fireEvent.change(
      within(dialog).getByDisplayValue('Pessoa Visitante Fictícia'),
      { target: { value: 'Pessoa Fictícia Atualizada' } },
    );
    fireEvent.click(
      within(dialog).getByRole('button', {
        name: /salvar funções de culto/i,
      }),
    );

    await waitFor(() => expect(apiMocks.updateActivity).toHaveBeenCalled());
    const [activityId, payload] = apiMocks.updateActivity.mock.calls[0];
    expect(activityId).toBe(101);
    expect(payload.service_roles).toHaveLength(3);
    expect(payload.service_roles[1]).toMatchObject({
      name: 'Preletor',
      manual_name: 'Pessoa Fictícia Atualizada',
    });
    expect(
      await screen.findByText('Funções de culto salvas.'),
    ).toBeTruthy();
  });
});
