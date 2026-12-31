import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { schedulingExportPreviewFixture } from '../../test/schedulingFixtures';

const mocks = vi.hoisted(() => ({
  toPng: vi.fn(),
}));

vi.mock('html-to-image', () => ({
  toPng: mocks.toPng,
}));

import MonthlyScaleImage from './MonthlyScaleImage';

describe('MonthlyScaleImage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.toPng.mockResolvedValue('data:image/png;base64,imagem-ficticia');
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

  it('mostra a imagem vertical com identidade, versão e atividades', () => {
    renderWithProviders(
      <MonthlyScaleImage preview={schedulingExportPreviewFixture} />,
    );

    expect(screen.getByText('Imagem para WhatsApp')).toBeTruthy();
    expect(screen.getByText('Igreja Fictícia')).toBeTruthy();
    expect(screen.getByText('IF')).toBeTruthy();
    expect(screen.getAllByText('Culto da Noite Fictício').length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Câmera')).toBeTruthy();
    expect(screen.getByText('Fotografia')).toBeTruthy();
    expect(
      screen.getAllByText('Pessoa Fictícia Confirmada').length,
    ).toBeGreaterThanOrEqual(1);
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
    expect(screen.queryByText(/ vagas/)).toBeNull();
    expect(screen.getByText(/Versão 2/)).toBeTruthy();
    expect(screen.getByText(/O Senhor é meu pastor/)).toBeTruthy();
    expect(screen.getByAltText('QR da escala oficial')).toBeTruthy();
    expect(screen.queryByText(/99999-0000/)).toBeNull();
  });

  it('baixa a imagem gerada a partir do cartão', async () => {
    renderWithProviders(
      <MonthlyScaleImage preview={schedulingExportPreviewFixture} />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /baixar imagem/i }),
    );

    await waitFor(() => {
      expect(mocks.toPng).toHaveBeenCalledWith(
        expect.any(HTMLElement),
        expect.objectContaining({ pixelRatio: expect.any(Number) }),
      );
    });
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
  });

  it('mostra erro calmo quando a imagem não pôde ser gerada', async () => {
    mocks.toPng.mockRejectedValueOnce(new Error('falhou'));

    renderWithProviders(
      <MonthlyScaleImage preview={schedulingExportPreviewFixture} />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /baixar imagem/i }),
    );

    expect(
      await screen.findByText('Não foi possível gerar a imagem.'),
    ).toBeTruthy();
  });

  it('funciona com logo externa, sem versículo e com vaga aberta', () => {
    const openPosition = {
      ...schedulingExportPreviewFixture.activities[0]
        .departments[0].positions[0],
      state: 'OPEN' as const,
      state_label: 'vaga aberta',
      line: 'Fotografia (Câmera) — vaga aberta',
      people: [],
      open_count: 1,
    };
    renderWithProviders(
      <MonthlyScaleImage
        preview={{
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
                  positions: [],
                },
                {
                  ...schedulingExportPreviewFixture.activities[0].departments[0],
                  id: 2,
                  name: 'Louvor Fictício',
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
                      id: 2,
                      name: 'Louvor Fictício',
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
        }}
      />,
    );

    expect(screen.getByAltText('Logo da igreja')).toBeTruthy();
    expect(screen.getByText(/Louvor Fictício/)).toBeTruthy();
    expect(screen.getByText('Vaga aberta')).toBeTruthy();
    expect(screen.queryByText(/O Senhor é meu pastor/)).toBeNull();
  });

  it('deixa escolher quais atividades entram na imagem e avisa quando nenhuma está selecionada', () => {
    const activity = schedulingExportPreviewFixture.activities[0];
    const preview = {
      ...schedulingExportPreviewFixture,
      activities: [1, 2, 3].map((id) => ({
        ...activity,
        id,
        title: `Atividade Fictícia ${id}`,
      })),
    };
    renderWithProviders(<MonthlyScaleImage preview={preview} />);

    const first = screen.getByRole('checkbox', {
      name: 'Atividade Fictícia 1',
    }) as HTMLInputElement;
    const second = screen.getByRole('checkbox', {
      name: 'Atividade Fictícia 2',
    }) as HTMLInputElement;
    expect(first.checked).toBe(true);
    expect(second.checked).toBe(false);
    expect(
      within(screen.getByTestId('monthly-scale-image'))
        .getByText('Atividade Fictícia 1'),
    ).toBeTruthy();
    expect(
      within(screen.getByTestId('monthly-scale-image'))
        .queryByText('Atividade Fictícia 2'),
    ).toBeNull();

    fireEvent.click(second);
    expect(second.checked).toBe(true);
    expect(
      within(screen.getByTestId('monthly-scale-image'))
        .getByText('Atividade Fictícia 2'),
    ).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Selecionar todas' }));
    expect(
      (screen.getByRole('checkbox', {
        name: 'Atividade Fictícia 3',
      }) as HTMLInputElement).checked,
    ).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Limpar' }));
    expect(first.checked).toBe(false);
    expect(
      screen.getByText(
        'Selecione ao menos uma atividade para gerar a imagem.',
      ),
    ).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: /baixar imagem/i }) as
        HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it('trata mês sem atividades e permite desmarcar a última atividade', () => {
    const empty = renderWithProviders(
      <MonthlyScaleImage
        preview={{ ...schedulingExportPreviewFixture, activities: [] }}
      />,
    );
    expect(screen.getByText('Nenhuma atividade neste mês')).toBeTruthy();
    expect(
      (screen.getByRole('button', {
        name: 'Selecionar todas',
      }) as HTMLButtonElement).disabled,
    ).toBe(true);
    expect(
      (screen.getByRole('button', { name: /baixar imagem/i }) as
        HTMLButtonElement).disabled,
    ).toBe(true);
    empty.unmount();

    renderWithProviders(
      <MonthlyScaleImage preview={schedulingExportPreviewFixture} />,
    );
    const first = screen.getByRole('checkbox', {
      name: 'Culto da Noite Fictício',
    }) as HTMLInputElement;
    expect(first.checked).toBe(true);
    fireEvent.click(first);
    expect(first.checked).toBe(false);
    expect(screen.getByText(
      'Selecione ao menos uma atividade para gerar a imagem.',
    )).toBeTruthy();
  });
});
