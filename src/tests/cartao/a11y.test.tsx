import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import CardLinkConfirmation from '../../components/cartao/CardLinkConfirmation';
import CardLinkGeneric from '../../components/cartao/CardLinkGeneric';

describe('acessibilidade do fluxo público', () => {
  it('tem rótulos visíveis, seletores nativos e alvos de pelo menos 48px', () => {
    renderWithProviders(<CardLinkConfirmation onConfirm={vi.fn()} />);

    expect(screen.getByLabelText('Dia', { selector: 'select' })).toBeTruthy();
    expect(screen.getByLabelText('Mês', { selector: 'select' })).toBeTruthy();
    expect(screen.getByLabelText('Ano', { selector: 'select' })).toBeTruthy();

    for (const testId of ['card-link-day', 'card-link-month', 'card-link-year']) {
      const field = screen.getByTestId(testId);
      expect(field.tagName).toBe('SELECT');
      expect(field.style.minHeight).toBe('48px');
    }
    const submit = screen.getByTestId('card-link-confirm-submit');
    expect(submit.style.minHeight).toBe('48px');
  });

  it('associa o erro a uma região de alerta acessível', () => {
    renderWithProviders(
      <CardLinkConfirmation
        onConfirm={vi.fn()}
        error="Os dados não conferem. Tente de novo."
      />,
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Os dados não conferem. Tente de novo.',
    );
  });

  it('mantém a página genérica sem ação e com texto legível por leitor de tela', () => {
    renderWithProviders(<CardLinkGeneric />);

    expect(screen.getByTestId('card-link-generic-title').tagName).toBe('H2');
    expect(screen.getByTestId('card-link-generic-body')).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);

    fireEvent.keyDown(document.body, { key: 'Tab' });
  });
});
