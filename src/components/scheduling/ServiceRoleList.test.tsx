import React from 'react';
import { describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { SchedulingServiceRoleView } from '../../types/scheduling';
import ServiceRoleList from './ServiceRoleList';

const ROLES: SchedulingServiceRoleView[] = [
  {
    id: 1,
    name: 'Dirigente do culto',
    person: 'Departamento · Missões (Pessoa Fictícia 1)',
    target_type: 'DEPARTMENT',
    department_name: 'Missões',
    assigned_member_name: 'Pessoa Fictícia 1',
  },
  {
    id: 2,
    name: 'Dirigente de mocidade',
    person: 'Departamento · Mocidade',
    target_type: 'DEPARTMENT',
    department_name: 'Mocidade',
    assigned_member_name: '',
  },
  {
    id: 3,
    name: 'Preletor',
    person: 'Pessoa Visitante Fictícia',
    target_type: 'MANUAL',
    is_visitor: true,
    department_name: '',
    assigned_member_name: '',
  },
  {
    id: 4,
    name: 'Ofertório',
    person: 'Transmissão',
    target_type: 'TEAM',
    department_name: '',
    assigned_member_name: '',
  },
];

function renderRoles() {
  renderWithProviders(<ServiceRoleList roles={ROLES} />);
  return screen.getAllByTestId('service-role-row');
}

describe('ServiceRoleList', () => {
  it('mostra departamento com pessoa sem duplicar o alvo nem “à frente”', () => {
    const rows = renderRoles();

    expect(within(rows[0]).getByText('Dirigente do culto')).toBeTruthy();
    expect(within(rows[0]).getByText('Missões')).toBeTruthy();
    expect(within(rows[0]).queryByText('Departamento')).toBeNull();
    expect(
      within(rows[0]).getByText('Pessoa Fictícia 1'),
    ).toBeTruthy();
    expect(
      within(rows[0]).getByTestId('service-role-assigned-1'),
    ).toBeTruthy();
    expect(
      within(rows[0]).queryByText('Departamento · Missões'),
    ).toBeNull();
    expect(within(rows[0]).queryByText('à frente')).toBeNull();
  });

  it('mostra departamento sem pessoa, sem avatar', () => {
    const rows = renderRoles();

    expect(
      within(rows[1]).getByText('Dirigente de mocidade'),
    ).toBeTruthy();
    expect(within(rows[1]).getByText('Mocidade')).toBeTruthy();
    expect(within(rows[1]).queryByText('Departamento')).toBeNull();
    expect(
      within(rows[1]).queryByTestId('service-role-assigned-2'),
    ).toBeNull();
  });

  it('mostra pessoa abaixo da função e alvo de grupo sem badge de tipo', () => {
    const rows = renderRoles();

    expect(within(rows[2]).getByText('Preletor')).toBeTruthy();
    expect(within(rows[2]).queryByText('Pessoa')).toBeNull();
    expect(
      within(rows[2]).getByText('Pessoa Visitante Fictícia'),
    ).toBeTruthy();
    expect(
      within(rows[2]).getByTestId('service-role-assigned-3'),
    ).toBeTruthy();
    expect(within(rows[2]).getByText('Visitante')).toBeTruthy();
    expect(within(rows[0]).queryByText('Visitante')).toBeNull();

    expect(within(rows[3]).getByText('Ofertório')).toBeTruthy();
    expect(within(rows[3]).queryByText('Grupo')).toBeNull();
    expect(within(rows[3]).getByText('Transmissão')).toBeTruthy();
    expect(
      within(rows[3]).queryByText('Departamento'),
    ).toBeNull();
  });

  it('mostra pessoa opcional e observação no alvo grupo', () => {
    const roles: SchedulingServiceRoleView[] = [
      {
        id: 9,
        name: 'Ofertório',
        person: 'Diáconos',
        target_type: 'TEAM',
        department_name: '',
        assigned_member_name: 'Pessoa Fictícia 8',
        team_name: 'Diáconos',
        notes: 'palavra no ofertório',
      },
    ];
    renderWithProviders(<ServiceRoleList roles={roles} />);
    const row = screen.getByTestId('service-role-row');

    expect(within(row).getByText('Ofertório')).toBeTruthy();
    expect(within(row).queryByText('Grupo')).toBeNull();
    expect(within(row).getByText('Diáconos')).toBeTruthy();
    expect(within(row).getByText('Pessoa Fictícia 8')).toBeTruthy();
    expect(within(row).getByTestId('service-role-assigned-9')).toBeTruthy();
    const note = within(row).getByText('palavra no ofertório');
    expect(note).toBeTruthy();
    expect(note.closest('.sched-role-below')?.textContent)
      .toContain('Pessoa Fictícia 8');
  });

  it('mostra várias pessoas abaixo da função, uma por linha', () => {
    const roles: SchedulingServiceRoleView[] = [{
      id: 14,
      name: 'Dirigente',
      person: 'Departamento · Mídia (Pessoa Fictícia 1, Pessoa Visitante)',
      target_type: 'DEPARTMENT',
      department_name: 'Mídia',
      assigned_member_name: 'Pessoa Fictícia 1',
      people: [
        {
          id: 1,
          member: 42,
          member_name: 'Pessoa Fictícia 1',
          manual_name: '',
          name: 'Pessoa Fictícia 1',
          is_visitor: false,
          member_photo_url: null,
        },
        {
          id: 2,
          member: null,
          member_name: '',
          manual_name: 'Pessoa Visitante',
          name: 'Pessoa Visitante',
          is_visitor: true,
          member_photo_url: null,
        },
      ],
    }];
    renderWithProviders(<ServiceRoleList roles={roles} />);
    const row = screen.getByTestId('service-role-row');
    const below = row.querySelector('.sched-role-below') as HTMLElement;
    expect(below).toBeTruthy();
    expect(below.querySelectorAll('.sched-role-person')).toHaveLength(2);
    expect(within(below).getByText('Pessoa Fictícia 1')).toBeTruthy();
    expect(within(below).getByText('Pessoa Visitante')).toBeTruthy();
    expect(within(below).getByText('Visitante')).toBeTruthy();
    expect(
      within(row).getByText('Pessoa Fictícia 1').closest('.sched-role-main'),
    ).toBeNull();
  });

  it('mostra foto do membro quando disponível', () => {
    renderWithProviders(
      <ServiceRoleList
        roles={[{
          id: 12,
          name: 'Preletor',
          person: 'Pessoa Fictícia 1',
          target_type: 'MEMBER',
          department_name: '',
          assigned_member_name: '',
          member_photo_url: '/media/ficticia.jpg',
        }]}
      />,
    );
    const row = screen.getByTestId('service-role-row');
    expect(within(row).queryByText('Pessoa')).toBeNull();
    expect(
      row.querySelector('img')?.getAttribute('src'),
    ).toBe('/media/ficticia.jpg');
  });

  it('não usa os termos proibidos do contrato visual', () => {
    renderRoles();

    expect(screen.queryByText(/equipe incompleta/i)).toBeNull();
    expect(screen.queryByText(/à frente/i)).toBeNull();
    expect(screen.queryByText(/^\d+\/\d+$/)).toBeNull();
    expect(screen.queryByText(/confirmadas/i)).toBeNull();
  });
});
