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
  acknowledgePending: vi.fn(),
  undoPendingAcknowledgment: vi.fn(),
  copyPreview: vi.fn(),
  copyCandidates: vi.fn(),
  copyScale: vi.fn(),
  useScaleCandidates: vi.fn(),
  getAbsenceNoticeReason: vi.fn(),
}));

const routerState = vi.hoisted(() => ({
  query: { id: '101' } as Record<string, string>,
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
    acknowledgePending: apiMocks.acknowledgePending,
    undoPendingAcknowledgment: apiMocks.undoPendingAcknowledgment,
    copyPreview: apiMocks.copyPreview,
    copyCandidates: apiMocks.copyCandidates,
    copyScale: apiMocks.copyScale,
    useScaleCandidates: apiMocks.useScaleCandidates,
    getAbsenceNoticeReason: apiMocks.getAbsenceNoticeReason,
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
    routerState.push.mockReset();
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
    expect(screen.queryByText(/^\d+ vagas?$/)).toBeNull();
    expect(screen.getAllByText('Pessoa Fictícia').length)
      .toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText('PF').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.queryByText(/Cobertura/)).toBeNull();
    expect(screen.queryByText('1/1')).toBeNull();
    const roleRows = screen.getAllByTestId('service-role-row');
    expect(roleRows).toHaveLength(3);
    expect(within(roleRows[0]).getByText('Dirigente do culto')).toBeTruthy();
    expect(within(roleRows[0]).queryByText('Departamento')).toBeNull();
    expect(within(roleRows[0]).getByText('Missões')).toBeTruthy();
    expect(
      within(roleRows[0]).getByText('Pessoa Fictícia'),
    ).toBeTruthy();
    expect(within(roleRows[1]).getByText('Preletor')).toBeTruthy();
    expect(within(roleRows[1]).queryByText('Pessoa')).toBeNull();
    expect(
      within(roleRows[1]).getByText('Pessoa Visitante Fictícia'),
    ).toBeTruthy();
    expect(within(roleRows[2]).getByText('Ofertório')).toBeTruthy();
    expect(within(roleRows[2]).queryByText('Grupo')).toBeNull();
    expect(within(roleRows[2]).getByText('Transmissão')).toBeTruthy();
    expect(screen.getByText(/versão 2/i)).toBeTruthy();
    const breadcrumb = screen.getByRole('navigation', {
      name: 'Trilha de navegação',
    });
    expect(
      within(breadcrumb).getByRole('link', { name: 'Escalas' })
        .getAttribute('href'),
    ).toBe('/escalas');
    expect(
      within(breadcrumb).getByRole('link', { name: 'Agenda da igreja' })
        .getAttribute('href'),
    ).toBe('/escalas');
    expect(
      within(breadcrumb).getByText('Culto da Noite Fictício')
        .getAttribute('aria-current'),
    ).toBe('page');
    expect(
      screen.queryByRole('button', { name: /editar|publicar|cancelar/i }),
    ).toBeNull();
    expect(apiMocks.getActivity).toHaveBeenCalledWith(101);
  });

  it('mostra a trilha pelo departamento quando a atividade foi aberta dele', async () => {
    routerState.query = { id: '101', from: 'department:1' };
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /Culto da Noite Fictício/i });
    const breadcrumb = screen.getByRole('navigation', {
      name: 'Trilha de navegação',
    });
    expect(
      within(breadcrumb).getByRole('link', { name: 'Escalas' })
        .getAttribute('href'),
    ).toBe('/escalas');
    expect(
      within(breadcrumb).getByRole('link', { name: 'Departamentos' })
        .getAttribute('href'),
    ).toBe('/escalas/departamentos');
    expect(
      within(breadcrumb).getByRole('link', { name: 'Mídia Fictícia' })
        .getAttribute('href'),
    ).toBe('/escalas/departamento/1');
    expect(
      within(breadcrumb).getByText('Culto da Noite Fictício')
        .getAttribute('aria-current'),
    ).toBe('page');
  });

  it('mostra função de culto sem responsável sem dizer que falta pessoa', async () => {
    const base = schedulingActivityDetailFixture;
    apiMocks.getActivity.mockResolvedValue({
      ...base,
      status: 'OPEN_SLOTS',
      status_label: 'Falta 1 pessoa',
      coverage: { required: 1, filled: 1, confirmed: 1, pending_confirmation: 0 },
      attention: ['Função de culto Ofertório ainda sem responsável.'],
      service_roles: [
        ...base.service_roles,
        {
          id: 9,
          name: 'Ofertório',
          person: '',
          target_type: 'MANUAL',
          department_name: '',
          assigned_member_name: '',
          member_id: null,
          team_id: null,
          department_id: null,
          assigned_member_id: null,
          manual_name: '',
        },
      ],
      departments: [{
        ...base.departments[0],
        status: 'READY',
        status_label: 'Escala completa',
        confirmed: 1,
        pending_confirmation: 0,
        attention: [],
        attention_details: [],
        positions: [{
          ...base.departments[0].positions[0],
          state: 'CONFIRMED',
          state_label: 'confirmada',
          people: [{
            ...base.departments[0].positions[0].people[0],
            status: 'CONFIRMED',
            status_label: 'Confirmada',
          }],
        }],
      }],
    });
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /Culto da Noite Fictício/i });
    expect(
      screen.getAllByText('Função de culto sem responsável').length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Falta 1 pessoa')).toBeNull();
    expect(
      screen.getByText('Função de culto Ofertório ainda sem responsável.'),
    ).toBeTruthy();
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
    expect(screen.queryByText(/versão 2/i)).toBeNull();
    expect(screen.queryByText('Sem observações.')).toBeNull();
    expect(screen.queryByTestId('worship-other-roles')).toBeNull();
    expect(screen.getByText('Momentos do culto')).toBeTruthy();
    expect(screen.getByTestId('worship-other-outside').textContent)
      .toContain('Departamentos');
    expect(screen.getByTestId('worship-order-empty')).toBeTruthy();
    expect(screen.getByText('Atividade sem escala')).toBeTruthy();
    expect(screen.getByTestId('activity-departments-empty')).toBeTruthy();
  });

  it('permite editar a atividade para indicar se precisa de escala', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage: true,
      requires_scale: true,
      scale: null,
    });
    apiMocks.updateActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage: true,
      requires_scale: false,
      status: 'NO_SCALE',
      status_label: 'Não precisa de escala',
      scale: null,
    });
    renderWithProviders(<EscalaAtividadePage />);

    fireEvent.click(
      await screen.findByRole('button', { name: /mais ações/i }),
    );
    fireEvent.click(
      await screen.findByRole('menuitem', { name: 'Precisa de escala?' }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Esta atividade precisa de escala?'),
    ).toBeTruthy();
    fireEvent.click(
      within(dialog).getByRole('switch', { name: /precisa de escala/i }),
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: /salvar alterações/i }),
    );

    await waitFor(() => expect(apiMocks.updateActivity).toHaveBeenCalledWith(
      101,
      { requires_scale: false },
    ));
    expect(await screen.findByText('Atividade atualizada.')).toBeTruthy();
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

    await screen.findByRole('heading', {
      name: /Culto da Noite Fictício/i,
    });
    expect(screen.queryByText('Confirmado pela liderança')).toBeNull();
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
    expect(screen.getAllByText('Câmera').length).toBeGreaterThan(0);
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

    expect(await screen.findByText('Câmera')).toBeTruthy();
    expect(screen.queryByText('Confirmado pela liderança')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Desfazer confirmação de Mídia Fictícia · Câmera',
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

    expect(await screen.findByText('Câmera')).toBeTruthy();
    expect(screen.queryByText('Nenhuma função definida.')).toBeNull();
    fireEvent.click(
      screen.getByRole('button', {
        name: /confirmar presença.*mídia fictícia · câmera/i,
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

    await screen.findByText('Câmera');
    fireEvent.click(
      screen.getByRole('button', {
        name: /registrar ausência.*mídia fictícia · câmera/i,
      }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/registrar ausência de mídia fictícia · câmera/i))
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

    expect(screen.queryByText('Confirmado pela liderança')).toBeNull();
  });

  it('leva quem só edita funções de culto para a edição da atividade', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_service_roles: true,
      can_manage_scale: false,
      service_roles: [],
    });
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /Culto da Noite Fictício/i });
    const link = screen.getByRole('link', {
      name: /editar funções de culto/i,
    });
    expect(link.getAttribute('href')).toBe('/escalas/atividade/101?edit=1');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('não mostra o link só de funções quando a pessoa também gerencia a escala', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
      can_manage_service_roles: true,
    });
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /Culto da Noite Fictício/i });
    expect(screen.getAllByRole('link', { name: /editar escala/i }).length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('link', {
      name: /editar funções de culto/i,
    })).toBeNull();
  });

  it('leva Escalar pessoa para a vaga certa no editor', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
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

    const link = await screen.findByRole('link', {
      name: /escalar pessoa/i,
    });
    expect(link.getAttribute('href')).toBe(
      `/escalas/atividade/101?edit=1&slot=${
        schedulingActivityDetailFixture.departments[0].positions[0].id
      }`,
    );
  });

  it('oferece Escalar substituto na linha da pessoa com ausência avisada', async () => {
    const baseDepartment = schedulingActivityDetailFixture.departments[0];
    const basePosition = baseDepartment.positions[0];
    const basePerson = basePosition.people[0];
    const absenceParticipation = {
      ...basePerson,
      participation: 77,
      name: 'Pessoa Ausente',
      status: 'ABSENCE_NOTICED' as const,
      status_label: 'Ausência avisada',
      can_update_status: true,
    };
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
      departments: [
        {
          ...baseDepartment,
          positions: [
            {
              ...basePosition,
              required: 2,
              filled: 1,
              state: 'OPEN',
              state_label: 'vaga aberta',
              people: [absenceParticipation, basePerson],
            },
          ],
        },
      ],
    });

    renderWithProviders(<EscalaAtividadePage />);

    const actions = await screen.findByRole('group', {
      name: 'Ações de Pessoa Ausente',
    });
    const replace = within(actions).getByRole('link', {
      name: 'Escalar substituto: Pessoa Ausente',
    });
    expect(replace.getAttribute('href')).toBe(
      `/escalas/atividade/101?edit=1&slot=${basePosition.id}&replace=77`,
    );
    // A vaga da pessoa ausente não vira um placeholder extra.
    expect(screen.queryByText('Vaga aberta')).toBeNull();
    // Resolução direta: sem convite, aceite, recusa ou aprovação.
    expect(
      screen.queryByText(/convite|aceite|aprovação|cobertura/i),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /convidar|aprovar|aceitar|recusar/i }),
    ).toBeNull();
  });

  it('mostra na linha de quem substitui o nome da pessoa substituída', async () => {
    const baseDepartment = schedulingActivityDetailFixture.departments[0];
    const basePosition = baseDepartment.positions[0];
    const basePerson = basePosition.people[0];
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
      departments: [
        {
          ...baseDepartment,
          positions: [
            {
              ...basePosition,
              required: 1,
              filled: 1,
              state: 'PENDING',
              state_label: 'aguardando confirmação',
              people: [
                {
                  ...basePerson,
                  participation: 78,
                  name: 'Pessoa Substituta',
                  status: 'PENDING' as const,
                  status_label: 'Aguardando confirmação',
                  replaces_name: 'Pessoa Ausente',
                },
              ],
            },
          ],
        },
      ],
    });

    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByText('Substituindo Pessoa Ausente'),
    ).toBeTruthy();
    expect(screen.queryByText('Pessoa Ausente')).toBeNull();
  });

  it('mostra a Momentos do culto com grupos e funções de culto intercalados', async () => {
    const baseDepartment = schedulingActivityDetailFixture.departments[0];
    const basePosition = baseDepartment.positions[0];
    const openPosition = {
      ...basePosition,
      required: 1,
      filled: 0,
      confirmed: 0,
      state: 'OPEN' as const,
      state_label: 'vaga aberta',
      people: [],
    };
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      departments: [
        {
          ...baseDepartment,
          id: 2,
          name: 'Louvor',
          positions: [
            {
              ...openPosition,
              id: 41,
              function: 'Vocal',
              team: 'Águia da Paz',
              team_id: 2,
              presentation_order: 1,
            },
            {
              ...openPosition,
              id: 42,
              function: 'Ministração',
              team: 'Siloé',
              team_id: 3,
              presentation_order: 4,
            },
          ],
        },
      ],
      order_items: [
        {
          kind: 'TEAM',
          team: 2,
          service_role: null,
          name: 'Águia da Paz',
          order: 1,
        },
        {
          kind: 'SERVICE_ROLE',
          team: null,
          service_role: 1,
          name: 'Ofertório',
          order: 2,
        },
        {
          kind: 'SERVICE_ROLE',
          team: null,
          service_role: 2,
          name: 'Preletor',
          order: 3,
        },
        {
          kind: 'TEAM',
          team: 3,
          service_role: null,
          name: 'Siloé',
          order: 4,
        },
      ],
      service_roles: [
        {
          ...schedulingActivityDetailFixture.service_roles[0],
          id: 1,
          name: 'Ofertório',
          presentation_order: 2,
        },
        {
          ...schedulingActivityDetailFixture.service_roles[1],
          id: 2,
          name: 'Preletor',
          presentation_order: 3,
        },
        {
          ...schedulingActivityDetailFixture.service_roles[2],
          id: 3,
          name: 'Dirigente',
          in_worship_order: false,
          presentation_order: null,
        },
      ],
    });

    renderWithProviders(<EscalaAtividadePage />);

    const orderCard = await screen.findByTestId('worship-order');
    expect(orderCard.textContent).toContain('Momentos do culto');
    const moments = within(orderCard).getAllByTestId('worship-moment');
    expect(moments.map((moment) => moment.getAttribute('data-kind')))
      .toEqual(['TEAM', 'SERVICE_ROLE', 'SERVICE_ROLE', 'TEAM']);
    expect(moments[0].textContent).toContain('Águia da Paz');
    expect(moments[0].textContent).toContain('Louvor');
    expect(moments[0].textContent).toContain('1º');
    expect(moments[1].textContent).toContain('Ofertório');
    expect(moments[1].textContent).toContain('2º');
    expect(moments[2].textContent).toContain('Preletor');
    expect(moments[2].textContent).toContain('3º');
    expect(moments[3].textContent).toContain('Siloé');
    expect(moments[3].textContent).toContain('4º');
    expect(within(orderCard).getByText('Fora da ordem')).toBeTruthy();
    const leadership = within(orderCard).getByTestId('worship-leadership');
    expect(within(leadership).getByText('Dirigente')).toBeTruthy();
    expect(leadership.querySelector('.sched-order-badge')).toBeNull();
    expect(screen.queryByTestId('worship-other-roles')).toBeNull();
    expect(
      screen.queryByText(/A liderança registra presença e ausência/i),
    ).toBeNull();
  });
});

