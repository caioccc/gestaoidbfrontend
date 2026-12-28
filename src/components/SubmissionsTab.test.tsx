import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';

const memberSubmissions = vi.hoisted(() => vi.fn());
const reviewMemberSubmission = vi.hoisted(() => vi.fn());
const updateMemberSubmission = vi.hoisted(() => vi.fn());
const churchMemberFormLink = vi.hoisted(() => vi.fn());
const ministryAreas = vi.hoisted(() => vi.fn());
const feedback = vi.hoisted(() => ({
  show: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  fromError: vi.fn(),
}));
const formModal = vi.hoisted(() => vi.fn());

vi.mock('../api/accounts', () => ({
  accountsApi: {
    memberSubmissions,
    reviewMemberSubmission,
    updateMemberSubmission,
    churchMemberFormLink,
    churchMemberFormLinkRegenerate: vi.fn(),
    ministryAreas,
  },
}));
vi.mock('../hooks/useFeedback', () => ({ useFeedback: () => feedback }));
vi.mock('../hooks/useChurchCardConfig', () => ({
  useChurchCardConfig: () => ({
    config: {},
    contact: {},
    profile: { name: 'Igreja Teste' },
    refresh: vi.fn(),
  }),
}));
vi.mock('./MemberFormModal', () => ({
  default: (props: Record<string, any>) => {
    formModal(props);
    return props.opened ? (
      <div data-testid="member-form-modal-mock">
        <button
          data-testid="member-form-modal-save"
          onClick={() => props.onSave?.({ name: 'Nome Editado' })}
        >
          Save
        </button>
      </div>
    ) : null;
  },
}));

import SubmissionsTab from './SubmissionsTab';

const pendingItem = {
  id: 7,
  church: 1,
  member: null,
  member_name: null,
  member_card_number: null,
  source_hash: 'hash',
  data: { name: 'Candidato Pendente', gender: 'F' },
  status: 'PENDING',
  status_display: 'Pendente de revisão',
  reviewed_by: null,
  reviewed_by_name: null,
  notes: '',
  created_at: '2026-12-01T10:00:00Z',
  updated_at: '2026-12-01T10:00:00Z',
  reviewed_at: null,
};

describe('SubmissionsTab: edição de pendências', () => {
  beforeEach(() => {
    memberSubmissions.mockReset().mockResolvedValue({ count: 1, results: [pendingItem] });
    churchMemberFormLink.mockReset().mockResolvedValue({ hash: 'hash', url: '' });
    ministryAreas.mockReset().mockResolvedValue([]);
    updateMemberSubmission.mockReset().mockResolvedValue(pendingItem);
    reviewMemberSubmission.mockReset().mockResolvedValue(pendingItem);
    formModal.mockClear();
    feedback.show.mockClear();
    feedback.fromError.mockClear();
  });

  it('abre o modal de cadastro com os dados da pendência e mantém status PENDING após salvar', async () => {
    renderWithProviders(<SubmissionsTab />);
    await screen.findByTestId('submission-row-7');

    fireEvent.click(screen.getByTestId('submission-edit-7'));
    await waitFor(() => {
      const lastProps = formModal.mock.lastCall?.[0];
      expect(lastProps?.opened).toBe(true);
      expect(lastProps?.submissionData).toEqual(pendingItem.data);
      expect(lastProps?.successMessage).toBe('Pendência atualizada e ainda aguarda revisão.');
    });

    fireEvent.click(screen.getByTestId('member-form-modal-save'));
    await waitFor(() =>
      expect(updateMemberSubmission).toHaveBeenCalledWith(7, { name: 'Nome Editado' }),
    );
    await waitFor(() => expect(memberSubmissions).toHaveBeenCalledTimes(2));
    const data = memberSubmissions.mock.calls[1][0];
    expect(data.status).toBe('PENDING');
  });

  it('oferece edição também a partir do modal Ver dados', async () => {
    renderWithProviders(<SubmissionsTab />);
    await screen.findByTestId('submission-row-7');

    fireEvent.click(screen.getByTestId('submission-view-7'));
    fireEvent.click(await screen.findByTestId('submission-edit-from-view-7'));
    await waitFor(() => {
      expect(formModal.mock.lastCall?.[0]?.opened).toBe(true);
      expect(formModal.mock.lastCall?.[0]?.submissionData).toEqual(pendingItem.data);
    });
  });

  it('não oferece edição para submissões já revisadas', async () => {
    memberSubmissions.mockResolvedValue({
      count: 1,
      results: [{ ...pendingItem, status: 'APPROVED', status_display: 'Aprovado' }],
    });
    renderWithProviders(<SubmissionsTab />);
    await screen.findByTestId('submission-row-7');

    expect(screen.queryByTestId('submission-edit-7')).toBeNull();
  });
});
