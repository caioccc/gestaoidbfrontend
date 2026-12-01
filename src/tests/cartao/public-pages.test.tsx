import React from 'react';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { LanguageProvider } from '../../i18n';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../../test/renderWithProviders';
import { markPendingConfirmation } from '../../utils/cardLinkPending';

const exchange = vi.hoisted(() => vi.fn());
const confirm = vi.hoisted(() => vi.fn());
const session = vi.hoisted(() => vi.fn());
const close = vi.hoisted(() => vi.fn());

type RouterState = {
  isReady: boolean;
  query: Record<string, string | string[] | undefined>;
  pathname: string;
};

const routerState = vi.hoisted(() => ({
  current: {
    isReady: true,
    query: { token: 'TOKEN_DA_URL' },
    pathname: '/cartao/[token]',
  } as RouterState,
}));

vi.mock('next/router', () => ({
  useRouter: () => ({
    ...routerState.current,
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

vi.mock('../../api/cardLinks', () => ({
  default: { exchange, confirm, session, close },
}));

import CardLinkTokenPage from '../../pages/cartao/[token]';
import CardLinkSessionPage from '../../pages/cartao/index';
import { publicCardPayloadSingle } from './fixtures';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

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

describe('caminhos de erro das páginas públicas', () => {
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
    confirm.mockResolvedValue(publicCardPayloadSingle);
    session.mockRejectedValue({ response: { status: 404 } });
    close.mockResolvedValue({ ok: true });
    routerState.current = {
      isReady: true,
      query: { token: 'TOKEN_DA_URL' },
      pathname: '/cartao/[token]',
    };
  });

  it('não troca o token enquanto o router não está pronto e aceita token em array', async () => {
    routerState.current = {
      isReady: false,
      query: { token: ['PRIMEIRO', 'SEGUNDO'] },
      pathname: '/cartao/[token]',
    };
    const view = renderWithProviders(<CardLinkTokenPage />);

    expect(exchange).not.toHaveBeenCalled();

    routerState.current = { ...routerState.current, isReady: true };
    view.rerender(
      <MantineProvider>
        <LanguageProvider>
          <CardLinkTokenPage />
        </LanguageProvider>
      </MantineProvider>,
    );

    await waitFor(() => expect(exchange).toHaveBeenCalledWith('PRIMEIRO'));
    expect(await screen.findByText('Confirme a data de nascimento')).toBeTruthy();
  });

  it('sem token na rota cai direto na página genérica', async () => {
    routerState.current = {
      isReady: true,
      query: {},
      pathname: '/cartao/[token]',
    };
    renderWithProviders(<CardLinkTokenPage />);

    expect(await screen.findByTestId('card-link-generic-title')).toBeTruthy();
    expect(exchange).not.toHaveBeenCalled();
  });

  it('ignora a resposta de exchange que chega depois de desmontar', async () => {
    const pending = deferred<{ state: string; expires_at: string }>();
    exchange.mockReturnValue(pending.promise);
    const view = renderWithProviders(<CardLinkTokenPage />);

    view.unmount();
    await act(async () => {
      pending.resolve({
        state: 'CONFIRMATION_REQUIRED',
        expires_at: '2026-12-07T15:00:00Z',
      });
      await pending.promise;
    });

    expect(exchange).toHaveBeenCalledTimes(1);
  });

  it('ignora o erro de exchange que chega depois de desmontar', async () => {
    const pending = deferred<never>();
    exchange.mockReturnValue(pending.promise);
    const view = renderWithProviders(<CardLinkTokenPage />);

    view.unmount();
    await act(async () => {
      pending.reject(new Error('late failure'));
      await pending.promise.catch(() => undefined);
    });

    expect(exchange).toHaveBeenCalledTimes(1);
  });

  it('leva à página genérica quando a confirmação falha por erro do servidor', async () => {
    confirm.mockRejectedValue({ response: { status: 500 } });
    renderWithProviders(<CardLinkTokenPage />);

    await screen.findByText('Confirme a data de nascimento');
    chooseDate();
    fireEvent.click(screen.getByTestId('card-link-confirm-submit'));

    expect(await screen.findByTestId('card-link-generic-title')).toBeTruthy();
  });

  it('ignora a sessão que chega depois de desmontar', async () => {
    const pending = deferred<typeof publicCardPayloadSingle>();
    session.mockReturnValue(pending.promise);
    const view = renderWithProviders(<CardLinkSessionPage />);

    view.unmount();
    await act(async () => {
      pending.resolve(publicCardPayloadSingle);
      await pending.promise;
    });

    expect(session).toHaveBeenCalledTimes(1);
  });

  it('ignora o erro de sessão que chega depois de desmontar', async () => {
    const pending = deferred<never>();
    session.mockReturnValue(pending.promise);
    const view = renderWithProviders(<CardLinkSessionPage />);

    view.unmount();
    await act(async () => {
      pending.reject(new Error('late failure'));
      await pending.promise.catch(() => undefined);
    });

    expect(session).toHaveBeenCalledTimes(1);
  });

  it('mantém o cartão aberto quando o encerramento falha no link recém-confirmado', async () => {
    close.mockRejectedValue({ response: { status: 500 } });
    renderWithProviders(<CardLinkTokenPage />);

    await screen.findByText('Confirme a data de nascimento');
    chooseDate();
    fireEvent.click(screen.getByTestId('card-link-confirm-submit'));
    fireEvent.click(await screen.findByTestId('public-card-close'));
    fireEvent.click(screen.getByTestId('public-card-close-confirm'));

    expect(await screen.findByText(/Não conseguimos fechar/)).toBeTruthy();
    expect(screen.getByTestId('public-card-viewer')).toBeTruthy();
  });

  it('encerra a sessão do link recém-confirmado', async () => {
    renderWithProviders(<CardLinkTokenPage />);

    await screen.findByText('Confirme a data de nascimento');
    chooseDate();
    fireEvent.click(screen.getByTestId('card-link-confirm-submit'));
    fireEvent.click(await screen.findByTestId('public-card-close'));
    fireEvent.click(screen.getByTestId('public-card-close-confirm'));

    await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
    expect(await screen.findByTestId('card-link-closed-title')).toBeTruthy();
  });

  it('confirma a data no fluxo reaberto em /cartao', async () => {
    markPendingConfirmation();
    renderWithProviders(<CardLinkSessionPage />);

    await screen.findByText('Confirme a data de nascimento');
    chooseDate();
    fireEvent.click(screen.getByTestId('card-link-confirm-submit'));

    await waitFor(() => expect(confirm).toHaveBeenCalledWith('1985-04-12'));
    expect(await screen.findByTestId('public-card-viewer')).toBeTruthy();
  });

  it('mostra o erro de data no fluxo reaberto em /cartao', async () => {
    markPendingConfirmation();
    confirm.mockRejectedValue({ response: { status: 400 } });
    renderWithProviders(<CardLinkSessionPage />);

    await screen.findByText('Confirme a data de nascimento');
    chooseDate();
    fireEvent.click(screen.getByTestId('card-link-confirm-submit'));

    expect(await screen.findByTestId('card-link-confirm-error')).toHaveTextContent(
      'Não conseguimos confirmar. Confira a data e tente de novo.',
    );
  });

  it('leva à página genérica quando o fluxo reaberto falha por erro do servidor', async () => {
    markPendingConfirmation();
    confirm.mockRejectedValue({ response: { status: 500 } });
    renderWithProviders(<CardLinkSessionPage />);

    await screen.findByText('Confirme a data de nascimento');
    chooseDate();
    fireEvent.click(screen.getByTestId('card-link-confirm-submit'));

    expect(await screen.findByTestId('card-link-generic-title')).toBeTruthy();
  });
});
