import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import {
  hasAccessibleName,
  hasMinimumTouchTarget,
} from '../../test/schedulingA11y';

const apiMocks = vi.hoisted(() => ({
  listAbsenceNotices: vi.fn(),
  getAbsenceNoticeReason: vi.fn(),
}));

const routerState = vi.hoisted(() => ({
  query: {} as Record<string, string>,
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas/avisos',
    query: routerState.query,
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
    listAbsenceNotices: apiMocks.listAbsenceNotices,
    getAbsenceNoticeReason: apiMocks.getAbsenceNoticeReason,
  },
  schedulingListItems: (data: unknown) => (
    Array.isArray(data) ? data : (data as { results: unknown[] }).results
  ),
  toSchedulingApiError: (error: { status?: number } | null) => ({
    code: 'scheduling.request_failed',
    detail: 'Não foi possível concluir a operação.',
    status: error?.status ?? null,
  }),
}));

import AvisosEscalasPage from '../../pages/escalas/avisos';

const NOTICE_PARTICIPATION = {
  id: 1,
  status: 'OPEN',
  status_label: 'Aberto',
  created_at: '2026-12-21T15:30:00Z',
  closed_at: null,
  has_reason: true,
  next_step: 'CHOOSE_SUBSTITUTE',
  target_type: 'PARTICIPATION',
  target_id: 55,
  target_name: 'Pessoa Ausente Fictícia',
  function_name: 'Fotografia',
  team_name: 'Câmera',
  position_id: 4,
  activity: 101,
  activity_title: 'Culto da Noite Fictício',
  activity_date: '2026-12-13',
  activity_start_time: '18:30',
  department: 1,
  department_name: 'Mídia Fictícia',
  requested_by_name: 'Liderança Fictícia',
  owner_name: 'Liderança Fictícia',
  // O backend nunca envia o motivo; mesmo se vier, a tela não o exibe.
  reason_text: 'Motivo sigiloso que não deve aparecer',
};

const NOTICE_GROUP = {
  id: 2,
  status: 'OPEN',
  status_label: 'Aberto',
  created_at: '2026-12-22T10:00:00Z',
  closed_at: null,
  has_reason: false,
  next_step: 'REGISTER_ACKNOWLEDGMENT',
  target_type: 'GROUP_ASSIGNMENT',
  target_id: 77,
  target_name: 'Câmera',
  function_name: '',
  team_name: 'Câmera',
  position_id: null,
  activity: 102,
  activity_title: 'Culto da Manhã Fictício',
  activity_date: '2026-12-20',
  activity_start_time: '09:00',
  department: 1,
  department_name: 'Mídia Fictícia',
  requested_by_name: 'Outra Liderança Fictícia',
  owner_name: 'Liderança Fictícia',
};

const NOTICE_CLOSED = {
  id: 3,
  status: 'CLOSED',
  status_label: 'Encerrado',
  created_at: '2026-12-20T12:00:00Z',
  closed_at: '2026-12-22T12:00:00Z',
  has_reason: false,
  next_step: null,
  target_type: 'PARTICIPATION',
  target_id: 56,
  target_name: 'Pessoa Substituída Fictícia',
  function_name: 'Apoio',
  team_name: '',
  position_id: 5,
  activity: 103,
  activity_title: 'Culto da Tarde Fictício',
  activity_date: '2026-12-13',
  activity_start_time: null,
  department: 1,
  department_name: 'Mídia Fictícia',
  requested_by_name: 'Liderança Fictícia',
  owner_name: 'Liderança Fictícia',
};

