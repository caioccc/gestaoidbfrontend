import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { CFOEnrollment, CFOStudentBulletin } from '../../types';

const mine = vi.hoisted(() => vi.fn());
const boletim = vi.hoisted(() => vi.fn());
const materials = vi.hoisted(() => vi.fn());
const notices = vi.hoisted(() => vi.fn());
const certificates = vi.hoisted(() => vi.fn());
const feedback = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  fromError: vi.fn(),
}));

vi.mock('../../api/cfo', () => ({
  cfoApi: {
    matriculas: { mine, boletim },
    materiais: { list: materials },
    avisos: { list: notices },
    certificados: { list: certificates },
  },
}));
vi.mock('../../hooks/useFeedback', () => ({ useFeedback: () => feedback }));

import CFOStudentPage from '../../pages/cfo/aluno';

const enrollment = {
  id: 7,
  church: 1,
  turma: 3,
  status: 'DEFERIDO',
  status_display: 'Deferido',
  full_name: 'Aluno Teste',
  curso_name: 'Curso Básico',
  turma_name: 'Turma 2026',
  polo_name: 'Polo Central',
  attendance_percent: 85,
  is_eligible_for_certificate: false,
} as unknown as CFOEnrollment;

const bulletin = {
  enrollment,
  summary: {
    cra: 9.5,
    total_disciplines: 1,
    disciplines_with_grades: 1,
    pending_disciplines: 0,
  },
  disciplines: [
    {
      offering_id: 4,
      disciplina_id: 2,
      disciplina_name: 'Notas Bíblicas',
      professor_name: 'Professora Ana',
      workload_hours: 60,
      calculation_method: 'MEDIA_SIMPLES',
      calculation_method_display: 'Média simples',
      passing_grade: '6.00',
      average: 9,
      status: 'APROVADO',
      status_display: 'Aprovado',
      has_pending_assessments: false,
      assessments_count: 1,
      graded_count: 1,
      assessments: [
        {
          id: 11,
          title: 'Prova 1',
          type: 'PROVA',
          type_display: 'Prova',
          date: '2026-03-10',
          weight: '1.00',
          value: 9,
          is_published: true,
          has_grade: true,
        },
      ],
    },
  ],
} as CFOStudentBulletin;

describe('CFOStudentPage bulletin', () => {
  beforeEach(() => {
    [mine, boletim, materials, notices, certificates].forEach((fn) => fn.mockReset());
    feedback.fromError.mockReset();
    mine.mockResolvedValue([enrollment]);
    boletim.mockResolvedValue(bulletin);
    materials.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
    notices.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
    certificates.mockResolvedValue({ count: 0, next: null, previous: null, results: [] });
  });

  it('mostra CRA, médias e situação por disciplina', async () => {
    renderWithProviders(<CFOStudentPage />);

    expect(await screen.findByText('Notas Bíblicas')).toBeTruthy();
    expect(screen.getByText('9.50')).toBeTruthy();
    expect(screen.getByText('Aprovado')).toBeTruthy();
    expect(screen.getByText('Prova 1')).toBeTruthy();
    expect(boletim).toHaveBeenCalledWith(7);
  });
});
