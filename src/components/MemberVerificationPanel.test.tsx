import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';
import type { Member } from '../types';

const api = vi.hoisted(() => ({ get: vi.fn(), links: vi.fn() }));
vi.mock('../api/memberVerification', () => ({ memberVerificationApi: api }));
vi.mock('../hooks/useFeedback', () => ({ useFeedback: () => ({}) }));

import MemberVerificationPanel from './MemberVerificationPanel';

const member = {
  id: 1, name: 'Maria José', cpf: '52998224725', rg: '', birth_date: '2000-01-10',
  mother_name: 'Ana', father_name: '', card_number: '00008', photo: '',
} as unknown as Member;

describe('MemberVerificationPanel', () => {
  // jsdom não implementa document.fonts, usado pelo Textarea com autosize
  Object.defineProperty(document, 'fonts', { value: new EventTarget(), configurable: true });

  it('mostra identificação, portais e histórico com o papel do autor', async () => {
    api.get.mockResolvedValue({
      status: 'EM_ANALISE', basic_data_checked: false, cpf_checked: false,
      records_checked: false, records_checked_on: null, notes: '', updated_at: null,
      history: [{ id: 1, actor_name: 'João', actor_role: 'Secretaria', action: 'VIEW', summary: '', created_at: '2026-12-25T12:00:00Z' }],
    });
    api.links.mockResolvedValue([
      { id: 1, category: 'CPF', title: 'Receita', description: '', url: 'https://example.org', is_active: true },
    ]);

    renderWithProviders(<MemberVerificationPanel member={member} />);

    expect(await screen.findByText(/00008/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Receita/ })).toHaveAttribute('href', 'https://example.org');
    expect(screen.getByText('João • Secretaria')).toBeInTheDocument();
  });
});
