import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { LanguageProvider } from '../../i18n';
import { firstFieldError } from '../../utils/apiError';

const batchReportPdf = vi.hoisted(() => vi.fn());
const feedback = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  fromError: vi.fn(),
  t: vi.fn(() => 'Download concluído'),
}));

vi.mock('../../api/cfo', () => ({
  cfoApi: {
    matriculas: {
      batchReportPdf,
    },
  },
}));

vi.mock('../../hooks/useFeedback', () => ({
  useFeedback: () => feedback,
}));

import CFOStudentBatchReportModal from './CFOStudentBatchReportModal';

// Desativa transições do Mantine (botão de download e modal) no teste:
// timers pendentes podem disparar após o desmonte do ambiente jsdom.
function renderWithProviders(ui: React.ReactElement) {
  return render(
    <MantineProvider env="test">
      <LanguageProvider>{ui}</LanguageProvider>
    </MantineProvider>,
  );
}

const defaultProps = {
  opened: true,
  onClose: vi.fn(),
  selectedIds: [3, 1],
  totalFiltered: 25,
  filterSummary: 'Ano: 2026',
  filterParams: { year: 2026 },
};

describe('CFOStudentBatchReportModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.removeItem('idb_locale');
    batchReportPdf.mockResolvedValue(new Blob(['%PDF-1.4'], { type: 'application/pdf' }));
    window.URL.createObjectURL = vi.fn(() => 'blob:mock-url');
    window.URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('usa alunos selecionados e ficha acadêmica resumida por padrão e baixa o PDF', async () => {
    renderWithProviders(<CFOStudentBatchReportModal {...defaultProps} />);

    const selectedCard = screen.getByTestId('batch-report-source-selected');
    expect(selectedCard).toBeChecked();
    expect(selectedCard).toHaveTextContent('Alunos selecionados (2)');

    const academicCard = screen.getByTestId('batch-report-mode-academic');
    expect(academicCard).toBeChecked();
    expect(academicCard).toHaveTextContent('CRA');

    fireEvent.click(screen.getByTestId('batch-report-generate'));

    await waitFor(() => {
      expect(batchReportPdf).toHaveBeenCalledWith({ mode: 'academic', ids: '3,1' });
    });
    await waitFor(() => expect(defaultProps.onClose).toHaveBeenCalledTimes(1));
    expect(window.URL.createObjectURL).toHaveBeenCalledTimes(1);
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledTimes(1);
    expect(feedback.success).toHaveBeenCalled();
    expect(feedback.fromError).not.toHaveBeenCalled();
  });

  it('permite trocar para todos do filtro atual com filtros e modelo nome/CPF/disciplinas', async () => {
    renderWithProviders(
      <CFOStudentBatchReportModal
        {...defaultProps}
        totalFiltered={12}
        filterSummary="Ano: 2026 · Turma: Turma B · Status: PENDENTE"
        filterParams={{ year: 2026, turma: '7', status: 'PENDENTE' }}
      />,
    );

    const filteredCard = screen.getByTestId('batch-report-source-filtered');
    expect(filteredCard).toHaveTextContent('Todos os alunos do filtro atual (12)');
    expect(filteredCard).toHaveTextContent('Ano: 2026 · Turma: Turma B · Status: PENDENTE');

    fireEvent.click(filteredCard);
    fireEvent.click(screen.getByTestId('batch-report-mode-disciplines'));

    const disciplinesCard = screen.getByTestId('batch-report-mode-disciplines');
    expect(disciplinesCard).toBeChecked();
    expect(disciplinesCard).toHaveTextContent('Não inclui o bloco de frequência nem o CRA.');

    fireEvent.click(screen.getByTestId('batch-report-generate'));

    await waitFor(() => {
      expect(batchReportPdf).toHaveBeenCalledWith({
        year: 2026,
        turma: '7',
        status: 'PENDENTE',
        mode: 'disciplines',
      });
    });
    await waitFor(() => expect(defaultProps.onClose).toHaveBeenCalledTimes(1));
  });

  it('sem seleção inicia em todos do filtro e desabilita a opção de selecionados', () => {
    renderWithProviders(<CFOStudentBatchReportModal {...defaultProps} selectedIds={[]} />);

    const selectedRadio = screen.getByTestId('batch-report-source-selected');
    const filteredRadio = screen.getByTestId('batch-report-source-filtered');
    expect(selectedRadio).toBeDisabled();
    expect(filteredRadio).toBeChecked();
  });

  it('extrai mensagem de erro DRF de resposta Blob e mantém o modal aberto', async () => {
    const detail = 'Gere no máximo 300 matrículas por PDF ou filtre por turma.';
    batchReportPdf.mockRejectedValueOnce({
      response: {
        status: 400,
        data: new Blob([JSON.stringify({ detail })], { type: 'application/json' }),
      },
    });

    renderWithProviders(<CFOStudentBatchReportModal {...defaultProps} />);
    fireEvent.click(screen.getByTestId('batch-report-generate'));

    await waitFor(() => expect(feedback.fromError).toHaveBeenCalledTimes(1));
    const errArg = feedback.fromError.mock.calls[0][0] as { response?: { data?: unknown } };
    expect(firstFieldError(errArg.response?.data)).toBe(detail);
    expect(defaultProps.onClose).not.toHaveBeenCalled();
    expect(feedback.success).not.toHaveBeenCalled();
  });
});
