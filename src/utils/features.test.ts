import { describe, expect, it } from 'vitest';
import { isRouteDisabled } from './features';

describe('isRouteDisabled', () => {
  it('cobre subpáginas e rotas com o id da igreja', () => {
    expect(isRouteDisabled('/cfo/aluno', ['cfo'])).toBe(true);
    expect(isRouteDisabled('/admin/churches/3/entries?x=1', ['treasury'])).toBe(true);
    expect(isRouteDisabled('/churches/3/members', ['members'])).toBe(true);
  });

  it('não confunde rotas parecidas nem afeta o que está ativo', () => {
    expect(isRouteDisabled('/members-reports', ['members'])).toBe(false);
    expect(isRouteDisabled('/settings', ['members', 'cfo'])).toBe(false);
    expect(isRouteDisabled('/admin/churches', ['cfo'])).toBe(false);
    expect(isRouteDisabled('/events', [])).toBe(false);
  });
});
