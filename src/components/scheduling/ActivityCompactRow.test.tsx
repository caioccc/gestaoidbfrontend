import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import {
  schedulingActivityFixture,
  schedulingNoScaleActivityFixture,
} from '../../test/schedulingFixtures';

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
        activity={{ ...schedulingActivityFixture, title: 'Culto da Noite' }}
      />,
    );

    expect(screen.getByText('Seg, 14/12 · 19:30')).toBeTruthy();
    expect(screen.getByText('Culto da Noite')).toBeTruthy();
    expect(screen.getByText('Escala completa')).toBeTruthy();
    const link = screen.getByRole('link', {
      name: 'Ver escala: Culto da Noite',
    });
    expect(link.getAttribute('href')).toBe('/escalas/atividade/101');
    expect(
      screen.getByRole('button', { name: 'Ver detalhes: Culto da Noite' }),
    ).toBeTruthy();
    expect(container.querySelector('.sched-compact-row')).toBeTruthy();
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
        activity={{
          ...schedulingNoScaleActivityFixture,
          title: 'Ensaio do Coral',
        }}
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
        activity={schedulingActivityFixture}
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
        activity={schedulingActivityFixture}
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

  it('expande e contrai os detalhes no próprio local sem abrir a atividade', () => {
    renderWithProviders(
      <ActivityCompactRow
        href="/escalas/atividade/101"
        dateLabel="Dom, 13/12 · 18:30"
        title="Culto da Noite Fictício"
        status="READY"
        activity={schedulingActivityFixture}
      />,
    );

    expect(screen.queryByText('Fotografia')).toBeNull();
    const toggle = screen.getByRole('button', {
      name: 'Ver detalhes: Culto da Noite Fictício',
    });
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(toggle);

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(
      screen.getByRole('button', {
        name: 'Ocultar detalhes: Culto da Noite Fictício',
      }),
    ).toBeTruthy();
    expect(screen.getByText('Fotografia')).toBeTruthy();
    expect(screen.getAllByText('Pessoa Fictícia 1').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('link', {
      name: 'Ver escala: Culto da Noite Fictício',
    })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', {
      name: 'Ocultar detalhes: Culto da Noite Fictício',
    }));
    expect(screen.queryByText('Fotografia')).toBeNull();
  });
});
