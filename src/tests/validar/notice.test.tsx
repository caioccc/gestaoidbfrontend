import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { translations } from '../../i18n/translations';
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

const LOCALES = ['pt-br', 'en', 'es'] as const;
const FORBIDDEN_IN_NOTICE =
  /cpf|endere|telefone|foto|address|phone|photo|direcci|tel[eé]fono/i;

describe('aviso de privacidade da validação', () => {
  beforeEach(() => {
    localStorage.clear();
    validate.mockReset();
    validate.mockResolvedValue(publicQrValidationFixture);
  });

  it.each(LOCALES)('exibe o aviso aprovado em %s', async (locale) => {
    localStorage.setItem('idb_locale', locale);
    renderWithProviders(<QrValidationResultPage />);

    const notice = translations[locale].qrValidation.privacy;
    expect(await screen.findByText(notice)).toBeInTheDocument();
    expect(notice).not.toMatch(FORBIDDEN_IN_NOTICE);
    expect(notice).toMatch(/controlador|controller/i);
  });

  it('não enumera os dados ausentes na página', async () => {
    renderWithProviders(<QrValidationResultPage />);
    await screen.findByText('Maria S.');

    expect(screen.queryByText(/CPF|Telefone|Endereço|Foto/i)).toBeNull();
  });
});
