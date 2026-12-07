import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Button,
  Container,
  Group,
  Paper,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import {
  IconAlertCircle,
  IconDownload,
  IconFileTypePdf,
  IconLogout,
  IconPrinter,
} from '@tabler/icons-react';
import MemberCard, { MemberCardPair } from '../MemberCard';
import { useLanguage } from '../../i18n';
import type {
  CardConfig,
  Member,
  PublicCardEntry,
  PublicCardPayload,
} from '../../types';
import type { ChurchContact } from '../../hooks/useChurchCardConfig';
import {
  downloadMemberCardPairPdf,
  downloadMemberCardPairPng,
  exportMemberCardPairsPdf,
  memberCardFileName,
  printMemberCardPair,
} from '../../utils/memberCard';

interface CardLinkViewerProps {
  payload: PublicCardPayload;
  onCloseSession?: () => void;
  closing?: boolean;
  closeError?: string;
}

const LABEL_KEYS = {
  TITULAR: 'titulo',
  CONJUGE: 'conjuge',
  DEPENDENTE: 'dependente',
} as const;

function toCardMember(member: PublicCardEntry['member']): Member {
  return {
    id: 0,
    church: 0,
    name: member.name,
    phone: member.phone,
    email: '',
    birth_date: member.birth_date,
    baptism_date: member.baptism_date,
    cpf: member.cpf,
    rg: '',
    born_in_city: '',
    born_in_state: '',
    profession: '',
    education_level: '',
    education_level_display: '',
    marital_status: member.marital_status as Member['marital_status'],
    marital_status_display: member.marital_status_display,
    marriage_date: null,
    father_name: '',
    mother_name: '',
    card_number: member.card_number,
    card_physical_received: false,
    card_digital_sent: false,
    card_digital_received: false,
    church_entry: '',
    church_entry_display: '',
    church_entry_other: '',
    ministry_areas: [],
    ministry_areas_display: [],
    photo: member.photo,
    photo_position_x: member.photo_position_x ?? 50,
    photo_position_y: member.photo_position_y ?? 50,
    status: 'ACTIVE',
    status_display: '',
    relatives: [],
    notes: '',
    street: member.street,
    number: member.number,
    complement: '',
    neighborhood: member.neighborhood,
    city: member.city,
    state: member.state,
    cep: '',
    qr_hash: member.qr_hash,
    created_at: '',
    updated_at: '',
  } as Member;
}


function ScaledMemberCard({ children }: { children: React.ReactNode }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const update = () => {
      if (host.clientWidth > 0) {
        setScale(Math.min(1, host.clientWidth / 400));
      }
    };
    update();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', update);
      return () => window.removeEventListener('resize', update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={hostRef}
      style={{
        width: '100%',
        maxWidth: 400,
        height: 250 * scale,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          width: 400,
          height: 250,
          position: 'absolute',
          top: 0,
          left: '50%',
          transform: `translateX(-50%) scale(${scale})`,
          transformOrigin: 'top center',
        }}
      >
        {children}
      </div>
    </div>
  );
}