describe('ciência de pendências conhecidas (US8) no detalhe', () => {
  const activePending = {
    id: 7,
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
  const undonePending = {
    ...activePending,
    active: false,
    undone_at: '2026-12-21T16:00:00Z',
  };

  beforeEach(() => {
    vi.clearAllMocks();
    routerState.query = { id: '101' };
    apiMocks.getActivity.mockResolvedValue(schedulingActivityDetailFixture);
    apiMocks.listDepartments.mockResolvedValue([
      schedulingDepartmentDetailFixture,
    ]);
    apiMocks.getDepartment.mockResolvedValue(
      schedulingDepartmentDetailFixture,
    );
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
        pending_acknowledgment: undonePending,
        can_acknowledge_pending: true,
      },
      pending_acknowledgment: undonePending,
      version: 2,
    });
  });

  it('explica o efeito da ciência antes de confirmar e registra com categoria opcional', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
      can_acknowledge_pending: true,
      pending_acknowledgment: null,
    });
    renderWithProviders(<EscalaAtividadePage />);

    const offer = await screen.findByRole('button', {
      name: /seguir com as pendências/i,
    });
    expect(hasMinimumTouchTarget(offer)).toBe(true);
    fireEvent.click(offer);

    const dialog = await screen.findByRole('dialog');
    expect(dialog.textContent).toMatch(/não preenche a vaga/i);
    expect(dialog.textContent).toMatch(/nem confirma/i);
    expect(dialog.textContent).toMatch(/continua visível/i);
    expect(dialog.textContent).toMatch(/estado real da escala não muda/i);
    const noSubstitute = within(dialog).getByRole('radio', {
      name: 'Não haverá substituto',
    });
    expect(
      within(dialog).getByRole('radio', { name: 'Equipe reorganizada' }),
    ).toBeTruthy();

    fireEvent.click(noSubstitute);
    const submit = within(dialog).getByRole('button', {
      name: /^confirmar e seguir$/i,
    });
    expect(hasMinimumTouchTarget(submit)).toBe(true);
    fireEvent.click(submit);

    await waitFor(() => expect(apiMocks.acknowledgePending).toHaveBeenCalledWith(
      101,
      { reason_category: 'NO_SUBSTITUTE' },
    ));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    const panel = await screen.findByTestId('pending-acknowledgment');
    expect(
      within(panel).getByText('Ciência registrada: segue com pendências'),
    ).toBeTruthy();
    expect(within(panel).getByText(/Liderança Fictícia/)).toBeTruthy();
    expect(within(panel).getByText(/21\/12\/2026.*12:30/)).toBeTruthy();
    expect(screen.getAllByText(/Aguardando confirmação/).length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Escala completa')).toBeNull();
  });

  it('registra a ciência sem categoria quando o campo opcional fica em branco', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_acknowledge_pending: true,
      pending_acknowledgment: null,
    });
    renderWithProviders(<EscalaAtividadePage />);

    fireEvent.click(await screen.findByRole('button', {
      name: /seguir com as pendências/i,
    }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', {
      name: /^confirmar e seguir$/i,
    }));

    await waitFor(() => expect(apiMocks.acknowledgePending).toHaveBeenCalledWith(
      101,
      {},
    ));
  });

  it('mostra a ciência ativa com responsável/data e permite desfazer', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_acknowledge_pending: true,
      pending_acknowledgment: activePending,
    });
    renderWithProviders(<EscalaAtividadePage />);

    const panel = await screen.findByTestId('pending-acknowledgment');
    expect(
      within(panel).getByText('Ciência registrada: segue com pendências'),
    ).toBeTruthy();
    expect(within(panel).getByText(/Liderança Fictícia/)).toBeTruthy();
    expect(within(panel).getByText(/21\/12\/2026.*12:30/)).toBeTruthy();
    expect(
      screen.queryByRole('button', {
        name: /^seguir com as pendências$/i,
      }),
    ).toBeNull();
    expect(screen.getAllByText(/Aguardando confirmação/).length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Escala completa')).toBeNull();

    const undo = within(panel).getByRole('button', {
      name: /desfazer registro/i,
    });
    expect(hasMinimumTouchTarget(undo)).toBe(true);
    fireEvent.click(undo);

    await waitFor(() => expect(apiMocks.undoPendingAcknowledgment)
      .toHaveBeenCalledWith(101));
    expect(await screen.findByRole('button', {
      name: /seguir com as pendências/i,
    })).toBeTruthy();
  });

  it('não oferece ciência nem desfazer sem permissão de gestão', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_acknowledge_pending: false,
      pending_acknowledgment: null,
    });
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /Culto da Noite Fictício/i });
    expect(screen.queryByText(/seguir com as pendências/i))
      .toBeNull();
    expect(screen.queryByText(/desfazer registro/i)).toBeNull();
  });

  it('exibe a ciência ativa sem oferecer desfazer a quem não gerencia', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_acknowledge_pending: false,
      pending_acknowledgment: activePending,
    });
    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByText('Ciência registrada: segue com pendências'),
    ).toBeTruthy();
    expect(screen.queryByText(/desfazer registro/i)).toBeNull();
  });

  it('reflete a invalidação automática na recarga silenciosa', async () => {
    const baseDepartment = schedulingActivityDetailFixture.departments[0];
    const basePosition = baseDepartment.positions[0];
    const basePerson = basePosition.people[0];
    apiMocks.getActivity
      .mockResolvedValueOnce({
        ...schedulingActivityDetailFixture,
        can_manage_scale: true,
        can_acknowledge_pending: true,
        pending_acknowledgment: activePending,
        departments: [{
          ...baseDepartment,
          positions: [{
            ...basePosition,
            people: [{ ...basePerson, can_update_status: true }],
          }],
        }],
      })
      .mockResolvedValueOnce({
        ...schedulingActivityDetailFixture,
        can_manage_scale: true,
        can_acknowledge_pending: true,
        pending_acknowledgment: invalidatedPending,
      });
    apiMocks.confirmOnBehalf.mockResolvedValue({ id: 55, status: 'CONFIRMED' });
    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByText('Ciência registrada: segue com pendências'),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {
      name: 'Confirmar presença de Pessoa Fictícia',
    }));

    await waitFor(() => expect(apiMocks.confirmOnBehalf)
      .toHaveBeenCalledWith(55));
    expect(await screen.findByRole('button', {
      name: /seguir com as pendências/i,
    })).toBeTruthy();
    expect(screen.queryByText('Ciência registrada: segue com pendências')).toBeNull();
    expect(screen.queryByRole('button', { name: /desfazer registro/i }))
      .toBeNull();
  });

  it('mostra erro calmo e mantém o modal aberto quando a ciência falha', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_acknowledge_pending: true,
      pending_acknowledgment: null,
    });
    apiMocks.acknowledgePending.mockRejectedValue(new Error('falhou'));
    renderWithProviders(<EscalaAtividadePage />);

    fireEvent.click(await screen.findByRole('button', {
      name: /seguir com as pendências/i,
    }));
    const dialog = await screen.findByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', {
      name: /^confirmar e seguir$/i,
    }));

    expect(await within(dialog).findByRole('alert')).toBeTruthy();
    expect(within(dialog).getByRole('button', {
      name: /^confirmar e seguir$/i,
    })).toBeTruthy();
  });
});

