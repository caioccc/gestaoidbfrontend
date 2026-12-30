import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';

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

import ActivityCompactRow from './ActivityCompactRow';

describe('ActivityCompactRow', () => {
  it('mostra data, título, status e link acessível em uma linha compacta', () => {
    const { container } = renderWithProviders(
      <ActivityCompactRow
        href="/escalas/atividade/101"
        dateLabel="Seg, 14/12 · 19:30"
        title="Culto da Noite"
        status="READY"
      />,
    );

    expect(screen.getByText('Seg, 14/12 · 19:30')).toBeTruthy();
    expect(screen.getByText('Culto da Noite')).toBeTruthy();
    expect(screen.getByText('Escala completa')).toBeTruthy();
    const link = screen.getByRole('link', {
      name: 'Ver atividade: Culto da Noite',
    });
    expect(link.getAttribute('href')).toBe('/escalas/atividade/101');
    expect(container.querySelector('svg.tabler-icon-chevron-right')).toBeTruthy();
    expect(screen.queryByText(/Na igreja/i)).toBeNull();
  });

  it('mostra sub-linha opcional e status de atividade sem escala', () => {
    renderWithProviders(
      <ActivityCompactRow
        href="/escalas/atividade/102"
        dateLabel="Qui, 10/12 · 19:30"
        title="Ensaio do Coral"
        status="NO_SCALE"
        subline="Na igreja: falta 1 confirmação em Mídia (Câmera)."
      />,
    );

    expect(screen.getByText('Não precisa de escala')).toBeTruthy();
    expect(
      screen.getByText('Na igreja: falta 1 confirmação em Mídia (Câmera).'),
    ).toBeTruthy();
  });

  it('aceita rótulo acessível próprio para o link', () => {
    renderWithProviders(
      <ActivityCompactRow
        href="/escalas/atividade/103"
        dateLabel="Seg, 14/12 · 19:30"
        title="Culto da Noite"
        status="READY"
        actionLabel="Ver escala: Culto da Noite"
      />,
    );

    expect(
      screen.getByRole('link', { name: 'Ver escala: Culto da Noite' }),
    ).toBeTruthy();
  });

  it('mantém caixa de frase e não usa contadores proibidos', () => {
    const { container } = renderWithProviders(
      <ActivityCompactRow
        href="/escalas/atividade/104"
        dateLabel="Seg, 14/12 · 19:30"
        title="Culto da Noite"
        status="READY"
      />,
    );

    const row = container.querySelector('.sched-compact-row') as HTMLElement;
    const title = row.querySelector('.sched-compact-title')?.textContent ?? '';
    const status = row.querySelector('.sched-status')?.textContent ?? '';
    expect(title).toBe('Culto da Noite');
    expect(status).toBe('Escala completa');
    expect(status).not.toBe(status.toLocaleUpperCase('pt-BR'));
    expect(`${title} ${status}`).not.toMatch(/\d+\s*\/\s*\d+/);
    expect(`${title} ${status}`).not.toMatch(/\d+\s+confirmadas/i);
  });
});
