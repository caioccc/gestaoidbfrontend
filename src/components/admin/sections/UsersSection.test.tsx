import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { LanguageProvider } from '../../../i18n';

const authState = vi.hoisted(() => ({ user: null as any }));
vi.mock('../../../contexts/AuthContext', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../../contexts/AuthContext')>();
  return {
    ...actual,
    useAuth: () => ({
      user: authState.user,
      isAuthenticated: true,
      isLoading: false,
      login: vi.fn(),
      logout: vi.fn(),
      switchChurch: vi.fn(),
    }),
  };
});

const churchUsers = vi.hoisted(() => vi.fn());
vi.mock('../../../api/accounts', () => ({
  accountsApi: {
    churchUsers,
    addChurchUser: vi.fn(),
    updateChurchUserRole: vi.fn(),
    removeChurchUser: vi.fn(),
  },
}));

vi.mock('../../../hooks/useFeedback', () => ({
  useFeedback: () => ({
    success: vi.fn(),
    error: vi.fn(),
    fromError: vi.fn(),
  }),
}));

import UsersSection from './UsersSection';
import type { ChurchMembership } from '../../../types';

const MEMBERSHIPS: ChurchMembership[] = [
  {
    id: 1,
    user_id: 90,
    user_email: 'pastor@exemplo.invalid',
    user_name: 'Pastor Local',
    user_is_active: true,
    role: 'PASTOR',
    role_display: 'Pastor(a)',
    created_at: '2026-11-29T12:00:00Z',
    can_change_role: false,
    can_remove: false,
  },
  {
    id: 2,
    user_id: 91,
    user_email: 'tecnico2@exemplo.invalid',
    user_name: 'Outro Técnico',
    user_is_active: true,
    role: 'ADMIN_TECNICO',
    role_display: 'Administrador(a) Técnico(a)',
    created_at: '2026-11-29T12:00:00Z',
    can_change_role: false,
    can_remove: false,
  },
  {
    id: 3,
    user_id: 10,
    user_email: 'tecnico@exemplo.invalid',
    user_name: 'Técnico da Sessão',
    user_is_active: true,
    role: 'ADMIN_TECNICO',
    role_display: 'Administrador(a) Técnico(a)',
    created_at: '2026-11-29T12:00:00Z',
    can_change_role: false,
    can_remove: false,
  },
  {
    id: 4,
    user_id: 92,
    user_email: 'secretaria@exemplo.invalid',
    user_name: 'Pessoa Comum',
    user_is_active: true,
    role: 'SECRETARIA',
    role_display: 'Secretário(a)',
    created_at: '2026-11-29T12:00:00Z',
    can_change_role: true,
    can_remove: true,
  },
];

function renderSection() {
  return render(
    <MantineProvider>
      <LanguageProvider>
        <UsersSection churchId={1} churchLabel="Igreja Teste" />
      </LanguageProvider>
    </MantineProvider>,
  );
}

describe('UsersSection', () => {
  beforeEach(() => {
    churchUsers.mockReset();
    churchUsers.mockResolvedValue(MEMBERSHIPS);
  });

  it('Admin Técnico vê pastores e pares como somente leitura', async () => {
    authState.user = {
      id: 10,
      email: 'tecnico@exemplo.invalid',
      name: 'Técnico da Sessão',
      is_staff: false,
      is_active: true,
      role: 'ADMIN_TECNICO',
      can_manage_church_users: true,
      assignable_roles: ['MEMBRO', 'SECRETARIA', 'TESOUREIRO'],
      church: {
        id: 1,
        name: 'Igreja Teste',
        status: 'ACTIVE',
        church_type: 'CONGREGATION',
      },
    };

    renderSection();

    await screen.findByText('Pastor Local');
    await screen.findByText('Pessoa Comum');

    expect(screen.queryByTestId('user-remove-1')).toBeNull();
    expect(screen.queryByTestId('user-remove-2')).toBeNull();
    expect(screen.getByTestId('user-remove-4')).toBeInTheDocument();
    expect(screen.getByTestId('users-new')).toBeInTheDocument();
    expect(screen.getByTestId('user-role-1')).toBeDisabled();
    expect(screen.getByTestId('user-role-2')).toBeDisabled();
    expect(screen.getByTestId('user-role-4')).toBeEnabled();
    // Mesmo desabilitado, o papel atual precisa aparecer na linha.
    expect(screen.getByTestId('user-role-1')).toHaveValue('Pastor(a)');
    expect(screen.getByTestId('user-role-2')).toHaveValue(
      'Administrador(a) Técnico(a)',
    );
    expect(screen.getByTestId('user-role-3')).toHaveValue(
      'Administrador(a) Técnico(a)',
    );
  });

  it('opções do seletor excluem os papéis protegidos', async () => {
    authState.user = {
      id: 10,
      email: 'tecnico@exemplo.invalid',
      name: 'Técnico da Sessão',
      is_staff: false,
      is_active: true,
      role: 'ADMIN_TECNICO',
      can_manage_church_users: true,
      assignable_roles: ['MEMBRO', 'SECRETARIA', 'TESOUREIRO'],
      church: {
        id: 1,
        name: 'Igreja Teste',
        status: 'ACTIVE',
        church_type: 'CONGREGATION',
      },
    };

    renderSection();
    await screen.findByText('Pessoa Comum');

    fireEvent.click(screen.getByTestId('users-new'));
    const roleSelect = await screen.findByTestId('user-role-new');
    fireEvent.click(roleSelect);
    fireEvent.keyDown(roleSelect, { key: 'ArrowDown' });

    const optionLabels = await waitFor(() => {
      const listboxId = roleSelect.getAttribute('aria-controls');
      const listbox = listboxId ? document.getElementById(listboxId) : null;
      expect(listbox).not.toBeNull();
      const options = Array.from(
        listbox?.querySelectorAll('[role="option"]') ?? [],
      ).map((option) => option.textContent?.trim());
      expect(options.length).toBeGreaterThan(0);
      return options;
    });

    expect(optionLabels).not.toContain('Pastor(a)');
    expect(optionLabels).not.toContain('Administrador(a) Técnico(a)');
    expect(optionLabels).toContain('Secretário(a)');
  });

  it('Secretaria enxerga a lista, sem criar nem remover', async () => {
    authState.user = {
      id: 50,
      email: 'secretaria@exemplo.invalid',
      name: 'Secretaria',
      is_staff: false,
      is_active: true,
      role: 'SECRETARIA',
      can_manage_church_users: false,
      assignable_roles: [],
      church: {
        id: 1,
        name: 'Igreja Teste',
        status: 'ACTIVE',
        church_type: 'CONGREGATION',
      },
    };

    renderSection();

    await screen.findByText('Pessoa Comum');

    expect(screen.queryByTestId('users-new')).toBeNull();
    expect(screen.queryByTestId('user-remove-4')).toBeNull();
    expect(screen.getByTestId('user-role-4')).toHaveValue('Secretário(a)');
    expect(screen.getByTestId('user-role-1')).toHaveValue('Pastor(a)');
  });
});
