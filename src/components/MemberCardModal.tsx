import React, { useEffect, useRef, useState } from 'react';
import { Button, Group, Modal, Stack, Text } from '@mantine/core';
import {
  IconDownload,
  IconFileExport,
  IconPrinter,
  IconQrcode,
  IconShare,
  IconX,
} from '@tabler/icons-react';
import MemberCard, { MemberCardPair } from './MemberCard';
import MemberQrBadge from './MemberQrBadge';
import ShareMemberCardModal from './ShareMemberCardModal';
import { useAuth, useRoleHelpers } from '../contexts/AuthContext';
import { useLanguage } from '../i18n';
import type { CardConfig, Member } from '../types';
import type { ChurchContact } from '../hooks/useChurchCardConfig';
import {
  downloadElementPng,
  downloadMemberCardPairPdf,
  downloadMemberCardPairPng,
  memberQrFileName,
  printMemberCardPair,
} from '../utils/memberCard';

interface MemberCardModalProps {
  opened: boolean;
  onClose: () => void;
  member: Member | null;
  churchName: string;
  config?: CardConfig;
  churchContact?: ChurchContact;
}

export default function MemberCardModal({
  opened,
  onClose,
  member,
  churchName,
  config,
  churchContact,
}: MemberCardModalProps) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { hasRole } = useRoleHelpers(user);
  const ref = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const canShare = hasRole('SECRETARIA', 'PASTOR', 'ADMIN_TECNICO');

  useEffect(() => {
    if (!opened) setShareOpen(false);
  }, [opened]);

  const handleClose = () => {
    setShareOpen(false);
    onClose();
  };

  const node = () => ref.current;

  const run = async (fn: (el: HTMLElement) => Promise<void>) => {
    const el = node();
    if (!el) return;
    setBusy(true);
    try {
      await fn(el);
    } catch {
      // nenhuma ação extra: o usuário pode tentar novamente
    } finally {
      setBusy(false);
    }
  };

  const runQr = async () => {
    const el = badgeRef.current;
    if (!el || !member) return;
    setBusy(true);
    try {
      await downloadElementPng(el, memberQrFileName(member.name));
    } catch {
      // nenhuma ação extra: o usuário pode tentar novamente
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <Modal
        opened={opened && !shareOpen}
        onClose={handleClose}
        title={t.memberCard.title}
        centered
        size="auto"
        withCloseButton
      >
      {member && (
        <Stack align="center" gap="md">
          <Text size="xs" c="dimmed" ta="center">
            {t.memberCard.flipHint}
          </Text>
          <MemberCard
            member={member}
            churchName={churchName}
            config={config}
            churchContact={churchContact}
          />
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
              ref={ref}
              member={member}
              churchName={churchName}
              config={config}
              churchContact={churchContact}
            />
            <div ref={badgeRef}>
              <MemberQrBadge member={member} churchName={churchName} />
            </div>
          </div>
          <Group gap="xs">
            <Button
              size="xs"
              leftSection={<IconPrinter size={14} />}
              loading={busy}
              onClick={() => run((el) => printMemberCardPair(el, t.memberCard.title))}
              data-testid="membercard-print"
            >
              {t.memberCard.print}
            </Button>
            <Button
              size="xs"
              variant="default"
              leftSection={<IconDownload size={14} />}
              loading={busy}
              onClick={() => run((el) => downloadMemberCardPairPng(el, member.name))}
              data-testid="membercard-png"
            >
              {t.memberCard.downloadPng}
            </Button>
            <Button
              size="xs"
              variant="default"
              leftSection={<IconQrcode size={14} />}
              loading={busy}
              disabled={!member.qr_hash}
              onClick={runQr}
              data-testid="membercard-qr"
            >
              {t.memberCard.downloadQr}
            </Button>
            <Button
              size="xs"
              variant="default"
              leftSection={<IconFileExport size={14} />}
              loading={busy}
              onClick={() => run((el) => downloadMemberCardPairPdf(el, member.name))}
              data-testid="membercard-pdf"
            >
              {t.memberCard.downloadPdf}
            </Button>
            {canShare && (
              <Button
                type="button"
                size="sm"
                leftSection={<IconShare size={16} />}
                onClick={() => setShareOpen(true)}
                data-testid="membercard-share"
              >
                {t.memberCard.sendCard}
              </Button>
            )}
            <Button
              size="xs"
              variant="subtle"
              leftSection={<IconX size={14} />}
              onClick={handleClose}
            >
              {t.memberCard.close}
            </Button>
          </Group>
        </Stack>
      )}
      </Modal>
      <ShareMemberCardModal
        opened={opened && shareOpen && !!member}
        onClose={() => setShareOpen(false)}
        member={member}
      />
    </>
  );
}