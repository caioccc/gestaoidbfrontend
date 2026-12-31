import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { schedulingExportPreviewFixture as fixture } from '../../test/schedulingFixtures';
import type {
  SchedulingExportActivity,
  SchedulingExportPosition,
  SchedulingExportPreview,
} from '../../types/scheduling';
import ExportPaper from './ExportPaper';

function preview(
  activities: SchedulingExportActivity[],
  overrides: Partial<SchedulingExportPreview> = {},
): SchedulingExportPreview {
  return { ...fixture, activities, ...overrides };
}

function position(
  overrides: Partial<SchedulingExportPosition> = {},
): SchedulingExportPosition {
  return {
    function: 'Vocal',
    team: '',
    state: 'CONFIRMED',
    state_label: 'confirmada',
    line: 'Vocal — confirmada',
    people: [],
    open_count: 0,
    ...overrides,
  };
}

const baseActivity = fixture.activities[0];

describe('ExportPaper', () => {
  it('mostra vazio, escopo de departamento sem nome, monograma e verso mínimo', () => {
    renderWithProviders(
      <ExportPaper
        compact
        preview={preview([], {
          scope: { type: 'department', department: 5, department_name: null },
          logo_url: null,
          verse: 'Verso mínimo.',
          verse_reference: '',
          verse_translation: '',
          footer_message: '',
          contact_text: '',
        })}
      />,
    );

    expect(screen.getByText('Departamento')).toBeTruthy();
    expect(screen.getByText('IF')).toBeTruthy();
    expect(screen.getByText(/Verso mínimo\./)).toBeTruthy();
    expect(screen.queryByText(/Tradução Fictícia/)).toBeNull();
    expect(screen.getByText('Nenhuma atividade neste mês')).toBeTruthy();
  });

  it('limita atividades e informa quantas ficaram de fora (singular e plural)', () => {
    const clone = (id: number) => ({ ...baseActivity, id });
    const first = renderWithProviders(
      <ExportPaper
        preview={preview([clone(1), clone(2), clone(3)])}
        maxActivities={2}
      />,
    );
    expect(screen.getByText('+1 atividade')).toBeTruthy();
    first.unmount();

    renderWithProviders(
      <ExportPaper
        preview={preview([clone(1), clone(2), clone(3)])}
        maxActivities={1}
      />,
    );
    expect(screen.getByText('+2 atividades')).toBeTruthy();
  });

  it('cobre momentos, unidades, fallback e alertas de ciência ativa', () => {
    const custom = {
      ...baseActivity,
      id: 900,
      title: 'Culto Complexo Fictício',
      time_label: '',
      pending_acknowledgment: {
        id: 7,
        active: true,
        acknowledged_by_name: '',
        acknowledged_at: '2026-12-21T15:30:00Z',
        reason_category: 'NO_SUBSTITUTE',
        invalidated_at: null,
        invalidated_reason: '',
      },
      service_roles: [],
      worship: {
        leadership_roles: [],
        other_out_of_order_roles: [{
          id: 77,
          name: 'Função Fora',
          person: 'Pessoa Fora',
          target_type: 'MANUAL' as const,
          department_name: '',
          assigned_member_name: '',
          in_worship_order: false,
          people: [],
        }],
        moments: [
          {
            kind: 'TEAM' as const,
            key: 'TEAM:',
            order: null,
            name: 'Grupo Sem Ordem',
            department: { id: 1, name: 'Dept', color: '' },
            positions: [
              position({
                id: undefined,
                function: 'Sem vaga',
                people: [{
                  name: 'Pessoa Fallback',
                  status: 'DECLINED',
                  status_label: 'Recusou',
                  display_state: '' as never,
                  display_state_label: '',
                }],
                state: 'CONFIRMED',
                open_count: undefined,
              }),
              position({
                id: 2,
                function: 'Parcial',
                team: 'Equipe X',
                state: 'OPEN',
                people: [],
                open_count: undefined,
              }),
            ],
            group_assignments: [
              {
                id: undefined,
                team: '',
                team_id: null,
                team_name: 'Unidade Sem Status',
                status: undefined as never,
                state: 'CONFIRMED',
                state_label: 'confirmado',
                line: '',
              },
              {
                id: 3,
                team: '',
                team_id: null,
                team_name: 'Unidade Ausente',
                status: 'ABSENCE_NOTICED',
                state: 'OPEN',
                state_label: 'ausência avisada',
                line: '',
              },
              {
                id: 4,
                team: '',
                team_id: null,
                team_name: 'Unidade Escalada',
                status: 'CONFIRMED',
                state: 'ASSIGNED',
                state_label: 'escalado',
                line: '',
              },
              {
                id: 5,
                team: '',
                team_id: null,
                team_name: 'Unidade Pendente',
                status: 'CONFIRMED',
                state: 'PENDING',
                state_label: 'aguardando',
                line: '',
              },
              {
                id: 6,
                team: '',
                team_id: null,
                team_name: 'Unidade Aberta',
                status: 'CONFIRMED',
                state: 'OPEN',
                state_label: 'vaga aberta',
                line: '',
              },
            ],
          },
          {
            kind: 'SERVICE_ROLE' as const,
            key: 'SERVICE_ROLE:1',
            order: 2,
            role: {
              id: 1,
              name: 'Ofertório',
              person: 'Pessoa Ofertório',
              target_type: 'MANUAL' as const,
              department_name: '',
              assigned_member_name: '',
              presentation_order: 1,
              people: [],
            },
          },
          {
            kind: 'SERVICE_ROLE' as const,
            key: 'SERVICE_ROLE:2',
            order: 3,
            role: {
              id: 2,
              name: 'Preletor',
              person: 'Pessoa Preletor',
              target_type: 'MANUAL' as const,
              department_name: '',
              assigned_member_name: '',
              presentation_order: 3,
              people: [],
            },
          },
        ],
        fallback_departments: [{
          department: { id: 2, name: 'Dept Apoio', color: '' },
          positions: [
            position({
              id: 10,
              function: 'Sem grupo',
              team: '',
              presentation_order: null,
            }),
            position({
              id: 11,
              function: 'Com grupo',
              team: 'Equipe Y',
              presentation_order: 2,
            }),
            position({
              id: 12,
              function: 'Grupo depois',
              team: 'Equipe Z',
              presentation_order: null,
            }),
            position({
              id: 13,
              function: 'Grupo com ordem',
              team: 'Equipe Z',
              presentation_order: 4,
            }),
          ],
          group_assignments: [{
            id: undefined,
            team: '',
            team_id: null,
            team_name: 'Grupo Unidade',
            status: 'PENDING',
            state: 'ASSIGNED',
            state_label: 'escalado',
            line: '',
          }],
          department_assignments: [
            {
              id: undefined,
              department: 2,
              department_name: 'Dept Apoio',
              status: 'CONFIRMED',
              state: 'CONFIRMED',
              state_label: 'confirmado',
              line: '',
            },
            {
              id: undefined,
              department: 2,
              department_name: 'Dept Apoio',
              status: 'ABSENCE_NOTICED',
              state: 'OPEN',
              state_label: 'ausência avisada',
              line: '',
            },
            {
              id: undefined,
              department: 2,
              department_name: 'Dept Apoio',
              status: 'PENDING',
              state: 'PENDING',
              state_label: 'aguardando',
              line: '',
            },
          ],
        }],
      },
    } as unknown as SchedulingExportActivity;

    const noScale = {
      ...baseActivity,
      id: 901,
      title: 'Sem Escala Fictícia',
      requires_scale: false,
      pending_acknowledgment: null,
      service_roles: [],
      worship: {
        leadership_roles: [],
        other_out_of_order_roles: [],
        moments: [],
        fallback_departments: [],
      },
    } as SchedulingExportActivity;

    renderWithProviders(
      <ExportPaper preview={preview([custom, noScale])} compact />,
    );

    expect(screen.getAllByText(/Ciência registrada/).length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Culto Complexo Fictício')).toBeTruthy();
    expect(screen.getByText('Sem Escala Fictícia')).toBeTruthy();
    expect(screen.getAllByText('Não precisa de escala').length)
      .toBeGreaterThanOrEqual(1);
    const moments = screen.getAllByTestId('export-moment');
    expect(moments.map((node) => node.getAttribute('data-kind')))
      .toEqual(['TEAM', 'SERVICE_ROLE', 'SERVICE_ROLE']);
    expect(screen.getByTestId('export-fallback').textContent)
      .toContain('Função Fora');
    const fallback = screen.getByTestId('export-fallback-department');
    expect(fallback.textContent).toContain('Dept Apoio');
    expect(fallback.textContent).toContain('Equipe Y');
    expect(fallback.textContent).toContain('Grupo Unidade');
    expect(screen.getAllByText('Vaga aberta').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Pessoa Fallback').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Confirmada').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Ausência avisada').length)
      .toBeGreaterThanOrEqual(1);

    const roleMoment = moments[1];
    expect(within(roleMoment).getByText('Ofertório')).toBeTruthy();
  });

  it('volta ao monograma se a imagem falhar e aceita preview sem logo', () => {
    const { rerender } = renderWithProviders(
      <ExportPaper
        preview={preview([baseActivity], {
          logo_url: 'https://exemplo.invalid/logo.png',
        })}
      />,
    );
    const image = screen.getByAltText('Logo da igreja');
    fireEvent.error(image);
    expect(screen.queryByAltText('Logo da igreja')).toBeNull();
    expect(screen.getByText('IF')).toBeTruthy();
    void rerender;
  });
});