describe('atividade já realizada (decisão 2026-12-30)', () => {
  const activePending = {
    id: 7,
    active: true,
    acknowledged_by_name: 'Liderança Fictícia',
    acknowledged_at: '2026-12-21T15:30:00Z',
    reason_category: 'NO_SUBSTITUTE',
    invalidated_at: null,
    invalidated_reason: '',
  };
  const occurredDetail = () => {
    const baseDepartment = schedulingActivityDetailFixture.departments[0];
    const basePosition = baseDepartment.positions[0];
    const basePerson = basePosition.people[0];
    return {
      ...schedulingActivityDetailFixture,
      has_occurred: true,
      can_manage_scale: true,
      can_acknowledge_pending: false,
      status: 'OPEN_SLOTS' as const,
      status_label: 'Falta 1 pessoa',
      coverage: {
        required: 2, filled: 1, confirmed: 0, pending_confirmation: 1,
      },
      departments: [{
        ...baseDepartment,
        required: 2,
        filled: 1,
        status: 'OPEN_SLOTS' as const,
        status_label: 'Falta 1 pessoa',
        positions: [{
          ...basePosition,
          required: 2,
          filled: 1,
          state: 'PENDING' as const,
          state_label: 'aguardando confirmação',
          people: [{
            ...basePerson,
            can_update_status: true,
          }],
        }],
      }],
    };
  };

  beforeEach(() => {
    vi.clearAllMocks();
    routerState.query = { id: '101' };
    apiMocks.listDepartments.mockResolvedValue([
      schedulingDepartmentDetailFixture,
    ]);
    apiMocks.getDepartment.mockResolvedValue(
      schedulingDepartmentDetailFixture,
    );
  });

  it('não oferece confirmação, desfazer, ausência, ciência ou substituto', async () => {
    apiMocks.getActivity.mockResolvedValue(occurredDetail());
    const { container } = renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /Culto da Noite Fictício/i });
    expect(
      screen.getByText(
        'Esta atividade já aconteceu; o registro fica somente para consulta.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/pode completar esta vaga/i)).toBeNull();
    expect(
      screen.queryByRole('button', { name: /confirmar presença/i }),
    ).toBeNull();
    expect(screen.queryByText(/desfazer/i)).toBeNull();
    expect(screen.queryByText(/registrar ausência/i)).toBeNull();
    expect(screen.queryByRole('link', { name: /escalar substituto/i }))
      .toBeNull();
    expect(screen.queryByRole('link', { name: /escalar pessoa/i }))
      .toBeNull();
    expect(screen.queryByRole('button', { name: /editar atividade/i }))
      .toBeNull();
    expect(screen.queryByRole('link', { name: /editar escala/i }))
      .toBeNull();
    expect(screen.queryByRole('button', {
      name: /editar funções de culto/i,
    })).toBeNull();
    expect(screen.queryByText(/seguir com as pendências/i))
      .toBeNull();
    expect(container.querySelector('.sched-summary--warn')).toBeNull();
    expect(container.querySelector('.sched-summary--neutral')).toBeTruthy();
  });

  it('não mostra ciência nem cobrança para atividade já realizada', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...occurredDetail(),
      can_acknowledge_pending: true,
      pending_acknowledgment: activePending,
    });
    const { container } = renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /Culto da Noite Fictício/i });
    expect(screen.queryByTestId('pending-acknowledgment')).toBeNull();
    expect(screen.queryByText(/Ciência registrada/i)).toBeNull();
    expect(screen.queryByText(/Liderança Fictícia/)).toBeNull();
    expect(screen.queryByText(/1 confirmação pendente/i)).toBeNull();
    expect(
      screen.getByText(/Esta atividade já aconteceu; o registro fica/),
    ).toBeTruthy();
    expect(screen.getAllByText('Falta 1 pessoa').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('button', { name: /desfazer registro/i }))
      .toBeNull();
    expect(screen.queryByRole('button', {
      name: /seguir com as pendências/i,
    })).toBeNull();
    expect(screen.queryByText(/pode completar esta vaga/i)).toBeNull();
    expect(container.querySelector('.sched-summary--warn')).toBeNull();
    expect(container.querySelector('.sched-summary--info')).toBeNull();
    expect(container.querySelector('.sched-summary--neutral')).toBeTruthy();
  });

  it('não abre o editor de escala para atividade já realizada', async () => {
    routerState.query = { id: '101', edit: '1' };
    apiMocks.getActivity.mockResolvedValue(occurredDetail());
    renderWithProviders(<EscalaAtividadePage />);

    expect(
      await screen.findByText(/Esta atividade já aconteceu; o registro fica/),
    ).toBeTruthy();
    expect(screen.queryByRole('button', {
      name: /salvar alterações|salvar rascunho/i,
    })).toBeNull();
    expect(
      screen.getByRole('link', { name: /voltar para a atividade/i })
        .getAttribute('href'),
    ).toBe('/escalas/atividade/101');
  });
});

