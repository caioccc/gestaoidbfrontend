import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';

const routerState = vi.hoisted(() => ({
  query: {} as Record<string, string>,
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas/historico',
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

import HistoricoEscalasPage from '../../pages/escalas/historico';

describe('página Histórico', () => {
  it('mostra o cabeçalho e o estado vazio', () => {
    routerState.query = {};
    renderWithProviders(<HistoricoEscalasPage />);

    expect(
      screen.getByRole('heading', { name: /Histórico/i }),
    ).toBeTruthy();
    expect(screen.getByText('Nada por aqui ainda')).toBeTruthy();
  });

  it('não mostra Igreja/Departamento ao membro que entra pelas próprias escalas', () => {
    routerState.query = { entry: 'member' };
    renderWithProviders(<HistoricoEscalasPage />);

    const navigation = screen.getAllByRole('navigation', {
      name: /Navegação de escalas/i,
    })[0];
    const labels = within(navigation)
      .getAllByRole('link')
      .map((link) => link.textContent);
    expect(labels).not.toContain('Igreja');
    expect(labels).not.toContain('Departamento');
    expect(
      within(navigation)
        .getByRole('link', { name: /Histórico/i })
        .getAttribute('href'),
    ).toBe('/escalas/historico?entry=member');
  });
});
