import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';

const churchUsers = vi.hoisted(() => vi.fn(() => Promise.resolve([])));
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
  accountsApi: { churchUsers, members: vi.fn(() => Promise.resolve([])) },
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
vi.mock('./RelativesFormSection', () => ({
  default: () => <div data-testid="relatives-form" />,
}));

import MemberFormModal from './MemberFormModal';
import type { Member } from '../types';

const member = {
  id: 12,
  church: 1,
  name: 'Maria Alerta',
  phone: '83999991111',
  email: 'maria@example.com',
  cpf: '12345678909',
  status: 'ACTIVE',
} as unknown as Member;

const renderForm = (props: Partial<React.ComponentProps<typeof MemberFormModal>> = {}) =>
  renderWithProviders(
    <MemberFormModal
      opened
      onClose={vi.fn()}
      member={null}
      areas={[]}
      churchName="Igreja Teste"
      {...props}
    />
  );

describe('MemberFormModal stepper', () => {
  beforeEach(() => {
    churchUsers.mockClear();
    feedback.success.mockClear();
    feedback.error.mockClear();
    feedback.fromError.mockClear();
    roleHelpers.hasRole.mockClear();
    roleHelpers.isAdmin = false;
  });

  it('permite salto livre entre steps na edição', async () => {
    renderForm({ member });

    fireEvent.click(await screen.findByTestId('member-step-card'));

    expect(screen.getByTestId('member-submit')).toBeTruthy();
    expect(screen.queryByTestId('member-stepper-next')).toBeNull();

    fireEvent.click(screen.getByTestId('member-step-personal'));

    expect(screen.getByTestId('member-stepper-next')).toBeTruthy();
  });

  it('valida os steps intermediários no cadastro', async () => {
    renderForm();

    fireEvent.click(await screen.findByTestId('member-step-card'));

    expect(screen.getByTestId('member-stepper-next')).toBeTruthy();
    expect(screen.queryByTestId('member-submit')).toBeNull();
    expect(
      screen.getByText('Informe seu nome completo (nome e sobrenome).')
    ).toBeTruthy();
  });

  it('avança direto no cadastro quando os steps intermediários são válidos', async () => {
    renderForm();

    fireEvent.change(await screen.findByTestId('member-name'), {
      target: { value: 'Maria Alerta' },
    });
    fireEvent.click(screen.getByTestId('member-step-card'));

    expect(screen.getByTestId('member-submit')).toBeTruthy();
  });

  it('exibe o step de endereço com o botão de geolocalizar desabilitado', async () => {
    roleHelpers.isAdmin = true;
    renderForm({ member });

    fireEvent.click(await screen.findByTestId('member-step-address'));

    expect(screen.getByTestId('member-step-address')).toBeTruthy();
    expect(screen.getByTestId('member-street')).toBeTruthy();
    const geolocate = screen.getByTestId('member-geolocate') as HTMLButtonElement;
    expect(geolocate.disabled).toBe(true);
  });
});

const selectOption = async (testId: string, label: string) => {
  const input = await screen.findByTestId(testId);
  fireEvent.click(input);
  fireEvent.keyDown(input, { key: 'ArrowDown' });

  const listboxId = input.getAttribute('aria-controls');
  const listbox = listboxId ? document.getElementById(listboxId) : null;
  await waitFor(() => {
    expect(listbox?.querySelectorAll('[role="option"]').length).toBeGreaterThan(
      0,
    );
  });

  const option = Array.from(
    listbox?.querySelectorAll('[role="option"]') ?? [],
  ).find((item) => item.textContent?.includes(label));
  expect(option).toBeTruthy();
  fireEvent.click(option!);
};

