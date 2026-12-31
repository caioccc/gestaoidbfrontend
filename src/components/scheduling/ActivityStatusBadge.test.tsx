import React from 'react';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import ActivityStatusBadge from './ActivityStatusBadge';
import type { SchedulingActivityStatus } from '../../types/scheduling';

const CASES: Array<[SchedulingActivityStatus, string]> = [
  ['READY', 'Escala completa'],
  ['OPEN_SLOTS', 'Falta 1 pessoa'],
  ['PENDING_CONFIRMATION', 'Falta 1 confirmação'],
  ['NO_SCALE', 'Não precisa de escala'],
  ['CANCELLED', 'Cancelada'],
];

describe('ActivityStatusBadge', () => {
  it.each(CASES)('mostra texto e rótulo acessível para %s', (status, label) => {
    renderWithProviders(<ActivityStatusBadge status={status} />);

    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByLabelText(`Situação: ${label}`)).toBeTruthy();
  });

  it('não depende apenas de cor', () => {
    renderWithProviders(<ActivityStatusBadge status="OPEN_SLOTS" />);

    const badge = screen.getByLabelText('Situação: Falta 1 pessoa');
    expect(badge.textContent).toContain('Falta 1 pessoa');
    expect(badge.querySelector('svg')).toBeTruthy();
  });

  it('repassa as contagens dinâmicas para a frase de status', () => {
    renderWithProviders(
      <ActivityStatusBadge status="OPEN_SLOTS" missingCount={2} />,
    );

    expect(screen.getByText('Faltam 2 pessoas')).toBeTruthy();

    renderWithProviders(
      <ActivityStatusBadge
        status="PENDING_CONFIRMATION"
        pendingCount={3}
      />,
    );

    expect(screen.getByText('Faltam 3 confirmações')).toBeTruthy();
  });
});
