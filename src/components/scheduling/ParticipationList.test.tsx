import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import ParticipationList, {
  type ParticipationListPosition,
} from './ParticipationList';

function position(
  overrides: Partial<ParticipationListPosition> = {},
): ParticipationListPosition {
  return {
    id: 1,
    function: 'Vocal',
    team: '',
    required: 1,
    filled: 0,
    state: 'OPEN',
    state_label: 'vaga aberta',
    presentation_order: null,
    people: [],
    ...overrides,
  };
}

describe('ParticipationList', () => {
  it('mostra vazio padrão e vazio personalizado', () => {
    const { rerender } = renderWithProviders(
      <ParticipationList positions={[]} />,
    );
    expect(screen.getByText('Nenhuma função definida.')).toBeTruthy();

    rerender(<ParticipationList positions={[]} emptyLabel="Sem nada" />);
    expect(screen.getByText('Sem nada')).toBeTruthy();
  });

  it('agrupa por grupo, define a ordem e mostra vagas abertas com ação', () => {
    const onConfirmPerson = vi.fn();
    renderWithProviders(
      <ParticipationList
        departmentName="Louvor"
        departmentColor="#7048e8"
        positions={[
          position({
            id: 1,
            function: 'Vocal',
            team: 'Águia',
            presentation_order: null,
            required: 1,
            filled: 1,
            people: [{
              participation: 10,
              name: 'Pessoa Confirmada',
              status: 'CONFIRMED',
              status_label: 'Confirmada',
              display_state: 'CONFIRMED',
            }],
          }),
          position({
            id: 2,
            function: 'Ministração',
            team: 'Águia',
            presentation_order: 2,
            required: 2,
            filled: 1,
            people: [
              {
                participation: 11,
                name: 'Pessoa Pendente',
                status: 'PENDING',
                status_label: 'Aguardando confirmação',
                display_state: '',
                can_update_status: true,
              },
              {
                participation: 12,
                name: 'Pessoa Ocupada',
                status: 'PENDING',
                status_label: 'Aguardando confirmação',
                display_state: 'PENDING',
                can_update_status: true,
              },
            ],
          }),
          position({
            id: 3,
            function: 'Backing',
            team: 'Frutos',
            presentation_order: 1,
            filled: 1,
            people: [{
              name: 'Pessoa Escalada',
              status: 'PENDING',
              status_label: 'Escalada',
              display_state: 'ASSIGNED',
            }],
          }),
          position({
            id: 4,
            function: 'Apoio geral',
            team: '',
            required: 2,
            filled: 0,
            people: [],
          }),
        ]}
        onConfirmPerson={onConfirmPerson}
        confirmBusyParticipation={12}
        openSlotAction={
          <button type="button">Escalar pessoa</button>
        }
      />,
    );

    const groups = Array.from(
      document.querySelectorAll<HTMLElement>('.sched-slot-group'),
    );
    expect(groups[0].textContent).toContain('Águia');
    expect(groups[0].textContent).toContain('2º');
    expect(groups[1].textContent).toContain('Frutos');
    expect(groups[1].textContent).toContain('1º');
    expect(screen.getByText('Pessoa Confirmada')).toBeTruthy();
    expect(screen.getByText('Pessoa Pendente')).toBeTruthy();
    expect(screen.getByText('Pessoa Ocupada')).toBeTruthy();
    expect(screen.getByText('Pessoa Escalada')).toBeTruthy();
    expect(screen.getByText('Confirmada')).toBeTruthy();
    expect(screen.getByText('Escalado')).toBeTruthy();

    const confirm = screen.getByRole('button', {
      name: 'Confirmar presença de Pessoa Pendente',
    });
    fireEvent.click(confirm);
    expect(onConfirmPerson).toHaveBeenCalledWith(11, 'Pessoa Pendente');

    expect(screen.getAllByText('Vaga aberta')).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: 'Escalar pessoa' }))
      .toHaveLength(3);

    const semGrupo = screen.getByText('Apoio geral').closest('.sched-slot');
    expect(semGrupo).toBeTruthy();
  });

  it('oculta confirmação sem permissão/ação e trata unidades de grupo e departamento', () => {
    const onConfirmPerson = vi.fn();
    const onConfirmGroupAssignment = vi.fn();
    const onConfirmDepartmentAssignment = vi.fn();
    renderWithProviders(
      <ParticipationList
        positions={[
          position({
            id: 1,
            function: 'Vocal',
            team: 'Águia',
            required: 1,
            filled: 1,
            people: [
              {
                participation: 20,
                name: 'Pessoa Sem Permissão',
                status: 'PENDING',
                status_label: 'Aguardando confirmação',
                can_update_status: false,
              },
              {
                participation: null,
                name: 'Pessoa Sem Vínculo',
                status: 'PENDING',
                status_label: 'Aguardando confirmação',
                can_update_status: true,
              },
            ],
          }),
        ]}
        onConfirmPerson={onConfirmPerson}
        groupAssignments={[
          {
            id: 30,
            team_name: 'Águia',
            status: 'PENDING',
            state: 'PENDING',
            state_label: 'aguardando confirmação',
            can_update_status: true,
          },
          {
            id: 31,
            team_name: 'Grupo Pendente',
            status: 'PENDING',
            state: 'PENDING',
            state_label: 'aguardando confirmação',
            presentation_order: 3,
            can_update_status: true,
          },
          {
            id: 32,
            team_name: 'Grupo Confirmado',
            status: 'CONFIRMED',
            state: 'CONFIRMED',
            state_label: 'confirmado',
          },
          {
            id: 33,
            team_name: 'Grupo Ausente',
            status: 'ABSENCE_NOTICED',
            state: 'OPEN',
            state_label: 'ausência avisada',
          },
          {
            id: 34,
            team_name: 'Grupo Ocupado',
            status: 'PENDING',
            state: 'PENDING',
            state_label: 'aguardando confirmação',
            can_update_status: true,
          },
        ]}
        onConfirmGroupAssignment={onConfirmGroupAssignment}
        confirmBusyGroupAssignment={34}
        departmentAssignments={[
          {
            id: 40,
            department_name: 'Mídia',
            status: 'PENDING',
            state: 'PENDING',
            state_label: 'aguardando confirmação',
            can_update_status: true,
          },
          {
            id: 41,
            department_name: 'Som',
            status: 'CONFIRMED',
            state: 'CONFIRMED',
            state_label: 'confirmado',
          },
          {
            id: 42,
            department_name: 'Recepção',
            status: 'ABSENCE_NOTICED',
            state: 'OPEN',
            state_label: 'ausência avisada',
          },
          {
            id: 43,
            department_name: 'Louvor',
            status: 'PENDING',
            state: 'PENDING',
            state_label: 'aguardando confirmação',
            can_update_status: true,
          },
        ]}
        onConfirmDepartmentAssignment={onConfirmDepartmentAssignment}
        confirmBusyDepartmentAssignment={43}
      />,
    );

    expect(
      screen.queryByRole('button', {
        name: 'Confirmar presença de Pessoa Sem Permissão',
      }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', {
        name: 'Confirmar presença de Pessoa Sem Vínculo',
      }),
    ).toBeNull();
    expect(onConfirmPerson).not.toHaveBeenCalled();

    expect(screen.getByRole('button', {
      name: 'Confirmar presença de Grupo Pendente',
    })).toBeTruthy();
    // O grupo-unidade com o mesmo nome de um grupo com vagas nomeadas
    // continua suprimido.
    expect(
      screen.queryByRole('button', {
        name: 'Confirmar presença de Águia',
      }),
    ).toBeNull();
    expect(screen.getByText('Grupo Confirmado')).toBeTruthy();
    expect(screen.getByText('Grupo Ausente')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', {
      name: 'Confirmar presença de Grupo Pendente',
    }));
    expect(onConfirmGroupAssignment).toHaveBeenCalledWith(31, 'Grupo Pendente');

    const mediaUnit = screen.getByRole('button', {
      name: 'Confirmar presença de Mídia',
    }).closest('.sched-dept-unit') as HTMLElement;
    expect(within(mediaUnit).getByText('Aguardando confirmação'))
      .toBeTruthy();
    fireEvent.click(screen.getByRole('button', {
      name: 'Confirmar presença de Mídia',
    }));
    expect(onConfirmDepartmentAssignment).toHaveBeenCalledWith(40, 'Mídia');
    expect(screen.getAllByText('Confirmada').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Ausência avisada').length)
      .toBeGreaterThanOrEqual(1);
  });
});
