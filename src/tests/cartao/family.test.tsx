import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';

const downloadPdf = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const downloadPng = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const printCard = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const exportAll = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const waitForImages = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
const reloadNodeImages = vi.hoisted(() => vi.fn());

vi.mock('../../utils/memberCard', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../../utils/memberCard')>();
  return {
    ...actual,
    downloadMemberCardPairPdf: downloadPdf,
    downloadMemberCardPairPng: downloadPng,
    printMemberCardPair: printCard,
    exportMemberCardPairsPdf: exportAll,
    waitForImages,
    reloadNodeImages,
  };
});

import CardLinkViewer from '../../components/cartao/CardLinkViewer';
import { publicCardPayload } from './fixtures';

const payloadWithPhoto = {
  ...publicCardPayload,
  cards: publicCardPayload.cards.map((card, index) =>
    index === 0
      ? {
          ...card,
          member: {
            ...card.member,
            photo: 'https://example.invalid/maria.png',
          },
        }
      : card
  ),
};

const renderViewer = (onCloseSession?: () => void, payload = publicCardPayload) =>
  renderWithProviders(
    <CardLinkViewer payload={payload} onCloseSession={onCloseSession} />,
  );

describe('CardLinkViewer', () => {
  beforeEach(() => {
    downloadPdf.mockClear();
    downloadPng.mockClear();
    printCard.mockClear();
    exportAll.mockClear();
    waitForImages.mockReset();
    waitForImages.mockResolvedValue(undefined);
    reloadNodeImages.mockClear();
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
    expect(container.textContent).not.toContain('CNPJ:');

    const text = container.textContent || '';
    expect(text).not.toContain('TOKEN_SECRETO');
    expect(text).not.toContain('public_hash');
    expect(text).not.toContain('email');
    expect(text).not.toContain('notes');
  });

  it('mostra o CNPJ da igreja no verso de cada cartão quando preenchido', () => {
    const payload = {
      ...publicCardPayload,
      church: { ...publicCardPayload.church, cnpj: '26179257000146' },
    };

    renderViewer(undefined, payload);

    expect(
      screen.getAllByText('CNPJ: 26.179.257/0001-46').length,
    ).toBeGreaterThanOrEqual(3);
  });

  it('exporta e imprime cada cartão pelo botão correspondente', async () => {
    renderViewer();

    fireEvent.click(screen.getByTestId('public-card-pdf-0'));
    await waitFor(() =>
      expect(downloadPdf).toHaveBeenCalledWith(
        expect.any(HTMLElement),
        expect.any(HTMLElement),
        'Maria Clara de Souza',
      ),
    );
    expect(downloadPdf.mock.calls[0][0]).not.toBe(downloadPdf.mock.calls[0][1]);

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
        expect.any(HTMLElement),
        'Ana Beatriz de Souza',
      ),
    );
    expect(printCard.mock.calls[0][0]).not.toBe(printCard.mock.calls[0][1]);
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

  it('bloqueia a geração enquanto a foto não está pronta e libera após o carregamento', async () => {
    let resolveImages: () => void = () => {};
    waitForImages.mockImplementation(
      () =>
        new Promise<void>((resolve) => {
          resolveImages = resolve;
        })
    );
    renderViewer(undefined, payloadWithPhoto);

    const pdfButton = screen.getByTestId('public-card-pdf-0');
    expect(pdfButton).toBeDisabled();
    expect(screen.getByTestId('public-card-photo-loading-0')).toBeTruthy();
    expect(screen.getByTestId('public-card-download-all')).toBeDisabled();

    resolveImages();

    await waitFor(() => expect(pdfButton).not.toBeDisabled());
    expect(screen.getByTestId('public-card-download-all')).not.toBeDisabled();
    expect(screen.queryByTestId('public-card-photo-loading-0')).toBeNull();
  });

  it('mostra erro e permite nova tentativa quando a foto falha', async () => {
    waitForImages
      .mockRejectedValueOnce(new Error('image-timeout'))
      .mockResolvedValue(undefined);
    renderViewer(undefined, payloadWithPhoto);

    await screen.findByTestId('public-card-photo-error-0');
    expect(screen.getByTestId('public-card-pdf-0')).toBeDisabled();

    fireEvent.click(screen.getByTestId('public-card-photo-retry-0'));

    expect(reloadNodeImages).toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByTestId('public-card-pdf-0')).not.toBeDisabled()
    );
  });

  it('libera a geração quando o membro não tem foto', () => {
    renderViewer();

    expect(screen.getByTestId('public-card-pdf-0')).not.toBeDisabled();
    expect(screen.getByTestId('public-card-png-0')).not.toBeDisabled();
    expect(screen.getByTestId('public-card-print-0')).not.toBeDisabled();
    expect(screen.getByTestId('public-card-download-all')).not.toBeDisabled();
  });

  it('mostra nova tentativa quando a captura falha depois da foto pronta', async () => {
    downloadPdf.mockRejectedValueOnce(new Error('capture-failed'));
    renderViewer(undefined, payloadWithPhoto);

    const pdfButton = screen.getByTestId('public-card-pdf-0');
    await waitFor(() => expect(pdfButton).not.toBeDisabled());
    fireEvent.click(pdfButton);

    await screen.findByTestId('public-card-photo-error-0');
    expect(screen.getByTestId('public-card-photo-retry-0')).toBeTruthy();
  });
});
