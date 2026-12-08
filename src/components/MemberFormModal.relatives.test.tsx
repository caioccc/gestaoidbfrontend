import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';

const churchUsers = vi.hoisted(() => vi.fn(() => Promise.resolve([])));
const membersApi = vi.hoisted(() => vi.fn());
const feedback = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  fromError: vi.fn(),
}));
const roleHelpers = vi.hoisted(() => ({
  isAdmin: false,
  role: '',
  hasRole: vi.fn(() => false),
}));

vi.mock('../contexts/AuthContext', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../contexts/AuthContext')>();
  return {
    ...actual,
    useAuth: () => ({
      user: null,
      isAuthenticated: true,
      isLoading: false,
    }),
    useRoleHelpers: () => roleHelpers,
  };
});
vi.mock('../api/accounts', () => ({
  accountsApi: { churchUsers, members: membersApi },
  growthGroupsApi: {
    list: vi.fn(() => Promise.resolve([])),
    memberGroups: vi.fn(() => Promise.resolve([])),
    syncMemberGroups: vi.fn(() => Promise.resolve([])),
  },
}));
vi.mock('../hooks/useFeedback', () => ({ useFeedback: () => feedback }));
vi.mock('../hooks/useIsMobile', () => ({ useIsMobile: () => false }));
vi.mock('../utils/memberGeocode', () => ({
  buildMemberGeocodeQuery: () => '',
  geocodeMemberAddress: vi.fn(),
}));
vi.mock('./ChurchMap', () => ({
  default: () => <div data-testid="church-map" />,
}));
vi.mock('./ImageUpload', () => ({
  default: () => <div data-testid="image-upload" />,
}));
vi.mock('./MaskedTextInput', () => ({
  default: () => <input />,
}));
vi.mock('./MemberCard', () => ({
  default: () => <div data-testid="member-card" />,
}));

import MemberFormModal from './MemberFormModal';
import type { Member } from '../types';

const linkedMember = {
  id: 77,
  church: 1,
  name: 'João Vinculado',
  phone: '83988887777',
  birth_date: '1985-03-04',
  card_number: '0077',
  status: 'ACTIVE',
  relatives: [],
} as unknown as Member;

const selectOption = async (testId: string, label: string) => {
  const input = await screen.findByTestId(testId);
  fireEvent.click(input);
  fireEvent.keyDown(input, { key: 'ArrowDown' });

  const listboxId = input.getAttribute('aria-controls');
  const listbox = listboxId ? document.getElementById(listboxId) : null;
  await waitFor(() => {
    expect(listbox?.querySelectorAll('[role="option"]').length).toBeGreaterThan(0);
  });

  const option = Array.from(
    listbox?.querySelectorAll('[role="option"]') ?? [],
  ).find((item) => item.textContent?.includes(label));
  expect(option).toBeTruthy();
  fireEvent.click(option!);
};

const renderForm = (onSave = vi.fn().mockResolvedValue({ ...linkedMember, id: 99 })) =>
  renderWithProviders(
    <MemberFormModal
      opened
      onClose={vi.fn()}
      member={null}
      areas={[]}
      churchName="Igreja Teste"
      onSave={onSave}
    />
  );

const openFamilyStep = async () => {
  fireEvent.change(await screen.findByTestId('member-name'), {
    target: { value: 'Novo Membro Fictício' },
  });
  fireEvent.click(screen.getByTestId('member-step-family'));
  await screen.findByTestId('member-add-relative');
};

describe('MemberFormModal vínculo de parentes na criação', () => {
  beforeEach(() => {
    churchUsers.mockClear();
    membersApi.mockReset();
    membersApi.mockResolvedValue([linkedMember]);
    feedback.success.mockClear();
    feedback.error.mockClear();
    feedback.fromError.mockClear();
  });

  it('oferece vínculo de membro existente ao criar um novo membro', async () => {
    renderForm();
    await openFamilyStep();

    fireEvent.click(screen.getByTestId('member-add-relative'));

    expect(await screen.findByTestId('member-relative-mode-0')).toBeTruthy();
    expect(screen.getByTestId('member-relative-linked-member-0')).toBeTruthy();
    expect(screen.getByText('Informar os dados manualmente')).toBeTruthy();
    expect(screen.getByText('Vincular membro existente')).toBeTruthy();
  });

  it('envia linked_member e os dados derivados do parente vinculado', async () => {
    const onSave = vi.fn().mockResolvedValue({ ...linkedMember, id: 99 });
    renderForm(onSave);
    await openFamilyStep();

    fireEvent.click(screen.getByTestId('member-add-relative'));
    await selectOption('member-relative-linked-member-0', 'João Vinculado');
    await selectOption('member-relative-kinship-0', 'Cônjuge');

    fireEvent.click(screen.getByTestId('member-step-card'));
    fireEvent.click(await screen.findByTestId('member-submit'));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const [payload, isEdit] = onSave.mock.calls[0];
    expect(isEdit).toBe(false);
    expect(payload.relatives).toEqual([
      expect.objectContaining({
        name: 'João Vinculado',
        kinship: 'CONJUGE',
        birth_date: '1985-03-04',
        phone: '83988887777',
        linked_member: 77,
      }),
    ]);
    expect(payload.relatives[0]).not.toHaveProperty('reciprocal_kinship');
  });

  it('envia a escolha Pai/Mãe quando o parente vinculado é Filho', async () => {
    const onSave = vi.fn().mockResolvedValue({ ...linkedMember, id: 99 });
    renderForm(onSave);
    await openFamilyStep();

    fireEvent.click(screen.getByTestId('member-add-relative'));
    await selectOption('member-relative-linked-member-0', 'João Vinculado');
    await selectOption('member-relative-kinship-0', 'Filho(a)');
    await selectOption('member-relative-reciprocal-kinship-0', 'Mãe');

    fireEvent.click(screen.getByTestId('member-step-card'));
    fireEvent.click(await screen.findByTestId('member-submit'));

    await waitFor(() => expect(onSave).toHaveBeenCalled());
    const [payload] = onSave.mock.calls[0];
    expect(payload.relatives[0]).toEqual(
      expect.objectContaining({
        kinship: 'FILHO',
        linked_member: 77,
        reciprocal_kinship: 'MAE',
      })
    );
  });
});
