import { describe, expect, it } from 'vitest';
import { hasFullName, toUpperCamelWords } from './format';

describe('hasFullName', () => {
  it('aceita partículas de ligação no meio do nome completo', () => {
    expect(hasFullName('FULANO TESTE SOUZA E LIMA')).toBe(true);
    expect(hasFullName('José da Silva')).toBe(true);
    expect(hasFullName('Fulano e Teste')).toBe(true);
  });

  it('aceita hífen, acentos e apóstrofo', () => {
    expect(hasFullName("Ana-Clara D'Ávila")).toBe(true);
    expect(hasFullName('José Ávila')).toBe(true);
    expect(hasFullName("Maria D'Ávila Souza")).toBe(true);
  });

  it('continua exigindo nome e sobrenome úteis', () => {
    expect(hasFullName('Fulano')).toBe(false);
    expect(hasFullName('E Silva')).toBe(false);
    expect(hasFullName('  ')).toBe(false);
  });
});

describe('toUpperCamelWords', () => {
  it('preserva a caixa depois de hífen e apóstrofo', () => {
    expect(toUpperCamelWords("ANA-CLARA D'ÁVILA")).toBe("ANA-CLARA D'ÁVILA");
    expect(toUpperCamelWords("ana-clara d'ávila")).toBe("Ana-Clara D'Ávila");
    expect(toUpperCamelWords("maria d’ávila souza")).toBe("Maria D’Ávila Souza");
  });
});
