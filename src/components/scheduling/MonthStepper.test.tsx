import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/renderWithProviders';
import MonthStepper from './MonthStepper';

describe('MonthStepper', () => {
  it('mostra o mês por extenso com setas acessíveis e botão Hoje', () => {
    renderWithProviders(
      <MonthStepper value="2026-12" onChange={() => undefined} />,
    );

    expect(screen.getByText('Dezembro de 2026')).toBeTruthy();
    expect(screen.getByRole('group', { name: 'Mês' })).toBeTruthy();
    expect(
      screen.getByRole('button', { name: 'Mês anterior' }).getAttribute('type'),
    ).toBe('button');
    expect(
      screen.getByRole('button', { name: 'Mês seguinte' }).getAttribute('type'),
    ).toBe('button');
    expect(
      screen.getByRole('button', { name: 'Hoje' }).getAttribute('type'),
    ).toBe('button');
    expect(screen.queryByLabelText(/Ano/)).toBeNull();
  });

  it('volta para o mês anterior mantendo o ano', () => {
    const onChange = vi.fn();
    renderWithProviders(
      <MonthStepper value="2026-12" onChange={onChange} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
    expect(onChange).toHaveBeenCalledWith('2026-11');
  });

  it('avança para o mês seguinte virando o ano', () => {
    const onChange = vi.fn();
    renderWithProviders(
      <MonthStepper value="2026-12" onChange={onChange} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Mês seguinte' }));
    expect(onChange).toHaveBeenCalledWith('2027-01');
  });

  it('volta para o mês de hoje com o botão Hoje', () => {
    const onChange = vi.fn();
    renderWithProviders(
      <MonthStepper
        value="2026-12"
        onChange={onChange}
        today={new Date(2027, 0, 15)}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(onChange).toHaveBeenCalledWith('2027-01');
  });

  it('é operável por teclado com foco nos botões', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    renderWithProviders(
      <MonthStepper value="2026-12" onChange={onChange} />,
    );

    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Mês anterior' }),
    );
    await user.tab();
    expect(document.activeElement).toBe(
      screen.getByRole('button', { name: 'Mês seguinte' }),
    );
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith('2027-01');
  });

  it('aceita rótulo acessível customizado e estado desabilitado', () => {
    renderWithProviders(
      <MonthStepper
        value="2026-01"
        onChange={() => undefined}
        label="Mês da escala"
        disabled
      />,
    );

    expect(screen.getByRole('group', { name: 'Mês da escala' })).toBeTruthy();
    expect(screen.getByText('Janeiro de 2026')).toBeTruthy();
    screen.getAllByRole('button').forEach((button) => {
      expect(button).toBeDisabled();
    });
  });
});
