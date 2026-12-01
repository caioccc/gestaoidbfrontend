import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';

const downloadPdf = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const downloadPng = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const printCard = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const exportAll = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));

vi.mock('../../utils/memberCard', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../utils/memberCard')>();
  return {
    ...actual,
    downloadMemberCardPairPdf: downloadPdf,
    downloadMemberCardPairPng: downloadPng,
    printMemberCardPair: printCard,
    exportMemberCardPairsPdf: exportAll,
  };
});

import CardLinkViewer from '../../components/cartao/CardLinkViewer';
import { publicCardPayload } from './fixtures';

const renderViewer = (onCloseSession?: () => void) =>
  renderWithProviders(
    <CardLinkViewer payload={publicCardPayload} onCloseSession={onCloseSession} />,
  );

describe('CardLinkViewer', () => {
  beforeEach(() => {
    downloadPdf.mockClear();
    downloadPng.mockClear();
    printCard.mockClear();
    exportAll.mockClear();
  });

  it('mostra a família com rótulos e uma carteirinha por membro', () => {
    const { container } = renderViewer();

    expect(screen.getByTestId('public-card-0')).toBeTruthy();
    expect(screen.getByTestId('public-card-1')).toBeTruthy();
    expect(screen.getByTestId('public-card-2')).toBeTruthy();
    expect(screen.getByText('As carteirinhas da família estão prontas')).toBeTruthy();
    expect(screen.getAllByText('Titular').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Cônjuge').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Dependente').length).toBeGreaterThan(0);

    const text = container.textContent || '';
    expect(text).not.toContain('TOKEN_SECRETO');
    expect(text).not.toContain('public_hash');
    expect(text).not.toContain('email');
    expect(text).not.toContain('notes');
  });

  it('exporta e imprime cada cartão pelo botão correspondente', async () => {
    renderViewer();

    fireEvent.click(screen.getByTestId('public-card-pdf-0'));
    await waitFor(() =>
      expect(downloadPdf).toHaveBeenCalledWith(
        expect.any(HTMLElement),
        'Maria Clara de Souza',
      ),
    );

    fireEvent.click(screen.getByTestId('public-card-png-1'));
    await waitFor(() =>
      expect(downloadPng).toHaveBeenCalledWith(
        expect.any(HTMLElement),
        'João da Silva',
      ),
    );

    fireEvent.click(screen.getByTestId('public-card-print-2'));
    await waitFor(() =>
      expect(printCard).toHaveBeenCalledWith(
        expect.any(HTMLElement),
        'Ana Beatriz de Souza',
      ),
    );
  });

  it('baixa todas as carteirinhas da família em um único PDF', async () => {
    renderViewer();

    fireEvent.click(screen.getByTestId('public-card-download-all'));

    await waitFor(() =>
      expect(exportAll).toHaveBeenCalledWith(
        expect.arrayContaining([expect.any(HTMLElement)]),
        'carteirinha_familia',
      ),
    );
    expect(exportAll.mock.calls[0][0]).toHaveLength(3);
  });

  it('permite encerrar a sessão', () => {
    const onClose = vi.fn();
    renderViewer(onClose);

    fireEvent.click(screen.getByTestId('public-card-close'));
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByTestId('public-card-close-confirmation')).toBeTruthy();
    fireEvent.click(screen.getByTestId('public-card-close-confirm'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
