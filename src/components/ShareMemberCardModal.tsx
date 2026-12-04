import React, { useCallback, useEffect, useState } from 'react';
import {
  Accordion,
  Alert,
  Avatar,
  Badge,
  Box,
  Button,
  Checkbox,
  Collapse,
  Divider,
  Group,
  LoadingOverlay,
  Modal,
  Paper,
  Radio,
  Stack,
  Switch,
  Text,
  TextInput,
  ThemeIcon,
  Title,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconBrandWhatsapp,
  IconCheck,
  IconCopy,
  IconLink,
  IconPhone,
  IconTrash,
} from '@tabler/icons-react';
import { accountsApi } from '../api/accounts';
import { useLanguage } from '../i18n';
import type {
  CardLinkActive,
  CardLinkPendency,
  CardLinkScopePreview,
  Member,
  StaffCardLinkCreated,
  StaffCardLinkOptions,
} from '../types';

interface ShareMemberCardModalProps {
  opened: boolean;
  onClose: () => void;
  member: Member | null;
}

type Selection =
  | { kind: 'adult'; phone: string }
  | { kind: 'minor' }
  | { kind: 'guardian'; index: number }
  | { kind: 'relative'; index: number }
  | null;

const SCOPE_LABEL_KEYS = {
  TITULAR: 'titulo',
  CONJUGE: 'conjuge',
  DEPENDENTE: 'dependente',
} as const;

function scopeLabel(
  item: CardLinkScopePreview,
  t: ReturnType<typeof useLanguage>['t'],
): string {
  const key = SCOPE_LABEL_KEYS[item.label] || 'titulo';
  return t.shareCard[key];
}

function firstName(name?: string): string {
  return (name || '').trim().split(' ')[0] || '';
}


function PhoneChip({ phone }: { phone: string }) {
  if (!phone) return null;
  return (
    <Badge
      size="md"
      radius="sm"
      variant="light"
      color="blue"
      leftSection={<IconPhone size={13} />}
      data-testid="share-card-phone-chip"
    >
      {phone}
    </Badge>
  );
}

function PersonAvatar({
  photo,
  name,
  size = 44,
}: {
  photo?: string | null;
  name?: string;
  size?: number;
}) {
  return (
    <Avatar src={photo || null} radius="xl" size={size} style={{ flexShrink: 0 }}>
      {name?.trim().charAt(0).toUpperCase() || '?'}
    </Avatar>
  );
}

function formatDate(iso: string, locale: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date);
}

