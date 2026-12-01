import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';

const exchange = vi.hoisted(() => vi.fn());
const confirm = vi.hoisted(() => vi.fn());
const session = vi.hoisted(() => vi.fn());
const close = vi.hoisted(() => vi.fn());

vi.mock('next/router', () => ({
  useRouter: () => ({
    isReady: true,
    query: { token: 'TOKEN_DA_URL' },
    pathname: '/cartao/[token]',
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

vi.mock('../../api/cardLinks', () => ({
  default: { exchange, confirm, session, close },
}));

import CardLinkTokenPage from '../../pages/cartao/[token]';
import CardLinkSessionPage from '../../pages/cartao/index';
import { publicCardPayload, publicCardPayloadSingle } from './fixtures';

const chooseDate = () => {
  fireEvent.change(screen.getByTestId('card-link-day'), {
    target: { value: '12' },
  });
  fireEvent.change(screen.getByTestId('card-link-month'), {
    target: { value: '4' },
  });
  fireEvent.change(screen.getByTestId('card-link-year'), {
    target: { value: '1985' },
  });
};

describe('fluxo público do link', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    exchange.mockReset();
    confirm.mockReset();
    session.mockReset();
    close.mockReset();
    exchange.mockResolvedValue({
      state: 'CONFIRMATION_REQUIRED',
      expires_at: '2026-12-07T15:00:00Z',
    });
    confirm.mockResolvedValue(publicCardPayload);
    session.mockResolvedValue(publicCardPayload);
    close.mockResolvedValue({ ok: true });
  });

  it('troca o token, confirma a data e mostra os cartões', async () => {
    renderWithProviders(<CardLinkTokenPage />);

    expect(await screen.findByText('Confirme a data de nascimento')).toBeTruthy();
    expect(exchange).toHaveBeenCalledWith('TOKEN_DA_URL');
    expect(window.location.pathname).toBe('/cartao');

    chooseDate();
    fireEvent.click(screen.getByTestId('card-link-confirm-submit'));

    await waitFor(() =>
      expect(confirm).toHaveBeenCalledWith('1985-04-12'),
    );
    expect(await screen.findByTestId('public-card-viewer')).toBeTruthy();
    expect(screen.getByText('As carteirinhas da família estão prontas')).toBeTruthy();
    expect(screen.queryByText('TOKEN_DA_URL')).toBeNull();
  });

  it('reabre a confirmação ao atualizar antes de confirmar', async () => {
    const first = renderWithProviders(<CardLinkTokenPage />);
    expect(await screen.findByText('Confirme a data de nascimento')).toBeTruthy();
    first.unmount();
    session.mockRejectedValue({ response: { status: 404 } });

    renderWithProviders(<CardLinkSessionPage />);

    expect(await screen.findByText('Confirme a data de nascimento')).toBeTruthy();
  });

  it('token inválido cai na página genérica, sem PII', async () => {
    exchange.mockRejectedValue({ response: { status: 404 } });

    renderWithProviders(<CardLinkTokenPage />);

    expect(await screen.findByTestId('card-link-generic-title')).toBeTruthy();
    expect(exchange).toHaveBeenCalledWith('TOKEN_DA_URL');
    const text = document.body.textContent || '';
    expect(text).not.toContain('TOKEN_DA_URL');
    expect(text).not.toContain('Maria Clara');
    expect(text).not.toContain('Igreja Exemplo');
  });

  it('confirmação rejeitada exibe erro genérico e permite tentar de novo', async () => {
    confirm.mockRejectedValue({ response: { status: 400 } });
    renderWithProviders(<CardLinkTokenPage />);

    await screen.findByText('Confirme a data de nascimento');
    chooseDate();
    fireEvent.click(screen.getByTestId('card-link-confirm-submit'));

    expect(await screen.findByTestId('card-link-confirm-error')).toHaveTextContent(
      'Não conseguimos confirmar. Confira a data e tente de novo.',
    );
    expect(screen.queryByTestId('public-card-viewer')).toBeNull();
  });

  it('reabre a sessão já confirmada em /cartao', async () => {
    session.mockResolvedValue(publicCardPayloadSingle);
    renderWithProviders(<CardLinkSessionPage />);

    expect(await screen.findByTestId('public-card-viewer')).toBeTruthy();
    expect(session).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Sua carteirinha está pronta')).toBeTruthy();
  });

  it('sem sessão válida em /cartao mostra a página genérica', async () => {
    session.mockRejectedValue({ response: { status: 404 } });
    renderWithProviders(<CardLinkSessionPage />);

    expect(await screen.findByTestId('card-link-generic-title')).toBeTruthy();
  });

  it('não encerra o acesso se a API falhar', async () => {
    session.mockResolvedValue(publicCardPayloadSingle);
    close.mockRejectedValue({ response: { status: 500 } });
    renderWithProviders(<CardLinkSessionPage />);

    fireEvent.click(await screen.findByTestId('public-card-close'));
    fireEvent.click(screen.getByTestId('public-card-close-confirm'));

    expect(await screen.findByText(/Não conseguimos fechar/)).toBeTruthy();
    expect(screen.getByTestId('public-card-viewer')).toBeTruthy();
    expect(screen.queryByTestId('card-link-closed-title')).toBeNull();
  });

  it('encerra a sessão e volta à página genérica', async () => {
    session.mockResolvedValue(publicCardPayloadSingle);
    renderWithProviders(<CardLinkSessionPage />);

    fireEvent.click(await screen.findByTestId('public-card-close'));
    fireEvent.click(screen.getByTestId('public-card-close-confirm'));

    await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
    expect(await screen.findByTestId('card-link-closed-title')).toBeTruthy();
  });
});
