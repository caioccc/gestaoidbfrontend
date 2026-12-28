import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';
import type { PublicFormMeta } from '../types';

const get = vi.hoisted(() =>
  vi.fn(async (_hash: string) => ({} as Record<string, unknown>)),
);
const submit = vi.hoisted(() =>
  vi.fn(async (_hash: string, _payload: Record<string, unknown>) => ({
    id: 1,
    status: 'PENDING',
  })),
);
const feedback = vi.hoisted(() => ({
  success: vi.fn(),
  error: vi.fn(),
  fromError: vi.fn(),
}));
const routerPush = vi.hoisted(() => vi.fn());

vi.mock('next/router', () => ({
  useRouter: () => ({ query: { hash: 'hash-teste' }, push: routerPush }),
}));
vi.mock('next/head', () => ({ default: () => null }));
vi.mock('../api/accounts', () => ({ publicFormApi: { get, submit } }));
vi.mock('../hooks/useFeedback', () => ({ useFeedback: () => feedback }));
vi.mock('../hooks/useIsMobile', () => ({ useIsMobile: () => false }));
vi.mock('../utils/memberGeocode', () => ({
  buildMemberGeocodeQuery: () => '',
  geocodeMemberAddress: vi.fn(async () => ({
    coordinates: { latitude: 1, longitude: 2 },
  })),
}));
vi.mock('../components/ImageUpload', () => ({
  default: () => <div data-testid="image-upload" />,
}));
vi.mock('../components/RelativesFormSection', () => ({
  default: () => <div data-testid="relatives-form" />,
}));

import PublicMemberFormPage from '../pages/formulario/[hash]';

const meta: PublicFormMeta = {
  type: 'candidate',
  mode: 'candidate',
  church_name: 'Igreja Teste',
  church_city: 'Recife',
  church_state: 'PE',
  church_phone: '81999999999',
  card_config: {
    card_primary_color: '#0f766e',
    card_secondary_color: '#0ea5e9',
    card_valid_until: null,
    card_front_phrase: '',
    card_back_phrase: '',
    card_theme: 'CLASSIC',
  },
  church_contact: {
    cnpj: '',
    pastor_name: '',
    phone: '81999999999',
    street: '',
    number: '',
    neighborhood: '',
    city: 'Recife',
    state: 'PE',
  },
  leader_area_options: [{ id: 8, name: 'Louvor' }],
};

const renderForm = () => renderWithProviders(<PublicMemberFormPage />);

const goToMinistry = async () => {
  fireEvent.change(await screen.findByTestId('pf-name'), {
    target: { value: 'Maria Alerta' },
  });
  fireEvent.click(screen.getByTestId('pf-stepper-next'));
  await screen.findByTestId('pf-church_entry');
};

const goToFamily = async () => {
  await goToMinistry();
  fireEvent.click(screen.getByTestId('pf-stepper-next'));
  fireEvent.click(await screen.findByTestId('pf-stepper-next'));
  await screen.findByTestId('pf-marital_status');
};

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

