import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { SchedulingActivity } from '../../types/scheduling';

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
    }) => ReactModule.createElement('a', { href, ...props }, children),
  };
});

import DepartmentActivityCard from './DepartmentActivityCard';

function activity(
  overrides: Partial<SchedulingActivity> = {},
): SchedulingActivity {
  return {
    id: 101,
    date: '2026-12-20',
    start_time: '09:00',
    end_time: null,
    title: 'Culto Fictício',
    category: 'CULTO',
    requires_scale: true,
    status: 'OPEN_SLOTS',
    status_label: 'Falta 1 pessoa',
    has_occurred: false,
    coverage: { required: 1, filled: 0, confirmed: 0, pending_confirmation: 0 },
    departments: [{
      id: 1,
      name: 'Mídia Fictícia',
      color: '#228be6',
      required: 1,
      filled: 0,
      confirmed: 0,
      pending_confirmation: 0,
      status: 'OPEN_SLOTS',
      status_label: 'Falta 1 pessoa',
      attention_details: [],
      positions: [{
        id: 1,
        function: 'Fotografia',
        team: 'Câmera',
        required: 1,
        filled: 0,
        state: 'OPEN',
        state_label: 'vaga aberta',
        people: [],
      }],
    }],
    service_roles: [],
    attention: [],
    updated_at: '2026-12-20T10:00:00Z',
    ...overrides,
  } as SchedulingActivity;
}

describe('DepartmentActivityCard', () => {
  it('mostra pendência no escopo e ações de repetir/editar com origem', () => {
    const onRepeatLast = vi.fn();
    renderWithProviders(
      <DepartmentActivityCard
        activity={activity()}
        departmentId={1}
        canManage
        editLabel="Editar escala do grupo"
        onRepeatLast={onRepeatLast}
      />,
    );

    expect(screen.getByText('Fotografia · Câmera')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ver escala' })
      .getAttribute('href')).toBe('/escalas/atividade/101?from=department:1');
    expect(screen.getByRole('link', { name: 'Editar escala do grupo' })
      .getAttribute('href')).toBe(
        '/escalas/atividade/101?edit=1&from=department:1',
      );
    const repeat = screen.getByRole('button', {
      name: 'Repetir a última escala',
    });
    fireEvent.click(repeat);
    expect(onRepeatLast).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Escalar pessoa' })
      .getAttribute('href')).toBe(
        '/escalas/atividade/101?edit=1&from=department:1',
      );
  });

  it('mostra atividade global diferente do departamento e função sem responsável', () => {
    renderWithProviders(
      <DepartmentActivityCard
        activity={activity({
          status: 'OPEN_SLOTS',
          coverage: { required: 2, filled: 1, confirmed: 1, pending_confirmation: 0 },
          departments: [{
            id: 1,
            name: 'Mídia Fictícia',
            required: 1,
            filled: 1,
            confirmed: 1,
            pending_confirmation: 0,
            status: 'READY',
            status_label: 'Escala completa',
            attention_details: [],
            positions: [{
              id: 1,
              function: 'Fotografia',
              team: '',
              required: 1,
              filled: 1,
              state: 'CONFIRMED',
              state_label: 'confirmada',
              people: [{
                participation: 1,
                name: 'Pessoa Fictícia',
                status: 'CONFIRMED',
                status_label: 'Confirmada',
                display_state: 'CONFIRMED',
                display_state_label: 'confirmada',
              }],
            }],
          }],
          service_roles: [{
            id: 1,
            name: 'Preletor',
            person: '',
            has_responsible: false,
            target_type: 'MANUAL',
            department_name: '',
            assigned_member_name: '',
            in_worship_order: true,
          }],
        })}
        departmentId={1}
        canManage
      />,
    );

    expect(screen.getByTestId('department-activity-activity-status').textContent)
      .toContain('Função de culto sem responsável');
    expect(screen.getByText('Escala completa')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Editar escala' }))
      .toBeTruthy();
  });

  it('mostra pendência de confirmação por pessoa e esconde edição em atividade realizada', () => {
    renderWithProviders(
      <DepartmentActivityCard
        activity={activity({
          status: 'PENDING_CONFIRMATION',
          coverage: { required: 1, filled: 1, confirmed: 0, pending_confirmation: 1 },
          has_occurred: true,
          departments: [{
            id: 1,
            name: 'Mídia Fictícia',
            required: 1,
            filled: 1,
            confirmed: 0,
            pending_confirmation: 1,
            status: 'PENDING_CONFIRMATION',
            status_label: 'Falta 1 confirmação',
            attention_details: [],
            positions: [{
              id: 1,
              function: 'Fotografia',
              team: '',
              required: 1,
              filled: 1,
              state: 'PENDING',
              state_label: 'aguardando confirmação',
              people: [{
                participation: 1,
                name: 'Pessoa Pendente',
                status: 'PENDING',
                status_label: 'Aguardando confirmação',
                display_state: 'PENDING',
                display_state_label: 'aguardando confirmação',
              }],
            }],
          }],
        })}
        canManage
        onRepeatLast={vi.fn()}
      />,
    );

    expect(screen.getByTestId('department-activity-pending-detail').textContent)
      .toContain('Fotografia');
    expect(screen.getByTestId('department-activity-pending-detail').textContent)
      .not.toContain('·');
    expect(screen.queryByRole('link', { name: 'Editar escala' })).toBeNull();
    expect(screen.queryByRole('button', {
      name: 'Repetir a última escala',
    })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ver escala' })
      .getAttribute('href')).toBe('/escalas/atividade/101');
  });

  it('trata atividade sem escala e atividade que exige escala sem vagas', () => {
    const noScale = renderWithProviders(
      <DepartmentActivityCard
        activity={activity({
          requires_scale: false,
          status: 'NO_SCALE',
          status_label: 'Não precisa de escala',
          coverage: { required: 0, filled: 0, confirmed: 0, pending_confirmation: 0 },
          departments: [],
        })}
        canManage
      />,
    );
    expect(screen.getAllByText('Não precisa de escala').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('link', { name: 'Ver atividade' }))
      .toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Editar escala' })).toBeNull();
    noScale.unmount();

    renderWithProviders(
      <DepartmentActivityCard
        activity={activity({
          departments: [],
          coverage: { required: 0, filled: 0, confirmed: 0, pending_confirmation: 0 },
          status: 'READY',
          status_label: 'Escala completa',
        })}
        canManage={false}
      />,
    );
    expect(screen.getByText('Nenhuma função definida.')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Editar escala' })).toBeNull();
    expect(screen.queryByRole('button', {
      name: 'Repetir a última escala',
    })).toBeNull();
  });
});
