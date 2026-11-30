import { describe, expect, it } from 'vitest';
import { translations } from '../../i18n/translations';

const LOCALES = ['pt-br', 'en', 'es'] as const;
const REMOVED_KEYS = [
  'role',
  'address',
  'cpf',
  'phone',
  'noAddress',
  'noPhoto',
  'checkedAt',
  'qrLabel',
];

describe('chaves de i18n da validação pública', () => {
  it.each(LOCALES)('não mantém chaves órfãs em %s', (locale) => {
    const keys = translations[locale].qrValidation as Record<string, unknown>;
    for (const removed of REMOVED_KEYS) {
      expect(keys).not.toHaveProperty(removed);
    }
  });

  it('mantém o mesmo conjunto de chaves nos três idiomas', () => {
    const reference = Object.keys(translations['pt-br'].qrValidation).sort();
    for (const locale of LOCALES) {
      expect(Object.keys(translations[locale].qrValidation).sort()).toEqual(reference);
    }
  });

  it('traduz o aviso sem enumerar dados ausentes', () => {
    for (const locale of LOCALES) {
      expect(translations[locale].qrValidation.privacy).not.toMatch(
        /cpf|endere|telefone|foto|address|phone|photo|direcci|tel[eé]fono/i,
      );
    }
  });
});
