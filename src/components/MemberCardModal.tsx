import React, { useEffect, useRef, useState } from 'react';
import { Button, Group, Modal, Stack, Switch, Text } from '@mantine/core';
import {
  IconDownload,
  IconFileExport,
  IconPrinter,
  IconQrcode,
  IconShare,
} from '@tabler/icons-react';
import MemberCard, { MemberCardBack, MemberCardFront, MemberCardPair } from './MemberCard';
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
  logoUrl?: string | null;
}

export default function MemberCardModal({
  opened,
  onClose,
  member,
  churchName,
  config,
  churchContact,
  logoUrl,
}: MemberCardModalProps) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { hasRole } = useRoleHelpers(user);
  const ref = useRef<HTMLDivElement>(null);
  const frontRef = useRef<HTMLDivElement>(null);
  const backRef = useRef<HTMLDivElement>(null);
  const badgeRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [rectangular, setRectangular] = useState(false);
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
            logoUrl={logoUrl}
            rectangular={rectangular}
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
              logoUrl={logoUrl}
              rectangular={rectangular}
            />
            <div ref={frontRef}>
              <MemberCardFront
                member={member}
                churchName={churchName}
                config={config}
                churchContact={churchContact}
                qrHash={member.qr_hash}
                logoUrl={logoUrl}
                rectangular={rectangular}
              />
            </div>
            <div ref={backRef}>
              <MemberCardBack
                member={member}
                churchName={churchName}
                config={config}
                churchContact={churchContact}
                qrHash={member.qr_hash}
                logoUrl={logoUrl}
                rectangular={rectangular}
              />
            </div>
            <div ref={badgeRef}>
              <MemberQrBadge member={member} churchName={churchName} />
            </div>
          </div>
          <Switch
            label={t.memberCard.rectangular}
            description={t.memberCard.rectangularHint}
            checked={rectangular}
            onChange={(e) => setRectangular(e.currentTarget.checked)}
            data-testid="membercard-rectangular"
          />
          <Group gap="xs">
            <Button
              size="xs"
              leftSection={<IconPrinter size={14} />}
              loading={busy}
              onClick={async () => {
                const front = frontRef.current;
                if (!front) return;
                setBusy(true);
                try { await printMemberCardPair(front, backRef.current, t.memberCard.title); } finally { setBusy(false); }
              }}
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
              onClick={async () => {
                const front = frontRef.current;
                if (!front) return;
                setBusy(true);
                try { await downloadMemberCardPairPdf(front, backRef.current, member.name); } finally { setBusy(false); }
              }}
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