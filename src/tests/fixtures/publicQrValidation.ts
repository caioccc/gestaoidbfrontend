import type { PublicQrValidation } from '../../types';

// Dados fictícios: não usar informações reais de membros.
export const publicQrValidationFixture: PublicQrValidation = {
  valid: true,
  subject: {
    display_name: 'Maria S.',
    status: 'ACTIVE',
    church_name: 'Igreja Exemplo',
    card_number: '00123',
    valid_until: '31/12/2026',
  },
};

export const publicQrEmptyFieldsFixture: PublicQrValidation = {
  valid: true,
  subject: {
    display_name: '',
    status: 'ACTIVE',
    church_name: 'Igreja Exemplo',
    card_number: '',
    valid_until: null,
  },
};

export const publicQrErrorFixture = {
  detail: 'QR code inválido.',
};
