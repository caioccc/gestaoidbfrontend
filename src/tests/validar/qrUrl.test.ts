import { describe, expect, it } from 'vitest';
import { memberQrValidationUrl, parseQrCode } from '../../utils/memberCard';

describe('URL e normalização do QR', () => {
  it('mantém o formato /validar/{code}', () => {
    expect(memberQrValidationUrl('ABCD1234')).toMatch(/\/validar\/ABCD1234$/);
  });

  it.each([
    ['abcd1234', 'ABCD1234'],
    ['  abcd1234  ', 'ABCD1234'],
    ['https://exemplo.test/validar/abcd1234', 'ABCD1234'],
    ['https://exemplo.test/validar/abcd1234/', 'ABCD1234'],
    ['', ''],
  ])('normaliza %s para %s', (input, expected) => {
    expect(parseQrCode(input)).toBe(expected);
  });
});
