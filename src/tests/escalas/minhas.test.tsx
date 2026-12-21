import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';

const apiMocks = vi.hoisted(() => ({
  mySchedule: vi.fn(),
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas/minhas',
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
vi.mock('../../components/AuthGuard', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('../../components/Layout', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('../../api/scheduling', () => ({
  schedulingApi: { mySchedule: apiMocks.mySchedule },
}));

import MinhasEscalasPage from '../../pages/escalas/minhas';

describe('página Minhas escalas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.mySchedule.mockResolvedValue([]);
  });

  it('mostra o cabeçalho, a orientação e o estado vazio', async () => {
    renderWithProviders(<MinhasEscalasPage />);

    expect(
      screen.getByRole('heading', { name: /Minhas escalas/i }),
    ).toBeTruthy();
    expect(
      screen.getByText(/registra as confirmações e ausências/),
    ).toBeTruthy();
    expect(
      await screen.findByText('Você ainda não tem escalas'),
    ).toBeTruthy();
    expect(
      screen.getByText(/Quando a liderança publicar uma escala com você/),
    ).toBeTruthy();
  });

  it('orienta o membro a aguardar o registro da liderança quando pendente', async () => {
    apiMocks.mySchedule.mockResolvedValue([
      {
        participation: 56,
        status: 'PENDING',
        status_label: 'Aguardando confirmação',
        source: 'APP',
        confirmed_at: null,
        activity: 102,
        activity_title: 'Culto da Manhã Fictício',
        date: '2026-12-20',
        start_time: '09:00',
        end_time: '11:00',
        location: 'Templo Fictício',
        department_name: 'Mídia Fictícia',
        function_name: 'Fotografia',
        team_name: 'Câmera',
        can_respond: false,
      },
    ]);

    renderWithProviders(<MinhasEscalasPage />);

    expect(
      await screen.findByText('Aguardando registro da liderança'),
    ).toBeTruthy();
    expect(screen.queryByText('Aguardando confirmação')).toBeNull();
  });

  it('lista a própria participação em modo somente leitura', async () => {
    apiMocks.mySchedule.mockResolvedValue([
      {
        participation: 55,
        status: 'CONFIRMED',
        status_label: 'Confirmada',
        source: 'LEADER',
        confirmed_at: '2026-12-10T12:00:00Z',
        activity: 101,
        activity_title: 'Culto da Noite Fictício',
        date: '2026-12-13',
        start_time: '18:30',
        end_time: '20:30',
        location: 'Templo Fictício',
        department_name: 'Mídia Fictícia',
        function_name: 'Fotografia',
        team_name: 'Câmera',
        can_respond: false,
      },
    ]);

    renderWithProviders(<MinhasEscalasPage />);

    expect(
      await screen.findByText('Culto da Noite Fictício'),
    ).toBeTruthy();
    expect(screen.getByText(/Mídia Fictícia · Fotografia · Câmera/))
      .toBeTruthy();
    expect(screen.getByText('Confirmado pela liderança')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /confirmar presença/i }))
      .toBeNull();
    expect(screen.queryByRole('button', { name: /registrar ausência/i }))
      .toBeNull();
  });
});
