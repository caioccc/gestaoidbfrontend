import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';

const apiMocks = vi.hoisted(() => ({
  rosters: vi.fn(),
  myRosters: vi.fn(),
  volunteers: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  current: {
    id: 1,
    is_staff: false,
    role: 'PASTOR',
  } as { id: number; is_staff: boolean; role: string },
}));

vi.mock('next/link', async () => {
  const ReactModule = await import('react');
  return {
    default: ({
      href,
      children,
      ...props
    }: {
      href: string;
      children: React.ReactNode;
    }) =>
      ReactModule.createElement('a', { href, ...props }, children),
  };
});
vi.mock('../components/AuthGuard', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('../components/Layout', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('../contexts/AuthContext', async (importOriginal) => {
  const original = await importOriginal<
    typeof import('../contexts/AuthContext')
  >();
  return {
    ...original,
    useAuth: () => ({ user: authState.current }),
  };
});
vi.mock('../api/music', () => ({
  musicApi: {
    rosters: apiMocks.rosters,
    myRosters: apiMocks.myRosters,
    volunteers: apiMocks.volunteers,
  },
}));

import RostersPage from '../pages/rosters';

describe('página antiga de escalas do Louvor (/rosters)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.rosters.mockResolvedValue([]);
    apiMocks.myRosters.mockResolvedValue([]);
    apiMocks.volunteers.mockResolvedValue([]);
  });

  it('avisa que as escalas estão no novo módulo e mantém o histórico somente leitura', async () => {
    renderWithProviders(<RostersPage />);

    expect(
      await screen.findByText('As escalas agora ficam em Escalas'),
    ).toBeTruthy();
    expect(
      screen.getByText(/somente leitura/i),
    ).toBeTruthy();
    const openSchedules = screen.getByRole('link', {
      name: 'Abrir Escalas',
    });
    expect(openSchedules.getAttribute('href')).toBe('/escalas');
    const openHistory = screen.getByRole('link', {
      name: 'Ver Histórico',
    });
    expect(openHistory.getAttribute('href')).toBe('/escalas/historico');
    expect(
      screen.queryByRole('button', { name: /nova escala/i }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /gerenciar ministérios/i }),
    ).toBeNull();
  });
});