export default function CardLinkViewer({
  payload,
  onCloseSession,
  closing = false,
  closeError = '',
}: CardLinkViewerProps) {
  const { t, locale } = useLanguage();
  const [busyIndex, setBusyIndex] = useState<number | null>(null);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [downloadAllError, setDownloadAllError] = useState('');
  const [confirmingClose, setConfirmingClose] = useState(false);
  const pairRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const church = payload.church;
  const config: CardConfig = {
    card_primary_color: church.card_primary_color,
    card_secondary_color: church.card_secondary_color,
    card_valid_until: church.card_valid_until,
    card_front_phrase: church.card_front_phrase,
    card_back_phrase: church.card_back_phrase,
    card_theme: church.card_theme,
  };
  const churchContact: ChurchContact = {
    pastor_name: '',
    phone: church.phone,
    street: church.street,
    number: church.number,
    neighborhood: church.neighborhood,
    city: church.city,
    state: church.state,
  };

  const sessionDate = (() => {
    const parsed = new Date(payload.session.expires_at);
    if (Number.isNaN(parsed.getTime())) return '';
    return new Intl.DateTimeFormat(locale, {
      dateStyle: 'short',
      timeStyle: 'short',
    }).format(parsed);
  })();

  const downloadAll = async () => {
    const nodes = Object.values(pairRefs.current).filter(
      (node): node is HTMLDivElement => Boolean(node),
    );
    if (nodes.length < 2) return;
    setDownloadingAll(true);
    setDownloadAllError('');
    try {
      await exportMemberCardPairsPdf(nodes, memberCardFileName('familia'));
    } catch {
      setDownloadAllError(t.cardLink.downloadAllError);
    } finally {
      setDownloadingAll(false);
    }
  };

  const runFor = async (
    index: number,
    action: (node: HTMLElement, name: string) => Promise<void>,
    member: Member,
  ) => {
    const node = pairRefs.current[index];
    if (!node) return;
    setBusyIndex(index);
    try {
      await action(node, member.name);
    } catch {
      // A pessoa pode tentar novamente; não expomos detalhes técnicos.
    } finally {
      setBusyIndex(null);
    }
  };

  return (
    <Container size="md" py={{ base: 'xl', sm: 48 }}>
      <Stack gap="lg" data-testid="public-card-viewer">
        <Stack gap="xs" ta="center">
          <Title order={2}>
            {payload.cards.length > 1
              ? t.cardLink.readyFamilyTitle
              : t.cardLink.readyTitle}
          </Title>
          {sessionDate && (
            <Text size="sm" c="dimmed" data-testid="public-card-session">
              {t.cardLink.sessionExpires.replace('{date}', sessionDate)}
            </Text>
          )}
        </Stack>

        {payload.cards.length > 1 && (
          <Stack gap="xs" align="center">
            <Button
              size="md"
              leftSection={<IconFileTypePdf size={18} />}
              loading={downloadingAll}
              onClick={() => void downloadAll()}
              data-testid="public-card-download-all"
              styles={{ root: { minHeight: 48, width: '100%', maxWidth: 360 } }}
            >
              {downloadingAll
                ? t.cardLink.downloadAllLoading
                : t.cardLink.downloadAll}
            </Button>
            <Text size="sm" c="gray.7" ta="center">
              {t.cardLink.downloadAllHint}
            </Text>
            {downloadAllError && (
              <Alert color="red" icon={<IconAlertCircle size={18} />} role="alert">
                {downloadAllError}
              </Alert>
            )}
          </Stack>
        )}

        {payload.cards.map((card, index) => {
          const member = toCardMember(card.member);
          const labelKey = LABEL_KEYS[card.label] || 'titulo';
          return (
            <Paper
              key={`${card.label}-${index}`}
              withBorder
              radius="lg"
              p={{ base: 'md', sm: 'lg' }}
              data-testid={`public-card-${index}`}
            >
              <Stack align="center" gap="md">
                {payload.cards.length > 1 && (
                  <Text fw={700} size="lg">
                    {t.shareCard[labelKey]}
                  </Text>
                )}
                <ScaledMemberCard>
                  <MemberCard
                    member={member}
                    churchName={church.name}
                    config={config}
                    churchContact={churchContact}
                    qrHash={card.member.qr_hash}
                  />
                </ScaledMemberCard>
                <Group gap="xs" justify="center">
                  <Button
                    size="md"
                    leftSection={<IconPrinter size={16} />}
                    loading={busyIndex === index}
                    onClick={() =>
                      runFor(
                        index,
                        (node, name) => printMemberCardPair(node, name),
                        member,
                      )
                    }
                    data-testid={`public-card-print-${index}`}
                    styles={{ root: { minHeight: 48 } }}
                  >
                    {t.cardLink.print}
                  </Button>
                  <Button
                    size="md"
                    variant="default"
                    leftSection={<IconDownload size={16} />}
                    loading={busyIndex === index}
                    onClick={() =>
                      runFor(
                        index,
                        (node, name) => downloadMemberCardPairPng(node, name),
                        member,
                      )
                    }
                    data-testid={`public-card-png-${index}`}
                    styles={{ root: { minHeight: 48 } }}
                  >
                    {t.cardLink.savePng}
                  </Button>
                  <Button
                    size="md"
                    variant="default"
                    leftSection={<IconFileTypePdf size={16} />}
                    loading={busyIndex === index}
                    onClick={() =>
                      runFor(
                        index,
                        (node, name) => downloadMemberCardPairPdf(node, name),
                        member,
                      )
                    }
                    data-testid={`public-card-pdf-${index}`}
                    styles={{ root: { minHeight: 48 } }}
                  >
                    {t.cardLink.savePdf}
                  </Button>
                </Group>
                <div
                  style={{
                    position: 'fixed',
                    top: 0,
                    left: -9999,
                    opacity: 0,
                    pointerEvents: 'none',
                  }}
                  aria-hidden
                >
                  <MemberCardPair
                    ref={(node) => {
                      pairRefs.current[index] = node;
                    }}
                    member={member}
                    churchName={church.name}
                    config={config}
                    churchContact={churchContact}
                    qrHash={card.member.qr_hash}
                  />
                </div>
              </Stack>
            </Paper>
          );
        })}

        {onCloseSession && !confirmingClose && (
          <Stack gap="xs" align="center">
            <Button
            type="button"
            size="md"
            variant="subtle"
            leftSection={<IconLogout size={16} />}
            onClick={() => setConfirmingClose(true)}
            data-testid="public-card-close"
            styles={{ root: { minHeight: 48 } }}
          >
              {t.cardLink.closeAccess}
            </Button>
          </Stack>
        )}
        {closeError && (
          <Alert color="red" icon={<IconAlertCircle size={18} />} role="alert">
            {closeError}
          </Alert>
        )}
        {onCloseSession && confirmingClose && (
          <Paper withBorder radius="md" p="md" data-testid="public-card-close-confirmation">
            <Stack gap="sm">
              <Text fw={700}>{t.cardLink.closeConfirmTitle}</Text>
              <Text size="sm" c="dimmed">
                {t.cardLink.closeConfirmBody}
              </Text>
              <Group gap="xs" justify="center">
                <Button
                  type="button"
                  size="md"
                  color="red.8"
                  loading={closing}
                  onClick={onCloseSession}
                  data-testid="public-card-close-confirm"
                  styles={{ root: { minHeight: 48 } }}
                >
                  {t.cardLink.closeConfirmYes}
                </Button>
                <Button
                  type="button"
                  size="md"
                  variant="default"
                  onClick={() => setConfirmingClose(false)}
                  data-testid="public-card-close-cancel"
                  styles={{ root: { minHeight: 48 } }}
                >
                  {t.cardLink.closeConfirmNo}
                </Button>
              </Group>
            </Stack>
          </Paper>
        )}
      </Stack>
    </Container>
  );
}
