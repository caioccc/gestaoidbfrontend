import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { CFODisciplina, CFOTurmaDisciplina } from '../../types';

const emptyPage = { count: 0, next: null, previous: null, results: [] };
const polosList = vi.hoisted(() => vi.fn());
const cursosList = vi.hoisted(() => vi.fn());
const turmasList = vi.hoisted(() => vi.fn());
const disciplinasList = vi.hoisted(() => vi.fn());
const ofertasList = vi.hoisted(() => vi.fn());
const all = vi.hoisted(() => vi.fn());
const feedback = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  fromError: vi.fn(),
}));

vi.mock('../../api/cfo', () => ({
  cfoApi: {
    polos: { list: polosList, all },
    cursos: { list: cursosList, all, seedDefaults: vi.fn() },
    turmas: { list: turmasList, all, create: vi.fn(), update: vi.fn(), remove: vi.fn() },
    disciplinas: {
      list: disciplinasList,
      all,
      create: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
    },
    ofertas: {
      list: ofertasList,
      all,
      create: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
    },
    equipe: { all },
  },
}));
vi.mock('../../hooks/useFeedback', () => ({ useFeedback: () => feedback }));
vi.mock('../../utils/cep', () => ({ lookupCep: vi.fn() }));

import CFOAcademicPage from '../../pages/cfo/academico';

const disciplina = {
  id: 2,
  church: 1,
  curso: 1,
  curso_name: 'Curso Básico',
  name: 'Introdução à Bíblia',
  description: '',
  workload_hours: 60,
  is_active: true,
  offering_count: 1,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
} as CFODisciplina;

const offering = {
  id: 4,
  church: 1,
  turma: 3,
  turma_name: 'Turma 2026',
  polo_name: 'Polo Central',
  curso_name: 'Curso Básico',
  disciplina: 2,
  disciplina_name: 'Hermenêutica',
  professor: 5,
  professor_name: 'Professora Ana',
  calculation_method: 'MEDIA_SIMPLES',
  passing_grade: '6.00',
  is_active: true,
  assessment_count: 2,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
} as CFOTurmaDisciplina;

describe('CFOAcademicPage assessment tabs', () => {
  beforeEach(() => {
    [polosList, cursosList, turmasList, disciplinasList, ofertasList, all].forEach((fn) =>
      fn.mockReset(),
    );
    polosList.mockResolvedValue(emptyPage);
    cursosList.mockResolvedValue(emptyPage);
    turmasList.mockResolvedValue(emptyPage);
    disciplinasList.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [disciplina],
    });
    ofertasList.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [offering],
    });
    all.mockResolvedValue([]);
  });

  it('abre as abas de disciplinas e ofertas', async () => {
    renderWithProviders(<CFOAcademicPage />);

    fireEvent.click(screen.getByRole('tab', { name: 'Disciplinas' }));
    expect(await screen.findByText('Introdução à Bíblia')).toBeTruthy();
    expect(disciplinasList).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('tab', { name: 'Ofertas' }));
    expect(await screen.findByText('Hermenêutica')).toBeTruthy();
    expect(ofertasList).toHaveBeenCalled();
  });
});
