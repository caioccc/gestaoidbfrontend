import React from 'react';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import OrderBadge from './OrderBadge';

describe('OrderBadge', () => {
  it('mostra 1º e 2º com texto acessível por extenso e nome do grupo', () => {
    renderWithProviders(
      <>
        <OrderBadge order={1} name="Águia da Paz" />
        <OrderBadge order={2} name="Frutos do Espírito" />
      </>,
    );

    expect(screen.getByText('1º')).toBeTruthy();
    expect(screen.getByText('2º')).toBeTruthy();
    expect(
      screen.getByRole('img', {
        name: 'Ordem de apresentação: primeiro lugar — Águia da Paz',
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole('img', {
        name: 'Ordem de apresentação: segundo lugar — Frutos do Espírito',
      }),
    ).toBeTruthy();
  });

  it('funciona sem nome e usa a ordem por extenso no texto acessível', () => {
    renderWithProviders(<OrderBadge order={3} />);

    expect(
      screen.getByRole('img', {
        name: 'Ordem de apresentação: terceiro lugar',
      }),
    ).toBeTruthy();
  });

  it('mostra a legenda visível somente quando solicitado', () => {
    const first = renderWithProviders(<OrderBadge order={1} name="Siloé" />);
    expect(screen.queryByText('Ordem de apresentação')).toBeNull();
    first.unmount();

    renderWithProviders(<OrderBadge order={1} name="Siloé" withLegend />);
    expect(screen.getByText('Ordem de apresentação')).toBeTruthy();
  });

  it('usa o tamanho compacto solicitado', () => {
    const { container } = renderWithProviders(
      <OrderBadge order={1} size="sm" />,
    );

    expect(container.querySelector('.sched-order-badge--sm')).toBeTruthy();
  });

  it('mantém caixa de frase e não expõe termos proibidos', () => {
    const { container } = renderWithProviders(
      <OrderBadge order={2} name="Frutos do Espírito" withLegend />,
    );

    const text = container.textContent ?? '';
    expect(text).not.toBe(text.toLocaleUpperCase('pt-BR'));
    expect(text).not.toMatch(/\d+\s*\/\s*\d+/);
  });
});
