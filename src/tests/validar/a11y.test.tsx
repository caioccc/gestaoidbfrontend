import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderWithProviders } from '../../test/renderWithProviders';
import { publicQrValidationFixture } from '../fixtures/publicQrValidation';

const router = vi.hoisted(() => ({
  isReady: true,
  query: { code: 'ABCD1234' } as Record<string, string>,
  push: vi.fn(),
}));
vi.mock('next/router', () => ({ useRouter: () => router }));

const validate = vi.hoisted(() => vi.fn());
vi.mock('../../api/accounts', () => ({
  publicQrApi: { validate },
}));
vi.mock('../../components/QrScannerModal', () => ({ default: () => null }));

import QrValidationResultPage from '../../pages/validar/[code]';

describe('acessibilidade da validação pública', () => {
  beforeEach(() => {
    localStorage.clear();
    validate.mockReset();
    validate.mockResolvedValue(publicQrValidationFixture);
  });

  it('usa títulos e lista de descrição com rótulos associados', async () => {
    const { container } = renderWithProviders(<QrValidationResultPage />);
    await screen.findByText('Maria S.');

    expect(
      screen.getByRole('heading', { level: 2, name: 'Validar carteirinha' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 3, name: 'Maria S.' }),
    ).toBeInTheDocument();
    expect(container.querySelectorAll('dl dt')).toHaveLength(4);
    expect(container.querySelectorAll('dl dd')).toHaveLength(4);
  });

  it('permite navegar por teclado até as ações da página', async () => {
    const user = userEvent.setup();
    renderWithProviders(<QrValidationResultPage />);
    await screen.findByText('Maria S.');

    await user.tab();
    expect(
      screen.getByRole('link', { name: 'Validar outro código' }),
    ).toHaveFocus();
    await user.tab();
    expect(
      screen.getByRole('button', { name: 'Ler QR com a câmera' }),
    ).toHaveFocus();
  });
});
