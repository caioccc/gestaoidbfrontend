import { describe, expect, it } from 'vitest';
import {
  assignableRoleOptions,
  canChangeMembership,
  canRemoveMembership,
  canSeeChurchList,
} from './rolePermissions';
import type { ChurchMembership } from '../types';
import type { UserSession } from '../contexts/AuthContext';

function membership(overrides: Partial<ChurchMembership>): ChurchMembership {
  return {
    id: 1,
    user_id: 2,
    user_email: 'pessoa@exemplo.invalid',
    user_name: 'Pessoa',
    user_is_active: true,
    role: 'MEMBRO',
    role_display: 'Membro',
    created_at: '2026-11-29T12:00:00Z',
    ...overrides,
  };
}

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

describe('assignableRoleOptions', () => {
  it('exclui papéis protegidos para o Admin Técnico', () => {
    const tecnico = session({
      role: 'ADMIN_TECNICO',
      assignable_roles: ['MEMBRO', 'SECRETARIA', 'TESOUREIRO'],
    });

    const values = assignableRoleOptions(tecnico).map((option) => option.value);

    expect(values).toEqual(['MEMBRO', 'SECRETARIA', 'TESOUREIRO']);
    expect(values).not.toContain('PASTOR');
    expect(values).not.toContain('ADMIN_TECNICO');
  });

  it('usa os rótulos em português', () => {
    const options = assignableRoleOptions(
      session({ assignable_roles: ['ADMIN_TECNICO'] }),
    );

    expect(options[0]).toEqual({
      value: 'ADMIN_TECNICO',
      label: 'Administrador(a) Técnico(a)',
    });
  });

  it('exibe o papel novo logo após Pastor, mesmo se vier por último', () => {
    const options = assignableRoleOptions(
      session({
        assignable_roles: ['MEMBRO', 'PASTOR', 'SECRETARIA', 'ADMIN_TECNICO'],
      }),
    );

    expect(options.map((option) => option.value)).toEqual([
      'MEMBRO',
      'PASTOR',
      'ADMIN_TECNICO',
      'SECRETARIA',
    ]);
  });

  it('não inventa opções quando o backend não as enviou', () => {
    expect(assignableRoleOptions(session({}))).toEqual([]);
    expect(assignableRoleOptions(null)).toEqual([]);
  });
});

describe('capacidades por linha', () => {
  it('respeita as flags do backend', () => {
    expect(
      canChangeMembership(membership({ can_change_role: false })),
    ).toBe(false);
    expect(
      canChangeMembership(membership({ can_change_role: true })),
    ).toBe(true);
    expect(canRemoveMembership(membership({ can_remove: true }))).toBe(true);
    expect(canRemoveMembership(membership({}))).toBe(false);
  });

  it('trata pastor e outro Admin Técnico como somente leitura', () => {
    expect(
      canChangeMembership(
        membership({ role: 'PASTOR', can_change_role: false, can_remove: false }),
      ),
    ).toBe(false);
    expect(
      canRemoveMembership(
        membership({
          role: 'ADMIN_TECNICO',
          can_change_role: false,
          can_remove: false,
        }),
      ),
    ).toBe(false);
  });
});

describe('canSeeChurchList', () => {
  it('Admin Técnico de Sede vê; de congregação não', () => {
    expect(
      canSeeChurchList(
        session({
          role: 'ADMIN_TECNICO',
          can_access_sede_congregations: true,
        }),
      ),
    ).toBe(true);
    expect(
      canSeeChurchList(
        session({
          role: 'ADMIN_TECNICO',
          can_access_sede_congregations: false,
        }),
      ),
    ).toBe(false);
    expect(
      canSeeChurchList(
        session({ role: 'PASTOR', can_manage_churches: true }),
      ),
    ).toBe(true);
    expect(canSeeChurchList(session({ is_staff: true }))).toBe(true);
  });
});
