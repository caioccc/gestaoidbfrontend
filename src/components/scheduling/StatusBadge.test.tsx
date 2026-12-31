import React from 'react';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import StatusBadge from './StatusBadge';

const PROHIBITED_PATTERNS = [
  /\d+\s*\/\s*\d+/,
  /\d+\s+confirmadas/i,
  /equipe incompleta/i,
  /à frente/i,
];

describe('StatusBadge', () => {
  it.each([
    ['READY', 'Escala completa', 'good'],
    ['OPEN_SLOTS', 'Falta 1 pessoa', 'warn'],
    ['PENDING_CONFIRMATION', 'Falta 1 confirmação', 'warn'],
    ['NO_SCALE', 'Não precisa de escala', 'neutral'],
    ['SCALE_NOT_MOUNTED', 'Escala não montada', 'neutral'],
    ['SERVICE_ROLE_OPEN', 'Função de culto sem responsável', 'warn'],
    ['CANCELLED', 'Cancelada', 'bad'],
  ] as const)(
    'mostra texto, ícone e variante para o status de atividade %s',
    (status, label, tone) => {
      const { container } = renderWithProviders(<StatusBadge status={status} />);

      expect(screen.getByText(label)).toBeTruthy();
      expect(screen.getByLabelText(`Situação: ${label}`)).toBeTruthy();
      expect(container.querySelector(`.sched-status--${tone}`)).toBeTruthy();
      const icon = container.querySelector('svg');
      expect(icon).toBeTruthy();
      expect(icon?.getAttribute('aria-hidden')).toBe('true');
    },
  );

  it('usa singular e plural em caixa de frase para pessoas em falta', () => {
    renderWithProviders(
      <>
        <StatusBadge status="OPEN_SLOTS" missingCount={1} />
        <StatusBadge status="OPEN_SLOTS" missingCount={2} />
        <StatusBadge status="OPEN_SLOTS" missingCount={12} />
      </>,
    );
    expect(screen.getByText('Falta 1 pessoa')).toBeTruthy();
    expect(screen.getByText('Faltam 2 pessoas')).toBeTruthy();
    expect(screen.getByText('Faltam 12 pessoas')).toBeTruthy();
  });

  it('usa singular e plural em caixa de frase para confirmações pendentes', () => {
    renderWithProviders(
      <>
        <StatusBadge status="PENDING_CONFIRMATION" pendingCount={1} />
        <StatusBadge status="PENDING_CONFIRMATION" pendingCount={3} />
      </>,
    );
    expect(screen.getByText('Falta 1 confirmação')).toBeTruthy();
    expect(screen.getByText('Faltam 3 confirmações')).toBeTruthy();
  });

  it.each([
    ['CONFIRMED', 'Confirmada', 'good'],
    ['PENDING', 'Aguardando confirmação', 'warn'],
    ['ASSIGNED', 'Escalado', 'neutral'],
    ['ABSENCE_NOTICED', 'Ausência avisada', 'warn'],
    ['OPEN', 'Vaga aberta', 'neutral'],
    ['DECLINED', 'Não poderá ir', 'bad'],
    ['SUBSTITUTED', 'Substituída', 'neutral'],
  ] as const)(
    'mostra texto e variante para o status de pessoa ou grupo %s',
    (status, label, tone) => {
      const { container } = renderWithProviders(<StatusBadge status={status} />);

      expect(screen.getByText(label)).toBeTruthy();
      expect(container.querySelector(`.sched-status--${tone}`)).toBeTruthy();
      expect(container.querySelector('svg')).toBeTruthy();
    },
  );

  it('aplica a classe de tamanho solicitada', () => {
    const { container } = renderWithProviders(
      <StatusBadge status="READY" size="lg" />,
    );

    expect(container.querySelector('.sched-status--lg')).toBeTruthy();
  });

  it('não usa caixa alta nem os termos proibidos da spec', () => {
    const statuses = [
      'READY',
      'OPEN_SLOTS',
      'PENDING_CONFIRMATION',
      'NO_SCALE',
      'SCALE_NOT_MOUNTED',
      'SERVICE_ROLE_OPEN',
      'CANCELLED',
      'CONFIRMED',
      'PENDING',
      'ASSIGNED',
      'ABSENCE_NOTICED',
      'OPEN',
      'DECLINED',
      'SUBSTITUTED',
    ] as const;

    statuses.forEach((status) => {
      const { container, unmount } = renderWithProviders(
        <StatusBadge
          status={status}
          missingCount={2}
          pendingCount={2}
        />,
      );
      const text = container.textContent ?? '';
      expect(text).not.toBe(text.toLocaleUpperCase('pt-BR'));
      PROHIBITED_PATTERNS.forEach((pattern) => {
        expect(text).not.toMatch(pattern);
      });
      unmount();
    });
  });

  it('aceita tamanho pequeno', () => {
    const { container } = renderWithProviders(
      <StatusBadge status="READY" size="sm" />,
    );
    expect(container.querySelector('.sched-status--sm')).toBeTruthy();
  });
});
