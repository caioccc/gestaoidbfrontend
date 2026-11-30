import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/renderWithProviders';
import {
  publicQrEmptyFieldsFixture,
  publicQrValidationFixture,
} from '../fixtures/publicQrValidation';

const router = vi.hoisted(() => ({
  isReady: true,
  query: { code: 'abcd1234' } as Record<string, string>,
  push: vi.fn(),
}));

vi.mock('next/router', () => ({ useRouter: () => router }));

const validate = vi.hoisted(() => vi.fn());

vi.mock('../../api/accounts', () => ({
  publicQrApi: { validate },
}));

vi.mock('../../components/QrScannerModal', () => ({
  default: ({
    opened,
    onDetected,
  }: {
    opened: boolean;
    onDetected: (value: string) => void;
  }) =>
    opened ? (
      <button type="button" onClick={() => onDetected('WXYZ2345')}>
        scanner-mock
      </button>
    ) : null,
}));

import QrValidationResultPage from '../../pages/validar/[code]';

describe('página pública de validação', () => {
  beforeEach(() => {
    localStorage.clear();
    router.isReady = true;
    router.query = { code: 'abcd1234' };
    validate.mockReset();
    router.push.mockReset();
  });

  it('renderiza somente os cinco grupos permitidos', async () => {
    validate.mockResolvedValue(publicQrValidationFixture);

    renderWithProviders(<QrValidationResultPage />);

    expect(await screen.findByText('Maria S.')).toBeInTheDocument();
    expect(screen.getByText('Nome')).toBeInTheDocument();
    expect(screen.getByText('Ativo')).toBeInTheDocument();
    expect(screen.getAllByText('Igreja Exemplo')).toHaveLength(1);
    expect(screen.getByText('00123')).toBeInTheDocument();
    expect(screen.getByText('31/12/2026')).toBeInTheDocument();
    expect(validate).toHaveBeenCalledWith('ABCD1234');
  });

  it('não renderiza nome completo, foto, CPF, telefone, endereço ou cargo', async () => {
    validate.mockResolvedValue(publicQrValidationFixture);
    const { container } = renderWithProviders(<QrValidationResultPage />);

    await screen.findByText('Maria S.');

    expect(container.querySelector('img')).toBeNull();
    expect(screen.queryByText('Maria da Silva')).not.toBeInTheDocument();
    for (const forbidden of ['CPF', 'Telefone', 'Endereço', 'Cargo', 'Sem foto']) {
      expect(screen.queryByText(forbidden)).not.toBeInTheDocument();
    }
  });

  it('mostra o estado de carregamento', () => {
    validate.mockReturnValue(new Promise(() => {}));

    renderWithProviders(<QrValidationResultPage />);

    expect(screen.getByText('Validando...')).toBeInTheDocument();
  });

  it('mostra erro genérico sem dados pessoais', async () => {
    validate.mockRejectedValue(new Error('falha de rede'));

    renderWithProviders(<QrValidationResultPage />);

    expect(
      await screen.findByText('QR code inválido ou carteirinha inativa.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Maria S.')).not.toBeInTheDocument();
  });

  it('usa marcador neutro quando os campos estão vazios', async () => {
    validate.mockResolvedValue(publicQrEmptyFieldsFixture);

    renderWithProviders(<QrValidationResultPage />);

    await screen.findByText('Nome');
    await waitFor(() => {
      expect(screen.getAllByText('Não informado').length).toBeGreaterThanOrEqual(3);
    });
  });

  it('usa marcador neutro para status diferente de ACTIVE', async () => {
    validate.mockResolvedValue({
      ...publicQrValidationFixture,
      subject: { ...publicQrValidationFixture.subject, status: 'INACTIVE' },
    });

    renderWithProviders(<QrValidationResultPage />);

    await screen.findByText('Maria S.');
    expect(screen.getByText('Não informado')).toBeInTheDocument();
  });

  it('navega para o código lido pelo scanner', async () => {
    const user = userEvent.setup();
    validate.mockResolvedValue(publicQrValidationFixture);
    renderWithProviders(<QrValidationResultPage />);
    await screen.findByText('Maria S.');

    await user.click(screen.getByRole('button', { name: 'Ler QR com a câmera' }));
    await user.click(screen.getByRole('button', { name: 'scanner-mock' }));

    expect(router.push).toHaveBeenCalledWith('/validar/WXYZ2345');
  });

  it('não valida enquanto o roteador não está pronto', () => {
    router.isReady = false;
    validate.mockResolvedValue(publicQrValidationFixture);

    renderWithProviders(<QrValidationResultPage />);

    expect(validate).not.toHaveBeenCalled();
  });
});
