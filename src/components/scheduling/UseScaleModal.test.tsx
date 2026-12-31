import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';

const apiMocks = vi.hoisted(() => ({
  useScaleCandidates: vi.fn(),
}));

vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    useScaleCandidates: apiMocks.useScaleCandidates,
  },
}));

import UseScaleModal from './UseScaleModal';

function renderModal(overrides: Partial<
React.ComponentProps<typeof UseScaleModal>
> = {}) {
  const onClose = vi.fn();
  const onChoose = vi.fn();
  renderWithProviders(
    <UseScaleModal
      opened
      activityId={101}
      onClose={onClose}
      onChoose={onChoose}
      {...overrides}
    />,
  );
  return { onClose, onChoose };
}

describe('UseScaleModal — usar esta escala em outra atividade', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lista atividades futuras e entrega o destino escolhido', async () => {
    apiMocks.useScaleCandidates.mockResolvedValue([
      {
        id: 142,
        title: 'Culto da Tarde Fictício',
        date: '2026-12-20',
        start_time: '15:00',
        end_time: '17:00',
        status: 'OPEN_SLOTS',
      },
    ]);
    const { onChoose } = renderModal();

    const dialog = await screen.findByRole('dialog');
    const option = await within(dialog).findByRole('button', {
      name: /Culto da Tarde Fictício/,
    });
    fireEvent.click(option);
    expect(onChoose).toHaveBeenCalledWith(142);
  });

  it('mostra estado vazio quando não há atividades futuras', async () => {
    apiMocks.useScaleCandidates.mockResolvedValue([]);
    renderModal();

    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(
      'Nenhuma atividade futura disponível para receber esta escala.',
    )).toBeTruthy();
  });

  it('mostra erro calmo quando não carrega a lista', async () => {
    apiMocks.useScaleCandidates.mockRejectedValue(new Error('falha'));
    renderModal();

    const dialog = await screen.findByRole('dialog');
    const alert = await within(dialog).findByRole('alert');
    expect(alert.textContent).toContain(
      'Não foi possível carregar as atividades futuras.',
    );
  });

  it('fecha ao cancelar', async () => {
    apiMocks.useScaleCandidates.mockResolvedValue([]);
    const { onClose } = renderModal();

    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText(
      'Nenhuma atividade futura disponível para receber esta escala.',
    );
    fireEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
  });
});
