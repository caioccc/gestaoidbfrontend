import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';

const memberAlerts = vi.hoisted(() => vi.fn());
const ministryAreas = vi.hoisted(() => vi.fn());
const updateMember = vi.hoisted(() => vi.fn());
const feedback = vi.hoisted(() => ({ fromError: vi.fn() }));

vi.mock('../api/accounts', () => ({
  accountsApi: { memberAlerts, ministryAreas, updateMember },
}));
vi.mock('../hooks/useFeedback', () => ({ useFeedback: () => feedback }));
vi.mock('./MemberFormModal', () => ({
  default: ({
    opened,
    member,
    onSave,
  }: {
    opened: boolean;
    member: { id: number; name: string } | null;
    onSave?: (
      payload: Record<string, unknown>,
      isEdit: boolean
    ) => Promise<unknown>;
  }) =>
    opened ? (
      <div data-testid="member-form-modal">
        <span>{member?.name}</span>
        <button
          type="button"
          data-testid="member-form-save"
          onClick={() => void onSave?.({ name: member?.name }, true)}
        >
          salvar
        </button>
      </div>
    ) : null,
}));

import MemberAlertsTab from './MemberAlertsTab';
import type { Member, RegistrationIssue } from '../types';

const issues: RegistrationIssue[] = [
  { code: 'photo_missing', severity: 'alert', fields: ['photo'] },
  { code: 'missing_fields', severity: 'alert', fields: ['email', 'father_name'] },
  { code: 'father_not_registered', severity: 'alert', names: ['José Pai'] },
];

const member = {
  id: 12,
  name: 'Maria Alerta',
  cpf: '12345678909',
  photo: null,
  analysis: { has_issues: true, has_critical: false, issues },
} as unknown as Member;

const renderTab = () =>
  renderWithProviders(<MemberAlertsTab churchName="Igreja Teste" />);

describe('MemberAlertsTab', () => {
  beforeEach(() => {
    memberAlerts.mockReset();
    ministryAreas.mockReset();
    updateMember.mockReset();
    feedback.fromError.mockReset();
    memberAlerts.mockResolvedValue({
      count: 1,
      next: null,
      previous: null,
      results: [member],
    });
    ministryAreas.mockResolvedValue([]);
    updateMember.mockResolvedValue(member);
  });

  it('carrega a primeira página com 10 itens e mostra os indicadores', async () => {
    renderTab();

    expect(await screen.findByTestId('member-alert-12')).toBeTruthy();
    expect(memberAlerts).toHaveBeenCalledWith({
      page: 1,
      page_size: 10,
      search: undefined,
    });
    expect(screen.getByText('Maria Alerta')).toBeTruthy();
    expect(screen.getByText('123.456.789-09')).toBeTruthy();
    expect(screen.getByText('Falta foto')).toBeTruthy();
    expect(screen.queryByText('Pai sem cadastro')).toBeNull();
    expect(screen.getByText(/Campos pendentes: E-mail/)).toBeTruthy();
    expect(screen.queryByText(/Nome do pai/)).toBeNull();
  });

  it('envia a busca debounced ao servidor', async () => {
    renderTab();

    await screen.findByTestId('member-alert-12');
    fireEvent.change(screen.getByTestId('member-alerts-search'), {
      target: { value: '83999991111' },
    });

    await waitFor(
      () => {
        expect(memberAlerts).toHaveBeenCalledWith({
          page: 1,
          page_size: 10,
          search: '83999991111',
        });
      },
      { timeout: 1500 },
    );
  });

  it('mostra estado vazio quando não há pendências', async () => {
    memberAlerts.mockResolvedValue({
      count: 0,
      next: null,
      previous: null,
      results: [],
    });

    renderTab();

    expect(
      await screen.findByText('Nenhum membro com pendências'),
    ).toBeTruthy();
  });

  it('abre o modal de edição ao clicar no card', async () => {
    renderTab();

    fireEvent.click(await screen.findByTestId('member-alert-12'));

    const modal = screen.getByTestId('member-form-modal');
    expect(
      within(modal).getByText('Maria Alerta'),
    ).toBeTruthy();
  });

  it('recarrega os alertas após salvar a edição', async () => {
    renderTab();

    fireEvent.click(await screen.findByTestId('member-alert-12'));
    fireEvent.click(screen.getByTestId('member-form-save'));

    await waitFor(() => {
      expect(updateMember).toHaveBeenCalledWith(
        12,
        expect.objectContaining({ name: 'Maria Alerta' })
      );
    });
    await waitFor(() => {
      expect(memberAlerts).toHaveBeenCalledTimes(2);
    });
  });
});