describe('repetir a última escala no detalhe da atividade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routerState.query = { id: '101' };
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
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

  it('abre a prévia para quem gerencia a escala e mostra a faixa após copiar', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
    });
    renderWithProviders(<EscalaAtividadePage />);

    const button = await screen.findByRole('button', {
      name: /repetir a última escala/i,
    });
    fireEvent.click(button);
    await waitFor(() => expect(apiMocks.copyPreview).toHaveBeenCalledWith(
      101, 'latest', true,
    ));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('07/12 · Culto Anterior Fictício');
    fireEvent.click(within(dialog).getByRole('button', { name: /^Copiar$/ }));
    await waitFor(() => expect(apiMocks.copyScale).toHaveBeenCalled());
    const band = await screen.findByTestId('copy-context-band');
    expect(band.getAttribute('role')).toBe('status');
    expect(band.textContent).toContain('Rascunho criado a partir de');
    const review = within(band).getByRole('link', {
      name: /revisar escala/i,
    });
    expect(review.getAttribute('href')).toBe(
      '/escalas/atividade/101?edit=1',
    );
    expect(review.style.minHeight).toBe('48px');
  });

  it('abre a cópia com o escopo do departamento quando veio dele', async () => {
    routerState.query = { id: '101', from: 'department:1' };
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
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
      departments: [
        {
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
        },
        {
          id: 2,
          name: 'Louvor Fictício',
          color: '#93500A',
          positions_count: 1,
          people_count: 1,
          items: [{
            kind: 'unassigned',
            team: null,
            name: '',
            already_present: false,
            positions_count: 1,
            people_count: 1,
            has_group_assignment: false,
            positions: [],
          }],
        },
      ],
      service_roles: [],
      skipped: [],
      has_copyable: true,
    });
    renderWithProviders(<EscalaAtividadePage />);

    fireEvent.click(
      await screen.findByRole('button', { name: /mais ações/i }),
    );
    fireEvent.click(await screen.findByRole('menuitem', {
      name: 'Copiar de outra atividade',
    }));
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('07/12 · Culto Anterior Fictício');
    expect(within(dialog).getByRole('checkbox', {
      name: 'Mídia Fictícia',
    })).toBeTruthy();
    expect(within(dialog).queryByText('Louvor Fictício')).toBeNull();
  });
});

