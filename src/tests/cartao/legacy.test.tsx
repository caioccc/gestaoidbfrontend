import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';

const exchange = vi.hoisted(() => vi.fn());
const confirm = vi.hoisted(() => vi.fn());

vi.mock('next/router', () => ({
  useRouter: () => ({
    isReady: true,
    query: { token: 'PUBLIC_HASH_LEGADO' },
    pathname: '/cartao/[token]',
    push: vi.fn(),
    replace: vi.fn(),
  }),
}));

vi.mock('../../api/cardLinks', () => ({
  default: {
    exchange,
    confirm,
    session: vi.fn(),
    close: vi.fn(),
  },
}));

import CardLinkTokenPage from '../../pages/cartao/[token]';
import { publicCardPayloadSingle } from './fixtures';

describe('link legado', () => {
  beforeEach(() => {
    exchange.mockReset();
    confirm.mockReset();
    exchange.mockResolvedValue({
      state: 'CONFIRMATION_REQUIRED',
      expires_at: '2026-12-07T15:00:00Z',
    });
    confirm.mockResolvedValue(publicCardPayloadSingle);
  });

  it('usa a mesma página de confirmação e mostra só a carteirinha do membro', async () => {
    renderWithProviders(<CardLinkTokenPage />);

    expect(await screen.findByText('Confirme a data de nascimento')).toBeTruthy();
    expect(exchange).toHaveBeenCalledWith('PUBLIC_HASH_LEGADO');

    fireEvent.change(screen.getByTestId('card-link-day'), {
      target: { value: '12' },
    });
    fireEvent.change(screen.getByTestId('card-link-month'), {
      target: { value: '4' },
    });
    fireEvent.change(screen.getByTestId('card-link-year'), {
      target: { value: '1985' },
    });
    fireEvent.click(screen.getByTestId('card-link-confirm-submit'));

    await waitFor(() => expect(confirm).toHaveBeenCalledWith('1985-04-12'));
    expect(await screen.findByTestId('public-card-0')).toBeTruthy();
    expect(screen.queryByTestId('public-card-1')).toBeNull();
    expect(screen.queryByText('Carteirinhas da família')).toBeNull();
  });
});
