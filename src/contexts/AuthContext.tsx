import React, { createContext, useContext, useState, useEffect } from 'react';
import Cookies from 'js-cookie';
import { useRouter } from 'next/router';
import apiClient from '../api/client';
import { accountsApi } from '../api/accounts';
import { resolvePostLoginRoute } from '../utils/authRedirect';
import type { CFOCapabilities, CFORole, Role } from '../types';

export interface UserSessionChurch {
  id: number;
  name: string;
  code?: string | null;
  status: string;
  church_type?: 'INDEPENDENT' | 'CONGREGATION' | string;
  parent_church?: number | null;
  is_approved?: boolean;
  accounting_category?: string | null;
  phone?: string;
  cep?: string;
  street?: string;
  number?: string;
  neighborhood?: string;
  city?: string;
  state?: string;
}

export interface UserSession {
  id: number;
  email: string;
  name: string;
  is_staff: boolean;
  is_active: boolean;
  church?: UserSessionChurch | null;
  role?: Role | null;
  role_display?: string | null;
  can_manage_churches?: boolean;
  can_approve_congregations?: boolean;
  can_manage_church_users?: boolean;
  assignable_roles?: Role[];
  can_access_sede_congregations?: boolean;
  cfo_roles?: CFORole[];
  cfo_role_displays?: Partial<Record<CFORole, string>>;
  cfo_capabilities?: CFOCapabilities;
  effective_permissions?: Record<string, boolean>;
}

const FINANCE_ROLES = ['TESOUREIRO', 'PASTOR', 'ADMIN_TECNICO', 'ADMIN'] as const;
const SECRETARY_ROLES = ['SECRETARIA', 'PASTOR', 'ADMIN_TECNICO', 'LIDER', 'ADMIN'] as const;
const LIBRARY_ROLES = ['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'TESOUREIRO', 'LIDER', 'ADMIN'] as const;
const INTERCESSION_ROLES = ['INTERCESSAO', 'PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'LIDER'] as const;
const MUSIC_MANAGER_ROLES = ['LOUVOR', 'PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'ADMIN'] as const;
const MUSIC_VIEW_ROLES = ['MUSICO', 'LOUVOR', 'PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'ADMIN'] as const;

interface AuthContextType {
  user: UserSession | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  switchChurch: (churchId: number) => Promise<UserSession>;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserSession | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    const token = Cookies.get('idb_auth_token');
    const storedUser = Cookies.get('idb_user_data');

    if (!token || !storedUser) {
      setIsLoading(false);
      return;
    }

    try {
      setUser(JSON.parse(storedUser));
    } catch {
      Cookies.remove('idb_auth_token');
      Cookies.remove('idb_refresh_token');
      Cookies.remove('idb_user_data');
      setIsLoading(false);
      return;
    }

    let active = true;
    accountsApi
      .me({ silent: true })
      .then(({ user }) => {
        if (!active) return;
        Cookies.set('idb_user_data', JSON.stringify(user), { expires: 7, sameSite: 'lax' });
        setUser(user);
      })
      .catch(() => {
        if (!active) return;
        Cookies.remove('idb_auth_token');
        Cookies.remove('idb_refresh_token');
        Cookies.remove('idb_user_data');
        setUser(null);
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const login = async (email: string, password: string) => {
    const response = await apiClient.post('/api/accounts/login/', { email, password });
    const { access, refresh, user: userData } = response.data;

    // Cookies persistidos por 7 dias
    Cookies.set('idb_auth_token', access, { expires: 7, sameSite: 'lax' });
    Cookies.set('idb_refresh_token', refresh, { expires: 7, sameSite: 'lax' });
    Cookies.set('idb_user_data', JSON.stringify(userData), { expires: 7, sameSite: 'lax' });

    setUser(userData);
    router.push(resolvePostLoginRoute(userData));
  };

  const logout = () => {
    Cookies.remove('idb_auth_token');
    Cookies.remove('idb_refresh_token');
    Cookies.remove('idb_user_data');
    setUser(null);
    router.push('/login');
  };

  const switchChurch = async (churchId: number) => {
    const { user: updated } = await accountsApi.switchChurch(churchId);
    Cookies.set('idb_user_data', JSON.stringify(updated), { expires: 7, sameSite: 'lax' });
    setUser(updated);
    return updated;
  };

  return (
    <AuthContext.Provider
      value={{ user, isAuthenticated: !!user, isLoading, login, logout, switchChurch }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);

export function useRoleHelpers(user: UserSession | null) {
  const isAdmin = !!user?.is_staff;
  const role = user?.role ?? (isAdmin ? 'ADMIN' : null);
  const hasRole = (...roles: string[]) =>
    isAdmin || (role !== null && (roles as string[]).includes(role));
  const canFinance = hasRole(...FINANCE_ROLES);
  const canSecretary = hasRole(...SECRETARY_ROLES);
  const canManageLibrary = hasRole(...LIBRARY_ROLES);
  const canIntercession = hasRole(...INTERCESSION_ROLES);
  const canManageMusic = hasRole(...MUSIC_MANAGER_ROLES);
  const canViewMusic = hasRole(...MUSIC_VIEW_ROLES);
  const canManageSetlists = hasRole('PASTOR', 'ADMIN_TECNICO');
  // Governança de Sede (gerenciar igrejas) continua exclusiva do Pastor/ADMIN.
  const canManageChurch =
    isAdmin ||
    !!user?.can_manage_churches ||
    (user?.church?.church_type === 'INDEPENDENT' && hasRole('PASTOR'));
  // Admin Técnico de Sede opera as congregações filhas, mas não as governa.
  const canSwitchChurch =
    canManageChurch || !!user?.can_access_sede_congregations;
  const canApproveCongregations = isAdmin || !!user?.can_approve_congregations;
  // O backend é a fonte de verdade das capacidades de gestão de usuários.
  const canManageChurchUsers =
    isAdmin ||
    !!user?.can_manage_church_users ||
    hasRole('PASTOR');
  const cfoRoles: CFORole[] = user?.cfo_roles ?? [];
  const cfoCapabilities = user?.cfo_capabilities;
  const canAccessCfo = isAdmin || !!cfoCapabilities?.access || cfoRoles.length > 0;
  const isCfoStaff = isAdmin || !!cfoCapabilities?.staff;
  const canManageCfo = isAdmin || !!cfoCapabilities?.manage;
  const isCfoStudent = !!cfoCapabilities?.student;
  // MEMBRO (ou conta sem papel) que só existe no sistema por causa do CFO vê
  // exclusivamente a seção do curso — mesmo isolamento aplicado ao Louvor.
  const cfoOnly =
    !!user &&
    !isAdmin &&
    cfoRoles.length > 0 &&
    (user.role === 'MEMBRO' || !user.role);
  const can = (code: string) => {
    if (isAdmin) return true;
    const map = user?.effective_permissions;
    if (map && Object.prototype.hasOwnProperty.call(map, code)) return !!map[code];
    return false;
  };
  return {
    isAdmin,
    role,
    hasRole,
    can,
    canFinance,
    canSecretary,
    canManageLibrary,
    canIntercession,
    canManageMusic,
    canViewMusic,
    canManageSetlists,
    canManageChurch,
    canSwitchChurch,
    canApproveCongregations,
    canManageChurchUsers,
    cfoRoles,
    cfoCapabilities,
    canAccessCfo,
    isCfoStaff,
    canManageCfo,
    isCfoStudent,
    cfoOnly,
  };
}