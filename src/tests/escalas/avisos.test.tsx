import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';

const routerState = vi.hoisted(() => ({
  query: {} as Record<string, string>,
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas/avisos',
    query: routerState.query,
    push: vi.fn(),
  }),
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
vi.mock('../../components/AuthGuard', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('../../components/Layout', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));

import AvisosEscalasPage from '../../pages/escalas/avisos';

describe('página Avisos', () => {
  it('mostra o cabeçalho e o estado vazio', () => {
    routerState.query = {};
    renderWithProviders(<AvisosEscalasPage />);

    expect(
      screen.getByRole('heading', { name: /^Avisos$/i }),
    ).toBeTruthy();
    expect(screen.getByText('Nada por aqui ainda')).toBeTruthy();
  });

  it('não mostra Igreja/Departamento ao membro que entra pelas próprias escalas', () => {
    routerState.query = { entry: 'member' };
    renderWithProviders(<AvisosEscalasPage />);

    const navigation = screen.getAllByRole('navigation', {
      name: /Navegação de escalas/i,
    })[0];
    const links = within(navigation).getAllByRole('link');
    expect(links.map((link) => link.textContent)).not.toContain('Igreja');
    expect(links.map((link) => link.textContent)).not.toContain('Departamento');
    const mySchedule = within(navigation).getByRole('link', {
      name: /Minhas escalas/i,
    });
    expect(mySchedule.getAttribute('href')).toBe(
      '/escalas/minhas?entry=member',
    );
    const notices = within(navigation).getByRole('link', {
      name: /^Avisos$/i,
    });
    expect(notices.getAttribute('href')).toBe('/escalas/avisos?entry=member');
  });
});
