export interface CfoScopeUser {
  is_staff?: boolean | null;
  role?: string | null;
  cfo_roles?: readonly string[] | null;
}

const CHURCH_ADMIN_ROLES = ['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA'];

export const CFO_PROFESSOR_SIDEBAR_HREFS = [
  '/cfo',
  '/cfo/chamada',
  '/cfo/avaliacoes',
  '/cfo/materiais',
] as const;

export const CFO_LEADER_SIDEBAR_HREFS = [
  '/calendar',
  '/cfo',
  '/cfo/academico',
  '/cfo/matriculas',
  '/cfo/chamada',
  '/cfo/avaliacoes',
  '/cfo/materiais',
  '/cfo/avisos',
  '/cfo/relatorios',
  '/cfo/equipe',
  '/cfo/aluno',
] as const;

function hasChurchManagementRole(user: CfoScopeUser): boolean {
  return !!user.is_staff || CHURCH_ADMIN_ROLES.includes(user.role ?? '');
}

function isDirectorCfo(user: CfoScopeUser): boolean {
  return (user.cfo_roles ?? []).includes('DIRETOR_CFO');
}

export function isCfoProfessorRestricted(
  user: CfoScopeUser | null | undefined,
): boolean {
  if (!user || hasChurchManagementRole(user) || isDirectorCfo(user)) return false;
  const roles = user.cfo_roles ?? [];
  if (roles.includes('LIDER_CFO') || user.role === 'LIDER_CFO') return false;
  return roles.includes('PROFESSOR_CFO') || user.role === 'PROFESSOR_CFO';
}

export function isCfoLeaderRestricted(
  user: CfoScopeUser | null | undefined,
): boolean {
  if (!user || hasChurchManagementRole(user) || isDirectorCfo(user)) return false;
  return (user.cfo_roles ?? []).includes('LIDER_CFO') || user.role === 'LIDER_CFO';
}

export function isCfoSidebarHrefAllowed(
  user: CfoScopeUser | null | undefined,
  href: string,
): boolean {
  if (isCfoProfessorRestricted(user)) {
    return (CFO_PROFESSOR_SIDEBAR_HREFS as readonly string[]).includes(href);
  }
  if (isCfoLeaderRestricted(user)) {
    return (CFO_LEADER_SIDEBAR_HREFS as readonly string[]).includes(href);
  }
  return true;
}
