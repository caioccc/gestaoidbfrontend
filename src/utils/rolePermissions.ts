import type { ChurchMembership, Role } from '../types';
import type { UserSession } from '../contexts/AuthContext';

export const ROLE_LABELS: Record<Role, string> = {
  MEMBRO: 'Membro / Discipulador',
  PASTOR: 'Pastor(a)',
  ADMIN_TECNICO: 'Administrador(a) Técnico(a)',
  SECRETARIA: 'Secretário(a)',
  TESOUREIRO: 'Tesoureiro(a)',
  INTERCESSAO: 'Intercessor(a)',
  LOUVOR: 'Líder de Louvor & Música',
  MUSICO: 'Músico / Voluntário',
  PROFESSOR_EBD: 'Professor(a) de EBD',
  PROFESSOR_CFO: 'Professor(a) do CFO',
  LIDER_CFO: 'Líder do CFO',
  LIDER: 'Líder',
  LIDER_GERAL_GC: 'Líder Geral de GCs',
  LIDER_GC: 'Líder de GC Específico',
};

export interface RoleOption {
  value: Role;
  label: string;
}

// Ordem de exibi��ǜo: o papel novo aparece junto do Pastor, nǜo no fim da lista.
const ROLE_DISPLAY_ORDER: Role[] = [
  'MEMBRO',
  'PASTOR',
  'ADMIN_TECNICO',
  'SECRETARIA',
  'TESOUREIRO',
  'LIDER',
  'INTERCESSAO',
  'LOUVOR',
  'MUSICO',
  'PROFESSOR_EBD',
  'PROFESSOR_CFO',
  'LIDER_CFO',
  'LIDER_GERAL_GC',
  'LIDER_GC',
];

/**
 * Opções do seletor de papel vêm do backend (`assignable_roles`), que é a
 * única fonte de verdade. Sem o campo, não oferecemos nenhuma opção.
 */
export function assignableRoleOptions(user: UserSession | null): RoleOption[] {
  const roles = user?.assignable_roles;
  if (!Array.isArray(roles)) return [];
  return [...roles]
    .sort(
      (first, second) =>
        ROLE_DISPLAY_ORDER.indexOf(first) -
        ROLE_DISPLAY_ORDER.indexOf(second),
    )
    .map((role) => ({
      value: role,
      label: ROLE_LABELS[role] ?? role,
    }));
}

/** Linha somente leitura quando o backend não permite alterar o vínculo. */
export function canChangeMembership(
  membership: ChurchMembership,
): boolean {
  return membership.can_change_role === true;
}

export function canRemoveMembership(membership: ChurchMembership): boolean {
  return membership.can_remove === true;
}

/** Lista/seletor de igrejas: Admin Técnico de Sede entra; de congregação não. */
export function canSeeChurchList(user: UserSession | null): boolean {
  return (
    !!user?.is_staff ||
    !!user?.can_manage_churches ||
    !!user?.can_access_sede_congregations
  );
}

/** Visibilidade de menus por papel (fonte única da Sidebar do Layout). */
export function layoutRoleVisibility(user: UserSession | null) {
  const isAdmin = !!user?.is_staff;
  const role = user?.role ?? (isAdmin ? 'ADMIN' : null);
  const hasRole = (...roles: string[]) =>
    isAdmin || (role !== null && roles.includes(role));
  return {
    canManageChurch:
      !!user?.is_staff ||
      !!user?.can_manage_churches ||
      (user?.church?.church_type === 'INDEPENDENT' && hasRole('PASTOR')),
    canSwitchChurch:
      !!user?.is_staff ||
      !!user?.can_manage_churches ||
      !!user?.can_access_sede_congregations ||
      (user?.church?.church_type === 'INDEPENDENT' && hasRole('PASTOR')),
    canSeeMembers: hasRole(
      'PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'TESOUREIRO', 'LIDER',
    ),
    canSeeGrowthGroups: hasRole(
      'MEMBRO', 'PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'TESOUREIRO', 'INTERCESSAO', 'PROFESSOR_EBD', 'LIDER', 'LIDER_GERAL_GC', 'LIDER_GC',
    ),
    canSeeVisitation: hasRole(
      'PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'INTERCESSAO', 'LIDER',
    ),
    canSeeMemberTools: hasRole('MEMBRO'),
    canSeePrayerRequests: hasRole(
      'INTERCESSAO', 'PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'LIDER',
    ),
    canSeeUsers: hasRole('PASTOR', 'ADMIN_TECNICO'),
    canSeeScheduling: hasRole(
      'MEMBRO',
      'PASTOR',
      'ADMIN_TECNICO',
      'SECRETARIA',
      'TESOUREIRO',
      'INTERCESSAO',
      'LOUVOR',
      'MUSICO',
      'PROFESSOR_EBD',
      'LIDER_GERAL_GC',
      'LIDER_GC',
    ),
    canApproveCongregations: isAdmin || !!user?.can_approve_congregations,
  };
}
