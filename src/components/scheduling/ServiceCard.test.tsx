import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import {
  schedulingActivityFixture,
  schedulingNoScaleActivityFixture,
  schedulingOrchestrationFixture,
  schedulingPendingActivityFixture,
} from '../../test/schedulingFixtures';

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

import ServiceCard from './ServiceCard';
import type { SchedulingActivity } from '../../types/scheduling';

describe('ServiceCard', () => {
  it('mostra cartão compacto quando está escala completa e expande os detalhes', () => {
    renderWithProviders(<ServiceCard activity={schedulingActivityFixture} />);

    expect(screen.getByText('Culto da Noite Fictício')).toBeTruthy();
    expect(screen.getByText('Escala completa')).toBeTruthy();
    expect(screen.getByRole('link', { name: /ver escala/i })).toBeTruthy();
    expect(screen.getByText('Dom, 13/12 · 18:30')).toBeTruthy();
    expect(screen.getByText('Mídia Fictícia')).toBeTruthy();
    expect(screen.queryByText('Fotografia')).toBeNull();
    expect(screen.queryByText('Funções de culto')).toBeNull();
    expect(screen.queryAllByTestId('service-role-row')).toHaveLength(0);

    const detailsToggle = screen.getByRole('button', { name: /ver detalhes/i });
    expect(detailsToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(detailsToggle);
    expect(detailsToggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button', { name: /ocultar detalhes/i }))
      .toBeTruthy();
    expect(screen.getByText('Mídia Fictícia')).toBeTruthy();
    expect(screen.getByText('Fotografia')).toBeTruthy();
    expect(screen.queryByText(/^\d+ vagas?$/)).toBeNull();
    expect(screen.getByText(/Câmera/)).toBeTruthy();
    expect(screen.getAllByText('Pessoa Fictícia 1').length)
      .toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Pessoa Fictícia 2')).toBeTruthy();
    expect(screen.getAllByText('Confirmada').length)
      .toBeGreaterThanOrEqual(2);
    expect(screen.queryByText('Vaga aberta')).toBeNull();
    expect(screen.getByText('Funções de culto')).toBeTruthy();
    const roleRows = screen.getAllByTestId('service-role-row');
    expect(roleRows).toHaveLength(4);
    expect(
      within(roleRows[0]).getByText('Dirigente do culto'),
    ).toBeTruthy();
    expect(within(roleRows[0]).getByText('Missões')).toBeTruthy();
    expect(
      within(roleRows[0]).getByText('Pessoa Fictícia 1'),
    ).toBeTruthy();
    expect(
      within(roleRows[0]).getByTestId('service-role-assigned-1'),
    ).toBeTruthy();
    expect(within(roleRows[1]).getByText('Preletor')).toBeTruthy();
    expect(within(roleRows[1]).queryByText('Pessoa')).toBeNull();
    expect(
      within(roleRows[1]).getByText('Pessoa Visitante Fictícia'),
    ).toBeTruthy();
    expect(within(roleRows[2]).getByText('Ofertório')).toBeTruthy();
    expect(within(roleRows[2]).queryByText('Grupo')).toBeNull();
    expect(within(roleRows[2]).getByText('Transmissão')).toBeTruthy();
    expect(
      within(roleRows[3]).getByText('Dirigente de mocidade'),
    ).toBeTruthy();
    expect(within(roleRows[3]).getByText('Mocidade')).toBeTruthy();
    expect(
      within(roleRows[3]).queryByTestId('service-role-assigned-4'),
    ).toBeNull();
    expect(screen.queryByText('2/2')).toBeNull();
  });

  it('expande e recolhe ao clicar no cartão sem redirecionar', () => {
    renderWithProviders(<ServiceCard activity={schedulingActivityFixture} />);

    expect(screen.queryByText('Fotografia')).toBeNull();
    fireEvent.click(screen.getByText('Culto da Noite Fictício'));
    expect(screen.getByText('Fotografia')).toBeTruthy();
    fireEvent.click(screen.getByText('Culto da Noite Fictício'));
    expect(screen.queryByText('Fotografia')).toBeNull();
  });

  it('mostra pendência e placeholders de vaga sem contagens de cobertura', () => {
    renderWithProviders(
      <ServiceCard activity={schedulingPendingActivityFixture} />,
    );

    expect(screen.getByText('Culto da Manhã Fictício')).toBeTruthy();
    expect(screen.getByText('Departamentos')).toBeTruthy();
    expect(screen.getByText('Mídia Fictícia')).toBeTruthy();
    expect(screen.getByText('Apoio')).toBeTruthy();
    expect(screen.getByText('Pessoa Fictícia 3')).toBeTruthy();
    expect(screen.getAllByText('Aguardando confirmação').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Louvor Fictício').length).toBeGreaterThan(0);
    expect(screen.getByText('Vocal')).toBeTruthy();
    expect(screen.getAllByText('Vaga aberta').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('4/4')).toBeNull();
    expect(screen.queryByText(/departamento com pendência/i)).toBeNull();
    expect(screen.queryByText(/\d+ confirmação pendente/i)).toBeNull();

    const link = screen.getByRole('link', { name: /ver escala/i });
    expect(link.getAttribute('href')).toBe('/escalas/atividade/102');
    expect(Number.parseInt((link as HTMLElement).style.minHeight, 10))
      .toBeGreaterThanOrEqual(48);
  });

  it('mostra a orquestração em uma lista, com exceções primeiro', () => {
    renderWithProviders(
      <ServiceCard activity={schedulingOrchestrationFixture} />,
    );

    expect(
      screen.getByText('Conferência Fictícia com Vários Departamentos'),
    ).toBeTruthy();
    const rows = screen.getAllByTestId('service-card-department');
    expect(rows).toHaveLength(5);

    expect(rows[0].textContent).toContain('Mídia Fictícia');
    expect(rows[0].textContent).toContain('Transmissão');
    expect(rows[0].textContent).toContain('Vaga aberta');

    expect(rows[1].textContent).toContain('Louvor Fictício');
    expect(rows[1].textContent).toContain('Vocal');

    expect(rows[2].textContent).toContain('Som Fictício');
    expect(rows[2].textContent).toContain('Mesa');
    expect(rows[2].textContent).toContain('Pessoa Fictícia 7');
    expect(rows[2].textContent).toContain('Aguardando confirmação');

    expect(rows[3].textContent).toContain('Portaria Fictícia');
    expect(rows[3].textContent).toContain('Portaria');
    expect(rows[3].textContent).toContain('Pessoa Fictícia 9');
    expect(rows[3].textContent).toContain('Aguardando confirmação');
    expect(rows[3].textContent).toContain('Vaga aberta');

    expect(rows[4].textContent).toContain('Recepção Fictícia');
    expect(rows[4].textContent).toContain('Recepção');
    expect(rows[4].textContent).toContain('Pessoa Fictícia 8');
    expect(rows[4].textContent).toContain('Confirmada');

    expect(screen.queryByText('Escala completa')).toBeNull();
    expect(screen.queryByText('O que falta')).toBeNull();
    expect(screen.queryByText(/^\d+ vagas?$/)).toBeNull();
  });

  it('intercala grupos e funções de culto na Momentos do culto', () => {
    const baseDepartment = schedulingPendingActivityFixture.departments[1];
    const basePosition = baseDepartment.positions[0];
    const activity: SchedulingActivity = {
      ...schedulingPendingActivityFixture,
      departments: [
        {
          ...baseDepartment,
          id: 2,
          name: 'Louvor Fictício',
          positions: [
            {
              ...basePosition,
              id: 41,
              function: 'Vocal',
              team: 'Águia da Paz',
              team_id: 2,
              required: 1,
              filled: 1,
              state: 'CONFIRMED',
              state_label: 'confirmada',
              presentation_order: 1,
              people: [basePosition.people[0]],
            },
            {
              ...basePosition,
              id: 42,
              function: 'Ministração',
              team: 'Siloé',
              team_id: 3,
              required: 1,
              filled: 1,
              state: 'CONFIRMED',
              state_label: 'confirmada',
              presentation_order: 3,
              people: [basePosition.people[0]],
            },
          ],
          group_assignments: [{
            id: 88,
            team: 2,
            team_name: 'Águia da Paz',
            status: 'CONFIRMED',
            status_label: 'Confirmada',
            state: 'CONFIRMED',
            state_label: 'confirmada',
          }],
        },
      ],
      service_roles: [
        {
          id: 1,
          name: 'Ofertório',
          person: 'Pessoa Fictícia 8',
          target_type: 'MANUAL',
          department_name: '',
          assigned_member_name: '',
          member_id: null,
          team_id: null,
          department_id: null,
          assigned_member_id: null,
          manual_name: 'Pessoa Fictícia 8',
          presentation_order: 2,
        },
        {
          id: 99,
          name: 'Dirigente',
          person: 'Pessoa Fictícia 1',
          target_type: 'MANUAL',
          department_name: '',
          assigned_member_name: '',
          member_id: null,
          team_id: null,
          department_id: null,
          assigned_member_id: null,
          manual_name: 'Pessoa Fictícia 1',
          in_worship_order: false,
          presentation_order: null,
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
          kind: 'TEAM',
          team: 3,
          service_role: null,
          name: 'Siloé',
          order: 3,
        },
      ],
    };

    renderWithProviders(<ServiceCard activity={activity} />);

    const list = screen.getByTestId('worship-moment-list');
    const moments = within(list).getAllByTestId('worship-moment');
    expect(moments.map((moment) => moment.getAttribute('data-kind')))
      .toEqual(['TEAM', 'SERVICE_ROLE', 'TEAM']);
    expect(moments[0].textContent).toContain('Águia da Paz');
    expect(within(moments[0]).getAllByText('Águia da Paz')).toHaveLength(1);
    expect(moments[0].textContent).toContain('Louvor Fictício');
    expect(moments[0].textContent).toContain('1º');
    expect(moments[1].textContent).toContain('Ofertório');
    expect(moments[1].textContent).toContain('2º');
    expect(moments[2].textContent).toContain('Siloé');
    expect(moments[2].textContent).toContain('3º');
    expect(screen.queryByText('Funções de culto')).toBeNull();
    const leadership = screen.getByTestId('worship-leadership');
    expect(leadership.textContent).toContain('Dirigente');
    expect(leadership.querySelector('.sched-order-badge')).toBeNull();
    expect(screen.queryByText('Fora da ordem do culto')).toBeNull();
  });

  it('mostra liderança em Fora da ordem e demais funções fora da ordem em Departamentos', () => {
    const base = schedulingActivityFixture.service_roles![0];
    const activity: SchedulingActivity = {
      ...schedulingActivityFixture,
      departments: [],
      coverage: {
        required: 0, filled: 0, confirmed: 0, pending_confirmation: 0,
      },
      status: 'OPEN_SLOTS',
      status_label: 'Falta 1 pessoa',
      attention: [],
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
      service_roles: [
        {
          ...base,
          id: 8,
          name: 'Dirigente',
          in_worship_order: false,
          presentation_order: null,
        },
        {
          ...base,
          id: 11,
          name: 'Apoio',
          person: 'Pessoa Apoio Fictícia',
          in_worship_order: false,
          presentation_order: null,
        },
        {
          ...base,
          id: 9,
          name: 'Preletor',
          person: 'Pessoa Preletor Fictícia',
          in_worship_order: true,
          presentation_order: 1,
        },
        {
          ...base,
          id: 10,
          name: 'Ofertório',
          person: 'Pessoa Ofertírio Fictícia',
          in_worship_order: true,
          presentation_order: 2,
        },
      ],
    };
    renderWithProviders(
      <ServiceCard activity={activity} defaultExpanded />,
    );

    const leadership = screen.getByTestId('worship-leadership');
    expect(within(leadership).getByText('Fora da ordem')).toBeTruthy();
    expect(within(leadership).getByText('Dirigente')).toBeTruthy();
    expect(within(leadership).queryByText('Apoio')).toBeNull();
    expect(screen.getByText('Funções fora da ordem')).toBeTruthy();
    const outside = screen.getByTestId('worship-other-outside');
    expect(within(outside).getByText('Apoio')).toBeTruthy();
  });

  it('não duplica o divisor entre liderança e Funções de culto sem ordem unificada', () => {
    const departmentRole = schedulingActivityFixture.service_roles![0];
    const memberRole = schedulingActivityFixture.service_roles![1];
    const activity: SchedulingActivity = {
      ...schedulingActivityFixture,
      status: 'OPEN_SLOTS',
      status_label: 'Escala não montada',
      departments: [],
      order_items: [],
      service_roles: [
        {
          ...departmentRole,
          id: 8,
          name: 'Dirigente',
          in_worship_order: false,
          presentation_order: null,
        },
        {
          ...memberRole,
          id: 9,
          name: 'Preletor',
          target_type: 'MEMBER',
          person: 'Pessoa Fictícia 6',
          member_id: 145,
          manual_name: '',
          in_worship_order: true,
          presentation_order: 1,
        },
      ],
    };

    renderWithProviders(
      <ServiceCard activity={activity} defaultExpanded />,
    );

    const leadership = screen.getByTestId('worship-leadership');
    expect(leadership.textContent).toContain('Dirigente');
    expect(leadership.style.borderBottomWidth).toBe('0px');
    expect(screen.getByText('Funções de culto')).toBeTruthy();
    expect(screen.getByText('Preletor')).toBeTruthy();
    expect(document.querySelector('.sched-service-roles')).toBeTruthy();
  });

  it('confirma grupo-unidade e departamento em um toque no cartão', () => {
    const onConfirmGroupAssignment = vi.fn();
    const onConfirmDepartmentAssignment = vi.fn();
    const base = schedulingPendingActivityFixture.departments[0];
    renderWithProviders(
      <ServiceCard
        activity={{
          ...schedulingPendingActivityFixture,
          departments: [{
            ...base,
            positions: [],
            group_assignments: [{
              id: 81,
              team: 2,
              team_name: 'Câmera',
              status: 'PENDING',
              status_label: 'Aguardando confirmação',
              state: 'PENDING',
              state_label: 'aguardando confirmação',
              can_update_status: true,
            }],
            department_assignments: [{
              id: 82,
              department: 1,
              department_name: 'Mídia Fictícia',
              status: 'PENDING',
              status_label: 'Aguardando confirmação',
              state: 'PENDING',
              state_label: 'aguardando confirmação',
              can_update_status: true,
            }],
          }],
        }}
        onConfirmGroupAssignment={onConfirmGroupAssignment}
        onConfirmDepartmentAssignment={onConfirmDepartmentAssignment}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Confirmar presença de Câmera' }),
    );
    expect(onConfirmGroupAssignment).toHaveBeenCalledWith(81, 'Câmera');
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Confirmar presença de Mídia Fictícia',
      }),
    );
    expect(onConfirmDepartmentAssignment).toHaveBeenCalledWith(
      82,
      'Mídia Fictícia',
    );
  });

  it('nunca diz “escala completa” quando há confirmação pendente', () => {
    renderWithProviders(
      <ServiceCard
        activity={{
          ...schedulingPendingActivityFixture,
          status_label: 'Escala completa',
        }}
      />,
    );

    expect(screen.queryByText('Escala completa')).toBeNull();
    expect(screen.getAllByText(/aguardando confirmação/i).length)
      .toBeGreaterThanOrEqual(1);
  });

  it('diferencia escala ainda não montada de faltam pessoas', () => {
    renderWithProviders(
      <ServiceCard
        activity={{
          ...schedulingPendingActivityFixture,
          status: 'OPEN_SLOTS',
          status_label: 'Faltam pessoas',
          attention: ['Escala ainda não montada.'],
          departments: [
            {
              ...schedulingPendingActivityFixture.departments[0],
              required: 0,
              filled: 0,
              confirmed: 0,
              pending_confirmation: 0,
              status: 'READY',
              status_label: 'Escala completa',
              attention_details: [],
              positions: [],
            },
          ],
        }}
      />,
    );

    expect(screen.getByText('Escala não montada')).toBeTruthy();
    expect(screen.queryByText('Faltam pessoas')).toBeNull();
    expect(screen.getByText('Escala ainda não montada.')).toBeTruthy();
  });

  it('mostra atividade sem escala sem vagas nem pendências', () => {
    renderWithProviders(
      <ServiceCard activity={schedulingNoScaleActivityFixture} />,
    );

    expect(screen.getByText('Não precisa de escala')).toBeTruthy();
    expect(screen.getByText('Aviso Geral Fictício')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /ver atividade/i }),
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: /ver escala/i })).toBeNull();
    expect(screen.queryByText(/vaga/i)).toBeNull();
  });

  it('permite recolher e expandir o cartão de pendência', () => {
    renderWithProviders(
      <ServiceCard activity={schedulingPendingActivityFixture} />,
    );

    expect(screen.getByText('Departamentos')).toBeTruthy();
    const collapse = screen.getByRole('button', {
      name: /ocultar detalhes/i,
    });
    expect(collapse.getAttribute('aria-expanded')).toBe('true');
    expect(collapse.getAttribute('aria-controls')).toBeTruthy();
    fireEvent.click(collapse);

    const expand = screen.getByRole('button', { name: /ver detalhes/i });
    expect(expand.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Departamentos')).toBeNull();
    expect(screen.queryByText('Apoio')).toBeNull();
    expect(screen.queryByText('Vocal')).toBeNull();
    // Recolhido continua dizendo o que falta e leva à escala.
    expect(
      screen.getByText('Mídia Fictícia: Apoio — aguardando confirmação.'),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: /ver escala/i })).toBeTruthy();

    fireEvent.click(expand);
    expect(screen.getByText('Departamentos')).toBeTruthy();
    expect(screen.getByText('Vocal')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /ocultar detalhes/i })
        .getAttribute('aria-expanded'),
    ).toBe('true');
  });

  it('inicia recolhido quando defaultExpanded é falso', () => {
    renderWithProviders(
      <ServiceCard
        activity={schedulingPendingActivityFixture}
        defaultExpanded={false}
      />,
    );

    const expand = screen.getByRole('button', { name: /ver detalhes/i });
    expect(expand.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Departamentos')).toBeNull();
    expect(
      screen.getByText('Mídia Fictícia: Apoio — aguardando confirmação.'),
    ).toBeTruthy();

    fireEvent.click(expand);
    expect(screen.getByText('Departamentos')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /ocultar detalhes/i })
        .getAttribute('aria-expanded'),
    ).toBe('true');
  });

  it('recolhido resume as pendências extras quando há várias', () => {
    renderWithProviders(
      <ServiceCard
        activity={schedulingOrchestrationFixture}
        defaultExpanded={false}
      />,
    );

    expect(
      screen.getByText('Mídia Fictícia: Transmissão — vaga aberta.'),
    ).toBeTruthy();
    expect(screen.getByText('e mais 3 pendências')).toBeTruthy();
    expect(screen.queryByText('Departamentos')).toBeNull();
  });

  it('não diz “falta pessoa” quando só há função de culto sem responsável', () => {
    renderWithProviders(
      <ServiceCard
        activity={{
          ...schedulingPendingActivityFixture,
          status: 'OPEN_SLOTS',
          status_label: 'Falta 1 pessoa',
          coverage: {
            required: 3,
            filled: 3,
            confirmed: 3,
            pending_confirmation: 0,
          },
          attention: ['Função de culto Ofertório ainda sem responsável.'],
        }}
      />,
    );

    expect(screen.getByText('Função de culto sem responsável')).toBeTruthy();
    expect(screen.queryByText('Falta 1 pessoa')).toBeNull();
  });

  it('mostra grupo escalado como unidade no lugar de vagas vazias', () => {
    const activityWithGroup = {
      ...schedulingPendingActivityFixture,
      id: 199,
      departments: [{
        id: 9,
        name: 'Louvor Fictício',
        required: 1,
        filled: 1,
        confirmed: 0,
        pending_confirmation: 1,
        status: 'PENDING_CONFIRMATION' as const,
        status_label: 'Aguardando confirmação',
        attention_details: ['Grupo Câmera — aguardando confirmação.'],
        positions: [],
        group_assignments: [{
          id: 88,
          team: 2,
          team_name: 'Câmera',
          status: 'PENDING' as const,
          status_label: 'Aguardando confirmação',
          state: 'PENDING' as const,
          state_label: 'aguardando confirmação',
        }],
      }],
      attention: ['Louvor Fictício: Grupo Câmera — aguardando confirmação.'],
    };
    renderWithProviders(<ServiceCard activity={activityWithGroup} />);

    expect(screen.getAllByText('Câmera').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Louvor Fictício').length).toBeGreaterThan(0);
    expect(screen.getByText('Aguardando confirmação')).toBeTruthy();
    expect(screen.queryByText('Nenhuma função definida.')).toBeNull();
  });

  it('confirma presença em um toque direto no cartão', () => {
    const onConfirmPerson = vi.fn();
    const [firstDepartment, ...otherDepartments] =
      schedulingPendingActivityFixture.departments;
    const activity = {
      ...schedulingPendingActivityFixture,
      departments: [
        {
          ...firstDepartment,
          positions: firstDepartment.positions.map((position) => ({
            ...position,
            people: position.people.map((person) => ({
              ...person,
              participation: 501,
              can_update_status: true,
            })),
          })),
        },
        ...otherDepartments,
      ],
    };
    renderWithProviders(
      <ServiceCard
        activity={activity}
        onConfirmPerson={onConfirmPerson}
      />,
    );

    const confirmButton = screen.getByRole('button', {
      name: 'Confirmar presença de Pessoa Fictícia 3',
    });
    fireEvent.click(confirmButton);
    expect(onConfirmPerson).toHaveBeenCalledWith(
      501,
      'Pessoa Fictícia 3',
    );
  });
});
