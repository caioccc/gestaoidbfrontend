import React from 'react';
import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';
import MemberCardDeliveryBadges from './MemberCardDeliveryBadges';

describe('MemberCardDeliveryBadges', () => {
  it('reflete a carteirinha digital entregue automaticamente', () => {
    renderWithProviders(
      <MemberCardDeliveryBadges
        physicalReceived={false}
        digitalSent
        digitalReceived
        testIdPrefix="member-delivery"
      />,
    );

    expect(screen.getByTestId('member-delivery-physical')).toBeTruthy();
    const digital = screen.getByTestId('member-delivery-digital');
    expect(digital).toHaveTextContent('Digital');
    expect(digital).toHaveAttribute(
      'aria-label',
      'Digital: Recebida — Link aberto. Carteirinha disponível.',
    );
  });

  it('mostra a carteirinha digital como enviada antes da abertura', () => {
    renderWithProviders(
      <MemberCardDeliveryBadges
        physicalReceived={false}
        digitalSent
        digitalReceived={false}
        testIdPrefix="member-delivery"
      />,
    );

    expect(screen.getByTestId('member-delivery-digital')).toHaveAttribute(
      'aria-label',
      'Digital: Enviada — Carteirinha enviada. Aguardando abertura.',
    );
  });

  it('mostra link bloqueado no lugar de enviada, com orientação para regenerar', () => {
    renderWithProviders(
      <MemberCardDeliveryBadges
        physicalReceived={false}
        digitalSent
        digitalReceived={false}
        digitalBlocked
        testIdPrefix="member-delivery"
      />,
    );

    expect(screen.getByTestId('member-delivery-digital')).toHaveAttribute(
      'aria-label',
      'Digital: Bloqueada — O link foi bloqueado após muitas tentativas. Gere um novo link.',
    );
  });

  it('mantém recebida como estado final quando a carteirinha já foi aberta', () => {
    renderWithProviders(
      <MemberCardDeliveryBadges
        physicalReceived={false}
        digitalSent
        digitalReceived
        digitalBlocked
        testIdPrefix="member-delivery"
      />,
    );

    expect(screen.getByTestId('member-delivery-digital')).toHaveAttribute(
      'aria-label',
      'Digital: Recebida — Link aberto. Carteirinha disponível.',
    );
  });

  it('diferencia reenvio de carteirinha nova com os campos alterados', () => {
    renderWithProviders(
      <MemberCardDeliveryBadges
        physicalReceived={false}
        digitalSent
        digitalReceived
        digitalNeedsResend
        digitalChangedFields={['member.photo', 'church.card_valid_until']}
        testIdPrefix="member-delivery"
      />,
    );

    expect(screen.getByTestId('member-delivery-digital')).toHaveAttribute(
      'aria-label',
      'Digital: Reenviar — Carteirinha desatualizada (Foto, Validade). Reenvie para atualizar.',
    );
  });

  it('distingue um novo ciclo aguardando envio de quem nunca enviou', () => {
    renderWithProviders(
      <MemberCardDeliveryBadges
        physicalReceived={false}
        digitalSent={false}
        digitalReceived={false}
        digitalEverSent
        testIdPrefix="member-delivery"
      />,
    );

    expect(screen.getByTestId('member-delivery-digital')).toHaveAttribute(
      'aria-label',
      'Digital: Aguardando envio — Novo link gerado; aguardando envio.',
    );
  });

  it('mantém a carteirinha digital pendente até o envio', () => {
    renderWithProviders(
      <MemberCardDeliveryBadges
        physicalReceived
        digitalSent={false}
        digitalReceived={false}
        testIdPrefix="member-delivery"
      />,
    );

    expect(screen.getByTestId('member-delivery-digital')).toHaveAttribute(
      'aria-label',
      'Digital: Pendente — Carteirinha ainda não enviada.',
    );
  });
});