describe('MemberFormModal campos condicionais', () => {
  beforeEach(() => {
    churchUsers.mockClear();
    feedback.success.mockClear();
    feedback.error.mockClear();
    feedback.fromError.mockClear();
  });

  it('exibe o complemento da Aclamação na lista de opções', async () => {
    renderForm({ member });

    fireEvent.click(await screen.findByTestId('member-step-ministry'));
    const input = await screen.findByTestId('member-church-entry');
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });

    const listboxId = input.getAttribute('aria-controls');
    const listbox = listboxId ? document.getElementById(listboxId) : null;
    await waitFor(() => {
      expect(listbox?.querySelectorAll('[role="option"]').length).toBeGreaterThan(
        0,
      );
    });

    const option = Array.from(
      listbox?.querySelectorAll('[role="option"]') ?? [],
    ).find((item) => item.textContent?.includes('Aclamação'));

    expect(option?.textContent).toContain(
      'Aclamação - entrada sem Carta Transferencia',
    );
  });

  it('mostra e salva a data de batismo quando a entrada é transferência', async () => {
    const save = vi.fn(
      async (_payload: Record<string, unknown>, _isEdit: boolean) => member,
    );
    renderForm({ member, onSave: save });

    fireEvent.click(await screen.findByTestId('member-step-ministry'));

    await selectOption('member-church-entry', 'Carta de Transferência');
    expect(await screen.findByTestId('member-baptism')).toBeTruthy();
    fireEvent.change(await screen.findByTestId('member-baptism'), {
      target: { value: '01/01/2000' },
    });

    fireEvent.click(screen.getByTestId('member-step-card'));
    fireEvent.click(screen.getByTestId('member-submit'));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][0]).toMatchObject({
      church_entry: 'TRANSFERENCIA',
      baptism_date: '2000-01-01',
    });
  });

  it('deixa estado civil vazio se o valor legado veio de entrada na igreja', async () => {
    renderForm({
      member: {
        ...member,
        church_entry: 'TRANSFERENCIA',
        marital_status: 'TRANSFERENCIA',
      } as unknown as Member,
    });

    fireEvent.click(await screen.findByTestId('member-step-family'));

    expect(
      await screen.findByTestId('member-marital-status'),
    ).toHaveValue('');
  });

  it('mantém estado civil vazio ao avançar após selecionar Batismo na entrada', async () => {
    renderForm();
    fireEvent.change(await screen.findByTestId('member-name'), {
      target: { value: 'Maria Alerta' },
    });

    fireEvent.click(await screen.findByTestId('member-step-ministry'));
    await selectOption('member-church-entry', 'Batismo');
    fireEvent.click(screen.getByTestId('member-step-family'));

    expect(await screen.findByTestId('member-marital-status')).toHaveValue('');
  });

  it('mantém estado civil vazio ao editar após mudar a entrada para Batismo', async () => {
    renderForm({ member: { ...member, church_entry: '' } as Member });

    fireEvent.click(await screen.findByTestId('member-step-ministry'));
    await selectOption('member-church-entry', 'Batismo');
    fireEvent.click(screen.getByTestId('member-step-family'));

    expect(await screen.findByTestId('member-marital-status')).toHaveValue('');
  });

  it('mostra casamento apenas para CASADO e limpa a data ao trocar', async () => {
    const save = vi.fn(
      async (_payload: Record<string, unknown>, _isEdit: boolean) => member,
    );
    renderForm({ member, onSave: save });

    fireEvent.click(await screen.findByTestId('member-step-family'));

    expect(screen.queryByTestId('member-marriage')).toBeNull();
    await selectOption('member-marital-status', 'Casado');
    fireEvent.change(await screen.findByTestId('member-marriage'), {
      target: { value: '01/01/2010' },
    });
    await selectOption('member-marital-status', 'Solteiro');

    expect(screen.queryByTestId('member-marriage')).toBeNull();

    fireEvent.click(screen.getByTestId('member-step-card'));
    fireEvent.click(screen.getByTestId('member-submit'));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][0]).toMatchObject({
      marital_status: 'SOLTEIRO',
      marriage_date: null,
    });
  });

  it('preenche, oculta campos de membro e salva dados de submissão pendente', async () => {
    const save = vi.fn(async (_payload: unknown, _isEdit: boolean) => undefined);
    renderForm({
      areas: [{ id: 8, name: 'Louvor' }] as any,
      submissionData: {
        name: 'Candidato Pendente',
        phone: '83988887777',
        gender: 'F',
        ministerial_role: 'DIACONISA',
        administrative_role: 'SECRETARIO',
        is_leader: true,
        leader_area: 8,
        notes: 'Observação enviada',
      } as any,
      successMessage: 'Pendência atualizada e ainda aguarda revisão.',
      onSave: save,
    });

    expect(await screen.findByTestId('member-name')).toHaveValue('Candidato Pendente');
    fireEvent.click(screen.getByTestId('member-step-ministry'));
    expect(screen.queryByTestId('member-status')).toBeNull();
    expect(screen.queryByTestId('member-account')).toBeNull();
    expect(screen.queryByTestId('member-ministry-areas')).toBeNull();
    expect(screen.queryByTestId('member-growth-groups')).toBeNull();
    expect(screen.getByTestId('member-ministerial-role')).toHaveValue('Diaconisa');
    expect(screen.getByTestId('member-administrative-role')).toHaveValue('Secretário(a)');
    expect(screen.getByTestId('member-leader-area')).toHaveValue('Louvor');

    fireEvent.click(screen.getByTestId('member-step-card'));
    fireEvent.click(screen.getByTestId('member-submit'));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(save.mock.calls[0][0]).toMatchObject({
      name: 'Candidato Pendente',
      gender: 'F',
      ministerial_role: 'DIACONISA',
      administrative_role: 'SECRETARIO',
      is_leader: true,
      leader_area: 8,
    });
    expect(save.mock.calls[0][1]).toBe(true);
    expect(feedback.success).toHaveBeenCalledWith(
      'Pendência atualizada e ainda aguarda revisão.',
    );
  });
});
