import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useRoleHelpers } from '../contexts/AuthContext';
import { layoutRoleVisibility, assignableRoleOptions } from '../utils/rolePermissions';
import type { UserSession } from '../contexts/AuthContext';

function session(role: UserSession['role']): UserSession {
  return {
    id: 1,
    email: 'sessao@exemplo.invalid',
    name: 'Sessão',
    is_staff: false,
    is_active: true,
    role,
    church: {
      id: 7,
      name: 'Congregação',
      status: 'ACTIVE',
      church_type: 'CONGREGATION',
    },
    assignable_roles: [],
    can_manage_church_users: false,
  };
}

describe('regressão de papéis existentes', () => {
  it('Secretaria mantém a secretaria e não vê usuários', () => {
    const { result } = renderHook(() =>
      useRoleHelpers(session('SECRETARIA')),
    );
    const visibility = layoutRoleVisibility(session('SECRETARIA'));

    expect(result.current.canSecretary).toBe(true);
    expect(result.current.canFinance).toBe(false);
    expect(visibility.canSeeUsers).toBe(false);
  });

  it('Tesoureiro mantém o financeiro', () => {
    const { result } = renderHook(() =>
      useRoleHelpers(session('TESOUREIRO')),
    );

    expect(result.current.canFinance).toBe(true);
    expect(result.current.canSecretary).toBe(false);
  });

  it('Intercessão mantém visitação e pedidos de oração', () => {
    const { result } = renderHook(() =>
      useRoleHelpers(session('INTERCESSAO')),
    );
    const visibility = layoutRoleVisibility(session('INTERCESSAO'));

    expect(result.current.canIntercession).toBe(true);
    expect(visibility.canSeePrayerRequests).toBe(true);
    expect(visibility.canSeeUsers).toBe(false);
  });

  it('Louvor e Músico mantêm os acessos de música', () => {
    const louvor = renderHook(() =>
      useRoleHelpers(session('LOUVOR')),
    ).result.current;
    const musico = renderHook(() =>
      useRoleHelpers(session('MUSICO')),
    ).result.current;

    expect(louvor.canManageMusic).toBe(true);
    expect(musico.canViewMusic).toBe(true);
    expect(musico.canManageMusic).toBe(false);
  });

  it('Professor de EBD não ganha gestão de usuários', () => {
    const visibility = layoutRoleVisibility(session('PROFESSOR_EBD'));

    expect(visibility.canSeeUsers).toBe(false);
    expect(visibility.canManageChurch).toBe(false);
  });

  it('Membro mantém apenas as ferramentas próprias', () => {
    const visibility = layoutRoleVisibility(session('MEMBRO'));

    expect(visibility.canSeeMemberTools).toBe(true);
    expect(visibility.canSeeUsers).toBe(false);
    expect(visibility.canManageChurch).toBe(false);
  });

  it('pastor continua com todas as capacidades locais', () => {
    const pastor = session('PASTOR');
    const visibility = layoutRoleVisibility(pastor);

    expect(visibility.canSeeMembers).toBe(true);
    expect(visibility.canSeeUsers).toBe(true);
  });

  it('ninguém além de Pastor/Admin recebe papéis atribuíveis', () => {
    for (const role of [
      'SECRETARIA', 'TESOUREIRO', 'INTERCESSAO', 'LOUVOR', 'MUSICO',
      'PROFESSOR_EBD', 'MEMBRO',
    ] as const) {
      expect(assignableRoleOptions(session(role))).toEqual([]);
    }
  });
});