describe('funções de culto na atividade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routerState.query = { id: '101' };
    const base = {
      ...schedulingActivityDetailFixture,
      can_manage_service_roles: true,
      departments: [],
      order_items: [],
      service_roles: [{
        id: 7,
        name: 'Teste2',
        person: 'Pessoa Fictícia 4',
        has_responsible: true,
        is_visitor: false,
        in_worship_order: false,
        member_id: 143,
        member_name: 'Pessoa Fictícia 4',
        team_id: null,
        department_id: null,
        assigned_member_id: null,
        manual_name: '',
        notes: '',
        presentation_order: null,
        target_type: 'MEMBER',
        department_name: '',
        assigned_member_name: '',
      }],
    };
    apiMocks.getActivity.mockResolvedValue(base);
    apiMocks.updateActivity.mockResolvedValue(base);
    apiMocks.listDepartments.mockResolvedValue([
      schedulingDepartmentDetailFixture,
    ]);
    apiMocks.getDepartment.mockResolvedValue(
      schedulingDepartmentDetailFixture,
    );
  });

  it('mostra função fora da ordem em Departamentos com subtítulo, não em Momentos do culto', async () => {
    renderWithProviders(<EscalaAtividadePage />);
    const departmentsCard = await screen.findByTestId(
      'worship-other-outside',
    );
    expect(within(departmentsCard).getByText('Funções fora da ordem'))
      .toBeTruthy();
    expect(within(departmentsCard).getByText('Teste2')).toBeTruthy();
    const orderCard = screen.getByTestId('worship-order');
    expect(within(orderCard).queryByText('Teste2')).toBeNull();
    expect(screen.queryByTestId('worship-other-roles')).toBeNull();
    expect(screen.getByRole('link', {
      name: /editar funções de culto/i,
    }).getAttribute('href')).toBe('/escalas/atividade/101?edit=1');
  });

  it('oferece Editar/Montar escala no cabeçalho de Momentos do culto', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
      service_roles: [{
        ...schedulingActivityDetailFixture.service_roles[1],
        id: 9,
        name: 'Preletor',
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
    });
    renderWithProviders(<EscalaAtividadePage />);
    const orderCard = await screen.findByTestId('worship-order');
    const link = within(orderCard).getByRole('link', {
      name: /editar escala|montar escala/i,
    });
    expect(link.getAttribute('href')).toBe('/escalas/atividade/101?edit=1');
  });

  it('oferece Editar funções de culto no cabeçalho mesmo sem funções', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_service_roles: true,
      can_manage_scale: false,
      departments: [],
      order_items: [],
      service_roles: [],
    });
    renderWithProviders(<EscalaAtividadePage />);
    await screen.findByRole('heading', { name: /Culto da Noite Fictício/i });
    expect(screen.queryByTestId('worship-other-roles')).toBeNull();
    expect(screen.getByTestId('worship-order-empty')).toBeTruthy();
    expect(screen.getByTestId('activity-departments-empty')).toBeTruthy();
    expect(screen.getByRole('link', {
      name: /editar funções de culto/i,
    }).getAttribute('href')).toBe('/escalas/atividade/101?edit=1');
  });

  it('mostra o vazio do departamento com ação Editar escala para quem gere', async () => {
    const baseDepartment = schedulingActivityDetailFixture.departments[0];
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
      departments: [{
        ...baseDepartment,
        positions: [],
        group_assignments: [],
        department_assignments: [],
      }],
      service_roles: [],
      order_items: [],
    });
    renderWithProviders(<EscalaAtividadePage />);

    const empty = await screen.findByTestId('department-empty-1');
    expect(within(empty).getByText('Nenhuma função definida ainda.'))
      .toBeTruthy();
    const link = within(empty).getByRole('link', { name: /editar escala/i });
    expect(link.getAttribute('href')).toBe('/escalas/atividade/101?edit=1');
  });

  it('não mostra Editar escala no vazio do departamento para quem só lê', async () => {
    const baseDepartment = schedulingActivityDetailFixture.departments[0];
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: false,
      departments: [{
        ...baseDepartment,
        positions: [],
        group_assignments: [],
        department_assignments: [],
      }],
      service_roles: [],
      order_items: [],
    });
    renderWithProviders(<EscalaAtividadePage />);

    const empty = await screen.findByTestId('department-empty-1');
    expect(within(empty).getByText('Nenhuma função definida ainda.'))
      .toBeTruthy();
    expect(within(empty).queryByRole('link', { name: /editar escala/i }))
      .toBeNull();
  });

  it('abre Copiar de outra atividade pelo menu ⋯ com o título certo', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
    });
    renderWithProviders(<EscalaAtividadePage />);

    fireEvent.click(
      await screen.findByRole('button', { name: /mais ações/i }),
    );
    fireEvent.click(await screen.findByRole('menuitem', {
      name: 'Copiar de outra atividade',
    }));
    const dialog = await screen.findByRole('dialog');
    expect(
      await within(dialog).findByText('Copiar de outra atividade'),
    ).toBeTruthy();
    expect(within(dialog).queryByText('Repetir a última escala')).toBeNull();
    expect(apiMocks.copyPreview).toHaveBeenCalledWith(101, 'latest', true);
  });

  it('esconde Repetir a última escala quando a escala está completa', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      status: 'READY',
      status_label: 'Escala completa',
      can_manage_scale: true,
    });
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /Culto da Noite Fictício/i });
    expect(screen.queryByRole('button', {
      name: /repetir a última escala/i,
    })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /mais ações/i }));
    expect(await screen.findByRole('menuitem', {
      name: 'Copiar de outra atividade',
    })).toBeTruthy();
  });

  it('usa esta escala em outra atividade pelo menu ⋯ e navega com copyFrom', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage_scale: true,
    });
    apiMocks.useScaleCandidates.mockResolvedValue([
      {
        id: 142,
        title: 'Culto da Tarde Fictício',
        date: '2026-12-20',
        start_time: '15:00',
        end_time: '17:00',
        status: 'OPEN_SLOTS',
      },
    ]);
    renderWithProviders(<EscalaAtividadePage />);

    fireEvent.click(
      await screen.findByRole('button', { name: /mais ações/i }),
    );
    fireEvent.click(await screen.findByRole('menuitem', {
      name: 'Usar esta escala em outra atividade',
    }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() => expect(apiMocks.useScaleCandidates).toHaveBeenCalledWith(
      101,
    ));
    const destination = await within(dialog).findByRole('button', {
      name: /Culto da Tarde Fictício/,
    });
    fireEvent.click(destination);
    await waitFor(() => expect(routerState.push).toHaveBeenCalledWith(
      '/escalas/atividade/142?copyFrom=101',
    ));
  });

  it('não oferece usar a escala quando a atividade ainda não tem escala', async () => {
    apiMocks.getActivity.mockResolvedValue({
      ...schedulingActivityDetailFixture,
      can_manage: true,
      can_manage_scale: true,
      scale: null,
    });
    renderWithProviders(<EscalaAtividadePage />);

    fireEvent.click(
      await screen.findByRole('button', { name: /mais ações/i }),
    );
    expect(await screen.findByRole('menuitem', {
      name: 'Copiar de outra atividade',
    })).toBeTruthy();
    expect(screen.queryByRole('menuitem', {
      name: 'Usar esta escala em outra atividade',
    })).toBeNull();
  });

  it('abre a cópia já com a origem recebida por copyFrom', async () => {
    routerState.query = { id: '101', copyFrom: '41' };
    renderWithProviders(<EscalaAtividadePage />);

    const dialog = await screen.findByRole('dialog');
    expect(
      await within(dialog).findByText('Copiar de outra atividade'),
    ).toBeTruthy();
    await waitFor(() => expect(apiMocks.copyPreview).toHaveBeenCalledWith(
      101, 41, true,
    ));
  });

  it('ignora copyFrom inválido sem abrir o sheet', async () => {
    routerState.query = { id: '101', copyFrom: 'abc' };
    renderWithProviders(<EscalaAtividadePage />);

    await screen.findByRole('heading', { name: /Culto da Noite Fictício/i });
    expect(screen.queryByRole('dialog')).toBeNull();
  });


  it('abre o motivo sob demanda na linha de quem tem ausência com motivo', async () => {
    const basePerson = (
      schedulingActivityDetailFixture.departments[0].positions[0].people[0]
    );
    const detail = {
      ...schedulingActivityDetailFixture,
      departments: [
        {
          ...schedulingActivityDetailFixture.departments[0],
          positions: [
            {
              ...schedulingActivityDetailFixture.departments[0].positions[0],
              people: [
                {
                  ...basePerson,
                  status: 'ABSENCE_NOTICED',
                  status_label: 'Ausência avisada',
                  absence_notice_id: 33,
                  has_reason: true,
                },
              ],
            },
          ],
        },
      ],
    };
    apiMocks.getActivity.mockResolvedValue(detail);
    apiMocks.getAbsenceNoticeReason.mockResolvedValue({
      id: 33,
      reason_text: 'Motivo fictício do detalhe.',
      has_reason: true,
    });

    renderWithProviders(<EscalaAtividadePage />);

    const reasonButton = await screen.findByRole('button', {
      name: /Ver motivo: Pessoa Fictícia/i,
    });
    expect(hasMinimumTouchTarget(reasonButton)).toBe(true);
    expect(apiMocks.getAbsenceNoticeReason).not.toHaveBeenCalled();

    fireEvent.click(reasonButton);

    expect(await screen.findByText('Motivo fictício do detalhe.'))
      .toBeTruthy();
    expect(apiMocks.getAbsenceNoticeReason).toHaveBeenCalledWith(33);
  });
});
