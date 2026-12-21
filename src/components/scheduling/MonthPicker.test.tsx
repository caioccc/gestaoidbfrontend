import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import MonthPicker from './MonthPicker';

describe('MonthPicker', () => {
  it('mostra mês em português e ano em controles acessíveis', () => {
    renderWithProviders(
      <MonthPicker value="2026-12" onChange={() => undefined} />,
    );

    const month = screen.getByLabelText(/Mês/i) as HTMLSelectElement;
    const year = screen.getByLabelText(/Ano/i) as HTMLInputElement;
    expect(month.tagName).toBe('SELECT');
    expect(month.value).toBe('12');
    expect(month.selectedOptions[0].textContent).toBe('Dezembro');
    expect(year.value).toBe('2026');
    expect(month.style.minHeight).toBe('48px');
  });

  it('devolve o mês escolhido mantendo o ano', () => {
    const onChange = vi.fn();
    renderWithProviders(
      <MonthPicker value="2026-12" onChange={onChange} />,
    );

    fireEvent.change(screen.getByLabelText(/Mês/i), {
      target: { value: '01' },
    });

    expect(onChange).toHaveBeenCalledWith('2026-01');
  });

  it('devolve o ano escolhido mantendo o mês', () => {
    const onChange = vi.fn();
    renderWithProviders(
      <MonthPicker value="2026-12" onChange={onChange} />,
    );

    fireEvent.change(screen.getByLabelText(/Ano/i), {
      target: { value: '2027' },
    });

    expect(onChange).toHaveBeenCalledWith('2027-12');
  });

  it('aceita rótulo customizado para o mês', () => {
    renderWithProviders(
      <MonthPicker
        value="2026-12"
        onChange={() => undefined}
        label="Mês da escala"
      />,
    );

    expect(screen.getByLabelText('Mês da escala')).toBeTruthy();
  });
});
