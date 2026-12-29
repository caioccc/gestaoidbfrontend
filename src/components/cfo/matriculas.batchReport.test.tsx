import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { cfoT } from '../../i18n/cfo';
import type { CFOEnrollment } from '../../types';

const matriculasList = vi.hoisted(() => vi.fn());
const batchReportPdf = vi.hoisted(() => vi.fn());
const compactMock = vi.hoisted(() => vi.fn(() => false));
const feedback = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  fromError: vi.fn(),
  t: vi.fn(() => 'Download concluído'),
}));

vi.mock('../../api/cfo', () => ({
  cfoApi: {
    matriculas: {
      list: matriculasList,
      batchReportPdf,
      publicLink: vi.fn().mockResolvedValue({ token: 'tok', url: '/public/tok' }),
    },
    turmas: { all: vi.fn().mockResolvedValue([{ id: 7, name: 'Turma A', polo_name: 'Polo Central' }]) },
    polos: { all: vi.fn().mockResolvedValue([{ id: 3, name: 'Polo Central' }]) },
    cursos: { all: vi.fn().mockResolvedValue([{ id: 2, name: 'CFO' }]) },
  },
}));

vi.mock('../../api/accounts', () => ({
  accountsApi: { members: vi.fn().mockResolvedValue([]) },
}));

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, role: 'DIRETOR_CFO' } }),
  useRoleHelpers: () => ({ isCfoStaff: true, canManageCfo: true }),
}));

vi.mock('../../hooks/useFeedback', () => ({
  useFeedback: () => feedback,
}));

vi.mock('../../hooks/useListBreakpoint', () => ({
  useIsCompactList: () => compactMock(),
}));

vi.mock('../../components/cfo/EnrollmentPhotoUpload', () => ({
  default: () => null,
}));

vi.mock('../../components/PageHeader', () => ({
  default: ({ title }: { title: string }) => <h1>{title}</h1>,
}));

vi.mock('../../components/MonthYearPicker', () => ({
  YearPicker: ({ year }: { year: number }) => <span>{year}</span>,
}));

import CFOEnrollmentsPage from '../../pages/cfo/matriculas';

const cfo = cfoT['pt-br'];
const currentYear = new Date().getFullYear();

const items: CFOEnrollment[] = [
  {
    id: 11,
    church: 1,
    turma: 7,
    turma_name: 'Turma A',
    polo_name: 'Polo Central',
    full_name: 'Ana Souza',
    status: 'PENDENTE',
    status_display: 'Pendente',
    attendance_percent: 90,
  },
  {
    id: 12,
    church: 1,
    turma: 7,
    turma_name: 'Turma A',
    polo_name: 'Polo Central',
    full_name: 'Bia Lima',
    status: 'CANCELADO',
    status_display: 'Cancelado',
    attendance_percent: 50,
  },
] as CFOEnrollment[];

describe('MatriculasPage - relatório consolidado em lote', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    compactMock.mockReturnValue(false);
    localStorage.removeItem('idb_locale');
    matriculasList.mockResolvedValue({ count: 40, next: null, previous: null, results: items });
    batchReportPdf.mockResolvedValue(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
    window.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    window.URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('seleciona página/linhas no desktop, limpa seleção e gera PDF mantendo a seleção', async () => {
    renderWithProviders(<CFOEnrollmentsPage />);
    await screen.findByText('Ana Souza');

    expect(screen.queryByTestId('enrollments-selection-bar')).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId('enrollment-select-11'));
    expect(screen.getByTestId('enrollments-selection-bar')).toHaveTextContent('1 selecionados');

    fireEvent.click(screen.getByTestId('enrollment-select-page'));
    expect(screen.getByTestId('enrollments-selection-bar')).toHaveTextContent('2 selecionados');
    expect(screen.getByTestId('enrollment-select-12')).toBeChecked();

    fireEvent.click(screen.getByTestId('enrollments-clear-selection'));
    expect(screen.queryByTestId('enrollments-selection-bar')).not.toBeInTheDocument();
    expect(screen.getByTestId('enrollment-select-11')).not.toBeChecked();

    fireEvent.click(screen.getByTestId('enrollment-select-11'));
    fireEvent.click(screen.getByTestId('enrollments-batch-report-selected'));

    await screen.findByText('Alunos selecionados (1)');
    fireEvent.click(screen.getByTestId('batch-report-mode-disciplines'));
    fireEvent.click(screen.getByTestId('batch-report-generate'));

    await waitFor(() => {
      expect(batchReportPdf).toHaveBeenCalledWith({ mode: 'disciplines', ids: '11' });
    });
    await waitFor(() => {
      expect(screen.queryByText('Alunos selecionados (1)')).not.toBeInTheDocument();
    });
    expect(screen.getByTestId('enrollments-selection-bar')).toHaveTextContent('1 selecionados');
    expect(screen.getByTestId('enrollment-select-11')).toBeChecked();
  });

  it('permite gerar de todos do filtro pelo botão do topo com filtros atuais e sem ids', async () => {
    renderWithProviders(<CFOEnrollmentsPage />);
    await screen.findByText('Ana Souza');

    fireEvent.click(screen.getByTestId('enrollment-select-11'));
    fireEvent.change(screen.getByPlaceholderText(cfo.search), { target: { value: 'maria' } });
    fireEvent.click(screen.getByTestId('enrollments-batch-report-top'));

    await screen.findByText('Alunos selecionados (1)');
    fireEvent.click(screen.getByTestId('batch-report-source-filtered'));

    expect(screen.getByTestId('batch-report-source-filtered')).toHaveTextContent(
      'Todos os alunos do filtro atual (40)',
    );
    expect(screen.getByTestId('batch-report-source-filtered')).toHaveTextContent('maria');

    fireEvent.click(screen.getByTestId('batch-report-generate'));

    await waitFor(() => expect(batchReportPdf).toHaveBeenCalledTimes(1));
    const payload = batchReportPdf.mock.calls[0][0] as Record<string, unknown>;
    expect(payload).toMatchObject({ mode: 'academic', year: currentYear, search: 'maria' });
    expect(payload).not.toHaveProperty('ids');
  });

  it('exibe checkboxes nos cards mobile e gera PDF da matrícula marcada', async () => {
    compactMock.mockReturnValue(true);
    renderWithProviders(<CFOEnrollmentsPage />);
    await screen.findByText('Ana Souza');

    expect(screen.getByTestId('enrollment-select-11')).toBeVisible();
    fireEvent.click(screen.getByTestId('enrollment-select-12'));
    expect(screen.getByTestId('enrollments-selection-bar')).toHaveTextContent('1 selecionados');

    fireEvent.click(screen.getByTestId('enrollments-batch-report-top-mobile'));
    await screen.findByText('Alunos selecionados (1)');
    fireEvent.click(screen.getByTestId('batch-report-generate'));

    await waitFor(() => {
      expect(batchReportPdf).toHaveBeenCalledWith({ mode: 'academic', ids: '12' });
    });
  });
});
