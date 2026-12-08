import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';

const cardLinkOptions = vi.hoisted(() => vi.fn());
const createCardLink = vi.hoisted(() => vi.fn());
const markCardLinkSent = vi.hoisted(() => vi.fn());
const revokeCardLink = vi.hoisted(() => vi.fn());

vi.mock('../api/accounts', () => ({
  accountsApi: {
    cardLinkOptions,
    createCardLink,
    markCardLinkSent,
    revokeCardLink,
  },
}));

import ShareMemberCardModal from './ShareMemberCardModal';
import type { Member, StaffCardLinkOptions } from '../types';

const member = {
  id: 42,
  name: 'Maria Clara de Souza',
  phone: '(83) 99999-0001',
} as Member;

const adultOptions: StaffCardLinkOptions = {
  member: {
    id: 42,
    name: 'Maria Clara de Souza',
    is_minor: false,
    birth_date: '1985-04-12',
    phone: '(83) 99999-0001',
  },
  adult_options: {
    available: true,
    phones: [
      { phone: '(83) 99999-0001', label: 'Titular', member_id: 42 },
      { phone: '(83) 98888-0002', label: 'Cônjuge', member_id: 43 },
    ],
    scope_preview: [
      { member_id: 42, name: 'Maria Clara de Souza', label: 'TITULAR' },
    ],
    family_scope_preview: [
      { member_id: 42, name: 'Maria Clara de Souza', label: 'TITULAR' },
      { member_id: 43, name: 'João da Silva', label: 'CONJUGE' },
      { member_id: 44, name: 'Ana Beatriz', label: 'DEPENDENTE', is_minor: true },
    ],
    family_available: true,
    family_shared_dob: true,
    max_attempts: 5,
    family_max_attempts: 3,
  },
  minor_options: null,
  active_links: [],
  pendencies: [],
};

const created = {
  id: 91,
  link_type: 'ADULT' as const,
  state: 'ACTIVE' as const,
  url: 'https://app.exemplo/cartao/TOKEN_SECRETO',
  whatsapp_url: 'https://wa.me/5583988880002?text=Ola',
  message_text: 'Ola, Maria! Acesse https://app.exemplo/cartao/TOKEN_SECRETO',
  recipient_phone: '(83) 98888-0002',
  recipient_label: 'Maria',
  scope_preview: adultOptions.adult_options?.scope_preview ?? [],
  max_attempts: 3,
  expires_at: '2026-12-07T15:00:00Z',
};

const renderModal = () =>
  renderWithProviders(
    <ShareMemberCardModal opened onClose={() => undefined} member={member} />,
  );

