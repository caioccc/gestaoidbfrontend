import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import {
  schedulingActivityFixture,
  schedulingNoScaleActivityFixture,
  schedulingPendingActivityFixture,
} from '../../test/schedulingFixtures';
import { getFocusableElements } from '../../test/schedulingA11y';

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

import SchedulingMonthCalendar from './SchedulingMonthCalendar';

const SECOND_ACTIVITY_ON_13 = {
  ...schedulingPendingActivityFixture,
  id: 104,
  title: 'Ensaio Fictício de Sexta',
  date: '2026-12-13',
  start_time: '20:00',
  status: 'OPEN_SLOTS' as const,
  status_label: 'Faltam pessoas',
  coverage: { required: 12, filled: 11, confirmed: 10, pending_confirmation: 1 },
  attention: ['Mídia Fictícia: Fotografia — vaga aberta.'],
};

const ACTIVITIES = [
  schedulingActivityFixture,
  schedulingPendingActivityFixture,
  schedulingNoScaleActivityFixture,
  SECOND_ACTIVITY_ON_13,
];

describe('SchedulingMonthCalendar', () => {
  it('abre no dia de hoje e mostra a grade, os marcadores e a lista', () => {
    renderWithProviders(
      <SchedulingMonthCalendar
        month="2026-12"
        activities={ACTIVITIES}
        today={new Date(2026, 11, 10)}
      />,
    );

    ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'].forEach((weekday) => {
      expect(screen.getByText(weekday)).toBeTruthy();
    });

    expect(
      screen.getByRole('button', {
        name: /10 de dezembro de 2026/i,
      }).getAttribute('aria-pressed'),
    ).toBe('true');

    const day13 = screen.getByRole('button', {
      name: /13 de dezembro de 2026.*2 atividades.*Escala completa.*Falta 1 pessoa/i,
    });
    fireEvent.click(day13);
    expect(day13.getAttribute('aria-pressed')).toBe('true');
    expect(
      screen.getAllByText('Culto da Noite Fictício').length,
    ).toBeGreaterThanOrEqual(1);

    fireEvent.click(
      screen.getByRole('button', {
        name: /20 de dezembro de 2026/i,
      }),
    );

    expect(
      screen.getAllByText('Culto da Manhã Fictício').length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getAllByText('Falta 1 confirmação').length,
    ).toBeGreaterThanOrEqual(1);
    expect(
      screen.getByRole('button', {
        name: /20 de dezembro de 2026/i,
      }).getAttribute('aria-pressed'),
    ).toBe('true');

    fireEvent.click(
      screen.getByRole('button', {
        name: /24 de dezembro de 2026/i,
      }),
    );
    expect(
      screen.getByRole('link', { name: /ver atividade/i }),
    ).toBeTruthy();
  });

  it('mostra legenda e situação no rótulo acessível do dia', () => {
    renderWithProviders(
      <SchedulingMonthCalendar
        month="2026-12"
        activities={ACTIVITIES}
        today={new Date(2026, 11, 10)}
      />,
    );

    const legend = screen.getByTestId('calendar-legend');
    expect(legend.textContent).toContain('Escala completa');
    expect(legend.textContent).toContain('Falta 1 pessoa');
    expect(legend.textContent).toContain('Falta 1 confirmação');
    expect(legend.textContent).toContain('Não precisa de escala');
    expect(
      screen.getByRole('button', {
        name: /13 de dezembro de 2026.*Escala completa.*Falta 1 pessoa/i,
      }),
    ).toBeTruthy();
  });

  it('navega entre meses e volta para hoje', () => {
    const onMonthChange = vi.fn();
    renderWithProviders(
      <SchedulingMonthCalendar
        month="2026-12"
        activities={ACTIVITIES}
        onMonthChange={onMonthChange}
        today={new Date(2026, 11, 10)}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /mês anterior/i }),
    );
    expect(onMonthChange).toHaveBeenCalledWith('2026-11');

    onMonthChange.mockClear();
    fireEvent.click(
      screen.getByRole('button', { name: /mês seguinte/i }),
    );
    expect(onMonthChange).toHaveBeenCalledWith('2027-01');

    onMonthChange.mockClear();
    fireEvent.click(screen.getByRole('button', { name: /^hoje$/i }));
    expect(onMonthChange).toHaveBeenCalledWith('2026-12');
    expect(
      screen.getByRole('button', {
        name: /10 de dezembro de 2026/i,
      }).getAttribute('aria-pressed'),
    ).toBe('true');
  });

  it('seleciona o dia sem abrir o detalhe e deixa a lista em foco', async () => {
    renderWithProviders(
      <SchedulingMonthCalendar month="2026-12" activities={ACTIVITIES} />,
    );

    const chip = screen
      .getAllByLabelText(/Falta 1 pessoa/i)
      .find((element) => element.textContent?.includes('Ensaio Fictício'));
    expect(chip).toBeTruthy();
    expect(chip?.tagName).not.toBe('A');

    fireEvent.click(
      screen.getByRole('button', {
        name: /13 de dezembro de 2026.*2 atividades/i,
      }),
    );

    expect(screen.getAllByText('Falta 1 pessoa').length)
      .toBeGreaterThanOrEqual(1);
    const detailLinks = screen.getAllByRole('link', {
      name: /ver atividade/i,
    });
    expect(
      detailLinks.some(
        (link) => link.getAttribute('href') === '/escalas/atividade/104',
      ),
    ).toBe(true);

    const region = screen.getByRole('region', {
      name: /atividades do dia/i,
    });
    await vi.waitFor(() => {
      expect(document.activeElement).toBe(region);
    });
  });

  it('mostra um estado vazio calmo quando o mês não tem atividades', () => {
    renderWithProviders(
      <SchedulingMonthCalendar month="2027-02" activities={[]} />,
    );

    expect(
      screen.getByText('Nenhuma atividade neste mês'),
    ).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /mês anterior/i }),
    ).toBeTruthy();
  });

  it('não cria rolagem horizontal e mantém os alvos acessíveis', () => {
    const { container } = renderWithProviders(
      <SchedulingMonthCalendar month="2026-12" activities={ACTIVITIES} />,
    );

    const grid = screen.getByTestId('month-calendar-grid');
    expect(grid.style.gridTemplateColumns).toBe(
      'repeat(7, minmax(0px, 1fr))',
    );
    expect(grid.style.overflowX || 'hidden').toBe('hidden');
    expect(getFocusableElements(container).length).toBeGreaterThan(10);
  });
});