export default function ShareMemberCardModal({
  opened,
  onClose,
  member,
}: ShareMemberCardModalProps) {
  const { t, locale } = useLanguage();
  const [options, setOptions] = useState<StaffCardLinkOptions | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [selection, setSelection] = useState<Selection>(null);
  const [includeFamily, setIncludeFamily] = useState(true);
  const [guardianAck, setGuardianAck] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [createError, setCreateError] = useState('');
  const [generated, setGenerated] = useState<StaffCardLinkCreated | null>(null);
  const [copied, setCopied] = useState(false);
  const [whatsappOpened, setWhatsappOpened] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [revokeSuccess, setRevokeSuccess] = useState(false);
  const [confirmingRevokeId, setConfirmingRevokeId] = useState<number | null>(null);
  const [revokingId, setRevokingId] = useState<number | null>(null);
  const [revokeError, setRevokeError] = useState('');

  const loadOptions = useCallback(async (resetState = true) => {
    if (!member) return;
    setLoading(true);
    setLoadError(false);
    if (resetState) {
      setSelection(null);
      setIncludeFamily(true);
      setGuardianAck(false);
      setGenerated(null);
      setCreateError('');
      setCopied(false);
      setWhatsappOpened(false);
      setShowDetails(false);
      setRevokeSuccess(false);
      setConfirmingRevokeId(null);
    }
    try {
      const data = await accountsApi.cardLinkOptions(member.id);
      setOptions(data);
      if (resetState && data.adult_options?.available && data.adult_options.phones[0]) {
        setSelection({
          kind: 'adult',
          phone: data.adult_options.phones[0].phone,
        });
      } else if (
        resetState &&
        data.adult_options?.relative_options?.some((item) => item.available)
      ) {
        setSelection({
          kind: 'relative',
          index: data.adult_options.relative_options.findIndex(
            (item) => item.available
          ),
        });
      } else if (resetState && data.minor_options?.minor_direct.available) {
        setSelection({ kind: 'minor' });
      } else if (resetState && data.minor_options) {
        const firstAvailable = data.minor_options.guardians.findIndex(
          (guardian) => guardian.available,
        );
        if (firstAvailable >= 0) {
          setSelection({ kind: 'guardian', index: firstAvailable });
        }
      }
    } catch {
      setOptions(null);
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, [member]);

  useEffect(() => {
    if (!opened || !member) {
      setOptions(null);
      setGenerated(null);
      setCreateError('');
      setConfirmingRevokeId(null);
      return;
    }
    void loadOptions(true);
  }, [opened, member, loadOptions]);

  const pendencies = options?.pendencies ?? [];
  const hasMinorRecipient = options?.minor_options?.has_recipient !== false;
  const blockedByNoRecipient = Boolean(
    options?.minor_options && !hasMinorRecipient,
  );
  const requiresGuardianAck = Boolean(
    selection?.kind === 'minor' &&
      options?.minor_options &&
      options.minor_options.guardians.length === 0 &&
      hasMinorRecipient,
  );
  const blockedByGuardianAck =
    !generated && requiresGuardianAck && !guardianAck;
  const blockedByRecipient = blockedByGuardianAck || blockedByNoRecipient;

  const pendencyLabel = (pendency: CardLinkPendency): string => {
    const mapped = t.shareCard.pendencies[
      pendency.code as keyof typeof t.shareCard.pendencies
    ];
    return mapped || pendency.message;
  };

  const kinshipLabel = (code?: string | null): string => {
    if (!code) return '';
    const labels = t.shareCard.kinships as Record<string, string>;
    return labels[code] || code;
  };

  const selectedPayload = () => {
    if (!selection) return null;
    if (selection.kind === 'relative') {
      const relative = options?.adult_options?.relative_options?.[selection.index];
      if (!relative?.available) return null;
      return {
        link_type: 'RELATIVE' as const,
        relative_id: relative.relative_id,
      };
    }
    if (selection.kind === 'adult') {
      return {
        link_type: 'ADULT' as const,
        recipient_phone: selection.phone,
        include_family: includeFamily && Boolean(options?.adult_options?.family_available),
      };
    }
    if (selection.kind === 'minor') {
      return {
        link_type: 'MINOR_DIRECT' as const,
        acknowledge_missing_guardian: guardianAck,
      };
    }
    const guardian = options?.minor_options?.guardians[selection.index];
    if (!guardian) return null;
    return {
      link_type: 'GUARDIAN' as const,
      guardian_relative_id: guardian.relative_ids[0],
    };
  };

  const scopeForSelection = (): CardLinkScopePreview[] => {
    if (!selection) return [];
    if (selection.kind === 'relative') {
      return options?.adult_options?.scope_preview ?? [];
    }
    if (selection.kind === 'adult') {
      const adult = options?.adult_options;
      if (includeFamily && adult?.family_available) {
        return adult.family_scope_preview;
      }
      return adult?.scope_preview ?? [];
    }
    if (selection.kind === 'minor') {
      return options?.minor_options?.minor_direct.scope_preview ?? [];
    }
    return options?.minor_options?.guardians[selection.index]?.scope_preview ?? [];
  };

  const adultPhoneForSelection = () => {
    if (selection?.kind !== 'adult' || !options?.adult_options) return null;
    return options.adult_options.phones.find((phone) => phone.phone === selection.phone) ?? null;
  };

  const recipientNameForSelection = (): string => {
    if (!options) return '';
    if (selection?.kind === 'relative') {
      return (
        options.adult_options?.relative_options?.[selection.index]?.name ??
        options.member.name
      );
    }
    if (selection?.kind === 'guardian') {
      const guardian = options.minor_options?.guardians[selection.index];
      return guardian?.names[0] || options.member.name;
    }
    if (selection?.kind === 'minor') return options.member.name;
    const phone = adultPhoneForSelection();
    if (!phone) return options.member.name;
    const fromFamily = options.adult_options?.family_scope_preview.find(
      (item) => item.member_id === phone.member_id,
    );
    return fromFamily?.name || options.member.name;
  };

  const confirmationValue = (): string => {
    if (!options || !selection) return '';
    if (selection.kind === 'relative') {
      return t.shareCard.confirmHolder;
    }
    if (
      selection.kind === 'adult' &&
      includeFamily &&
      options.adult_options?.family_shared_dob
    ) {
      return t.shareCard.confirmFamilyAdults;
    }
    return t.shareCard.confirmHolder;
  };

  const summaryHeading = (): string => {
    const count = scopeForSelection().length;
    if (count <= 1) return t.shareCard.summarySingle;
    return t.shareCard.summaryFamily.replace('{count}', String(count));
  };

  const canGenerate = Boolean(
    options &&
      selectedPayload() &&
      !loading &&
      !generating &&
      (!requiresGuardianAck || guardianAck) &&
      (options.adult_options?.available ||
        options.adult_options?.relative_options?.some((item) => item.available) ||
        options.minor_options?.minor_direct.available ||
        options.minor_options?.guardians.some((guardian) => guardian.available)) &&
      !blockedByNoRecipient,
  );

  useEffect(() => {
    if (!revokeSuccess) return;
    const timer = setTimeout(() => setRevokeSuccess(false), 4000);
    return () => clearTimeout(timer);
  }, [revokeSuccess]);

  const markSent = useCallback(async () => {
    if (!generated) return;
    try {
      await accountsApi.markCardLinkSent(generated.id);
    } catch {
      // O envio é manual; não bloqueia o fluxo se o registro falhar.
    }
  }, [generated]);

  const handleGenerate = async () => {
    if (!member) return;
    const payload = selectedPayload();
    if (!payload) return;
    setGenerating(true);
    setCreateError('');
    setRevokeSuccess(false);
    setCopied(false);
    setWhatsappOpened(false);
    setShowDetails(false);
    try {
      const data = await accountsApi.createCardLink(member.id, payload);
      setGenerated(data);
      // Atualiza a lista de links já gerados sem apagar o token recém-criado.
      void loadOptions(false);
    } catch (error) {
      const response = (error as { response?: { data?: { detail?: string; pendencies?: CardLinkPendency[] } } })
        .response?.data;
      const detail = response?.pendencies?.map(pendencyLabel).join(' ')
        || response?.detail
        || t.shareCard.createError;
      setCreateError(detail);
    } finally {
      setGenerating(false);
    }
  };

  const handleCopy = async () => {
    if (!generated) return;
    try {
      await navigator.clipboard.writeText(generated.url);
      setCopied(true);
      await markSent();
    } catch {
      setCreateError(t.shareCard.copyError);
    }
  };

  const handleRevoke = async (linkId: number) => {
    setRevokingId(linkId);
    setRevokeError('');
    try {
      await accountsApi.revokeCardLink(linkId);
      const revokedGenerated = generated?.id === linkId;
      if (revokedGenerated) setGenerated(null);
      setConfirmingRevokeId(null);
      setRevokeSuccess(true);
      await loadOptions(revokedGenerated);
    } catch {
      setRevokeError(t.shareCard.revokeError);
    } finally {
      setRevokingId(null);
    }
  };

  const generatedTitle = (): string => {
    const count = generated?.scope_preview?.length ?? 0;
    if (count > 1) return t.shareCard.generatedTitleFamily;
    const owner =
      generated?.scope_preview?.[0]?.name?.split(' ')[0] ||
      options?.member.name.split(' ')[0] ||
      '';
    return t.shareCard.generatedTitle.replace('{name}', owner);
  };

  const selectedScope = scopeForSelection();
  const activeLinks = (options?.active_links ?? []).filter(
    (link) => link.id !== generated?.id,
  );

  const renderLinkRow = (link: CardLinkActive) => {
    const ownerName = firstName(link.card_owner_name || link.recipient_name);
    const recipientName = link.recipient_name || '';
    const ownerLabel = (
      link.link_type === 'ADULT' && link.include_family
        ? t.shareCard.familyCardsOf
        : t.shareCard.cardOf
    ).replace('{name}', ownerName);
    const kinship = kinshipLabel(link.recipient_kinship);
    const confirming = confirmingRevokeId === link.id;
    return (
      <Paper key={link.id} withBorder radius="md" p="sm">
        <Stack gap="xs">
        <Group justify="space-between" align="flex-start" wrap="nowrap" gap="sm">
          <Stack gap={4} style={{ minWidth: 0 }}>
            <Group gap="xs" wrap="wrap">
              <Text size="sm" fw={700}>
                {ownerLabel}
              </Text>
              <Badge
                size="xs"
                variant="light"
                color={link.state === 'CONFIRMED' ? 'teal' : 'blue'}
              >
                {link.state === 'CONFIRMED'
                  ? t.shareCard.linkStateConfirmed
                  : t.shareCard.linkStateActive}
              </Badge>
            </Group>
            <Group gap="xs" wrap="wrap">
              {recipientName && (
                <Text size="xs" c="gray.7">
                  {t.shareCard.sentTo.replace('{name}', recipientName)}
                </Text>
              )}
              {kinship && (
                <Badge size="sm" variant="light" color="blue">
                  {kinship}
                </Badge>
              )}
              <PhoneChip phone={link.recipient_phone} />
            </Group>
            <Text size="xs" c="dimmed">
              {t.shareCard.expiresAt.replace(
                '{date}',
                formatDate(link.expires_at, locale),
              )}
            </Text>
          </Stack>
          {!confirming && (
            <Button
              type="button"
              size="xs"
              variant="subtle"
              color="red"
              leftSection={<IconTrash size={14} />}
              loading={revokingId === link.id}
              onClick={() => setConfirmingRevokeId(link.id)}
              data-testid={`share-card-revoke-${link.id}`}
            >
              {t.shareCard.revoke}
            </Button>
          )}
        </Group>
        {confirming && (
          <Paper withBorder radius="md" p="sm" bg="red.0">
            <Stack gap="xs">
              <Text size="sm">{t.shareCard.revokeConfirmInline}</Text>
              <Group gap="xs">
                <Button
                  type="button"
                  size="md"
                  color="red.8"
                  loading={revokingId === link.id}
                  onClick={() => void handleRevoke(link.id)}
                  data-testid={`share-card-revoke-confirm-${link.id}`}
                  styles={{ root: { minHeight: 48 } }}
                >
                  {t.shareCard.confirmRevoke}
                </Button>
                <Button
                  type="button"
                  size="md"
                  variant="default"
                  onClick={() => setConfirmingRevokeId(null)}
                  styles={{ root: { minHeight: 48 } }}
                >
                  {t.shareCard.keepLink}
                </Button>
              </Group>
            </Stack>
          </Paper>
        )}
        </Stack>
      </Paper>
    );
  };

  const renderActiveLinks = () => {
    if (!activeLinks.length) return null;
    return (
      <Accordion variant="separated" radius="md" data-testid="share-card-active-links">
        <Accordion.Item value="links">
          <Accordion.Control icon={<IconLink size={18} />}>
            <Group justify="space-between" gap="xs" wrap="nowrap">
              <Text fw={600}>{t.shareCard.activeLinks}</Text>
              <Badge variant="light">{activeLinks.length}</Badge>
            </Group>
          </Accordion.Control>
          <Accordion.Panel>
            <Stack gap="sm">
              <Text size="sm" c="gray.7">
                {t.shareCard.activeLinksHint}
              </Text>
              {activeLinks.map(renderLinkRow)}
            </Stack>
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion>
    );
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t.shareCard.title}
      centered
      size="lg"
      data-testid="share-card-modal"
      styles={{
        content: { maxHeight: '90vh', display: 'flex', flexDirection: 'column' },
        body: { overflowY: 'auto', flex: 1, minHeight: 0 },
      }}
    >
      <LoadingOverlay visible={loading} data-testid="share-card-loading" />
      <Stack gap="lg">
        {member && (
          <Box
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 3,
              background: 'var(--mantine-color-body)',
              paddingBottom: 8,
            }}
          >
            <Group gap="sm" wrap="nowrap" align="center">
              <PersonAvatar
                photo={options?.member.photo}
                name={member.name}
                size={48}
              />
              <Stack gap={2} style={{ minWidth: 0 }}>
                <Text size="lg" fw={700} data-testid="share-card-member">
                  {member.name}
                </Text>
                <Text size="sm" c="dimmed">
                  {blockedByGuardianAck
                    ? t.shareCard.subtitleGuardianAck
                    : t.shareCard.subtitle}
                </Text>
              </Stack>
            </Group>
          </Box>
        )}

        {loadError && (
          <Alert color="red" icon={<IconAlertTriangle size={18} />}>
            <Stack gap="xs">
              <Text size="sm">{t.shareCard.loadError}</Text>
              <Button
                type="button"
                size="sm"
                variant="default"
                onClick={() => void loadOptions(true)}
                data-testid="share-card-retry"
              >
                {t.shareCard.retry}
              </Button>
            </Stack>
          </Alert>
        )}

        {pendencies.length > 0 && (
          <Alert
            color="yellow"
            icon={<IconAlertTriangle size={18} />}
            title={t.shareCard.pendingTitle}
            data-testid="share-card-pendencies"
          >
            <Stack gap={2}>
              {pendencies.map((pendency) => (
                <Text key={pendency.code} size="sm">
                  {pendencyLabel(pendency)}
                </Text>
              ))}
            </Stack>
          </Alert>
        )}

        {!blockedByNoRecipient && !generated && requiresGuardianAck && (
          <Checkbox
            size="md"
            checked={guardianAck}
            onChange={(event) => setGuardianAck(event.currentTarget.checked)}
            label={t.shareCard.guardianAck}
            data-testid="share-card-guardian-ack"
            styles={{ label: { fontSize: 16 } }}
          />
        )}

        {!blockedByRecipient && !generated && options?.adult_options && (
          <Stack gap="sm" data-testid="share-card-adult-options">
            <Title order={5}>{t.shareCard.chooseFlow}</Title>
            <Radio.Group
              aria-label={t.shareCard.chooseFlow}
              value={selection?.kind === 'adult' ? selection.phone : null}
              onChange={(value) => {
                if (value) setSelection({ kind: 'adult', phone: value });
              }}
            >
              <Stack gap="xs">
                {options.adult_options.phones.map((phone, index) => {
                  const scopeItem = options.adult_options?.family_scope_preview.find(
                    (item) => item.member_id === phone.member_id,
                  );
                  const name = scopeItem?.name || options.member.name;
                  const relation =
                    phone.label === 'Cônjuge'
                      ? t.shareCard.conjuge
                      : t.shareCard.titulo;
                  const photo =
                    phone.photo || scopeItem?.photo || options.member.photo;
                  return (
                    <Radio.Card
                      key={`${phone.phone}-${phone.member_id}`}
                      value={phone.phone}
                      p="md"
                      radius="md"
                      disabled={!options.adult_options?.available}
                      data-testid={`share-card-phone-${index}`}
                    >
                      <Group wrap="nowrap" align="flex-start" gap="sm">
                        <Radio.Indicator mt={2} />
                        <PersonAvatar photo={photo} name={name} />
                        <Stack gap={4} style={{ minWidth: 0 }}>
                          <Text size="md" fw={700}>{name}</Text>
                          <Group gap="xs">
                            <Badge size="sm" variant="light" color="gray">
                              {relation}
                            </Badge>
                            <PhoneChip phone={phone.phone} />
                          </Group>
                        </Stack>
                      </Group>
                    </Radio.Card>
                  );
                })}
              </Stack>
            </Radio.Group>
            {(options.adult_options.relative_options ?? []).length > 0 && (
              <Stack gap="xs" data-testid="share-card-relative-options">
                <Title order={5}>{t.shareCard.relativeFlow}</Title>
                <Radio.Group
                  aria-label={t.shareCard.relativeFlow}
                  value={
                    selection?.kind === 'relative'
                      ? String(selection.index)
                      : null
                  }
                  onChange={(value) => {
                    if (value !== null) {
                      setSelection({ kind: 'relative', index: Number(value) });
                    }
                  }}
                >
                  <Stack gap="xs">
                    {(options.adult_options.relative_options ?? []).map(
                      (relative, index) => (
                        <Radio.Card
                          key={relative.relative_id}
                          value={String(index)}
                          p="md"
                          radius="md"
                          disabled={!relative.available}
                          data-testid={`share-card-relative-${index}`}
                        >
                          <Group wrap="nowrap" align="flex-start" gap="sm">
                            <Radio.Indicator mt={2} />
                            <PersonAvatar
                              photo={relative.photo}
                              name={relative.name}
                            />
                            <Stack gap={4} style={{ minWidth: 0 }}>
                              <Text size="md" fw={700}>{relative.name}</Text>
                              <Group gap="xs">
                                <Badge size="sm" variant="light" color="blue">
                                  {kinshipLabel(relative.kinship)}
                                </Badge>
                                {relative.is_minor && (
                                  <Badge size="sm" variant="light" color="gray">
                                    {t.shareCard.minorBadge}
                                  </Badge>
                                )}
                                {relative.phone ? (
                                  <PhoneChip phone={relative.phone} />
                                ) : (
                                  <Text size="sm" c="dimmed">
                                    {t.shareCard.relativeNoPhone}
                                  </Text>
                                )}
                              </Group>
                            </Stack>
                          </Group>
                        </Radio.Card>
                      ),
                    )}
                  </Stack>
                </Radio.Group>
              </Stack>
            )}
            {options.adult_options.family_available &&
              selection?.kind !== 'relative' && (
              <Switch
                checked={includeFamily}
                onChange={(event) => setIncludeFamily(event.currentTarget.checked)}
                label={t.shareCard.includeFamily}
                description={t.shareCard.includeFamilyHint}
                size="md"
                data-testid="share-card-include-family"
                styles={{
                  label: { fontSize: 16, fontWeight: 600 },
                  description: { fontSize: 14, lineHeight: 1.5 },
                }}
              />
              )}
            {!options.adult_options.available &&
              !(options.adult_options.relative_options ?? []).some(
                (relative) => relative.available
              ) && (
                <Badge color="gray" variant="light">
                  {t.shareCard.unavailable}
                </Badge>
              )}
          </Stack>
        )}

        {!blockedByRecipient && !generated && options?.minor_options && (
          <Stack gap="sm" data-testid="share-card-minor-options">
            <Title order={5}>{t.shareCard.chooseFlow}</Title>
            <Radio.Group
              aria-label={t.shareCard.chooseFlow}
              value={
                selection?.kind === 'minor'
                  ? 'minor'
                  : selection?.kind === 'guardian'
                    ? `guardian:${selection.index}`
                    : null
              }
              onChange={(value) => {
                if (value === 'minor') {
                  setSelection({ kind: 'minor' });
                  return;
                }
                if (value?.startsWith('guardian:')) {
                  const index = Number(value.split(':')[1]);
                  if (Number.isInteger(index)) {
                    setSelection({ kind: 'guardian', index });
                  }
                }
              }}
            >
              <Stack gap="xs">
                <Radio.Card
                  value="minor"
                  p="md"
                  radius="md"
                  disabled={!options.minor_options.minor_direct.available}
                  data-testid="share-card-minor-direct"
                >
                  <Group wrap="nowrap" align="flex-start" gap="sm">
                    <Radio.Indicator mt={2} />
                    <PersonAvatar photo={options.member.photo} name={options.member.name} />
                    <Stack gap={4} style={{ minWidth: 0 }}>
                      <Text size="md" fw={700}>{options.member.name}</Text>
                      <Group gap="xs">
                        <Badge size="sm" variant="light" color="gray">
                          {t.shareCard.minorBadge}
                        </Badge>
                        <PhoneChip phone={options.minor_options.minor_direct.phone} />
                      </Group>
                    </Stack>
                  </Group>
                </Radio.Card>
                {options.minor_options.guardians.map((guardian, index) => (
                  <Radio.Card
                    key={guardian.relative_ids.join('-')}
                    value={`guardian:${index}`}
                    p="md"
                    radius="md"
                    disabled={!guardian.available}
                    data-testid={`share-card-guardian-${index}`}
                  >
                    <Group wrap="nowrap" align="flex-start" gap="sm">
                      <Radio.Indicator mt={2} />
                      <PersonAvatar photo={guardian.photo} name={guardian.names[0]} />
                      <Stack gap={4} style={{ minWidth: 0 }}>
                        <Text size="md" fw={700}>{guardian.names.join(' / ')}</Text>
                        <Group gap="xs">
                          <Badge size="sm" variant="light" color="gray">
                            {t.shareCard.guardianBadge}
                          </Badge>
                          {(guardian.kinships ?? []).map((kinship) => (
                            <Badge
                              key={kinship}
                              size="sm"
                              variant="light"
                              color="blue"
                            >
                              {kinshipLabel(kinship)}
                            </Badge>
                          ))}
                          <PhoneChip phone={guardian.phone} />
                        </Group>
                      </Stack>
                    </Group>
                  </Radio.Card>
                ))}
              </Stack>
            </Radio.Group>
          </Stack>
        )}

        {!blockedByRecipient && !generated && selection && (
          <Paper withBorder radius="md" p="md" bg="gray.0" data-testid="share-card-scope">
            <Stack gap="md">
              <Group justify="space-between" align="flex-start" gap="xs">
                <Text fw={700}>{t.shareCard.scopeTitle}</Text>
                <Group gap={6}>
                  <Badge variant="light" color="blue">
                    {summaryHeading()}
                  </Badge>
                  <Badge variant="light" color="gray">
                    {t.shareCard.validityBadge}
                  </Badge>
                </Group>
              </Group>
              <Stack gap={6}>
                {selectedScope.map((item) => (
                  <Group
                    key={`${item.member_id}-${item.label}`}
                    gap="xs"
                    wrap="nowrap"
                    align="flex-start"
                  >
                    <Text size="md" style={{ flex: 1, minWidth: 0 }}>
                      {item.name}
                    </Text>
                    {item.is_minor && (
                      <Badge size="sm" variant="light" color="gray">
                        {t.shareCard.minorBadge}
                      </Badge>
                    )}
                    <Text size="sm" c="gray.7" style={{ flexShrink: 0 }}>
                      {scopeLabel(item, t)}
                    </Text>
                  </Group>
                ))}
              </Stack>
              <Divider />
              <Group justify="space-between" align="flex-start" gap="md">
                <Text size="sm" c="gray.7">
                  {t.shareCard.confirmWith}
                </Text>
                <Text size="sm" fw={600} ta="right" style={{ flex: 1 }}>
                  {confirmationValue()}
                </Text>
              </Group>
            </Stack>
          </Paper>
        )}

        {createError && (
          <Alert color="red" data-testid="share-card-error">
            {createError}
          </Alert>
        )}

        {!blockedByGuardianAck && !generated && renderActiveLinks()}
        {!blockedByGuardianAck && !generated && revokeSuccess && (
          <Text size="sm" c="green.8" role="status">
            {t.shareCard.revoked}
          </Text>
        )}

        {!blockedByRecipient && !generated && (
          <Button
            type="button"
            size="lg"
            leftSection={<IconLink size={20} />}
            loading={generating}
            disabled={!canGenerate}
            onClick={() => void handleGenerate()}
            data-testid="share-card-generate"
          >
            {generating ? t.shareCard.generating : t.shareCard.generate}
          </Button>
        )}

        {generated && (
          <Paper withBorder radius="md" p="md" bg="teal.0" data-testid="share-card-generated">
            <Stack gap="sm">
              <Group gap="xs">
                <ThemeIcon color="teal" variant="light" radius="xl">
                  <IconCheck size={18} />
                </ThemeIcon>
                <Title order={5}>{generatedTitle()}</Title>
              </Group>
              <Text size="sm" fw={600}>
                {t.shareCard.generatedFor.replace('{name}', generated.recipient_label)}
              </Text>
              <Group gap="xs">
                <PhoneChip phone={generated.recipient_phone} />
                <Text size="sm" c="gray.7">
                  {t.shareCard.expiresAt.replace(
                    '{date}',
                    formatDate(generated.expires_at, locale),
                  )}
                </Text>
              </Group>
              <Text size="sm" c="gray.7">
                {t.shareCard.generatedHint}
              </Text>
              <Group gap="xs">
                <Button
                  type="button"
                  size="md"
                  color="green.8"
                  leftSection={<IconBrandWhatsapp size={18} />}
                  component="a"
                  href={generated.whatsapp_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    setWhatsappOpened(true);
                    void markSent();
                  }}
                  data-testid="share-card-whatsapp"
                >
                  {t.shareCard.openWhatsapp}
                </Button>
                <Button
                  type="button"
                  size="md"
                  variant="default"
                  leftSection={<IconCopy size={18} />}
                  onClick={() => void handleCopy()}
                  data-testid="share-card-copy"
                >
                  {copied ? t.shareCard.copied : t.shareCard.copy}
                </Button>
              </Group>
              {whatsappOpened && (
                <Text size="sm" c="green.8" role="status">
                  {t.shareCard.whatsappOpened}
                </Text>
              )}
              <Button
                type="button"
                size="sm"
                variant="subtle"
                onClick={() => setShowDetails((value) => !value)}
                data-testid="share-card-details"
              >
                {t.shareCard.viewLinkMessage}
              </Button>
              <Collapse expanded={showDetails}>
                <Stack gap="xs">
                  <TextInput
                    readOnly
                    value={generated.url}
                    aria-label={t.shareCard.viewLinkMessage}
                    styles={{ input: { fontFamily: 'monospace', fontSize: 14 } }}
                  />
                  <Text size="sm" fw={600}>
                    {t.shareCard.messagePreview}
                  </Text>
                  <Paper withBorder radius="sm" p="sm" bg="white">
                    <Text size="sm" style={{ whiteSpace: 'pre-wrap' }}>
                      {generated.message_text}
                    </Text>
                  </Paper>
                </Stack>
              </Collapse>
            </Stack>
          </Paper>
        )}

        {!blockedByNoRecipient && generated && renderActiveLinks()}
        {generated && revokeSuccess && (
          <Text size="sm" c="green.8" role="status">
            {t.shareCard.revoked}
          </Text>
        )}

        {revokeError && (
          <Alert color="red" data-testid="share-card-revoke-error">
            {revokeError}
          </Alert>
        )}
      </Stack>
    </Modal>
  );
}