describe('formulário público: campos condicionais', () => {
  beforeEach(() => {
    get.mockClear();
    submit.mockClear();
    feedback.success.mockClear();
    feedback.error.mockClear();
    feedback.fromError.mockClear();
    get.mockResolvedValue(meta as unknown as Record<string, unknown>);
  });

  it('exibe o complemento da Aclamação nas opções', async () => {
    renderForm();
    await goToMinistry();

    const input = screen.getByTestId('pf-church_entry');
    fireEvent.click(input);
    fireEvent.keyDown(input, { key: 'ArrowDown' });

    const listboxId = input.getAttribute('aria-controls');
    const listbox = listboxId ? document.getElementById(listboxId) : null;
    await waitFor(() => {
      expect(
        listbox?.querySelectorAll('[role="option"]').length,
      ).toBeGreaterThan(0);
    });

    const option = Array.from(
      listbox?.querySelectorAll('[role="option"]') ?? [],
    ).find((item) => item.textContent?.includes('Aclamação'));

    expect(option?.textContent).toContain(
      'Aclamação - entrada sem Carta Transferencia',
    );
  });

  it('envia gênero, cargos e área de liderança selecionados no cadastro público', async () => {
    renderForm();
    await selectOption('pf-gender', 'Masculino');
    await goToMinistry();
    await selectOption('pf-ministerial-role', 'Diácono');
    await selectOption('pf-administrative-role', 'Secretário(a)');
    fireEvent.click(screen.getByTestId('pf-is-leader'));
    await selectOption('pf-leader-area', 'Louvor');
    fireEvent.click(screen.getByTestId('pf-stepper-next'));
    fireEvent.click(await screen.findByTestId('pf-stepper-next'));
    fireEvent.click(await screen.findByTestId('pf-stepper-next'));
    fireEvent.click(await screen.findByTestId('pf-submit'));

    await waitFor(() => expect(submit).toHaveBeenCalled());
    expect(submit.mock.calls[0][1]).toMatchObject({
      gender: 'M',
      ministerial_role: 'DIACONO',
      administrative_role: 'SECRETARIO',
      is_leader: true,
      leader_area: 8,
      leader_area_other: '',
    });
  });

  it('limpa a área de liderança ao desativar o switch', async () => {
    renderForm();
    await goToMinistry();
    const leaderSwitch = screen.getByTestId('pf-is-leader');
    fireEvent.click(leaderSwitch);
    await selectOption('pf-leader-area', 'Louvor');
    fireEvent.click(leaderSwitch);
    expect(screen.queryByTestId('pf-leader-area')).toBeNull();

    fireEvent.click(screen.getByTestId('pf-stepper-next'));
    fireEvent.click(await screen.findByTestId('pf-stepper-next'));
    fireEvent.click(await screen.findByTestId('pf-stepper-next'));
    fireEvent.click(await screen.findByTestId('pf-submit'));

    await waitFor(() => expect(submit).toHaveBeenCalled());
    expect(submit.mock.calls[0][1]).toMatchObject({
      ministerial_role: 'MEMBRO',
      administrative_role: '',
      is_leader: false,
      leader_area: null,
      leader_area_other: '',
    });
  });

  it('mostra batismo apenas para BATISMO e envia null quando oculto', async () => {
    renderForm();
    await goToMinistry();

    expect(screen.queryByTestId('pf-baptism_date')).toBeNull();
    await selectOption('pf-church_entry', 'Batismo');
    fireEvent.change(await screen.findByTestId('pf-baptism_date'), {
      target: { value: '01/01/2000' },
    });
    await selectOption('pf-church_entry', 'Aclamação');

    expect(screen.queryByTestId('pf-baptism_date')).toBeNull();
    fireEvent.click(screen.getByTestId('pf-stepper-next'));
    fireEvent.click(await screen.findByTestId('pf-stepper-next'));
    fireEvent.click(await screen.findByTestId('pf-stepper-next'));
    fireEvent.click(await screen.findByTestId('pf-submit'));

    await waitFor(() => expect(submit).toHaveBeenCalled());
    expect(submit.mock.calls[0][1]).toMatchObject({
      church_entry: 'ACLAMACAO',
      baptism_date: null,
    });
  });

  it('mostra casamento apenas para CASADO e envia null quando oculto', async () => {
    renderForm();
    await goToFamily();

    expect(screen.queryByTestId('pf-marriage_date')).toBeNull();
    await selectOption('pf-marital_status', 'Casado');
    fireEvent.change(await screen.findByTestId('pf-marriage_date'), {
      target: { value: '01/01/2010' },
    });
    await selectOption('pf-marital_status', 'Solteiro');

    expect(screen.queryByTestId('pf-marriage_date')).toBeNull();
    fireEvent.click(screen.getByTestId('pf-stepper-next'));
    fireEvent.click(screen.getByTestId('pf-submit'));

    await waitFor(() => expect(submit).toHaveBeenCalled());
    expect(submit.mock.calls[0][1]).toMatchObject({
      marital_status: 'SOLTEIRO',
      marriage_date: null,
    });
  });

  it('exibe a prévia da carteirinha com QR demonstrativo antes do envio', async () => {
    renderForm();
    await goToFamily();

    fireEvent.click(screen.getByTestId('pf-stepper-next'));

    expect(await screen.findByTestId('member-card-flip')).toBeTruthy();
    expect(screen.getByText('Demonstração')).toBeTruthy();
    expect(
      screen.getByText('QR demonstrativo; não valida a carteirinha.'),
    ).toBeTruthy();
    expect(screen.queryByText('CPF')).toBeNull();
    expect(screen.queryByText('Nascimento')).toBeNull();
    expect(screen.queryByText('Estado Civil')).toBeNull();
  });
});
