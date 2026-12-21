import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import {
  schedulingActivityFixture,
  schedulingNoScaleActivityFixture,
  schedulingOrchestrationFixture,
  schedulingPendingActivityFixture,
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

import ServiceCard from './ServiceCard';

describe('ServiceCard', () => {
  it('mostra cartão compacto quando está tudo pronto e expande os detalhes', () => {
    renderWithProviders(<ServiceCard activity={schedulingActivityFixture} />);

    expect(screen.getByText('Culto da Noite Fictício')).toBeTruthy();
    expect(screen.getByText('Tudo pronto')).toBeTruthy();
    expect(screen.getByRole('link', { name: /ver escala/i })).toBeTruthy();
    expect(screen.getByText('Dom, 13/12 · 18:30')).toBeTruthy();
    expect(screen.getByText('Mídia Fictícia')).toBeTruthy();
    expect(screen.queryByText('Fotografia')).toBeNull();
    expect(screen.queryByText('Funções de culto')).toBeNull();
    expect(screen.queryAllByTestId('service-role-row')).toHaveLength(0);

    const detailsToggle = screen.getByRole('button', { name: /ver detalhes/i });
    expect(detailsToggle.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(detailsToggle);
    expect(detailsToggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('button', { name: /ocultar detalhes/i }))
      .toBeTruthy();
    expect(screen.getByText('Mídia Fictícia')).toBeTruthy();
    expect(screen.getByText('Fotografia')).toBeTruthy();
    expect(screen.getByText('2 vagas')).toBeTruthy();
    expect(screen.getByText(/Câmera/)).toBeTruthy();
    expect(screen.getAllByText('Pessoa Fictícia 1').length)
      .toBeGreaterThanOrEqual(2);
    expect(screen.getByText('Pessoa Fictícia 2')).toBeTruthy();
    expect(screen.getAllByText('confirmada').length)
      .toBeGreaterThanOrEqual(2);
    expect(screen.queryByText('Vaga aberta')).toBeNull();
    expect(screen.getByText('Funções de culto')).toBeTruthy();
    const roleRows = screen.getAllByTestId('service-role-row');
    expect(roleRows).toHaveLength(4);
    expect(
      within(roleRows[0]).getByText('Dirigente do culto'),
    ).toBeTruthy();
    expect(
      within(roleRows[0]).getByText('Departamento'),
    ).toBeTruthy();
    expect(within(roleRows[0]).getByText('Missões')).toBeTruthy();
    expect(
      within(roleRows[0]).getByText('Pessoa Fictícia 1'),
    ).toBeTruthy();
    expect(
      within(roleRows[0]).getByTestId('service-role-assigned-1'),
    ).toBeTruthy();
    expect(within(roleRows[1]).getByText('Preletor')).toBeTruthy();
    expect(within(roleRows[1]).getByText('Pessoa')).toBeTruthy();
    expect(
      within(roleRows[1]).getByText('Pessoa Visitante Fictícia'),
    ).toBeTruthy();
    expect(within(roleRows[2]).getByText('Ofertório')).toBeTruthy();
    expect(within(roleRows[2]).getByText('Grupo')).toBeTruthy();
    expect(within(roleRows[2]).getByText('Transmissão')).toBeTruthy();
    expect(
      within(roleRows[3]).getByText('Dirigente de mocidade'),
    ).toBeTruthy();
    expect(
      within(roleRows[3]).getByText('Departamento'),
    ).toBeTruthy();
    expect(within(roleRows[3]).getByText('Mocidade')).toBeTruthy();
    expect(
      within(roleRows[3]).queryByTestId('service-role-assigned-4'),
    ).toBeNull();
    expect(screen.queryByText('2/2')).toBeNull();
  });

  it('mostra pendência e placeholders de vaga sem contagens de cobertura', () => {
    renderWithProviders(
      <ServiceCard activity={schedulingPendingActivityFixture} />,
    );

    expect(screen.getByText('Culto da Manhã Fictício')).toBeTruthy();
    expect(screen.getByText('Departamentos')).toBeTruthy();
    expect(screen.getByText('Mídia Fictícia')).toBeTruthy();
    expect(screen.getByText('Apoio')).toBeTruthy();
    expect(screen.getByText('3 vagas')).toBeTruthy();
    expect(screen.getByText('Pessoa Fictícia 3')).toBeTruthy();
    expect(screen.getAllByText('aguardando confirmação').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Louvor Fictício')).toBeTruthy();
    expect(screen.getByText('Vocal')).toBeTruthy();
    expect(screen.getByText('4 vagas')).toBeTruthy();
    expect(screen.getAllByText('Vaga aberta').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('4/4')).toBeNull();
    expect(screen.queryByText(/departamento com pendência/i)).toBeNull();
    expect(screen.queryByText(/\d+ confirmação pendente/i)).toBeNull();

    const link = screen.getByRole('link', { name: /ver escala/i });
    expect(link.getAttribute('href')).toBe('/escalas/atividade/102');
    expect(Number.parseInt((link as HTMLElement).style.minHeight, 10))
      .toBeGreaterThanOrEqual(48);
  });

  it('mostra a orquestração em uma lista, com exceções primeiro', () => {
    renderWithProviders(
      <ServiceCard activity={schedulingOrchestrationFixture} />,
    );

    expect(
      screen.getByText('Conferência Fictícia com Vários Departamentos'),
    ).toBeTruthy();
    const rows = screen.getAllByTestId('service-card-department');
    expect(rows).toHaveLength(5);

    expect(rows[0].textContent).toContain('Mídia Fictícia');
    expect(rows[0].textContent).toContain('Transmissão');
    expect(rows[0].textContent).toContain('4 vagas');
    expect(rows[0].textContent).toContain('Vaga aberta');

    expect(rows[1].textContent).toContain('Louvor Fictício');
    expect(rows[1].textContent).toContain('Vocal');
    expect(rows[1].textContent).toContain('4 vagas');

    expect(rows[2].textContent).toContain('Som Fictício');
    expect(rows[2].textContent).toContain('Mesa');
    expect(rows[2].textContent).toContain('2 vagas');
    expect(rows[2].textContent).toContain('Pessoa Fictícia 7');
    expect(rows[2].textContent).toContain('aguardando confirmação');

    expect(rows[3].textContent).toContain('Portaria Fictícia');
    expect(rows[3].textContent).toContain('Portaria');
    expect(rows[3].textContent).toContain('2 vagas');
    expect(rows[3].textContent).toContain('Pessoa Fictícia 9');
    expect(rows[3].textContent).toContain('aguardando confirmação');
    expect(rows[3].textContent).toContain('Vaga aberta');

    expect(rows[4].textContent).toContain('Recepção Fictícia');
    expect(rows[4].textContent).toContain('Recepção');
    expect(rows[4].textContent).toContain('2 vagas');
    expect(rows[4].textContent).toContain('Pessoa Fictícia 8');
    expect(rows[4].textContent).toContain('confirmada');

    expect(screen.queryByText('Tudo pronto')).toBeNull();
    expect(screen.queryByText('O que falta')).toBeNull();
  });

  it('nunca diz “tudo pronto” quando há confirmação pendente', () => {
    renderWithProviders(
      <ServiceCard
        activity={{
          ...schedulingPendingActivityFixture,
          status_label: 'Tudo pronto',
        }}
      />,
    );

    expect(screen.queryByText('Tudo pronto')).toBeNull();
    expect(screen.getAllByText(/aguardando confirmação/i).length)
      .toBeGreaterThanOrEqual(1);
  });

  it('diferencia escala ainda não montada de faltam pessoas', () => {
    renderWithProviders(
      <ServiceCard
        activity={{
          ...schedulingPendingActivityFixture,
          status: 'OPEN_SLOTS',
          status_label: 'Faltam pessoas',
          attention: ['Escala ainda não montada.'],
          departments: [
            {
              ...schedulingPendingActivityFixture.departments[0],
              required: 0,
              filled: 0,
              confirmed: 0,
              pending_confirmation: 0,
              status: 'READY',
              status_label: 'Tudo pronto',
              attention_details: [],
              positions: [],
            },
          ],
        }}
      />,
    );

    expect(screen.getByText('Escala não montada')).toBeTruthy();
    expect(screen.queryByText('Faltam pessoas')).toBeNull();
    expect(screen.getByText('Escala ainda não montada.')).toBeTruthy();
  });

  it('mostra atividade sem escala sem vagas nem pendências', () => {
    renderWithProviders(
      <ServiceCard activity={schedulingNoScaleActivityFixture} />,
    );

    expect(screen.getByText('Não precisa de escala')).toBeTruthy();
    expect(screen.getByText('Aviso Geral Fictício')).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /ver atividade/i }),
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: /ver escala/i })).toBeNull();
    expect(screen.queryByText(/vaga/i)).toBeNull();
  });

  it('mostra grupo escalado como unidade no lugar de vagas vazias', () => {
    const activityWithGroup = {
      ...schedulingPendingActivityFixture,
      id: 199,
      departments: [{
        id: 9,
        name: 'Louvor Fictício',
        required: 1,
        filled: 1,
        confirmed: 0,
        pending_confirmation: 1,
        status: 'PENDING_CONFIRMATION' as const,
        status_label: 'Aguardando confirmação',
        attention_details: ['Grupo Câmera — aguardando confirmação.'],
        positions: [],
        group_assignments: [{
          id: 88,
          team: 2,
          team_name: 'Câmera',
          status: 'PENDING' as const,
          status_label: 'Aguardando confirmação',
          state: 'PENDING' as const,
          state_label: 'aguardando confirmação',
        }],
      }],
      attention: ['Louvor Fictício: Grupo Câmera — aguardando confirmação.'],
    };
    renderWithProviders(<ServiceCard activity={activityWithGroup} />);

    expect(screen.getByText('Grupo Câmera')).toBeTruthy();
    expect(screen.getByText('aguardando confirmação')).toBeTruthy();
    expect(screen.queryByText('Nenhuma função definida.')).toBeNull();
  });
});