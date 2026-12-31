import fs from 'node:fs';
import path from 'node:path';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import {
  getFocusableElements,
  hasAccessibleName,
  hasMinimumTouchTarget,
} from '../../test/schedulingA11y';

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas',
    query: {},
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

import SchedulingModuleNav from './SchedulingModuleNav';
import StatusBadge from './StatusBadge';

const cssPath = path.resolve(__dirname, '../../styles/scheduling-tokens.css');
const css = fs.readFileSync(cssPath, 'utf8');

describe('acessibilidade global do módulo de Escalas (US7, T144)', () => {
  it('define foco visível, movimento reduzido e suporte a 320 px', () => {
    expect(css).toMatch(/focus-visible[\s\S]*outline:\s*2px solid var\(--primary\)/);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
    expect(css).toMatch(/prefers-reduced-motion: reduce[\s\S]*transition-duration:\s*0\.01ms/);
    expect(css).toMatch(/@media \(max-width: 20em\)/);
    expect(css).toMatch(/max-width: 20em[\s\S]*overflow-wrap:\s*anywhere/);
  });

  it('navegação por teclado percorre os destinos com nome acessível e alvo de 48 px', () => {
    renderWithProviders(<SchedulingModuleNav />);

    const navigation = screen.getAllByRole('navigation', {
      name: /Navegação de escalas/i,
    })[0];
    const focusable = getFocusableElements(navigation);
    expect(focusable.length).toBeGreaterThanOrEqual(5);
    focusable.forEach((element) => {
      expect(hasAccessibleName(element)).toBe(true);
      expect(hasMinimumTouchTarget(element)).toBe(true);
      expect(element.getAttribute('tabindex')).not.toBe('-1');
    });

    const first = focusable[0] as HTMLElement;
    first.focus();
    expect(document.activeElement).toBe(first);
  });

  it('status é compreensível sem depender apenas de cor', () => {
    renderWithProviders(
      <>
        <StatusBadge status="READY" />
        <StatusBadge status="OPEN_SLOTS" />
        <StatusBadge status="PENDING_CONFIRMATION" />
      </>,
    );

    const ready = screen.getByLabelText(/Situação: Escala completa/i);
    expect(ready.textContent).toContain('Escala completa');
    expect(ready.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');

    const open = screen.getByLabelText(/Situação: Falta 1 pessoa/i);
    expect(open.textContent).toContain('Falta 1 pessoa');
    expect(open.getAttribute('data-tone')).not.toBe(
      ready.getAttribute('data-tone'),
    );

    expect(screen.getByText('Falta 1 confirmação')).toBeTruthy();
  });

  it('regiões navegáveis têm rótulos e links ativos anunciados', () => {
    renderWithProviders(<SchedulingModuleNav />);

    const desktop = screen.getByRole('navigation', {
      name: /Navegação de escalas/i,
    });
    expect(desktop).toBeTruthy();
    const active = within(desktop).getByRole('link', {
      name: /Agenda da igreja/i,
    });
    expect(active.getAttribute('aria-current')).toBe('page');
    screen.getAllByRole('link').forEach((link) => {
      expect(hasAccessibleName(link)).toBe(true);
    });
  });
});
