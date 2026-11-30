import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useRoleHelpers } from './AuthContext';
import type { UserSession } from './AuthContext';

function session(overrides: Partial<UserSession>): UserSession {
  return {
    id: 1,
    email: 'sessao@exemplo.invalid',
    name: 'Sessão',
    is_staff: false,
    is_active: true,
    ...overrides,
  };
}

describe('useRoleHelpers', () => {
  it('dá ao Admin Técnico a paridade local do Pastor', () => {
    const tecnico = session({
      role: 'ADMIN_TECNICO',
      can_manage_church_users: true,
      assignable_roles: ['MEMBRO', 'SECRETARIA'],
      church: {
        id: 7,
        name: 'Congregação',
        status: 'ACTIVE',
        church_type: 'CONGREGATION',
      },
    });

    const { result } = renderHook(() => useRoleHelpers(tecnico));

    expect(result.current.canFinance).toBe(true);
    expect(result.current.canSecretary).toBe(true);
    expect(result.current.canIntercession).toBe(true);
    expect(result.current.canManageMusic).toBe(true);
    expect(result.current.canViewMusic).toBe(true);
    expect(result.current.canManageSetlists).toBe(true);
    expect(result.current.canManageChurchUsers).toBe(true);
  });

  it('Admin Técnico de Sede opera as filhas, sem governança', () => {
    const tecnico = session({
      role: 'ADMIN_TECNICO',
      can_access_sede_congregations: true,
      can_manage_church_users: true,
      church: {
        id: 1,
        name: 'Sede',
        status: 'ACTIVE',
        church_type: 'INDEPENDENT',
      },
    });

    const { result } = renderHook(() => useRoleHelpers(tecnico));

    expect(result.current.canSwitchChurch).toBe(true);
    expect(result.current.canManageChurch).toBe(false);
    expect(result.current.canApproveCongregations).toBe(false);
    expect(result.current.canManageChurchUsers).toBe(true);
  });

  it('Admin Técnico de congregação não troca de igreja', () => {
    const tecnico = session({
      role: 'ADMIN_TECNICO',
      can_access_sede_congregations: false,
      church: {
        id: 7,
        name: 'Congregação',
        status: 'ACTIVE',
        church_type: 'CONGREGATION',
      },
    });

    const { result } = renderHook(() => useRoleHelpers(tecnico));

    expect(result.current.canSwitchChurch).toBe(false);
    expect(result.current.canManageChurch).toBe(false);
  });

  it('mantém o Pastor de Sede inalterado', () => {
    const pastor = session({
      role: 'PASTOR',
      can_manage_churches: true,
      church: {
        id: 1,
        name: 'Sede',
        status: 'ACTIVE',
        church_type: 'INDEPENDENT',
      },
    });

    const { result } = renderHook(() => useRoleHelpers(pastor));

    expect(result.current.canManageChurch).toBe(true);
    expect(result.current.canManageChurchUsers).toBe(true);
  });

  it('mantém a Secretaria somente leitura', () => {
    const secretaria = session({ role: 'SECRETARIA' });

    const { result } = renderHook(() => useRoleHelpers(secretaria));

    expect(result.current.canFinance).toBe(false);
    expect(result.current.canSecretary).toBe(true);
    expect(result.current.canManageChurchUsers).toBe(false);
  });
});
