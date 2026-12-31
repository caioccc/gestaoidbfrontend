import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { hasMinimumTouchTarget } from '../../test/schedulingA11y';

const apiMocks = vi.hoisted(() => ({
  mySchedule: vi.fn(),
  myScheduleExport: vi.fn(),
}));

const exportMocks = vi.hoisted(() => ({
  toPng: vi.fn(),
  save: vi.fn(),
  addImage: vi.fn(),
  jsPDF: vi.fn(),
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas/minhas',
    query: {},
    push: vi.fn(),
  }),
}));
vi.mock('next/link', async () => {
  const ReactModule = await import('react');
  return {
    default: ({
      href,
      children,
      ...props
    }: {
      href: string;
      children: React.ReactNode;
    }) =>
      ReactModule.createElement('a', { href, ...props }, children),
  };
});
vi.mock('../../components/AuthGuard', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('../../components/Layout', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    mySchedule: apiMocks.mySchedule,
    myScheduleExport: apiMocks.myScheduleExport,
  },
  toSchedulingApiError: () => ({
    code: 'scheduling.request_failed',
    detail: 'Não foi possível concluir a operação.',
    status: null,
  }),
}));
vi.mock('html-to-image', () => ({
  toPng: exportMocks.toPng,
}));
vi.mock('jspdf', () => ({
  jsPDF: exportMocks.jsPDF,
}));

import MinhasEscalasPage from '../../pages/escalas/minhas';

