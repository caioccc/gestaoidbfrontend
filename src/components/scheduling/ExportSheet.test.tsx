import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { schedulingExportPreviewFixture } from '../../test/schedulingFixtures';

const mocks = vi.hoisted(() => ({
  exportPreview: vi.fn(),
  exportPdf: vi.fn(),
  exportText: vi.fn(),
}));

vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    exportPreview: mocks.exportPreview,
    exportPdf: mocks.exportPdf,
    exportText: mocks.exportText,
  },
  toSchedulingApiError: () => ({
    code: 'scheduling.request_failed',
    detail: 'Não foi possível concluir a operação.',
    status: null,
  }),
}));

vi.mock('html-to-image', () => ({
  toPng: vi.fn().mockResolvedValue('data:image/png;base64,imagem'),
}));

import ExportSheet from './ExportSheet';

describe('ExportSheet', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.exportPreview.mockResolvedValue(schedulingExportPreviewFixture);
    mocks.exportPdf.mockResolvedValue(
      new Blob(['pdf'], { type: 'application/pdf' }),
    );
    mocks.exportText.mockResolvedValue({
      text: 'ESCALA DE SERVIÇOS',
      version: 2,
      updated_at: '2026-12-10T21:00:00Z',
      official_url: 'http://localhost:3000/escalas',
    });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      value: vi.fn().mockReturnValue('blob:ficticio'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      value: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
      () => undefined,
    );
  });

  it('carrega a prévia com versão, atualização, QR e link oficial', async () => {
    renderWithProviders(
      <ExportSheet
        opened
        onClose={vi.fn()}
        month="2026-12"
        currentVersion={2}
      />,
    );

    expect(await screen.findByText('Exportar escala')).toBeTruthy();
    expect(await screen.findAllByText(/Versão 2/)).toBeTruthy();
    expect(screen.getAllByText(/Atualizado em/).length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getByTestId('export-meta').textContent)
      .toMatch(/^Igreja inteira · Dezembro de 2026 · Versão 2 · atualizada em /);
    expect(screen.getByText('IF')).toBeTruthy();
    expect(
      screen.getAllByText('Culto da Noite Fictício').length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Câmera')).toBeTruthy();
    expect(screen.getByText('Fotografia')).toBeTruthy();
    expect(
      screen.getAllByText('Pessoa Fictícia Confirmada').length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Confirmada').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Apoio')).toBeTruthy();
    expect(
      screen.getAllByText('Pessoa Fictícia Pendente').length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Portaria')).toBeTruthy();
    expect(
      screen.getAllByText('Pessoa Fictícia Parcial').length,
    ).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Vaga aberta').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('1/1')).toBeNull();
    expect(screen.queryByText(/confirmadas/)).toBeNull();
    expect(screen.queryByText(/ vagas/)).toBeNull();
    expect(
      screen.getByAltText('QR da escala oficial'),
    ).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /abrir link oficial/i })
        .getAttribute('href'),
    ).toBe('http://localhost:3000/escalas');
  });

  it('mostra os momentos na ordem única, com badges, sem bloco fixo de funções', async () => {
    renderWithProviders(
      <ExportSheet opened onClose={vi.fn()} month="2026-12" />,
    );

    await screen.findAllByText(/Versão 2/);
    const moments = screen.getAllByTestId('export-moment');
    expect(moments.map((element) => element.getAttribute('data-kind')))
      .toEqual(['TEAM', 'SERVICE_ROLE', 'SERVICE_ROLE']);
    expect(moments[0].textContent).toContain('1º');
    expect(moments[0].textContent).toContain('Câmera');
    expect(moments[0].textContent).toContain('Mídia Fictícia');
    expect(moments[0].textContent).toContain('Fotografia');
    expect(moments[0].textContent).toContain('Confirmada');
    expect(moments[1].textContent).toContain('2º');
    expect(moments[1].textContent).toContain('Ofertório');
    expect(moments[1].textContent).toContain('Transmissão');
    expect(moments[2].textContent).toContain('3º');
    expect(moments[2].textContent).toContain('Preletor');
    expect(moments[2].textContent).toContain('Visitante');
    expect(screen.queryByText('Funções de culto')).toBeNull();

    const leadership = screen.getByTestId('export-leadership');
    expect(leadership.textContent).toContain('Fora da ordem');
    expect(leadership.textContent).toContain('Dirigente do culto');

    const fallback = screen.getByTestId('export-fallback');
    expect(fallback.textContent).toContain('Departamentos');
    expect(fallback.textContent).toContain('Mídia Fictícia');
    expect(fallback.textContent).toContain('Apoio');
    expect(fallback.textContent).toContain('Portaria');
    expect(fallback.textContent).toContain('Aguardando confirmação');
    expect(fallback.textContent).toContain('Vaga aberta');
  });

  it('mostra a ciência ativa na prévia interna sem alterar o status real', async () => {
    const baseActivity = schedulingExportPreviewFixture.activities[0];
    mocks.exportPreview.mockResolvedValue({
      ...schedulingExportPreviewFixture,
      activities: [{
        ...baseActivity,
        pending_acknowledgment: {
          id: 7,
          active: true,
          acknowledged_by_name: 'Liderança Fictícia',
          acknowledged_at: '2026-12-21T15:30:00Z',
          reason_category: 'NO_SUBSTITUTE',
          invalidated_at: null,
          invalidated_reason: '',
        },
      }],
    });
    renderWithProviders(
      <ExportSheet
        opened
        onClose={vi.fn()}
        month="2026-12"
        currentVersion={2}
      />,
    );

    expect(
      await screen.findByText('Ciência registrada: segue com pendências'),
    ).toBeTruthy();
    expect(screen.getByText(/Liderança Fictícia/)).toBeTruthy();
    expect(screen.getByText(/21\/12\/2026.*12:30/)).toBeTruthy();
    expect(screen.getAllByText('Aguardando confirmação').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.queryByText('Escala completa')).toBeNull();
  });

  it('avisa quando a prévia está desatualizada', async () => {
    renderWithProviders(
      <ExportSheet
        opened
        onClose={vi.fn()}
        month="2026-12"
        currentVersion={3}
      />,
    );

    expect(
      await screen.findByText(
        'Esta prévia está desatualizada. Gere novamente.',
      ),
    ).toBeTruthy();
  });

  it('também avisa quando só a data de atualização ficou mais nova', async () => {
    renderWithProviders(
      <ExportSheet
        opened
        onClose={vi.fn()}
        month="2026-12"
        currentVersion={2}
        currentUpdatedAt="2026-12-11T00:00:00Z"
      />,
    );

    expect(
      await screen.findByText(
        'Esta prévia está desatualizada. Gere novamente.',
      ),
    ).toBeTruthy();
  });

  it('mostra o rótulo de departamento quando o escopo é departamental', async () => {
    mocks.exportPreview.mockResolvedValue({
      ...schedulingExportPreviewFixture,
      scope: {
        type: 'department',
        department: 1,
        department_name: 'Mídia Fictícia',
      },
    });

    renderWithProviders(
      <ExportSheet
        opened
        onClose={vi.fn()}
        month="2026-12"
        scope="department:1"
      />,
    );

    expect(
      (await screen.findAllByText('Departamento · Mídia Fictícia')).length,
    ).toBeGreaterThanOrEqual(1);
    expect(mocks.exportPreview).toHaveBeenCalledWith(
      expect.objectContaining({ scope: 'department:1' }),
    );
  });

  it('baixa o PDF e copia o texto para o WhatsApp', async () => {
    renderWithProviders(
      <ExportSheet
        opened
        onClose={vi.fn()}
        month="2026-12"
        currentVersion={2}
      />,
    );

    await screen.findAllByText(/Versão 2/);
    fireEvent.click(screen.getByRole('button', { name: /baixar pdf/i }));
    await waitFor(() => {
      expect(mocks.exportPdf).toHaveBeenCalledWith(
        expect.objectContaining({ month: '2026-12' }),
      );
    });
    expect(URL.createObjectURL).toHaveBeenCalled();
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /copiar texto/i }));
    await waitFor(() => {
      expect(mocks.exportText).toHaveBeenCalledWith(
        expect.objectContaining({ month: '2026-12' }),
      );
    });
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
      'ESCALA DE SERVIÇOS',
    );
    expect(await screen.findByText('Texto copiado.')).toBeTruthy();
  });

  it('integra formato do PDF e ações no mesmo painel de exportação', async () => {
    renderWithProviders(
      <ExportSheet
        opened
        onClose={vi.fn()}
        month="2026-12"
        currentVersion={2}
      />,
    );

    await screen.findAllByText(/Versão 2/);
    const dock = screen.getByTestId('export-actions');
    expect(within(dock).getByText('Formato do PDF')).toBeTruthy();
    expect(within(dock).getByText(
      'Escolha o formato antes de baixar o PDF.',
    )).toBeTruthy();
    const cards = within(dock).getByRole('button', {
      name: /Cartões para a igreja/i,
    });
    const matrix = within(dock).getByRole('button', {
      name: /Matriz de coordenação/i,
    });
    expect(cards.getAttribute('aria-pressed')).toBe('true');
    expect(matrix.getAttribute('aria-pressed')).toBe('false');
    expect(within(dock).getByRole('button', { name: /baixar pdf/i }))
      .toBeTruthy();
    expect(within(dock).getByRole('button', { name: /copiar texto/i }))
      .toBeTruthy();
    expect(within(dock).getByRole('link', {
      name: /abrir link oficial/i,
    })).toBeTruthy();

    fireEvent.click(matrix);
    expect(matrix.getAttribute('aria-pressed')).toBe('true');
    expect(cards.getAttribute('aria-pressed')).toBe('false');
    expect(within(dock).getByText(
      /a prévia acima é dos cartões/i,
    )).toBeTruthy();
  });

  it('permite escolher a matriz de coordenação antes de baixar o PDF', async () => {
    renderWithProviders(
      <ExportSheet
        opened
        onClose={vi.fn()}
        month="2026-12"
        currentVersion={2}
      />,
    );

    await screen.findAllByText(/Versão 2/);
    expect(screen.getByText('Cartões para a igreja')).toBeTruthy();
    fireEvent.click(screen.getByText('Matriz de coordenação'));
    expect(
      screen.getByText(/visão por departamento para conferir o mês/i),
    ).toBeTruthy();
    expect(
      screen.getByText(/a prévia acima é dos cartões/i),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /baixar pdf/i }));
    await waitFor(() => {
      expect(mocks.exportPdf).toHaveBeenCalledWith(
        expect.objectContaining({ month: '2026-12', format: 'matrix' }),
      );
    });
  });

  it('mostra erro calmo quando o PDF falha', async () => {
    mocks.exportPdf.mockRejectedValueOnce(new Error('falhou'));
    renderWithProviders(
      <ExportSheet
        opened
        onClose={vi.fn()}
        month="2026-12"
        currentVersion={2}
      />,
    );

    await screen.findAllByText(/Versão 2/);
    fireEvent.click(screen.getByRole('button', { name: /baixar pdf/i }));

    expect(
      await screen.findByText('Não foi possível baixar o PDF.'),
    ).toBeTruthy();
  });

  it('mostra erro calmo quando a cópia falha', async () => {
    mocks.exportText.mockRejectedValueOnce(new Error('falhou'));
    renderWithProviders(
      <ExportSheet
        opened
        onClose={vi.fn()}
        month="2026-12"
        currentVersion={2}
      />,
    );

    await screen.findAllByText(/Versão 2/);
    fireEvent.click(screen.getByRole('button', { name: /copiar texto/i }));

    expect(
      await screen.findByText('Não foi possível copiar o texto.'),
    ).toBeTruthy();
    expect(navigator.clipboard.writeText).not.toHaveBeenCalled();
  });

  it('mostra erro calmo e permite tentar novamente', async () => {
    mocks.exportPreview
      .mockRejectedValueOnce(new Error('falhou'))
      .mockResolvedValueOnce(schedulingExportPreviewFixture);

    renderWithProviders(
      <ExportSheet opened onClose={vi.fn()} month="2026-12" />,
    );

    expect(
      await screen.findByText('Não foi possível preparar a exportação.'),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /tentar novamente/i }),
    );

    expect(await screen.findAllByText(/Versão 2/)).toBeTruthy();
  });

  it('oferece a imagem vertical para WhatsApp', async () => {
    renderWithProviders(
      <ExportSheet opened onClose={vi.fn()} month="2026-12" />,
    );

    await screen.findAllByText(/Versão 2/);
    fireEvent.click(
      screen.getByRole('tab', { name: /imagem para whatsapp/i }),
    );

    expect(
      await screen.findByRole('button', { name: /baixar imagem/i }),
    ).toBeTruthy();
  });

  it('leva o baixar imagem para o painel de exportação na aba de imagem', async () => {
    renderWithProviders(
      <ExportSheet opened onClose={vi.fn()} month="2026-12" />,
    );

    await screen.findAllByText(/Versão 2/);
    fireEvent.click(
      screen.getByRole('tab', { name: /imagem para whatsapp/i }),
    );
    const dock = screen.getByTestId('export-actions');
    const imageButton = within(dock).getByRole('button', {
      name: /baixar imagem/i,
    });
    expect((imageButton as HTMLButtonElement).disabled).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    await waitFor(() => {
      expect((within(dock).getByRole('button', {
        name: /baixar imagem/i,
      }) as HTMLButtonElement).disabled).toBe(true);
    });
  });

  it('oferece a prévia do texto para WhatsApp com as ações visíveis', async () => {
    renderWithProviders(
      <ExportSheet opened onClose={vi.fn()} month="2026-12" />,
    );

    await screen.findAllByText(/Versão 2/);
    fireEvent.click(
      screen.getByRole('tab', { name: /texto para whatsapp/i }),
    );

    const textPreview = await screen.findByTestId('whatsapp-text-preview');
    expect(textPreview.textContent).toContain('ESCALA DE SERVIÇOS');
    expect(mocks.exportText).toHaveBeenCalledWith(
      expect.objectContaining({ month: '2026-12' }),
    );
    expect(
      screen.getByTestId('export-actions').style.position,
    ).toBe('sticky');
    expect(
      screen.getByRole('button', { name: /baixar pdf/i }),
    ).toBeTruthy();
  });

  it('renderiza a prévia mínima sem versículo e com vaga aberta', async () => {
    const openPosition = {
      ...schedulingExportPreviewFixture.activities[0]
        .departments[0].positions[0],
      state: 'OPEN' as const,
      state_label: 'vaga aberta',
      line: 'Fotografia (Câmera) — vaga aberta',
      people: [],
      open_count: 1,
    };
    mocks.exportPreview.mockResolvedValue({
      ...schedulingExportPreviewFixture,
      logo_url: 'https://exemplo.invalid/logo-ficticia.png',
      verse: '',
      verse_reference: '',
      verse_translation: '',
      activities: [
        {
          ...schedulingExportPreviewFixture.activities[0],
          requires_scale: true,
          departments: [
            {
              ...schedulingExportPreviewFixture.activities[0].departments[0],
              positions: [openPosition],
            },
          ],
          service_roles: [],
          worship: {
            leadership_roles: [],
            other_out_of_order_roles: [],
            moments: [],
            fallback_departments: [
              {
                department: {
                  id: 1,
                  name: 'Mídia Fictícia',
                  color: '#1f4468',
                },
                positions: [openPosition],
                group_assignments: [],
                department_assignments: [],
              },
            ],
          },
        },
      ],
    });

    renderWithProviders(
      <ExportSheet opened onClose={vi.fn()} month="2026-12" />,
    );

    expect(await screen.findByText('Vaga aberta')).toBeTruthy();
    expect(screen.getByAltText('Logo da igreja')).toBeTruthy();
    expect(screen.queryByText(/O Senhor é meu pastor/)).toBeNull();
  });

  it('usa o monograma da igreja quando a logo não carrega', async () => {
    mocks.exportPreview.mockResolvedValue({
      ...schedulingExportPreviewFixture,
      logo_url: 'https://exemplo.invalid/logo-quebrada.png',
    });
    renderWithProviders(
      <ExportSheet opened onClose={vi.fn()} month="2026-12" />,
    );

    const image = await screen.findByAltText('Logo da igreja');
    fireEvent.error(image);

    await waitFor(() => {
      expect(screen.queryByAltText('Logo da igreja')).toBeNull();
    });
    expect(screen.getByText('IF')).toBeTruthy();
  });

  it('mantém a identidade da igreja e não exibe telefone nem motivo', async () => {
    mocks.exportPreview.mockResolvedValue({
      ...schedulingExportPreviewFixture,
      activities: schedulingExportPreviewFixture.activities.map((activity) => ({
        ...activity,
        phone: '(83) 99999-0000',
        reason_text: 'Motivo sigiloso que não pode aparecer',
      })),
    });
    renderWithProviders(
      <ExportSheet
        opened
        onClose={vi.fn()}
        month="2026-12"
        currentVersion={2}
      />,
    );

    expect(await screen.findByText(/O Senhor é meu pastor/)).toBeTruthy();
    expect(screen.getByText('IF')).toBeTruthy();
    expect(screen.getByAltText('QR da escala oficial')).toBeTruthy();
    expect(screen.queryByText(/99999-0000/)).toBeNull();
    expect(screen.queryByText(/Motivo sigiloso/)).toBeNull();
  });
});
