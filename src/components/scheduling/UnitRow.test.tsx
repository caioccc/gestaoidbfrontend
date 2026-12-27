import React from 'react';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import UnitRow from './UnitRow';

describe('UnitRow', () => {
  it('mostra o grupo com ícone de pessoas e estado', () => {
    const { container } = renderWithProviders(
      <UnitRow
        kind="group"
        name="Siloé"
        departmentName="Louvor"
        status="PENDING"
        order={2}
      />,
    );

    expect(screen.getByText('Siloé')).toBeTruthy();
    expect(screen.getByText('Louvor')).toBeTruthy();
    expect(
      screen.getByRole('img', { name: /segundo lugar — Siloé/i }),
    ).toBeTruthy();
    expect(screen.getByText('Aguardando confirmação')).toBeTruthy();
    expect(container.querySelector('svg.tabler-icon-users')).toBeTruthy();
    expect(container.querySelector('svg.tabler-icon-building')).toBeNull();
  });

  it('mostra o departamento responsável com ícone de prédio e estado', () => {
    const { container } = renderWithProviders(
      <UnitRow
        kind="department"
        name="Recepção"
        status="CONFIRMED"
      />,
    );

    expect(screen.getByText('Recepção')).toBeTruthy();
    expect(screen.getByText('Confirmada')).toBeTruthy();
    expect(container.querySelector('svg.tabler-icon-building')).toBeTruthy();
    expect(container.querySelector('svg.tabler-icon-users')).toBeNull();
    expect(container.querySelector('[data-kind="department"]')).toBeTruthy();
  });

  it('mostra ações opcionais somente quando fornecidas', () => {
    const withoutActions = renderWithProviders(
      <UnitRow kind="group" name="Siloé" status="PENDING" />,
    );
    expect(screen.queryByRole('button', { name: /escalar/i })).toBeNull();
    withoutActions.unmount();

    renderWithProviders(
      <UnitRow
        kind="group"
        name="Siloé"
        status="PENDING"
        actions={<button type="button">Escalar grupo</button>}
      />,
    );
    expect(
      screen.getByRole('button', { name: 'Escalar grupo' }),
    ).toBeTruthy();
  });

  it('usa o estado de ausência avisada sem caixa alta', () => {
    const { container } = renderWithProviders(
      <UnitRow kind="group" name="Siloé" status="ABSENCE_NOTICED" />,
    );

    expect(screen.getByText('Ausência avisada')).toBeTruthy();
    const text = container.textContent ?? '';
    expect(text).not.toBe(text.toLocaleUpperCase('pt-BR'));
  });
});
