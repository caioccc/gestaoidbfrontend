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

const STATUS_LABELS = {
  'pt-br': 'Ativo',
  en: 'Active',
  es: 'Activo',
} as const;

describe('tradução do status ACTIVE', () => {
  beforeEach(() => {
    localStorage.clear();
    validate.mockReset();
    validate.mockResolvedValue(publicQrValidationFixture);
  });

  it.each(Object.entries(STATUS_LABELS))(
    'traduz ACTIVE em %s',
    (locale, label) => {
      expect(
        translations[locale as keyof typeof STATUS_LABELS].qrValidation.statusActive,
      ).toBe(label);
    },
  );

  it.each(Object.entries(STATUS_LABELS))(
    'renderiza o status traduzido em %s',
    async (locale, label) => {
      localStorage.setItem('idb_locale', locale);
      renderWithProviders(<QrValidationResultPage />);

      expect(await screen.findByText(label)).toBeInTheDocument();
    },
  );
});
