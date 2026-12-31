import React from 'react';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { SchedulingDepartment } from '../../types/scheduling';
import DepartmentStructurePreview from './DepartmentStructurePreview';

function department(
  overrides: Record<string, unknown> = {},
): SchedulingDepartment {
  return {
    id: 1,
    name: 'Mídia Fictícia',
    color: '#228be6',
    active: true,
    planning_period: 'MONTH',
    confirmation_required: true,
    teams: [],
    functions: [],
    collaborators: [],
    leaders: [],
    ...overrides,
  } as unknown as SchedulingDepartment;
}

describe('DepartmentStructurePreview', () => {
  it('mostra vazio quando não há liderança, grupos nem funções', () => {
    renderWithProviders(
      <DepartmentStructurePreview department={department()} />,
    );
    expect(screen.getByText(
      'Este departamento ainda não tem grupos ou funções cadastradas.',
    )).toBeTruthy();
    expect(screen.queryByText('Liderança')).toBeNull();
  });

  it('mostra somente liderança e o rótulo de um grupo', () => {
    renderWithProviders(
      <DepartmentStructurePreview
        department={department({
          leaders: [{ id: 1, name: 'Liderança Fictícia' }],
          teams: [
            {
              id: 2,
              department: 1,
              name: 'Câmera',
              is_active: true,
              sort_order: 0,
              leaders: [],
            },
            {
              id: 3,
              department: 1,
              name: 'Equipe Inativa',
              is_active: false,
              sort_order: 1,
            },
          ],
        })}
      />,
    );

    expect(screen.getByText('Liderança')).toBeTruthy();
    expect(screen.getByText('Liderança Fictícia')).toBeTruthy();
    expect(screen.getByText('Estrutura · 1 grupo')).toBeTruthy();
    expect(screen.getByText('Câmera')).toBeTruthy();
    expect(screen.queryByText('Equipe Inativa')).toBeNull();
    expect(screen.getByText('Nenhuma função neste grupo ainda.'))
      .toBeTruthy();
  });

  it('organiza funções, pessoas por função, sobras do grupo e funções soltas', () => {
    renderWithProviders(
      <DepartmentStructurePreview
        department={department({
          teams: [
            {
              id: 2,
              department: 1,
              name: 'Câmera',
              is_active: true,
              sort_order: 0,
              leaders: [
                { id: 8, name: 'Liderança de Grupo' },
                { id: 9, name: 'Vice-liderança' },
              ],
            },
            {
              id: 4,
              department: 1,
              name: 'Sem Nada',
              is_active: true,
              sort_order: 1,
            },
            {
              id: 5,
              department: 1,
              name: 'Só Pessoas',
              is_active: true,
              sort_order: 2,
            },
          ],
          functions: [
            {
              id: 10,
              department: 1,
              team: 2,
              name: 'Transmissão',
              is_active: true,
              sort_order: 2,
            },
            {
              id: 11,
              department: 1,
              team: 2,
              name: 'Fotografia',
              is_active: true,
              sort_order: 1,
            },
            {
              id: 12,
              department: 1,
              team: 2,
              name: 'Arquivada',
              is_active: false,
              sort_order: 0,
            },
            {
              id: 13,
              department: 1,
              team: null,
              name: 'Função Solta',
              is_active: true,
              sort_order: 0,
            },
            {
              id: 14,
              department: 1,
              team: 99,
              name: 'Função de Grupo Removido',
              is_active: true,
              sort_order: 1,
            },
          ],
          collaborators: [
            {
              id: 101,
              name: 'Pessoa Foto',
              manual_name: '',
              is_active: true,
              team: 2,
              photo_url: '/media/foto.png',
              functions: [{ function: 11, is_active: true }],
            },
            {
              id: 102,
              manual_name: 'Pessoa Inativa',
              name: '',
              is_active: false,
              team: 2,
              functions: [],
            },
            {
              id: 103,
              manual_name: 'Manual Geral',
              name: '',
              is_active: true,
              team: 2,
              functions: [],
            },
            {
              id: 104,
              name: 'Link Inativo',
              is_active: true,
              team: 2,
              functions: [{ function: 11, is_active: false }],
            },
            {
              id: 105,
              name: 'Só Pessoas Nome',
              is_active: true,
              team: 5,
              functions: [],
            },
          ],
        })}
      />,
    );

    expect(screen.getByText('Estrutura · 3 grupos')).toBeTruthy();
    expect(screen.getByText('Liderança de Grupo')).toBeTruthy();
    expect(screen.getByText('Vice-liderança')).toBeTruthy();
    expect(screen.getByText('Transmissão')).toBeTruthy();
    expect(screen.getByText('Fotografia')).toBeTruthy();
    expect(screen.queryByText('Arquivada')).toBeNull();
    expect(screen.getAllByText('Pessoa Foto').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Pessoa Inativa')).toBeNull();
    expect(screen.getByText('Manual Geral')).toBeTruthy();
    expect(screen.getByText('Link Inativo')).toBeTruthy();
    expect(screen.getByText('Sem função definida')).toBeTruthy();
    expect(screen.getByText('Só Pessoas Nome')).toBeTruthy();
    expect(screen.getByText('Funções do departamento')).toBeTruthy();
    expect(screen.getByText('Função Solta')).toBeTruthy();
    expect(screen.getByText('Função de Grupo Removido')).toBeTruthy();
    expect(screen.getAllByText('Nenhuma pessoa nesta função ainda.').length)
      .toBeGreaterThanOrEqual(1);
  });

  it('mostra funções soltas sem grupos e o vazio de função sem pessoas', () => {
    renderWithProviders(
      <DepartmentStructurePreview
        department={department({
          functions: [
            {
              id: 20,
              department: 1,
              team: null,
              name: 'Som',
              is_active: true,
            },
          ],
        })}
      />,
    );
    expect(screen.getByText('Estrutura')).toBeTruthy();
    expect(screen.getByText('Funções do departamento')).toBeTruthy();
    expect(screen.getByText('Som')).toBeTruthy();
    expect(screen.getByText('Nenhuma pessoa nesta função ainda.'))
      .toBeTruthy();
    expect(screen.queryByText(/·.*grupo/)).toBeNull();
  });
});