function futureIsoDate(daysAhead = 1): string {
  const date = new Date();
  date.setDate(date.getDate() + daysAhead);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

const PARTICIPATION = {
  participation: 57,
  status: 'PENDING',
  status_label: 'Aguardando confirmação',
  source: 'APP',
  confirmed_at: null,
  activity: 103,
  activity_title: 'Ensaio Fictício',
  date: '2026-12-20',
  start_time: '19:00',
  end_time: '21:00',
  location: 'Salão Fictício',
  department_name: 'Mídia Fictícia',
  function_name: 'Projeção',
  team_name: '',
};

describe('página Minhas escalas', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.mySchedule.mockResolvedValue([]);
    apiMocks.myScheduleExport.mockResolvedValue({
      text: 'MINHA ESCALA\nVersão 3\nEnsaio Fictício\nMídia Fictícia · Projeção',
      version: 3,
      updated_at: '2026-12-20T12:00:00Z',
      official_url: 'https://exemplo.invalid/escalas',
      church_name: 'Igreja Fictícia',
      logo_url: null,
      participations: [],
    });
    exportMocks.toPng.mockResolvedValue('data:image/png;base64,imagem-ficticia');
    exportMocks.jsPDF.mockImplementation(function MockJsPDF() {
      return {
        addImage: exportMocks.addImage,
        save: exportMocks.save,
      };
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

  it('mostra o cabeçalho e o estado vazio sem aviso redundante', async () => {
    renderWithProviders(<MinhasEscalasPage />);

    expect(
      screen.getByRole('heading', { name: /Minhas escalas/i }),
    ).toBeTruthy();
    expect(
      screen.queryByText(/registra as confirmações e ausências/),
    ).toBeNull();
    expect(
      await screen.findByText('Você ainda não tem escalas'),
    ).toBeTruthy();
    expect(
      screen.getByText(/Quando a liderança publicar uma escala com você/),
    ).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /exportar minha escala/i }),
    ).toBeNull();
  });

  it('orienta o membro a aguardar o registro da liderança quando pendente', async () => {
    apiMocks.mySchedule.mockResolvedValue([
      {
        ...PARTICIPATION,
        participation: 56,
        activity_title: 'Culto da Manhã Fictício',
        date: '2026-12-20',
        start_time: '09:00',
        end_time: '11:00',
        department_name: 'Mídia Fictícia',
        function_name: 'Fotografia',
        team_name: 'Câmera',
      },
    ]);

    renderWithProviders(<MinhasEscalasPage />);

    expect(
      await screen.findByText('Aguardando registro da liderança'),
    ).toBeTruthy();
    expect(screen.queryByText('Aguardando confirmação')).toBeNull();
    expect(screen.queryByRole('button', { name: /confirmar presença/i }))
      .toBeNull();
    expect(screen.queryByRole('button', { name: /registrar ausência/i }))
      .toBeNull();
    expect(screen.queryByRole('button', { name: /não vou poder/i }))
      .toBeNull();
  });

  it('lista a própria participação em modo somente leitura', async () => {
    apiMocks.mySchedule.mockResolvedValue([
      {
        participation: 55,
        status: 'CONFIRMED',
        status_label: 'Confirmada',
        source: 'LEADER',
        confirmed_at: '2026-12-10T12:00:00Z',
        activity: 101,
        activity_title: 'Culto da Noite Fictício',
        date: '2026-12-13',
        start_time: '18:30',
        end_time: '20:30',
        location: 'Templo Fictício',
        department_name: 'Mídia Fictícia',
        function_name: 'Fotografia',
        team_name: 'Câmera',
      },
    ]);

    renderWithProviders(<MinhasEscalasPage />);

    expect(
      await screen.findByText('Culto da Noite Fictício'),
    ).toBeTruthy();
    expect(screen.getByText(/Mídia Fictícia · Fotografia · Câmera/))
      .toBeTruthy();
    expect(screen.queryByText('Confirmado pela liderança')).toBeNull();
    expect(screen.queryByRole('button', { name: /confirmar presença/i }))
      .toBeNull();
    expect(screen.queryByRole('button', { name: /registrar ausência/i }))
      .toBeNull();
  });

  it('destaca a próxima participação e exporta o texto com versão e privacidade', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    apiMocks.mySchedule.mockResolvedValue([
      { ...PARTICIPATION, date: futureIsoDate() },
    ]);
    apiMocks.myScheduleExport.mockResolvedValue({
      text: 'MINHA ESCALA\nVersão 3\nEnsaio Fictício\nAguardando confirmação',
      version: 3,
      updated_at: '2026-12-20T12:00:00Z',
      official_url: 'https://exemplo.invalid/escalas',
      church_name: 'Igreja Fictícia',
      logo_url: null,
      participations: [
        { ...PARTICIPATION, date: futureIsoDate() },
      ],
    });

    renderWithProviders(<MinhasEscalasPage />);

    expect(await screen.findByText('Ensaio Fictício')).toBeTruthy();
    expect(screen.getByText('Próxima')).toBeTruthy();
    const exportButton = screen.getByRole('button', {
      name: /exportar minha escala/i,
    });
    expect(hasMinimumTouchTarget(exportButton)).toBe(true);
    fireEvent.click(exportButton);

    expect((await screen.findAllByText(/Versão 3/)).length).toBeGreaterThanOrEqual(1);
    expect(apiMocks.myScheduleExport).toHaveBeenCalledTimes(1);
    const dialog = await screen.findByRole('dialog');
    const textArea = dialog.querySelector('textarea') as HTMLTextAreaElement;
    await waitFor(() => {
      expect(textArea.value).toContain('Ensaio Fictício');
    });
    expect(textArea.value).toContain('Aguardando confirmação');
    expect(textArea.value).not.toContain('Motivo');
    expect(textArea.value).not.toContain('(83)');

    fireEvent.click(
      screen.getByRole('button', { name: /copiar texto/i }),
    );
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(writeText.mock.calls[0][0]).toContain('Ensaio Fictício');
    expect(await screen.findByText('Escala copiada.')).toBeTruthy();
  });

  it('baixa a própria escala em imagem e PDF sem dados de terceiros', async () => {
    apiMocks.mySchedule.mockResolvedValue([PARTICIPATION]);
    apiMocks.myScheduleExport.mockResolvedValue({
      text: 'MINHA ESCALA\nVersão 3\nEnsaio Fictício',
      version: 3,
      updated_at: '2026-12-20T12:00:00Z',
      official_url: 'https://exemplo.invalid/escalas',
      church_name: 'Igreja Fictícia',
      logo_url: null,
      participations: [PARTICIPATION],
    });

    renderWithProviders(<MinhasEscalasPage />);
    await screen.findByText('Ensaio Fictício');
    fireEvent.click(screen.getByRole('button', {
      name: /exportar minha escala/i,
    }));
    await screen.findAllByText(/Versão 3/);

    const image = screen.getByRole('button', { name: /baixar imagem/i });
    expect(hasMinimumTouchTarget(image)).toBe(true);
    fireEvent.click(image);
    await waitFor(() => expect(exportMocks.toPng).toHaveBeenCalled());
    expect(screen.getByText('Igreja Fictícia')).toBeTruthy();
    expect(screen.queryByText(/Motivo/)).toBeNull();

    const pdf = screen.getByRole('button', { name: /baixar pdf/i });
    expect(hasMinimumTouchTarget(pdf)).toBe(true);
    fireEvent.click(pdf);
    await waitFor(() => expect(exportMocks.save).toHaveBeenCalledWith(
      'minha-escala.pdf',
    ));
    expect(exportMocks.addImage).toHaveBeenCalled();
  });

  it('mostra erro calmo quando a exportação falha', async () => {
    apiMocks.mySchedule.mockResolvedValue([PARTICIPATION]);
    apiMocks.myScheduleExport.mockRejectedValue(new Error('falhou'));

    renderWithProviders(<MinhasEscalasPage />);
    await screen.findByText('Ensaio Fictício');
    fireEvent.click(screen.getByRole('button', {
      name: /exportar minha escala/i,
    }));

    expect(
      await screen.findByText(/Não foi possível preparar a exportação/i),
    ).toBeTruthy();
  });
});
