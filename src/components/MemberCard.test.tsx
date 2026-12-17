import React from 'react';
import { describe, expect, it } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';
import type { Member } from '../types';
import MemberCard, {
  MEMBER_CARD_DISPLAY_HEIGHT,
  MEMBER_CARD_DISPLAY_WIDTH,
  MemberCardBack,
  MemberCardFront,
} from './MemberCard';

const member: Member = {
  id: 1,
  church: 1,
  name: 'Maria da Silva',
  phone: '',
  email: '',
  birth_date: null,
  baptism_date: null,
  cpf: '',
  rg: '',
  born_in_city: '',
  born_in_state: '',
  profession: '',
  education_level: '',
  education_level_display: '',
  marital_status: '',
  marital_status_display: '',
  marriage_date: null,
  father_name: '',
  mother_name: '',
  card_number: null,
  card_physical_received: false,
  card_digital_sent: false,
  card_digital_received: false,
  church_entry: '',
  church_entry_display: '',
  church_entry_other: '',
  ministry_areas: [],
  ministry_areas_display: [],
  photo: null,
  status: 'ACTIVE',
  status_display: '',
  notes: '',
  street: '',
  number: '',
  complement: '',
  neighborhood: '',
  city: '',
  state: '',
  cep: '',
  relatives: [],
  created_at: '',
  updated_at: '',
};

describe('MemberCard', () => {
  it('keeps the original full-size on-screen card preview', () => {
    renderWithProviders(<MemberCard member={member} churchName="Igreja Teste" />);

    const preview = screen.getByTestId('member-card-flip');
    expect(preview.style.width).toBe(`${MEMBER_CARD_DISPLAY_WIDTH}px`);
    expect(Number.parseFloat(preview.style.height)).toBeCloseTo(
      MEMBER_CARD_DISPLAY_HEIGHT,
      3,
    );
  });

  it('wraps long member names onto two lines before truncating', () => {
    const longName = 'Maria Aparecida da Silva Santos de Oliveira';
    renderWithProviders(
      <MemberCard member={{ ...member, name: longName }} churchName="Igreja Teste" />,
    );

    const name = screen.getByText(longName);
    expect(name.style.display).toBe('-webkit-box');
    expect(name.style.webkitLineClamp).toBe('2');
    expect(name.style.whiteSpace).toBe('normal');
  });

  it('uses the saved photo position on the card', () => {
    const { container } = renderWithProviders(
      <MemberCard
        member={{
          ...member,
          photo: 'https://example.test/member.jpg',
          photo_position_x: 25,
          photo_position_y: 80,
        }}
        churchName="Igreja Teste"
      />,
    );

    const photo = Array.from(container.querySelectorAll('img')).find(
      (img) => img.getAttribute('src') === 'https://example.test/member.jpg'
    );
    expect(photo?.style.objectPosition).toBe('25% 80%');
  });

  it('omits empty member details and marks a demonstration QR as non-validating', () => {
    renderWithProviders(
      <MemberCard
        member={member}
        churchName="Igreja Teste"
        qrPreview
      />,
    );

    expect(screen.queryByText('Matrícula')).toBeNull();
    expect(screen.queryByText('Nascimento')).toBeNull();
    expect(screen.queryByText('Estado Civil')).toBeNull();
    expect(screen.queryByText('CPF')).toBeNull();
    expect(screen.queryByText('Batismo')).toBeNull();

    fireEvent.click(screen.getByTestId('member-card-flip'));

    expect(screen.queryByText('Endereço')).toBeNull();
    expect(screen.queryByText('Contato')).toBeNull();
    expect(screen.getByText('Demonstração')).toBeTruthy();
    expect(
      screen.getByText('QR demonstrativo; não valida a carteirinha.'),
    ).toBeTruthy();
  });

  it('shows only supplied member values', () => {
    renderWithProviders(
      <MemberCard
        member={{
          ...member,
          card_number: '0007',
          birth_date: '1990-05-10',
          cpf: '12345678909',
        }}
        churchName="Igreja Teste"
      />,
    );

    expect(screen.getByText('Matrícula')).toBeTruthy();
    expect(screen.getByText('0007')).toBeTruthy();
    expect(screen.getByText('10/05/1990')).toBeTruthy();
    expect(screen.getByText('123.456.789-09')).toBeTruthy();
    expect(screen.queryByText('Estado Civil')).toBeNull();
  });

  it('hides optional fields with placeholder, malformed, or invalid values', () => {
    renderWithProviders(
      <MemberCardFront
        member={{
          ...member,
          card_number: 'null',
          birth_date: '2024-02-30',
          baptism_date: '?',
          cpf: '123.456.789-00',
          marital_status_display: 'undefined',
        }}
        churchName="Igreja Teste"
      />,
    );

    expect(screen.queryByText('Matrícula')).toBeNull();
    expect(screen.queryByText('Nascimento')).toBeNull();
    expect(screen.queryByText('Batismo')).toBeNull();
    expect(screen.queryByText('CPF')).toBeNull();
    expect(screen.queryByText('Estado Civil')).toBeNull();
    expect(screen.queryByText('?')).toBeNull();
  });

  it('centers the church identity block on both card back themes', () => {
    for (const cardTheme of ['CLASSIC', 'BLACK_PREMIUM'] as const) {
      const { unmount } = renderWithProviders(
        <MemberCardBack
          member={member}
          churchName="Igreja De Deus No Brasil - Centenário"
          cardTheme={cardTheme}
        />,
      );

      const churchNames = screen.getAllByText('Igreja De Deus No Brasil - Centenário');
      const identityName = churchNames[churchNames.length - 1];
      const identityBlock = identityName.parentElement;
      const identityStack = identityBlock?.parentElement;

      expect(identityName.style.textAlign).toBe('center');
      expect(identityBlock?.style.display).toBe('flex');
      expect(identityBlock?.style.flexDirection).toBe('column');
      expect(identityBlock?.style.alignItems).toBe('center');
      expect(identityBlock?.style.justifyContent).toBe('center');
      expect(identityBlock?.style.width).toBe('100%');
      expect(identityStack?.style.alignItems).toBe('center');
      expect(identityStack?.style.textAlign).toBe('center');
      expect(identityStack?.parentElement?.style.padding).toBe('5px 16px 10px');
      expect(screen.getByText(/vocês já não são estrangeiros nem forasteiros/)).toBeTruthy();
      expect(
        screen.getByText('Válida em todo território nacional').style.justifyContent,
      ).toBe('center');
      unmount();
    }
  });

  it('uses the real QR code when one is available', () => {
    renderWithProviders(
      <MemberCard
        member={{ ...member, qr_hash: 'ABCD1234' }}
        churchName="Igreja Teste"
      />,
    );

    fireEvent.click(screen.getByTestId('member-card-flip'));

    expect(screen.getByText('ABCD1234')).toBeTruthy();
    expect(screen.getByText('Aponte a câmera para validar a carteirinha.')).toBeTruthy();
    expect(screen.queryByText('Demonstração')).toBeNull();
  });
});
