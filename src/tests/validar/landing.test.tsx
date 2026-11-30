import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/renderWithProviders';

const router = vi.hoisted(() => ({
  isReady: true,
  query: {} as Record<string, string>,
  push: vi.fn(),
}));
vi.mock('next/router', () => ({ useRouter: () => router }));

vi.mock('../../components/QrScannerModal', () => ({
  default: ({
    opened,
    onDetected,
  }: {
    opened: boolean;
    onDetected: (value: string) => void;
  }) =>
    opened ? (
      <button type="button" onClick={() => onDetected('abcd1234')}>
        scanner-mock
      </button>
    ) : null,
}));

import QrValidationIndexPage from '../../pages/validar';

describe('landing de validação', () => {
  beforeEach(() => {
    localStorage.clear();
    router.push.mockReset();
  });

  it('rejeita código inválido sem navegar', async () => {
    const user = userEvent.setup();
    renderWithProviders(<QrValidationIndexPage />);

    await user.type(screen.getByLabelText('Código do QR'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Validar' }));

    expect(screen.getByText('Código inválido.')).toBeInTheDocument();
    expect(router.push).not.toHaveBeenCalled();
  });

  it('normaliza e navega com código válido', async () => {
    const user = userEvent.setup();
    renderWithProviders(<QrValidationIndexPage />);

    await user.type(screen.getByLabelText('Código do QR'), ' abcd1234 ');
    await user.click(screen.getByRole('button', { name: 'Validar' }));

    expect(router.push).toHaveBeenCalledWith('/validar/ABCD1234');
  });

  it('valida ao pressionar Enter', async () => {
    const user = userEvent.setup();
    renderWithProviders(<QrValidationIndexPage />);

    await user.type(screen.getByLabelText('Código do QR'), 'abcd1234{Enter}');

    expect(router.push).toHaveBeenCalledWith('/validar/ABCD1234');
  });

  it('navega com o código lido pelo scanner', async () => {
    const user = userEvent.setup();
    renderWithProviders(<QrValidationIndexPage />);

    await user.click(screen.getByRole('button', { name: 'Ler QR com a câmera' }));
    await user.click(screen.getByRole('button', { name: 'scanner-mock' }));

    expect(router.push).toHaveBeenCalledWith('/validar/ABCD1234');
  });

  it('limpa o erro ao digitar novamente', async () => {
    const user = userEvent.setup();
    renderWithProviders(<QrValidationIndexPage />);
    const input = screen.getByLabelText('Código do QR');

    await user.type(input, 'abc');
    await user.click(screen.getByRole('button', { name: 'Validar' }));
    expect(screen.getByText('Código inválido.')).toBeInTheDocument();

    await user.type(input, 'd');
    expect(screen.queryByText('Código inválido.')).not.toBeInTheDocument();
  });
});
