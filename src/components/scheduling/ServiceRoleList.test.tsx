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
    expect(within(rows[0]).getByText('Departamento')).toBeTruthy();
    expect(within(rows[0]).getByText('Missões')).toBeTruthy();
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
    expect(within(rows[1]).getByText('Departamento')).toBeTruthy();
    expect(within(rows[1]).getByText('Mocidade')).toBeTruthy();
    expect(
      within(rows[1]).queryByTestId('service-role-assigned-2'),
    ).toBeNull();
  });

  it('mostra pessoa e equipe com badges próprios', () => {
    const rows = renderRoles();

    expect(within(rows[2]).getByText('Preletor')).toBeTruthy();
    expect(within(rows[2]).getByText('Pessoa')).toBeTruthy();
    expect(
      within(rows[2]).getByText('Pessoa Visitante Fictícia'),
    ).toBeTruthy();

    expect(within(rows[3]).getByText('Ofertório')).toBeTruthy();
    expect(within(rows[3]).getByText('Grupo')).toBeTruthy();
    expect(within(rows[3]).getByText('Transmissão')).toBeTruthy();
    expect(
      within(rows[3]).queryByText('Departamento'),
    ).toBeNull();
  });

  it('não usa os termos proibidos do contrato visual', () => {
    renderRoles();

    expect(screen.queryByText(/equipe incompleta/i)).toBeNull();
    expect(screen.queryByText(/à frente/i)).toBeNull();
    expect(screen.queryByText(/^\d+\/\d+$/)).toBeNull();
    expect(screen.queryByText(/confirmadas/i)).toBeNull();
  });
});
