import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';

const alerts = vi.hoisted(() => vi.fn());
const scheduleNotifications = vi.hoisted(() => vi.fn());
const markAllNotificationsRead = vi.hoisted(() => vi.fn());
const routerPush = vi.hoisted(() => vi.fn());
const authUser = vi.hoisted(() => ({
  current: { id: 1, church: { id: 2, name: 'Igreja Teste' } } as
    | { id: number; church: { id: number; name: string } | null }
    | null,
}));
vi.mock('../api/accounts', () => ({ accountsApi: { alerts } }));
vi.mock('../api/schedules', () => ({
  schedulesApi: { notifications: scheduleNotifications, markAllNotificationsRead },
}));
vi.mock('next/router', () => ({ useRouter: () => ({ push: routerPush }) }));
vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ user: authUser.current }),
}));
vi.mock('../hooks/useFeedback', () => ({
  useFeedback: () => ({ info: vi.fn() }),
}));

import NotificationBell from './NotificationBell';

describe('NotificationBell', () => {
  beforeEach(() => {
    localStorage.clear();
    routerPush.mockReset();
    alerts.mockReset();
    scheduleNotifications.mockReset();
    markAllNotificationsRead.mockReset();
    scheduleNotifications.mockResolvedValue([]);
    markAllNotificationsRead.mockResolvedValue({ updated: 0 });
    authUser.current = { id: 1, church: { id: 2, name: 'Igreja Teste' } };
    alerts.mockResolvedValue({
      generated_at: '2026-11-30T15:00:00Z',
      alerts: [
        {
          type: 'card_link_blocked',
          link_id: 91,
          member_id: 42,
          member_name: 'Maria Teste',
          recipient_phone_masked: '***0001',
          date: '2026-11-30',
        },
      ],
    });
  });

  it('mostra o alerta de link de carteirinha bloqueado sem telefone completo', async () => {
    renderWithProviders(<NotificationBell />);
    const bell = await screen.findByRole('button', { name: /alertas/i });
    fireEvent.click(bell);

    await waitFor(() =>
      expect(screen.getByText(/Maria Teste.*\*\*\*0001/)).toBeTruthy(),
    );
    const text = document.body.textContent || '';
    expect(text).not.toContain('5583999990001');
    expect(text).not.toContain('(83) 99999-0001');
  });

  it('não renderiza o sino sem usuário ou igreja ativa', () => {
    authUser.current = null;
    const { container } = renderWithProviders(<NotificationBell />);

    expect(container.querySelector('button')).toBeNull();
    expect(alerts).not.toHaveBeenCalled();
  });

  it('explica como resolver o link bloqueado e abre o fluxo de novo link', async () => {
    renderWithProviders(<NotificationBell />);
    fireEvent.click(await screen.findByRole('button', { name: /alertas/i }));

    expect(
      await screen.findByText(/Gere um novo link para o mesmo telefone/),
    ).toBeTruthy();
    fireEvent.click(screen.getByTestId('card-link-regenerate-42'));

    expect(routerPush).toHaveBeenCalledWith('/members?share=42');
  });

  it('renderiza todas as famílias de alerta e os atalhos de navegação', async () => {
    alerts.mockResolvedValue({
      generated_at: '2026-11-30T15:00:00Z',
      alerts: [
        { type: 'visitor_sla_critical', member_id: 1, member_name: 'Visitante Um', waiting_days: 8, date: '2026-11-30' },
        { type: 'visitor_unassigned', member_id: 2, member_name: 'Visitante Dois', date: '2026-11-30' },
        { type: 'loan_return_today', loan_id: 1, item_name: 'Projetor', borrower_name: 'Irmão A', date: '2026-11-30' },
        { type: 'loan_return_soon', loan_id: 2, item_name: 'Microfone', borrower_name: 'Irmã B', date: '2026-12-02' },
        { type: 'loan_return_overdue', loan_id: 3, item_name: 'Caixa', borrower_name: 'Irmão C', date: '2026-11-20' },
        { type: 'birthday_today', member_id: 3, member_name: 'Aniversariante Hoje', date: '2026-11-30' },
        { type: 'birthday_upcoming', member_id: 4, member_name: 'Aniversariante Próximo', date: '2026-12-01' },
        { type: 'card_validity_soon', date: '2026-12-31' },
        { type: 'card_validity_expired', date: '2026-11-01' },
        { type: 'card_link_blocked', link_id: 7, member_id: 5, member_name: 'Link Bloqueado', recipient_phone_masked: '***0007', date: '2026-11-30' },
      ],
    });

    renderWithProviders(<NotificationBell />);
    fireEvent.click(await screen.findByRole('button', { name: /alertas/i }));

    await screen.findByText(/Visitante Um/);
    expect(screen.getByText(/Visitante Um/)).toBeTruthy();
    expect(screen.getByText(/Visitante Dois/)).toBeTruthy();
    expect(screen.getByText(/Projetor/)).toBeTruthy();
    expect(screen.getByText(/Microfone/)).toBeTruthy();
    expect(screen.getByText(/Caixa/)).toBeTruthy();
    expect(screen.getByText('Aniversariante Hoje')).toBeTruthy();
    expect(screen.getByText('Aniversariante Próximo')).toBeTruthy();
    expect(screen.getByText(/31\/12\/2026/)).toBeTruthy();
    expect(screen.getByText(/01\/11\/2026/)).toBeTruthy();
    expect(screen.getByText(/Link Bloqueado/)).toBeTruthy();

    const loansButton = document.querySelector('button[aria-label="Abrir empréstimos"]');
    const membersButton = document.querySelector('button[aria-label="Abrir rol de membros"]');
    expect(loansButton).toBeTruthy();
    expect(membersButton).toBeTruthy();
    fireEvent.click(loansButton as HTMLElement);
    expect(routerPush).toHaveBeenCalledWith('/inventory');
    fireEvent.click(membersButton as HTMLElement);
    expect(routerPush).toHaveBeenCalledWith('/members');
  });

  it('mostra carteirinhas desatualizadas e leva para a fila de reenvio', async () => {
    alerts.mockResolvedValue({
      generated_at: '2026-12-04T15:00:00Z',
      alerts: [
        {
          type: 'card_config_changed',
          count: 4,
          changed_fields: ['church.card_valid_until'],
          date: '2026-12-04',
        },
        {
          type: 'card_member_changed',
          member_id: 7,
          member_name: 'Ana Teste',
          changed_fields: ['member.photo'],
          date: '2026-12-04',
        },
        {
          type: 'card_config_info_changed',
          count: 2,
          changed_fields: ['church.card_primary_color'],
          date: '2026-12-04',
        },
      ],
    });
    renderWithProviders(<NotificationBell />);
    fireEvent.click(await screen.findByRole('button', { name: /alertas/i }));

    expect(await screen.findByText(/4 carteirinha/)).toBeTruthy();
    expect(screen.getByText(/Ana Teste.*Foto/)).toBeTruthy();
    expect(screen.getByText(/aparência das carteirinhas digitais/)).toBeTruthy();

    fireEvent.click(screen.getByText('Ver membros afetados'));
    expect(routerPush).toHaveBeenCalledWith('/members?card_resend=1');
  });

  it('mostra notificações de escalas e marca como lidas ao abrir', async () => {
    scheduleNotifications.mockResolvedValue([
      {
        id: 11,
        notification_type: 'SCHEDULE_PUBLISHED',
        payload: {
          activity_title: 'Culto de Domingo',
          activity_start_at: '2026-12-07T19:00:00Z',
          roles: ['Vocal'],
        },
        schedule: 3,
        allocation: null,
        read_at: null,
        is_read: false,
        created_at: '2026-12-06T12:00:00Z',
      },
    ]);
    renderWithProviders(<NotificationBell />);
    fireEvent.click(await screen.findByRole('button', { name: /alertas/i }));

    expect(await screen.findByText('Nova escala publicada')).toBeTruthy();
    expect(screen.getByText(/Culto de Domingo/)).toBeTruthy();
    await waitFor(() => expect(markAllNotificationsRead).toHaveBeenCalledTimes(1));
  });

  it('mostra estado vazio e persiste os alertas vistos ao abrir', async () => {
    alerts.mockResolvedValue({
      generated_at: '2026-11-30T15:00:00Z',
      alerts: [],
    });
    renderWithProviders(<NotificationBell />);

    fireEvent.click(await screen.findByRole('button', { name: /alertas/i }));

    expect(await screen.findByText('Nenhum alerta no momento.')).toBeTruthy();
    expect(localStorage.getItem('idb_alerts_seen_1_2')).toBeTruthy();
  });
});
