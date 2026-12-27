import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { hasMinimumTouchTarget } from '../../test/schedulingA11y';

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

function futureIsoDate(daysAhead = 1): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

describe('página Minhas escalas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.mySchedule.mockResolvedValue([]);
  });

  it('mostra o cabeçalho e o estado vazio sem aviso redundante', async () => {
    renderWithProviders(<MinhasEscalasPage />);

    expect(
      screen.getByRole('heading', { name: /Minhas escalas/i }),
    ).toBeTruthy();
    expect(
      screen.queryByText(/registra as confirmações e ausências/),
    ).toBeNull();
    expect(
      await screen.findByText('Você ainda não tem escalas'),
    ).toBeTruthy();
    expect(
      screen.getByText(/Quando a liderança publicar uma escala com você/),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /exportar minha escala/i }),
    ).toBeNull();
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
      },
    ]);

    renderWithProviders(<MinhasEscalasPage />);

    expect(
      await screen.findByText('Aguardando registro da liderança'),
    ).toBeTruthy();
    expect(screen.queryByText('Aguardando confirmação')).toBeNull();
    expect(screen.queryByRole('button', { name: /confirmar presença/i }))
      .toBeNull();
    expect(screen.queryByRole('button', { name: /registrar ausência/i }))
      .toBeNull();
    expect(screen.queryByRole('button', { name: /não vou poder/i }))
      .toBeNull();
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
      },
    ]);

    renderWithProviders(<MinhasEscalasPage />);

    expect(
      await screen.findByText('Culto da Noite Fictício'),
    ).toBeTruthy();
    expect(screen.getByText(/Mídia Fictícia · Fotografia · Câmera/))
      .toBeTruthy();
    expect(screen.queryByText('Confirmado pela liderança')).toBeNull();
    expect(screen.queryByRole('button', { name: /confirmar presença/i }))
      .toBeNull();
    expect(screen.queryByRole('button', { name: /registrar ausência/i }))
      .toBeNull();
  });

  it('destaca a próxima participação e permite exportar a própria escala', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    apiMocks.mySchedule.mockResolvedValue([
      {
        participation: 57,
        status: 'PENDING',
        status_label: 'Aguardando confirmação',
        source: 'APP',
        confirmed_at: null,
        activity: 103,
        activity_title: 'Ensaio Fictício',
        date: futureIsoDate(),
        start_time: '19:00',
        end_time: '21:00',
        location: 'Salão Fictício',
        department_name: 'Mídia Fictícia',
        function_name: 'Projeção',
        team_name: '',
      },
    ]);

    renderWithProviders(<MinhasEscalasPage />);

    expect(await screen.findByText('Ensaio Fictício')).toBeTruthy();
    expect(screen.getByText('Próxima')).toBeTruthy();
    const exportButton = screen.getByRole('button', {
      name: /exportar minha escala/i,
    });
    expect(hasMinimumTouchTarget(exportButton)).toBe(true);
    fireEvent.click(exportButton);
    const dialog = await screen.findByRole('dialog');
    const textArea = dialog.querySelector('textarea') as HTMLTextAreaElement;
    expect(textArea).toBeTruthy();
    expect(textArea.value).toContain('Ensaio Fictício');
    expect(textArea.value).toContain('Mídia Fictícia · Projeção');
    expect(textArea.value).toContain('Aguardando registro da liderança');
    expect(textArea.value).not.toContain('Motivo');

    fireEvent.click(
      screen.getByRole('button', { name: /copiar texto/i }),
    );
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(writeText.mock.calls[0][0]).toContain('Ensaio Fictício');
    expect(await screen.findByText('Escala copiada.')).toBeTruthy();
  });
});
