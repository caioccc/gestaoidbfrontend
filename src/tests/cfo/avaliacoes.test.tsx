import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { CFOAvaliacao, CFOTurmaDisciplina } from '../../types';

const list = vi.hoisted(() => vi.fn());
const grades = vi.hoisted(() => vi.fn());
const saveGrades = vi.hoisted(() => vi.fn());
const publish = vi.hoisted(() => vi.fn());
const unpublish = vi.hoisted(() => vi.fn());
const create = vi.hoisted(() => vi.fn());
const update = vi.hoisted(() => vi.fn());
const remove = vi.hoisted(() => vi.fn());
const offerings = vi.hoisted(() => vi.fn());
const feedback = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  fromError: vi.fn(),
}));

vi.mock('../../api/cfo', () => ({
  cfoApi: {
    avaliacoes: { list, grades, saveGrades, publish, unpublish, create, update, remove },
    ofertas: { all: offerings },
  },
}));
vi.mock('../../hooks/useFeedback', () => ({ useFeedback: () => feedback }));

import CFOAssessmentPage from '../../pages/cfo/avaliacoes';

const offering = {
  id: 4,
  disciplina_name: 'Hermenêutica',
  turma_name: 'Turma 2026',
  professor_name: 'Professora Ana',
} as CFOTurmaDisciplina;

const assessment = {
  id: 11,
  church: 1,
  turma_disciplina: 4,
  title: 'Prova 1',
  type: 'PROVA',
  date: '2026-03-10',
  weight: '2.00',
  is_published: true,
  published_at: '2026-03-11T10:00:00Z',
  grade_count: 1,
  disciplina_name: 'Hermenêutica',
  turma_name: 'Turma 2026',
  created_at: '2026-03-01T10:00:00Z',
  updated_at: '2026-03-01T10:00:00Z',
} as CFOAvaliacao;

describe('CFOAssessmentPage', () => {
  beforeEach(() => {
    Object.values({ list, grades, saveGrades, publish, unpublish, create, update, remove, offerings }).forEach(
      (fn) => fn.mockReset(),
    );
    feedback.success.mockReset();
    feedback.error.mockReset();
    feedback.fromError.mockReset();
    list.mockResolvedValue({ count: 1, next: null, previous: null, results: [assessment] });
    offerings.mockResolvedValue([offering]);
    grades.mockResolvedValue({
      assessment,
      records: [
        {
          enrollment: 10,
          enrollment_name: 'Aluno Teste',
          value: '8.00',
          has_grade: true,
          updated_at: '2026-03-12T10:00:00Z',
        },
      ],
    });
    saveGrades.mockResolvedValue({ saved: 1, records: [] });
  });

  it('lista avaliações com oferta e situação de publicação', async () => {
    renderWithProviders(<CFOAssessmentPage />);

    expect(await screen.findByText('Prova 1')).toBeTruthy();
    expect(screen.getByText(/Hermenêutica · Turma 2026/)).toBeTruthy();
    expect(screen.getAllByText('Publicada').length).toBeGreaterThan(0);
    expect(list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, page_size: 10 }),
    );
  });

  it('carrega e salva as notas da avaliação', async () => {
    renderWithProviders(<CFOAssessmentPage />);

    await screen.findByText('Prova 1');
    fireEvent.click(screen.getByRole('button', { name: 'Ações' }));
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Notas' }));

    expect(await screen.findByText('Aluno Teste')).toBeTruthy();
    const input = await screen.findByPlaceholderText('Nota');
    fireEvent.change(input, { target: { value: '9' } });
    fireEvent.click(screen.getByText('Salvar notas'));

    await waitFor(() => {
      expect(saveGrades).toHaveBeenCalledWith(11, [
        { enrollment: 10, value: '9' },
      ]);
    });
    expect(feedback.success).toHaveBeenCalledWith('Notas salvas.');
  });
});