describe('ShareMemberCardModal', () => {
  beforeEach(() => {
    localStorage.clear();
    cardLinkOptions.mockReset();
    createCardLink.mockReset();
    markCardLinkSent.mockReset();
    revokeCardLink.mockReset();
    cardLinkOptions.mockResolvedValue(adultOptions);
    createCardLink.mockResolvedValue(created);
    markCardLinkSent.mockResolvedValue({ id: 91, sent_at: '2026-11-30T15:01:00Z' });
    revokeCardLink.mockResolvedValue({ id: 91, state: 'REVOKED', revoked_at: '2026-11-30T15:10:00Z' });
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
    });
  });

  it('mostra telefones e escopo, gera o link e não persiste o token', async () => {
    renderModal();

    expect(await screen.findByTestId('share-card-adult-options')).toBeTruthy();
    expect(screen.getByTestId('share-card-member')).toHaveTextContent('Maria Clara de Souza');
    const spousePhone = screen.getByTestId('share-card-phone-1');
    expect(within(spousePhone).getByText('João da Silva')).toBeTruthy();
    expect(within(spousePhone).getByText('Cônjuge')).toBeTruthy();
    expect(screen.getAllByTestId('share-card-phone-chip').length).toBeGreaterThan(0);
    expect(screen.getByText('Link válido por 7 dias')).toBeTruthy();
    expect(
      screen.getByText('Entram cônjuge e filhos menores.'),
    ).toBeTruthy();
    const scope = screen.getByTestId('share-card-scope');
    expect(within(scope).getByText('Maria Clara de Souza')).toBeTruthy();
    expect(within(scope).getByText('Ana Beatriz')).toBeTruthy();
    expect(within(scope).getByText('Dependente')).toBeTruthy();
    expect(within(scope).getByText('Menor')).toBeTruthy();
    fireEvent.click(screen.getByTestId('share-card-include-family'));
    expect(within(scope).getByText('Maria Clara de Souza')).toBeTruthy();
    expect(within(scope).queryByText('Ana Beatriz')).toBeNull();
    fireEvent.click(screen.getByTestId('share-card-include-family'));
    expect(within(scope).getByText('Ana Beatriz')).toBeTruthy();
    expect(screen.getByText('Data de nascimento do titular ou cônjuge')).toBeTruthy();

    fireEvent.click(screen.getByTestId('share-card-phone-1'));
    fireEvent.click(screen.getByTestId('share-card-generate'));

    await waitFor(() =>
      expect(createCardLink).toHaveBeenCalledWith(42, {
        link_type: 'ADULT',
        recipient_phone: '(83) 98888-0002',
        include_family: true,
      }),
    );
    expect(await screen.findByTestId('share-card-generated')).toBeTruthy();
    expect(screen.getByTestId('share-card-whatsapp').getAttribute('href')).toBe(
      created.whatsapp_url,
    );
    expect(JSON.stringify(localStorage)).not.toContain('TOKEN_SECRETO');

    fireEvent.click(screen.getByTestId('share-card-copy'));
    await waitFor(() =>
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(created.url),
    );
    await waitFor(() => expect(markCardLinkSent).toHaveBeenCalledWith(91));
    expect(screen.queryByText(/Envio registrado/)).toBeNull();
  });

  it('não mostra o toggle quando o adulto não tem família elegível', async () => {
    cardLinkOptions.mockResolvedValue({
      ...adultOptions,
      adult_options: {
        ...adultOptions.adult_options!,
        family_available: false,
        family_scope_preview: adultOptions.adult_options!.scope_preview,
        family_max_attempts: 5,
      },
    });

    renderModal();

    await screen.findByTestId('share-card-adult-options');
    expect(screen.queryByTestId('share-card-include-family')).toBeNull();
    expect(within(screen.getByTestId('share-card-scope')).getByText('Maria Clara de Souza')).toBeTruthy();
    expect(within(screen.getByTestId('share-card-scope')).queryByText('Ana Beatriz')).toBeNull();

    fireEvent.click(screen.getByTestId('share-card-generate'));
    await waitFor(() =>
      expect(createCardLink).toHaveBeenCalledWith(42, {
        link_type: 'ADULT',
        recipient_phone: '(83) 99999-0001',
        include_family: false,
      }),
    );
  });

  it('desabilita a geração quando há pendência bloqueante', async () => {
    cardLinkOptions.mockResolvedValue({
      ...adultOptions,
      adult_options: { ...adultOptions.adult_options!, available: false },
      pendencies: [{ code: 'MISSING_DOB', message: 'Sem data' }],
    });

    renderModal();

    expect(await screen.findByTestId('share-card-pendencies')).toBeTruthy();
    expect(
      within(screen.getByTestId('share-card-pendencies')).getByText(/data de nascimento/i),
    ).toBeTruthy();
    expect(screen.getByTestId('share-card-generate')).toBeDisabled();
  });

  it('envia ao responsável escolhido com o id do vínculo', async () => {
    cardLinkOptions.mockResolvedValue({
      ...adultOptions,
      adult_options: null,
      minor_options: {
        minor_direct: {
          available: false,
          phone: '',
          scope_preview: [],
          max_attempts: 3,
        },
        guardians: [
          {
            relative_ids: [501],
            names: ['João da Silva'],
            kinships: ['PAI'],
            phone: '(83) 99999-0001',
            scope_preview: adultOptions.adult_options!.scope_preview,
            max_attempts: 3,
            available: true,
          },
        ],
      },
    });

    renderModal();

    expect(await screen.findByTestId('share-card-guardian-0')).toBeTruthy();
    expect(screen.getByText('Pai')).toBeTruthy();
    fireEvent.click(screen.getByTestId('share-card-guardian-0'));
    expect(screen.getByText('Data de nascimento do titular')).toBeTruthy();
    fireEvent.click(screen.getByTestId('share-card-generate'));

    await waitFor(() =>
      expect(createCardLink).toHaveBeenCalledWith(42, {
        link_type: 'GUARDIAN',
        guardian_relative_id: 501,
      }),
    );
  });

  it('oferece parente vinculado como destinatário e envia o parente escolhido', async () => {
    cardLinkOptions.mockResolvedValue({
      ...adultOptions,
      adult_options: {
        ...adultOptions.adult_options!,
        relative_options: [
          {
            relative_id: 77,
            name: 'Tio João',
            kinship: 'OUTRO',
            is_minor: false,
            phone: '(83) 97777-0009',
            normalized_phone: '5583977770009',
            photo: '',
            linked_member_id: null,
            available: true,
          },
        ],
      },
    });

    renderModal();

    expect(await screen.findByTestId('share-card-relative-options')).toBeTruthy();
    fireEvent.click(screen.getByTestId('share-card-relative-0'));
    expect(screen.getByText('Data de nascimento do titular')).toBeTruthy();
    fireEvent.click(screen.getByTestId('share-card-generate'));

    await waitFor(() =>
      expect(createCardLink).toHaveBeenCalledWith(42, {
        link_type: 'RELATIVE',
        relative_id: 77,
      }),
    );
  });

  it('não oferece envio nem consentimento quando o menor não tem telefone nem parente', async () => {
    cardLinkOptions.mockResolvedValue({
      ...adultOptions,
      adult_options: null,
      minor_options: {
        minor_direct: {
          available: false,
          phone: '',
          scope_preview: [],
          max_attempts: 3,
        },
        guardians: [],
        has_recipient: false,
      },
      pendencies: [
        { code: 'MISSING_PHONE', message: 'Sem telefone.' },
        { code: 'MISSING_GUARDIAN', message: 'Sem responsável.' },
      ],
    });

    renderModal();

    expect(await screen.findByTestId('share-card-pendencies')).toBeTruthy();
    expect(screen.queryByTestId('share-card-guardian-ack')).toBeNull();
    expect(screen.queryByTestId('share-card-minor-options')).toBeNull();
    expect(screen.queryByTestId('share-card-scope')).toBeNull();
    expect(screen.queryByTestId('share-card-generate')).toBeNull();
  });

  it('mostra o telefone no envio direto ao menor', async () => {
    cardLinkOptions.mockResolvedValue({
      ...adultOptions,
      adult_options: null,
      minor_options: {
        minor_direct: {
          available: true,
          phone: '(83) 97777-0003',
          scope_preview: [
            { member_id: 5, name: 'Ana Beatriz', label: 'TITULAR' },
          ],
          max_attempts: 3,
        },
        guardians: [],
      },
      pendencies: [
        {
          code: 'MISSING_GUARDIAN',
          message: 'O menor não tem responsável com telefone e data de nascimento.',
        },
      ],
    });

    renderModal();

    const ack = await screen.findByTestId('share-card-guardian-ack');
    expect(ack).not.toBeChecked();
    expect(screen.queryByTestId('share-card-minor-options')).toBeNull();
    expect(screen.queryByTestId('share-card-scope')).toBeNull();
    expect(screen.queryByTestId('share-card-generate')).toBeNull();

    fireEvent.click(ack);

    expect(await screen.findByTestId('share-card-minor-options')).toBeTruthy();
    expect(screen.getByText('(83) 97777-0003')).toBeTruthy();
    const generate = screen.getByTestId('share-card-generate');
    expect(generate).not.toBeDisabled();
    fireEvent.click(generate);

    await waitFor(() =>
      expect(createCardLink).toHaveBeenCalledWith(42, {
        link_type: 'MINOR_DIRECT',
        acknowledge_missing_guardian: true,
      }),
    );
  });

  it('oferece tentar de novo quando o carregamento falha', async () => {
    cardLinkOptions.mockRejectedValueOnce(new Error('network'));
    renderModal();

    expect(await screen.findByText(/Não foi possível carregar as opções/)).toBeTruthy();
    fireEvent.click(screen.getByTestId('share-card-retry'));

    expect(await screen.findByTestId('share-card-adult-options')).toBeTruthy();
  });

  it('mostra erro de carregamento sem quebrar o modal', async () => {
    cardLinkOptions.mockRejectedValue(new Error('network'));
    renderModal();

    expect(await screen.findByText(/Não foi possível carregar as opções/)).toBeTruthy();
  });

  it('mostra pendências devolvidas pela geração do link', async () => {
    createCardLink.mockRejectedValue({
      response: {
        status: 400,
        data: {
          detail: 'Não foi possível gerar o link.',
          pendencies: [{ code: 'MISSING_DOB', message: 'Sem data' }],
        },
      },
    });
    renderModal();

    await screen.findByTestId('share-card-adult-options');
    fireEvent.click(screen.getByTestId('share-card-generate'));

    expect(await screen.findByTestId('share-card-error')).toHaveTextContent(
      /data de nascimento/i,
    );
  });

  it('revoga um link ativo da lista', async () => {
    cardLinkOptions.mockResolvedValue({
      ...adultOptions,
      active_links: [
        {
          id: 90,
          link_type: 'ADULT',
          state: 'ACTIVE',
          card_owner_name: 'Maria Clara de Souza',
          recipient_name: 'João da Silva',
          recipient_kinship: 'CONJUGE',
          recipient_phone: '(83) 98888-0002',
          created_at: '2026-11-30T15:00:00Z',
          sent_at: null,
          expires_at: '2026-12-07T15:00:00Z',
        },
      ],
    });

    renderModal();

    fireEvent.click(await screen.findByText('Links já gerados'));
    const activeLinks = screen.getByTestId('share-card-active-links');
    expect(await within(activeLinks).findByText('Carteirinha de Maria')).toBeTruthy();
    expect(within(activeLinks).getByText('Enviado para João da Silva')).toBeTruthy();
    expect(within(activeLinks).getByText('Cônjuge')).toBeTruthy();
    expect(within(activeLinks).getByText('Aguardando abertura')).toBeTruthy();
    fireEvent.click(await screen.findByTestId('share-card-revoke-90'));
    expect(revokeCardLink).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('share-card-revoke-confirm-90'));

    await waitFor(() => expect(revokeCardLink).toHaveBeenCalledWith(90));
  });

  it('não repete a foto do titular no cônjuge ou parente sem foto', async () => {
    const photo = 'https://example.invalid/maria.png';
    cardLinkOptions.mockResolvedValue({
      ...adultOptions,
      member: { ...adultOptions.member, photo },
      adult_options: {
        ...adultOptions.adult_options!,
        phones: [
          {
            phone: '(83) 99999-0001',
            label: 'Titular',
            member_id: 42,
            photo,
          },
          {
            phone: '(83) 98888-0002',
            label: 'Cônjuge',
            member_id: 43,
            photo: null,
          },
        ],
        family_scope_preview: [
          {
            member_id: 42,
            name: 'Maria Clara de Souza',
            label: 'TITULAR',
            photo,
          },
          {
            member_id: 43,
            name: 'João da Silva',
            label: 'CONJUGE',
            photo: null,
          },
        ],
      },
    });

    renderModal();

    const titular = await screen.findByTestId('share-card-phone-0');
    const spouse = screen.getByTestId('share-card-phone-1');

    expect(within(titular).getByRole('img')).toHaveAttribute('src', photo);
    expect(within(spouse).queryByRole('img')).toBeNull();
    expect(within(spouse).getByText('J')).toBeTruthy();
  });
});
