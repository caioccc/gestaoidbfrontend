import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import LiveSearchField from './LiveSearchField';

describe('LiveSearchField', () => {
  it('busca ao digitar sem botão Buscar e sem frase auxiliar', () => {
    const onChange = vi.fn();
    renderWithProviders(
      <LiveSearchField
        label="Buscar pessoa da igreja"
        placeholder="Digite o nome"
        value=""
        onChange={onChange}
        resultCount={0}
      />,
    );

    const input = screen.getByLabelText('Buscar pessoa da igreja');
    expect(input).toBeTruthy();
    expect(screen.queryByRole('button', { name: /buscar/i })).toBeNull();
    expect(
      screen.queryByText(/as sugestões aparecem enquanto você digita/i),
    ).toBeNull();

    fireEvent.change(input, { target: { value: 'Pessoa' } });
    expect(onChange).toHaveBeenCalledWith('Pessoa');
  });

  it('anuncia contagem e resultados em região aria-live', () => {
    renderWithProviders(
      <LiveSearchField
        label="Buscar pessoa da igreja"
        value="Pessoa"
        onChange={() => undefined}
        resultCount={2}
        results={(
          <ul>
            <li>Pessoa Fictícia 1</li>
            <li>Pessoa Fictícia 2</li>
          </ul>
        )}
      />,
    );

    const live = screen.getByRole('status');
    expect(live.getAttribute('aria-live')).toBe('polite');
    expect(within(live).getByText('2 resultados')).toBeTruthy();
    expect(within(live).getByText('Pessoa Fictícia 1')).toBeTruthy();
    expect(within(live).getByText('Pessoa Fictícia 2')).toBeTruthy();
  });

  it('usa singular para um resultado', () => {
    renderWithProviders(
      <LiveSearchField
        label="Buscar pessoa da igreja"
        value="Pessoa Fictícia 1"
        onChange={() => undefined}
        resultCount={1}
      />,
    );

    expect(screen.getByText('1 resultado')).toBeTruthy();
  });

  it('mostra mensagem calma quando não há resultados', () => {
    renderWithProviders(
      <LiveSearchField
        label="Buscar pessoa da igreja"
        value="Ninguém"
        onChange={() => undefined}
        resultCount={0}
        results={<p>Não deveria aparecer</p>}
      />,
    );

    expect(screen.getByText('Nenhum resultado encontrado.')).toBeTruthy();
    expect(screen.queryByText('Não deveria aparecer')).toBeNull();
  });

  it('não enumera resultados quando a busca está vazia', () => {
    renderWithProviders(
      <LiveSearchField
        label="Buscar pessoa da igreja"
        value="   "
        onChange={() => undefined}
        resultCount={3}
        results={<p>Pessoa Fictícia 1</p>}
      />,
    );

    expect(screen.queryByText('3 resultados')).toBeNull();
    expect(screen.queryByText('Pessoa Fictícia 1')).toBeNull();
  });

  it('respeita o estado desabilitado e não usa caixa alta', () => {
    const { container } = renderWithProviders(
      <LiveSearchField
        label="Buscar pessoa da igreja"
        value="Pessoa"
        onChange={() => undefined}
        resultCount={2}
        disabled
      />,
    );

    expect(screen.getByLabelText('Buscar pessoa da igreja')).toBeDisabled();
    const text = container.textContent ?? '';
    expect(text).not.toBe(text.toLocaleUpperCase('pt-BR'));
  });
});
