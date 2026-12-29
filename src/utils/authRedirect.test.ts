import { describe, expect, it } from 'vitest';
import { resolvePostLoginRoute } from './authRedirect';

describe('resolvePostLoginRoute', () => {
  it('retorna /login quando não há usuário', () => {
    expect(resolvePostLoginRoute(null)).toBe('/login');
    expect(resolvePostLoginRoute(undefined)).toBe('/login');
  });

  it('envia admin geral para /admin/churches', () => {
    expect(
      resolvePostLoginRoute({
        is_staff: true,
        role: 'PROFESSOR_CFO',
        cfo_roles: ['PROFESSOR_CFO'],
      }),
    ).toBe('/admin/churches');
  });

  it('envia Professor CFO (mesmo sem membro) direto para /cfo', () => {
    expect(
      resolvePostLoginRoute({
        is_staff: false,
        role: 'PROFESSOR_CFO',
        cfo_roles: ['PROFESSOR_CFO'],
      }),
    ).toBe('/cfo');
  });

  it('envia papel MEMBRO com vínculo apenas no CFO para /cfo', () => {
    expect(
      resolvePostLoginRoute({
        is_staff: false,
        role: 'MEMBRO',
        cfo_roles: ['PROFESSOR_CFO'],
      }),
    ).toBe('/cfo');
  });

  it('envia Líder CFO direto para /cfo (por papel da igreja ou Equipe do CFO)', () => {
    expect(
      resolvePostLoginRoute({
        is_staff: false,
        role: 'LIDER_CFO',
        cfo_roles: ['LIDER_CFO'],
      }),
    ).toBe('/cfo');
    expect(
      resolvePostLoginRoute({
        is_staff: false,
        role: 'MEMBRO',
        cfo_roles: ['LIDER_CFO'],
      }),
    ).toBe('/cfo');
  });

  it('envia Professor/Líder com vínculo na Equipe e papel não-MEMBRO para /cfo', () => {
    expect(
      resolvePostLoginRoute({
        is_staff: false,
        role: 'INTERCESSAO',
        cfo_roles: ['PROFESSOR_CFO'],
      }),
    ).toBe('/cfo');
    expect(
      resolvePostLoginRoute({
        is_staff: false,
        role: 'LIDER',
        cfo_roles: ['LIDER_CFO'],
      }),
    ).toBe('/cfo');
  });

  it('mantém gestão da igreja e Diretor do CFO fora da restrição de Professor/Líder', () => {
    expect(
      resolvePostLoginRoute({
        is_staff: false,
        role: 'PASTOR',
        cfo_roles: ['DIRETOR_CFO', 'LIDER_CFO', 'PROFESSOR_CFO'],
      }),
    ).toBe('/dashboard');
    expect(
      resolvePostLoginRoute({
        is_staff: false,
        role: 'TESOUREIRO',
        cfo_roles: ['DIRETOR_CFO', 'LIDER_CFO'],
      }),
    ).toBe('/dashboard');
    expect(
      resolvePostLoginRoute({
        is_staff: false,
        role: 'INTERCESSAO',
        cfo_roles: ['DIRETOR_CFO', 'LIDER_CFO'],
      }),
    ).toBe('/calendar');
  });

  it('envia Professor EBD para /calendar', () => {
    expect(
      resolvePostLoginRoute({
        is_staff: false,
        role: 'PROFESSOR_EBD',
      }),
    ).toBe('/calendar');
  });

  it('mantém PASTOR e SECRETARIA em /dashboard', () => {
    for (const role of ['PASTOR', 'SECRETARIA'] as const) {
      expect(resolvePostLoginRoute({ is_staff: false, role })).toBe('/dashboard');
    }
  });
});
