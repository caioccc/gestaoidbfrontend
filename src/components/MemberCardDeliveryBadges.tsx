import React from 'react';
import { Badge, Group, Tooltip } from '@mantine/core';
import {
  IconAlertTriangle,
  IconCheck,
  IconClock,
  IconDeviceMobile,
  IconId,
  IconSend,
} from '@tabler/icons-react';
import { useLanguage } from '../i18n';

interface MemberCardDeliveryBadgesProps {
  physicalReceived: boolean;
  digitalSent: boolean;
  digitalReceived: boolean;
  digitalBlocked?: boolean;
  digitalEverSent?: boolean;
  digitalNeedsResend?: boolean;
  digitalChangedFields?: string[];
  size?: 'xs' | 'sm';
  testIdPrefix?: string;
}

export default function MemberCardDeliveryBadges({
  physicalReceived,
  digitalSent,
  digitalReceived,
  digitalBlocked = false,
  digitalEverSent = false,
  digitalNeedsResend = false,
  digitalChangedFields = [],
  size = 'xs',
  testIdPrefix,
}: MemberCardDeliveryBadgesProps) {
  const { t } = useLanguage();
  const digitalState = digitalNeedsResend
    ? 'resend'
    : digitalReceived
      ? 'received'
      : digitalBlocked
        ? 'blocked'
        : digitalSent
          ? 'sent'
          : digitalEverSent
            ? 'awaiting'
            : 'pending';
  const digitalStatus =
    digitalState === 'blocked'
      ? t.membersPage.cardBlocked
      : digitalState === 'resend'
        ? t.membersPage.cardResend
        : digitalState === 'received'
          ? t.membersPage.cardReceived
          : digitalState === 'sent'
            ? t.membersPage.cardSent
            : digitalState === 'awaiting'
              ? t.membersPage.cardAwaitingSend
              : t.membersPage.cardPending;
  const fieldLabels = t.membersPage.cardFieldLabels as Record<string, string>;
  const changedLabel = digitalChangedFields
    .map((field) => fieldLabels[field] || field)
    .join(', ');
  const digitalHint =
    digitalState === 'blocked'
      ? t.membersPage.digitalBlockedHint
      : digitalState === 'resend'
        ? (changedLabel
            ? t.membersPage.digitalResendHint.replace('{fields}', changedLabel)
            : t.membersPage.digitalResendHintNoFields)
        : digitalState === 'received'
          ? t.membersPage.digitalReceivedHint
          : digitalState === 'sent'
            ? t.membersPage.digitalSentHint
            : digitalState === 'awaiting'
              ? t.membersPage.digitalAwaitingHint
              : t.membersPage.digitalPendingHint;
  const items = [
    {
      key: 'physical',
      label: t.membersPage.cardPhysicalShort,
      status: physicalReceived
        ? t.membersPage.cardReceived
        : t.membersPage.cardPending,
      received: physicalReceived,
      color: physicalReceived ? 'teal' : 'gray',
      icon: <IconId size={12} />,
      rightIcon: physicalReceived ? (
        <IconCheck size={12} />
      ) : (
        <IconClock size={12} />
      ),
      tooltip: `${t.membersPage.cardPhysicalShort}: ${
        physicalReceived ? t.membersPage.cardReceived : t.membersPage.cardPending
      }`,
    },
    {
      key: 'digital',
      label: t.membersPage.cardDigitalShort,
      status: digitalStatus,
      received: digitalState === 'received',
      color:
        digitalState === 'received'
          ? 'teal'
          : digitalState === 'blocked'
            ? 'red'
            : digitalState === 'resend'
              ? 'orange'
              : digitalState === 'sent'
                ? 'blue'
                : 'gray',
      icon: <IconDeviceMobile size={12} />,
      rightIcon:
        digitalState === 'received' ? (
          <IconCheck size={12} />
        ) : digitalState === 'blocked' || digitalState === 'resend' ? (
          <IconAlertTriangle size={12} />
        ) : digitalState === 'sent' ? (
          <IconSend size={12} />
        ) : (
          <IconClock size={12} />
        ),
      tooltip: `${t.membersPage.cardDigitalShort}: ${digitalStatus} — ${digitalHint}`,
    },
  ];

  return (
    <Group gap={6} wrap="nowrap">
      {items.map((item) => {
        return (
          <Tooltip
            key={item.key}
            label={item.tooltip}
            withArrow
            openDelay={300}
          >
            <Badge
              radius="sm"
              size={size}
              color={item.color}
              variant={item.received || item.key === 'digital' && item.color !== 'gray' ? 'light' : 'outline'}
              leftSection={item.icon}
              rightSection={item.rightIcon}
              aria-label={item.tooltip}
              style={{ flexShrink: 0, textTransform: 'none' }}
              data-testid={testIdPrefix ? `${testIdPrefix}-${item.key}` : undefined}
            >
              {item.label}
            </Badge>
          </Tooltip>
        );
      })}
    </Group>
  );
}