describe('página Avisos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    routerState.query = {};
    apiMocks.listAbsenceNotices.mockResolvedValue({
      count: 3,
      next: null,
      previous: null,
      results: [NOTICE_PARTICIPATION, NOTICE_GROUP, NOTICE_CLOSED],
    });
    apiMocks.getAbsenceNoticeReason.mockResolvedValue({
      id: 1,
      reason_text: 'Motivo fictício revelado sob demanda.',
      has_reason: true,
    });
  });

  it('mostra os avisos do escopo com responsável, data e próximo passo, sem motivo', async () => {
    renderWithProviders(<AvisosEscalasPage />);

    expect(
      screen.getByRole('heading', { name: /^Avisos$/i }),
    ).toBeTruthy();
    const items = await screen.findAllByRole('listitem');
    expect(items).toHaveLength(3);
    expect(apiMocks.listAbsenceNotices).toHaveBeenCalledWith();

    const first = items[0];
    expect(within(first).getByText('Culto da Noite Fictício')).toBeTruthy();
    expect(within(first).getByText('Pessoa Ausente Fictícia')).toBeTruthy();
    expect(within(first).getByText('Mídia Fictícia')).toBeTruthy();
    expect(within(first).getByText(/Fotografia/)).toBeTruthy();
    expect(within(first).getByText(/Câmera/)).toBeTruthy();
    expect(within(first).getByText('Aberto')).toBeTruthy();
    expect(within(first).getByText(/Liderança Fictícia/)).toBeTruthy();
    expect(within(first).getByText(/21\/12\/2026.*12:30/)).toBeTruthy();
    expect(first.textContent).not.toMatch(/Motivo sigiloso/i);

    const replaceLink = within(first).getByRole('link', {
      name: /escalar substituto/i,
    });
    expect(replaceLink.getAttribute('href')).toBe(
      '/escalas/atividade/101?edit=1&slot=4&replace=55',
    );
    const openLink = within(first).getByRole('link', {
      name: /abrir atividade/i,
    });
    expect(openLink.getAttribute('href')).toBe('/escalas/atividade/101');

    const second = items[1];
    expect(within(second).getByText('Culto da Manhã Fictício')).toBeTruthy();
    expect(within(second).getByText(/Grupo · Câmera/)).toBeTruthy();
    expect(within(second).getByText(/Liderança Fictícia/)).toBeTruthy();
    const acknowledgeLink = within(second).getByRole('link', {
      name: /seguir com as pendências/i,
    });
    expect(acknowledgeLink.getAttribute('href')).toBe(
      '/escalas/atividade/102',
    );
    expect(
      within(second).queryByRole('link', { name: /escalar substituto/i }),
    ).toBeNull();

    const third = items[2];
    expect(within(third).getByText('Encerrado')).toBeTruthy();
    expect(
      within(third).queryByRole('link', { name: /escalar substituto/i }),
    ).toBeNull();
    expect(
      within(third).queryByRole('link', { name: /confirmar e seguir/i }),
    ).toBeNull();
    expect(
      within(third).getByRole('link', { name: /abrir atividade/i })
        .getAttribute('href'),
    ).toBe('/escalas/atividade/103');

    expect(screen.queryByText(/Motivo sigiloso/i)).toBeNull();
  });

  it('mantém alvos de toque e nomes acessíveis nos próximos passos', async () => {
    renderWithProviders(<AvisosEscalasPage />);

    const items = await screen.findAllByRole('listitem');
    const links = within(items[0]).getAllByRole('link');
    expect(links.length).toBeGreaterThanOrEqual(2);
    links.forEach((link) => {
      expect(hasAccessibleName(link)).toBe(true);
      expect(hasMinimumTouchTarget(link)).toBe(true);
    });
  });

  it('mostra estado vazio calmo quando não há avisos', async () => {
    apiMocks.listAbsenceNotices.mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });
    renderWithProviders(<AvisosEscalasPage />);

    expect(await screen.findByText('Nenhum aviso por aqui')).toBeTruthy();
    expect(
      screen.getByText(/Quando alguém avisar ausência no seu escopo/i),
    ).toBeTruthy();
    expect(screen.queryByRole('listitem')).toBeNull();
  });

  it('mostra carregamento enquanto busca os avisos', () => {
    apiMocks.listAbsenceNotices.mockReturnValue(new Promise(() => undefined));
    renderWithProviders(<AvisosEscalasPage />);

    expect(screen.getByText('Carregando...')).toBeTruthy();
  });

  it('mostra 403 calmo para voluntário, sem ações de aviso', async () => {
    apiMocks.listAbsenceNotices.mockRejectedValue({ status: 403 });
    renderWithProviders(<AvisosEscalasPage />);

    expect(
      await screen.findByText('Os avisos ficam com quem gerencia as escalas'),
    ).toBeTruthy();
    expect(
      screen.getByText(/Você acompanha em Minhas escalas/i),
    ).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('listitem')).toBeNull();
    expect(screen.queryByText(/escalar substituto/i)).toBeNull();
    expect(screen.queryByText(/seguir com as pendências/i)).toBeNull();
  });

  it('mostra erro calmo e permite tentar novamente', async () => {
    apiMocks.listAbsenceNotices
      .mockRejectedValueOnce(new Error('falhou'))
      .mockResolvedValueOnce({
        count: 1,
        next: null,
        previous: null,
        results: [NOTICE_PARTICIPATION],
      });
    renderWithProviders(<AvisosEscalasPage />);

    expect(
      await screen.findByText('Não foi possível carregar os avisos.'),
    ).toBeTruthy();
    const retry = screen.getByRole('button', { name: /tentar novamente/i });
    expect(hasMinimumTouchTarget(retry)).toBe(true);
    fireEvent.click(retry);

    expect(
      await screen.findByText('Culto da Noite Fictício'),
    ).toBeTruthy();
    expect(apiMocks.listAbsenceNotices).toHaveBeenCalledTimes(2);
  });

  it('não mostra Igreja/Departamento ao membro que entra pelas próprias escalas', () => {
    routerState.query = { entry: 'member' };
    renderWithProviders(<AvisosEscalasPage />);

    const navigation = screen.getAllByRole('navigation', {
      name: /Navegação de escalas/i,
    })[0];
    const links = within(navigation).getAllByRole('link');
    expect(links.map((link) => link.textContent)).not.toContain('Igreja');
    expect(links.map((link) => link.textContent)).not.toContain('Departamento');
    const mySchedule = within(navigation).getByRole('link', {
      name: /Minhas escalas/i,
    });
    expect(mySchedule.getAttribute('href')).toBe(
      '/escalas/minhas?entry=member',
    );
    const notices = within(navigation).getByRole('link', {
      name: /^Avisos$/i,
    });
    expect(notices.getAttribute('href')).toBe('/escalas/avisos?entry=member');
  });

  it('abre o motivo sob demanda somente para quem tem permissão', async () => {
    renderWithProviders(<AvisosEscalasPage />);

    const items = await screen.findAllByRole('listitem');
    const reasonButton = within(items[0]).getByRole('button', {
      name: /ver motivo/i,
    });
    expect(hasMinimumTouchTarget(reasonButton)).toBe(true);
    expect(apiMocks.getAbsenceNoticeReason).not.toHaveBeenCalled();
    expect(
      within(items[1]).queryByRole('button', { name: /ver motivo/i }),
    ).toBeNull();

    fireEvent.click(reasonButton);

    expect(apiMocks.getAbsenceNoticeReason).toHaveBeenCalledWith(1);
    expect(
      await screen.findByText('Motivo fictício revelado sob demanda.'),
    ).toBeTruthy();
    expect(
      await screen.findByRole('heading', { name: /Motivo da ausência/i }),
    ).toBeTruthy();
  });
});
