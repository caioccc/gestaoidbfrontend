import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import CardLinkConfirmation from '../../components/cartao/CardLinkConfirmation';

describe('CardLinkConfirmation', () => {
  it('usa três seletores e envia a data do titular no formato ISO', async () => {
    const onConfirm = vi.fn().mockResolvedValue(undefined);
    renderWithProviders(<CardLinkConfirmation onConfirm={onConfirm} />);

    const submit = screen.getByTestId('card-link-confirm-submit');
    expect(submit).toBeDisabled();

    fireEvent.change(screen.getByTestId('card-link-day'), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByTestId('card-link-month'), {
      target: { value: '9' },
    });
    fireEvent.change(screen.getByTestId('card-link-year'), {
      target: { value: '2012' },
    });
    fireEvent.click(submit);

    await waitFor(() =>
      expect(onConfirm).toHaveBeenCalledWith('2012-09-03'),
    );
  });

  it('mostra o erro genérico sem revelar o campo errado', () => {
    renderWithProviders(
      <CardLinkConfirmation
        onConfirm={vi.fn()}
        error="Não conseguimos confirmar. Confira a data e tente de novo."
      />,
    );

    expect(screen.getByTestId('card-link-confirm-error')).toHaveTextContent(
      'Não conseguimos confirmar. Confira a data e tente de novo.',
    );
    expect(screen.queryByText(/dia|mês|ano/i, { selector: '[role="alert"] *' })).toBeNull();
  });

  it('rejeita uma data inexistente sem chamar a API', async () => {
    const onConfirm = vi.fn();
    renderWithProviders(<CardLinkConfirmation onConfirm={onConfirm} />);

    fireEvent.change(screen.getByTestId('card-link-day'), { target: { value: '31' } });
    fireEvent.change(screen.getByTestId('card-link-month'), { target: { value: '2' } });
    fireEvent.change(screen.getByTestId('card-link-year'), { target: { value: '2024' } });
    fireEvent.click(screen.getByTestId('card-link-confirm-submit'));

    expect(await screen.findByTestId('card-link-confirm-error')).toHaveTextContent(
      'Essa data não existe. Confira o dia e o mês.',
    );
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('não oferece campo de texto livre', () => {
    const { container } = renderWithProviders(
      <CardLinkConfirmation onConfirm={vi.fn()} />,
    );

    expect(container.querySelectorAll('input[type="text"]')).toHaveLength(0);
    expect(screen.queryByRole('textbox')).toBeNull();
    for (const testId of ['card-link-day', 'card-link-month', 'card-link-year']) {
      const field = screen.getByTestId(testId);
      expect(field.tagName).toBe('SELECT');
      const placeholder = field.querySelector('option[value=""]');
      expect(placeholder).not.toBeNull();
      expect(placeholder).toBeDisabled();
    }
  });
});
