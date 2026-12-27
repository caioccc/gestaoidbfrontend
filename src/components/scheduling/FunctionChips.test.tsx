import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import FunctionChips from './FunctionChips';

const OPTIONS = [
  { id: 'vocal', label: 'Vocal' },
  { id: 'ministro', label: 'Ministro' },
];

describe('FunctionChips', () => {
  it('adiciona vaga pelos chips com ícone de mais', () => {
    const onSelect = vi.fn();
    const { container } = renderWithProviders(
      <FunctionChips
        options={OPTIONS}
        onSelect={onSelect}
        label="Adicionar vaga em:"
        ariaLabel="Adicionar vaga em"
      />,
    );

    expect(screen.getByText('Adicionar vaga em:')).toBeTruthy();
    const vocal = screen.getByRole('button', { name: 'Vocal' });
    expect(vocal.getAttribute('aria-pressed')).toBeNull();
    expect(vocal.querySelector('svg.tabler-icon-plus')).toBeTruthy();
    expect(container.querySelector('[role="group"]')).toBeTruthy();

    fireEvent.click(vocal);
    expect(onSelect).toHaveBeenCalledWith('vocal');
  });

  it('marca funções selecionáveis com aria-pressed', () => {
    const onSelect = vi.fn();
    renderWithProviders(
      <FunctionChips
        options={OPTIONS}
        mode="toggle"
        selectedIds={['vocal']}
        onSelect={onSelect}
        ariaLabel="Funções deste grupo (opcional)"
      />,
    );

    const vocal = screen.getByRole('button', { name: 'Vocal' });
    const ministro = screen.getByRole('button', { name: 'Ministro' });
    expect(vocal.getAttribute('aria-pressed')).toBe('true');
    expect(ministro.getAttribute('aria-pressed')).toBe('false');
    expect(vocal.querySelector('svg.tabler-icon-check')).toBeTruthy();
    expect(ministro.querySelector('svg.tabler-icon-plus')).toBeTruthy();

    fireEvent.click(ministro);
    expect(onSelect).toHaveBeenCalledWith('ministro');
  });

  it('desabilita os chips quando o componente está desabilitado', () => {
    const onSelect = vi.fn();
    renderWithProviders(
      <FunctionChips
        options={OPTIONS}
        onSelect={onSelect}
        ariaLabel="Adicionar vaga em"
        disabled
      />,
    );

    const vocal = screen.getByRole('button', { name: 'Vocal' });
    expect(vocal).toBeDisabled();
    fireEvent.click(vocal);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('usa caixa de frase nos rótulos', () => {
    const { container } = renderWithProviders(
      <FunctionChips
        options={OPTIONS}
        onSelect={() => undefined}
        label="Adicionar vaga em:"
        ariaLabel="Adicionar vaga em"
      />,
    );

    const text = container.textContent ?? '';
    expect(text).not.toBe(text.toLocaleUpperCase('pt-BR'));
    expect(screen.queryByRole('button', { name: /buscar/i })).toBeNull();
  });
});
