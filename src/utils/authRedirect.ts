import type { UserSession } from '../contexts/AuthContext';
import { isCfoLeaderRestricted, isCfoProfessorRestricted } from './cfoRoleScope';

type SessionLike =
  | (Pick<UserSession, 'is_staff' | 'role'> &
      Partial<Pick<UserSession, 'cfo_roles' | 'cfo_capabilities'>>)
  | null
  | undefined;

const CALENDAR_ROLES = ['MUSICO', 'LOUVOR', 'INTERCESSAO', 'PROFESSOR_EBD'];

export function resolvePostLoginRoute(user: SessionLike): string {
  if (!user) return '/login';
  if (user.is_staff) return '/admin/churches';
  const hasCfoAccess =
    !!user.cfo_capabilities?.access || (user.cfo_roles?.length ?? 0) > 0;
  const cfoOnly = hasCfoAccess && (user.role === 'MEMBRO' || !user.role);
  if (cfoOnly || isCfoProfessorRestricted(user) || isCfoLeaderRestricted(user)) {
    return '/cfo';
  }
  if (user.role && CALENDAR_ROLES.includes(user.role)) return '/calendar';
  return '/dashboard';
}
