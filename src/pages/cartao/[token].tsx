import React, { useEffect, useRef, useState } from 'react';
import { Center, Loader, Stack, Text } from '@mantine/core';
import { useRouter } from 'next/router';
import CardLinkConfirmation from '../../components/cartao/CardLinkConfirmation';
import CardLinkClosed from '../../components/cartao/CardLinkClosed';
import CardLinkGeneric from '../../components/cartao/CardLinkGeneric';
import CardLinkHead from '../../components/cartao/CardLinkHead';
import CardLinkViewer from '../../components/cartao/CardLinkViewer';
import cardLinksApi from '../../api/cardLinks';
import {
  clearPendingConfirmation,
  markPendingConfirmation,
} from '../../utils/cardLinkPending';
import { useLanguage } from '../../i18n';
import type { PublicCardPayload } from '../../types';

type Phase = 'loading' | 'confirm' | 'ready' | 'closed' | 'generic';

export default function CardLinkTokenPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const token = Array.isArray(router.query.token)
    ? router.query.token[0]
    : router.query.token;
  const [phase, setPhase] = useState<Phase>('loading');
  const [payload, setPayload] = useState<PublicCardPayload | null>(null);
  const [confirmError, setConfirmError] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState('');
  const exchanged = useRef<string | null>(null);

  useEffect(() => {
    if (!router.isReady) return;
    if (!token) {
      setPhase('generic');
      return;
    }
    if (exchanged.current === token) return;
    exchanged.current = token;
    let active = true;
    cardLinksApi
      .exchange(token)
      .then(() => {
        if (!active) return;
        markPendingConfirmation();
        setPhase('confirm');
        // O token não deve permanecer na barra de endereço nem no histórico.
        if (typeof window !== 'undefined') {
          window.history.replaceState({}, '', '/cartao');
        }
      })
      .catch(() => {
        if (!active) return;
        clearPendingConfirmation();
        setPhase('generic');
        if (typeof window !== 'undefined') {
          window.history.replaceState({}, '', '/cartao');
        }
      });
    return () => {
      active = false;
    };
  }, [router.isReady, token]);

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

  const handleCloseSession = async () => {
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
          onCloseSession={handleCloseSession}
          closing={closing}
          closeError={closeError}
        />
      )}
      {phase === 'closed' && <CardLinkClosed />}
      {phase === 'generic' && <CardLinkGeneric />}
    </>
  );
}
