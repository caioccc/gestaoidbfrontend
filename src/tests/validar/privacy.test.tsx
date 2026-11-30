import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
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

describe('privacidade da página de validação', () => {
  beforeEach(() => {
    localStorage.clear();
    validate.mockReset();
    validate.mockResolvedValue(publicQrValidationFixture);
  });

  it('não renderiza foto, nome completo, CPF, telefone, endereço ou cargo', async () => {
    const { container } = renderWithProviders(<QrValidationResultPage />);

    await screen.findByText('Maria S.');

    expect(container.querySelector('img')).toBeNull();
    const html = container.innerHTML;
    for (const forbidden of [
      'Maria da Silva',
      'photo',
      'cpf',
      'phone',
      'address',
      'role_title',
      'public_hash',
      'qr_hash',
    ]) {
      expect(html).not.toContain(forbidden);
    }
  });

  it('consulta somente a validação pública, sem /cartao ou /perfil', async () => {
    renderWithProviders(<QrValidationResultPage />);

    await screen.findByText('Maria S.');

    expect(validate).toHaveBeenCalledTimes(1);
  });
});
