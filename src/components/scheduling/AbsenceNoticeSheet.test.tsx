import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { hasMinimumTouchTarget } from '../../test/schedulingA11y';

vi.mock('../../api/scheduling', () => ({
  toSchedulingApiError: () => ({
    code: 'scheduling.request_failed',
    detail: 'Não foi possível registrar a ausência.',
    status: null,
  }),
}));

import AbsenceNoticeSheet, {
  type AbsenceNoticeTarget,
} from './AbsenceNoticeSheet';

const personTarget: AbsenceNoticeTarget = {
  kind: 'participation',
  id: 55,
  name: 'Pessoa Fictícia',
};
const groupTarget: AbsenceNoticeTarget = {
  kind: 'group',
  id: 77,
  name: 'Grupo Câmera',
};

function renderSheet(
  overrides: Partial<React.ComponentProps<typeof AbsenceNoticeSheet>> = {},
) {
  const onSubmit = vi.fn().mockResolvedValue({
    id: 9,
    status: 'OPEN',
    status_label: 'Aberto',
    created_at: '2026-12-21T15:30:00Z',
    requested_by_name: 'Liderança Fictícia',
    owner_name: 'Liderança Fictícia',
  });
  const onClose = vi.fn();
  const onRecorded = vi.fn();
  renderWithProviders(
    <AbsenceNoticeSheet
      opened
      target={personTarget}
      onClose={onClose}
      onSubmit={onSubmit}
      onRecorded={onRecorded}
      {...overrides}
    />,
  );
  return { onSubmit, onClose, onRecorded };
}

describe('AbsenceNoticeSheet', () => {
  it('mostra motivo opcional, foco no campo e nenhuma lista de colegas', async () => {
    const { onSubmit } = renderSheet();

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Registrar ausência de Pessoa Fictícia'),
    ).toBeTruthy();
    const input = within(dialog).getByLabelText(/motivo \(opcional\)/i);
    expect(input).toBeTruthy();
    expect(hasMinimumTouchTarget(input)).toBe(true);
    await waitFor(() => expect(document.activeElement).toBe(input));
    expect(dialog.textContent).not.toMatch(/colegas|substitut|elegíve/i);
    expect(dialog.textContent).toMatch(/em nome da pessoa escalada/i);
    expect(dialog.textContent).toMatch(/quem gerencia o escopo/i);
    expect(dialog.textContent).not.toMatch(/pastor/i);
    const submit = within(dialog).getByRole('button', {
      name: /registrar ausência/i,
    });
    expect(hasMinimumTouchTarget(submit)).toBe(true);

    fireEvent.click(
      within(dialog).getByRole('button', { name: /registrar ausência/i }),
    );
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(
      personTarget,
      {},
    ));
  });

  it('funciona para grupo-unidade com título nomeado', async () => {
    const { onSubmit } = renderSheet({ target: groupTarget });

    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Registrar ausência de Grupo Câmera'),
    ).toBeTruthy();
    fireEvent.change(within(dialog).getByLabelText(/motivo/i), {
      target: { value: 'Compromisso fictício' },
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /registrar ausência/i }),
    );
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith(
      groupTarget,
      { reason: 'Compromisso fictício' },
    ));
  });

  it('exibe comprovante com data/hora e responsável após registrar', async () => {
    const { onRecorded, onClose } = renderSheet();

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: /registrar ausência/i }),
    );

    expect(await within(dialog).findByText('Ausência registrada')).toBeTruthy();
    expect(
      within(dialog).getByText('Liderança Fictícia'),
    ).toBeTruthy();
    expect(
      within(dialog).getByText(/21\/12\/2026.*12:30/),
    ).toBeTruthy();
    expect(
      within(dialog).getByText(
        /a vaga fica em aberto para a liderança repor ou confirmar e seguir/i,
      ),
    ).toBeTruthy();
    expect(onRecorded).toHaveBeenCalled();
    expect(dialog.textContent).not.toMatch(/colegas|substitut|pastor/i);

    const closeButtons = within(dialog).getAllByRole('button', {
      name: /^fechar$/i,
    });
    fireEvent.click(closeButtons[closeButtons.length - 1]);
    expect(onClose).toHaveBeenCalled();
  });

  it('mostra erro calmo e mantém o formulário aberto quando falha', async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error('falhou'));
    renderSheet({ onSubmit });

    const dialog = await screen.findByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: /registrar ausência/i }),
    );

    expect(await within(dialog).findByRole('alert')).toBeTruthy();
    expect(
      within(dialog).getByRole('button', { name: /registrar ausência/i }),
    ).toBeTruthy();
    expect(within(dialog).queryByText('Ausência registrada')).toBeNull();
  });
});
