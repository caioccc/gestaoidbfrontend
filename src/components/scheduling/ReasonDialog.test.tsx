import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { hasMinimumTouchTarget } from '../../test/schedulingA11y';

const apiMocks = vi.hoisted(() => ({
  getAbsenceNoticeReason: vi.fn(),
}));

vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    getAbsenceNoticeReason: apiMocks.getAbsenceNoticeReason,
  },
  toSchedulingApiError: (error: { status?: number; detail?: string } | null) => ({
    code: error?.status === 403
      ? 'scheduling.reason_forbidden'
      : 'scheduling.request_failed',
    detail: error?.detail ?? 'Não foi possível concluir a operação.',
    status: error?.status ?? null,
  }),
}));

import ReasonDialog from './ReasonDialog';

describe('ReasonDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('carrega e mostra o motivo sob demanda', async () => {
    apiMocks.getAbsenceNoticeReason.mockResolvedValue({
      id: 12,
      reason_text: 'Compromisso familiar fictício.',
      has_reason: true,
    });

    renderWithProviders(
      <ReasonDialog
        opened
        noticeId={12}
        targetName="Pessoa Ausente Fictícia"
        onClose={vi.fn()}
      />,
    );

    expect(
      screen.getByRole('heading', { name: /Motivo da ausência/i }),
    ).toBeTruthy();
    expect(await screen.findByText('Compromisso familiar fictício.'))
      .toBeTruthy();
    expect(apiMocks.getAbsenceNoticeReason).toHaveBeenCalledWith(12);
    expect(screen.getByText(/Pessoa Ausente Fictícia/)).toBeTruthy();
  });

  it('mostra mensagem calma quando o backend nega o motivo', async () => {
    apiMocks.getAbsenceNoticeReason.mockRejectedValue({ status: 403 });

    renderWithProviders(
      <ReasonDialog opened noticeId={9} onClose={vi.fn()} />,
    );

    expect(
      await screen.findByText(/não tem permissão para ver este motivo/i),
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /tentar novamente/i }))
      .toBeNull();
  });

  it('oferece nova tentativa em erro inesperado e fecha pelo botão', async () => {
    apiMocks.getAbsenceNoticeReason
      .mockRejectedValueOnce({ status: 500 })
      .mockResolvedValueOnce({
        id: 9,
        reason_text: 'Motivo recuperado fictício.',
        has_reason: true,
      });
    const onClose = vi.fn();

    renderWithProviders(
      <ReasonDialog opened noticeId={9} onClose={onClose} />,
    );

    const retry = await screen.findByRole('button', {
      name: /tentar novamente/i,
    });
    expect(hasMinimumTouchTarget(retry)).toBe(true);
    fireEvent.click(retry);

    expect(await screen.findByText('Motivo recuperado fictício.'))
      .toBeTruthy();
    expect(apiMocks.getAbsenceNoticeReason).toHaveBeenCalledTimes(2);

    const close = screen.getByRole('button', { name: /fechar/i });
    expect(hasMinimumTouchTarget(close)).toBe(true);
    fireEvent.click(close);
    expect(onClose).toHaveBeenCalled();
  });

  it('explica quando a ausência não tem motivo informado', async () => {
    apiMocks.getAbsenceNoticeReason.mockResolvedValue({
      id: 5,
      reason_text: '',
      has_reason: false,
    });

    renderWithProviders(
      <ReasonDialog opened noticeId={5} onClose={vi.fn()} />,
    );

    expect(await screen.findByText(/nenhum motivo informado/i))
      .toBeTruthy();
  });

  it('não consulta o endpoint quando fechado', () => {
    renderWithProviders(
      <ReasonDialog opened={false} noticeId={5} onClose={vi.fn()} />,
    );

    expect(apiMocks.getAbsenceNoticeReason).not.toHaveBeenCalled();
  });
});
