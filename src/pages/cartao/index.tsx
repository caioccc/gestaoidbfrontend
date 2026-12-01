import React, { useEffect, useState } from 'react';
import { Center, Loader, Stack, Text } from '@mantine/core';
import CardLinkClosed from '../../components/cartao/CardLinkClosed';
import CardLinkGeneric from '../../components/cartao/CardLinkGeneric';
import CardLinkHead from '../../components/cartao/CardLinkHead';
import CardLinkViewer from '../../components/cartao/CardLinkViewer';
import cardLinksApi from '../../api/cardLinks';
import CardLinkConfirmation from '../../components/cartao/CardLinkConfirmation';
import {
  clearPendingConfirmation,
  hasPendingConfirmation,
} from '../../utils/cardLinkPending';
import { useLanguage } from '../../i18n';
import type { PublicCardPayload } from '../../types';

type Phase = 'loading' | 'confirm' | 'ready' | 'closed' | 'generic';

export default function CardLinkSessionPage() {
  const { t } = useLanguage();
  const [phase, setPhase] = useState<Phase>('loading');
  const [payload, setPayload] = useState<PublicCardPayload | null>(null);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState('');

  useEffect(() => {
    let active = true;
    cardLinksApi
      .session()
      .then((data) => {
        if (!active) return;
        clearPendingConfirmation();
        setPayload(data);
        setPhase('ready');
      })
      .catch(() => {
        if (!active) return;
        setPhase(hasPendingConfirmation() ? 'confirm' : 'generic');
      });
    return () => {
      active = false;
    };
  }, []);

  const handleConfirm = async (birthDate: string) => {
    setConfirming(true);
    setConfirmError('');
    try {
      const data = await cardLinksApi.confirm(birthDate);
      clearPendingConfirmation();
      setPayload(data);
      setPhase('ready');
    } catch (error) {
      const statusCode = (error as { response?: { status?: number } }).response?.status;
      if (statusCode === 400) {
        setConfirmError(t.cardLink.confirmError);
      } else {
        clearPendingConfirmation();
        setPhase('generic');
      }
    } finally {
      setConfirming(false);
    }
  };

  const handleClose = async () => {
    setClosing(true);
    setCloseError('');
    try {
      await cardLinksApi.close();
      clearPendingConfirmation();
      setPayload(null);
      setPhase('closed');
    } catch {
      setCloseError(t.cardLink.closeError);
    } finally {
      setClosing(false);
    }
  };

  return (
    <>
      <CardLinkHead />
      {phase === 'loading' && (
        <Center py={80}>
          <Stack align="center" gap="sm">
            <Loader />
            <Text c="dimmed">{t.cardLink.loading}</Text>
          </Stack>
        </Center>
      )}
      {phase === 'confirm' && (
        <CardLinkConfirmation
          onConfirm={handleConfirm}
          loading={confirming}
          error={confirmError}
        />
      )}
      {phase === 'ready' && payload && (
        <CardLinkViewer
          payload={payload}
          onCloseSession={handleClose}
          closing={closing}
          closeError={closeError}
        />
      )}
      {phase === 'closed' && <CardLinkClosed />}
      {phase === 'generic' && <CardLinkGeneric />}
    </>
  );
}
