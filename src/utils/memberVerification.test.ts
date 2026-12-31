import { describe, expect, it } from 'vitest';
import { ageFrom, cpfMasked, verificationData } from './memberVerification';

const base = { name: 'Maria José', cpf: '', rg: '', birth_date: null, mother_name: '', father_name: '' };

describe('memberVerification', () => {
  it('formata o CPF com e sem máscara', () => {
    const data = verificationData({ ...base, cpf: '12345678901' });
    expect(data.cpf).toBe('123.456.789-01');
    expect(data.cpfDigits).toBe('12345678901');
    expect(cpfMasked('123')).toBe('123');
  });

  it('sinaliza CPF com dígitos verificadores errados', () => {
    expect(verificationData({ ...base, cpf: '529.982.247-25' }).cpfInvalid).toBe(false);
    expect(verificationData({ ...base, cpf: '529.982.247-24' }).cpfInvalid).toBe(true);
    expect(verificationData(base).cpfInvalid).toBe(false);
  });

  it('calcula a idade respeitando o aniversário', () => {
    const today = new Date(2026, 11, 25);
    expect(ageFrom('2000-12-25', today)).toBe(26);
    expect(ageFrom('2000-12-26', today)).toBe(25);
    expect(ageFrom(null, today)).toBeNull();
  });

  it('omite o que falta e lista as pendências', () => {
    const data = verificationData({ ...base, mother_name: 'Ana' });
    expect(data.summary).toBe('Nome: Maria José | Mãe: Ana');
    expect(data.upperName).toBe('MARIA JOSÉ');
    expect(data.missing).toEqual(['cpf', 'birth']);
  });
});
