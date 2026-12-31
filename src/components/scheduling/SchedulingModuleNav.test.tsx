import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import {
  hasAccessibleName,
  hasMinimumTouchTarget,
} from '../../test/schedulingA11y';

const routerState = vi.hoisted(() => ({
  pathname: '/escalas/minhas',
  query: {} as Record<string, string>,
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: routerState.pathname,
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

const authState = vi.hoisted(() => ({
  current: null as { is_staff?: boolean; role?: string | null } | null,
}));

vi.mock('../../contexts/AuthContext', async (importOriginal) => {
  const original = await importOriginal<
    typeof import('../../contexts/AuthContext')
  >();
  return {
    ...original,
    useAuth: () => ({ user: authState.current }),
  };
});

import SchedulingModuleNav from './SchedulingModuleNav';

describe('SchedulingModuleNav', () => {
  beforeEach(() => {
    authState.current = null;
  });

  it('oferece navegação textual com os destinos do módulo', () => {
    renderWithProviders(<SchedulingModuleNav departmentId={3} />);

    const navigations = screen.getAllByRole('navigation', {
      name: /Navegação de escalas/i,
    });
    expect(navigations.length).toBeGreaterThanOrEqual(1);

    const desktopLinks = within(navigations[0]).getAllByRole('link');
    const labels = desktopLinks.map((link) => link.textContent);
    expect(labels).toEqual([
      'Agenda da igreja',
      'Departamentos',
      'Minhas escalas',
      'Avisos',
      'Histórico',
    ]);
    expect(desktopLinks[1].getAttribute('href')).toBe(
      '/escalas/departamentos',
    );
  });

  it('aponta a aba Departamento para a lista quando não há departamento fixo', () => {
    renderWithProviders(<SchedulingModuleNav />);

    const navigation = screen.getAllByRole('navigation', {
      name: /Navegação de escalas/i,
    })[0];
    const departmentLink = within(navigation).getByRole('link', {
      name: /^Departamentos$/i,
    });
    expect(departmentLink.getAttribute('href')).toBe(
      '/escalas/departamentos',
    );
  });

  it('marca a lista de departamentos como página atual', () => {
    routerState.pathname = '/escalas/departamentos';
    renderWithProviders(<SchedulingModuleNav />);

    const navigation = screen.getAllByRole('navigation', {
      name: /Navegação de escalas/i,
    })[0];
    expect(
      within(navigation)
        .getByRole('link', { name: /^Departamentos$/i })
        .getAttribute('aria-current'),
    ).toBe('page');
    routerState.pathname = '/escalas/minhas';
  });

  it('marca Departamento como página atual dentro de um departamento', () => {
    routerState.pathname = '/escalas/departamento/[id]';
    renderWithProviders(<SchedulingModuleNav departmentId={4} />);

    const navigation = screen.getAllByRole('navigation', {
      name: /Navegação de escalas/i,
    })[0];
    expect(
      within(navigation)
        .getByRole('link', { name: /^Departamentos$/i })
        .getAttribute('aria-current'),
    ).toBe('page');
    routerState.pathname = '/escalas/minhas';
  });

  it('omite a aba da igreja para quem entra pelas próprias escalas', () => {
    renderWithProviders(
      <SchedulingModuleNav showChurchTab={false} />,
    );

    const navigation = screen.getAllByRole('navigation', {
      name: /Navegação de escalas/i,
    })[0];
    const links = within(navigation).getAllByRole('link');
    const labels = links.map((link) => link.textContent);
    expect(labels).not.toContain('Agenda da igreja');
    expect(labels).not.toContain('Departamentos');
    expect(labels).toContain('Minhas escalas');
    links.forEach((link) => {
      expect(link.getAttribute('href')).toContain('entry=member');
    });
  });

  it('marca a página atual e mantém alvos de 48 px', () => {
    renderWithProviders(<SchedulingModuleNav />);

    const navigation = screen.getAllByRole('navigation', {
      name: /Navegação de escalas/i,
    })[0];
    const active = within(navigation).getByRole('link', {
      name: /Minhas escalas/i,
    });

    expect(active.getAttribute('aria-current')).toBe('page');
    within(navigation)
      .getAllByRole('link')
      .forEach((link) => {
        expect(hasAccessibleName(link)).toBe(true);
        expect(hasMinimumTouchTarget(link)).toBe(true);
      });
  });

  it('mantém ativa a aba de origem na atividade aberta pela igreja', () => {
    routerState.pathname = '/escalas/atividade/[id]';
    routerState.query = { id: '1' };
    renderWithProviders(<SchedulingModuleNav />);

    const navigation = screen.getAllByRole('navigation', {
      name: /Navegação de escalas/i,
    })[0];
    expect(
      within(navigation)
        .getByRole('link', { name: /^Agenda da igreja$/i })
        .getAttribute('aria-current'),
    ).toBe('page');
    expect(
      within(navigation)
        .getByRole('link', { name: /^Departamentos$/i })
        .getAttribute('aria-current'),
    ).toBeNull();
    routerState.pathname = '/escalas/minhas';
    routerState.query = {};
  });

  it('mantém ativa a aba Departamento na atividade aberta pelo departamento', () => {
    routerState.pathname = '/escalas/atividade/[id]';
    routerState.query = { id: '1', from: 'department:1' };
    renderWithProviders(<SchedulingModuleNav />);

    const navigation = screen.getAllByRole('navigation', {
      name: /Navegação de escalas/i,
    })[0];
    expect(
      within(navigation)
        .getByRole('link', { name: /^Departamentos$/i })
        .getAttribute('aria-current'),
    ).toBe('page');
    expect(
      within(navigation)
        .getByRole('link', { name: /^Agenda da igreja$/i })
        .getAttribute('aria-current'),
    ).toBeNull();
    routerState.pathname = '/escalas/minhas';
    routerState.query = {};
  });

  it('fixa a barra inferior no mobile para ela não sumir ao rolar', () => {
    renderWithProviders(<SchedulingModuleNav />);

    const mobileNav = screen.getByTestId('scheduling-module-nav-mobile');
    expect(mobileNav.style.position).toBe('fixed');
    expect(mobileNav.style.bottom).toBe('0px');
    expect(mobileNav.style.left).toBe('0px');
    expect(mobileNav.style.right).toBe('0px');
  });

  it('mostra Configurações apenas para a gestão da igreja', () => {
    authState.current = { is_staff: false, role: 'SECRETARIA' };
    const first = renderWithProviders(<SchedulingModuleNav />);
    const navigation = screen.getByRole('navigation', {
      name: /Navegação de escalas/i,
    });
    expect(
      within(navigation).getByRole('link', { name: /Configurações/i })
        .getAttribute('href'),
    ).toBe('/escalas/configuracoes');
    first.unmount();

    authState.current = { is_staff: false, role: 'MEMBRO' };
    renderWithProviders(<SchedulingModuleNav />);
    const memberNavigation = screen.getByRole('navigation', {
      name: /Navegação de escalas/i,
    });
    expect(
      within(memberNavigation).queryByRole('link', {
        name: /Configurações/i,
      }),
    ).toBeNull();
  });
});
