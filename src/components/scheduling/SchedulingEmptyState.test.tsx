import React from 'react';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import SchedulingEmptyState from './SchedulingEmptyState';

describe('SchedulingEmptyState', () => {
  it('mostra título, descrição e ícone sem depender de cor', () => {
    renderWithProviders(
      <SchedulingEmptyState
        title="Nada por aqui ainda"
        description="Quando houver escalas, elas aparecem aqui."
      />,
    );

    expect(screen.getByRole('status')).toBeTruthy();
    expect(screen.getByText('Nada por aqui ainda')).toBeTruthy();
    expect(
      screen.getByText('Quando houver escalas, elas aparecem aqui.'),
    ).toBeTruthy();
    expect(document.querySelector('[aria-hidden="true"]')).toBeTruthy();
  });

  it('funciona sem descrição', () => {
    renderWithProviders(<SchedulingEmptyState title="Nada por aqui" />);

    expect(screen.getByText('Nada por aqui')).toBeTruthy();
    expect(screen.queryByText(/Quando houver escalas/)).toBeNull();
  });
});
