import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';
import type { Member } from '../types';

const api = vi.hoisted(() => ({ links: vi.fn() }));
vi.mock('../api/memberVerification', () => ({ memberVerificationApi: api }));
vi.mock('../hooks/useFeedback', () => ({ useFeedback: () => ({}) }));

import MemberVerificationPanel from './MemberVerificationPanel';

const member = {
  id: 1, name: 'Maria José', cpf: '52998224725', rg: '', birth_date: '2000-01-10',
  mother_name: 'Ana', father_name: '', card_number: '00008', photo: '',
} as unknown as Member;

describe('MemberVerificationPanel', () => {
  it('mostra identificação e portais, sem conferência nem histórico', async () => {
    api.links.mockResolvedValue([
      { id: 1, category: 'CPF', title: 'Receita', description: '', url: 'https://example.org', is_active: true },
    ]);

    renderWithProviders(<MemberVerificationPanel member={member} />);

    expect(await screen.findByText(/00008/)).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /Receita/ })).toHaveAttribute('href', 'https://example.org');
    expect(screen.queryByTestId('save-verification')).not.toBeInTheDocument();
  });
});
