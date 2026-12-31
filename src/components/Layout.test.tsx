import { describe, expect, it } from 'vitest';
import { layoutRoleVisibility } from '../utils/rolePermissions';
import type { UserSession } from '../contexts/AuthContext';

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

describe('visibilidade de menus do Layout', () => {
  it('Admin Técnico vê as seções locais', () => {
    const tecnico = session({
      role: 'ADMIN_TECNICO',
      church: {
        id: 7,
        name: 'Congregação',
        status: 'ACTIVE',
        church_type: 'CONGREGATION',
      },
    });

    const visibility = layoutRoleVisibility(tecnico);

    expect(visibility.canSeeMembers).toBe(true);
    expect(visibility.canSeeVisitation).toBe(true);
    expect(visibility.canSeePrayerRequests).toBe(true);
    expect(visibility.canSeeUsers).toBe(true);
  });

  it('Admin Técnico de Sede acessa as filhas sem governança', () => {
    const tecnico = session({
      role: 'ADMIN_TECNICO',
      can_access_sede_congregations: true,
      church: {
        id: 1,
        name: 'Sede',
        status: 'ACTIVE',
        church_type: 'INDEPENDENT',
      },
    });

    const visibility = layoutRoleVisibility(tecnico);

    expect(visibility.canSwitchChurch).toBe(true);
    expect(visibility.canManageChurch).toBe(false);
    expect(visibility.canApproveCongregations).toBe(false);
  });

  it('Admin Técnico de congregação não vê a Sede', () => {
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

    const visibility = layoutRoleVisibility(tecnico);

    expect(visibility.canSwitchChurch).toBe(false);
  });

  it('Pastor de Sede mantém a governança', () => {
    const pastor = session({
      role: 'PASTOR',
      can_manage_churches: true,
      can_approve_congregations: true,
      church: {
        id: 1,
        name: 'Sede',
        status: 'ACTIVE',
        church_type: 'INDEPENDENT',
      },
    });

    const visibility = layoutRoleVisibility(pastor);

    expect(visibility.canManageChurch).toBe(true);
    expect(visibility.canApproveCongregations).toBe(true);
  });

  it('Secretaria não vê a gestão de usuários', () => {
    const visibility = layoutRoleVisibility(
      session({ role: 'SECRETARIA' }),
    );

    expect(visibility.canSeeUsers).toBe(false);
    expect(visibility.canSeeMembers).toBe(true);
  });

  it('membro e liderança veem o módulo de escalas', () => {
    const church = {
      id: 7,
      name: 'Igreja Teste',
      status: 'ACTIVE' as const,
      church_type: 'INDEPENDENT' as const,
    };

    expect(
      layoutRoleVisibility(session({ role: 'MEMBRO', church }))
        .canSeeScheduling,
    ).toBe(true);
    expect(
      layoutRoleVisibility(session({ role: 'PASTOR', church }))
        .canSeeScheduling,
    ).toBe(true);
    expect(
      layoutRoleVisibility(session({ role: 'ADMIN_TECNICO', church }))
        .canSeeScheduling,
    ).toBe(true);
  });

  it('sem sessão não vê o módulo de escalas', () => {
    expect(layoutRoleVisibility(null).canSeeScheduling).toBe(false);
  });
});
