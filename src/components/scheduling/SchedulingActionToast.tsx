import React from 'react';
import { Alert, Box, Button, Group, Text } from '@mantine/core';
import { useLanguage } from '../../i18n';

interface SchedulingActionToastProps {
  message: string;
  tone?: 'success' | 'error';
  actionLabel?: string;
  actionAriaLabel?: string;
  onAction?: () => void;
  actionLoading?: boolean;
  onClose?: () => void;
}

/**
 * Aviso fixo de ação concluída/erro, acima da barra inferior no mobile.
 * Mantém o feedback (e o Desfazer) perto de onde o toque aconteceu.
 */
export default function SchedulingActionToast({
  message,
  tone = 'success',
  actionLabel,
  actionAriaLabel,
  onAction,
  actionLoading = false,
  onClose,
}: SchedulingActionToastProps) {
  const { t } = useLanguage();

  return (
    <>
      <style>{`
        .scheduling-action-toast {
          bottom: 24px;
        }
        @media (max-width: 47.99em) {
          .scheduling-action-toast {
            bottom: calc(84px + env(safe-area-inset-bottom));
          }
        }
      `}</style>
      <Box
        className="scheduling-action-toast"
        data-testid="scheduling-action-toast"
        role="status"
        aria-live="polite"
        style={{
          position: 'fixed',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 200,
          width: 'min(560px, calc(100vw - 24px))',
        }}
      >
        <Alert
          color={tone === 'error' ? 'red' : 'teal'}
          withCloseButton={Boolean(onClose)}
          onClose={onClose}
          aria-label={tone === 'error' ? t.scheduling.errorGeneric : undefined}
        >
          <Group justify="space-between" align="center" wrap="wrap" gap="sm">
            <Text size="sm">{message}</Text>
            {actionLabel && onAction ? (
              <Button
                variant="light"
                size="xs"
                onClick={onAction}
                loading={actionLoading}
                aria-label={actionAriaLabel ?? actionLabel}
                style={{ minHeight: 48 }}
              >
                {actionLabel}
              </Button>
            ) : null}
          </Group>
        </Alert>
      </Box>
    </>
  );
}
