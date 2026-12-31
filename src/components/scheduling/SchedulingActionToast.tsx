import React from 'react';
import {
  IconAlertCircle,
  IconCheck,
  IconX,
} from '@tabler/icons-react';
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
 * Mantém o feedback (e o Desfazer) perto de onde o toque aconteceu, no
 * sistema visual do módulo (cartão de superfície, ícone semântico e ação
 * fantasma).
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
  const errorTone = tone === 'error';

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
      <div
        className={`scheduling-action-toast sched-toast sched-toast--${tone}`}
        data-testid="scheduling-action-toast"
        role={errorTone ? 'alert' : 'status'}
        aria-live={errorTone ? 'assertive' : 'polite'}
        aria-label={errorTone ? t.scheduling.errorGeneric : undefined}
        style={{
          position: 'fixed',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 200,
          width: 'min(560px, calc(100vw - 24px))',
        }}
      >
        <span className="sched-toast-icon" aria-hidden="true">
          {errorTone
            ? <IconAlertCircle size={18} />
            : <IconCheck size={18} />}
        </span>
        <span className="sched-toast-message">{message}</span>
        {actionLabel && onAction ? (
          <button
            type="button"
            className="sched-btn sched-btn--ghost sched-btn--sm sched-toast-action"
            onClick={onAction}
            disabled={actionLoading}
            aria-label={actionAriaLabel ?? actionLabel}
            style={{ minHeight: 48 }}
          >
            {actionLabel}
          </button>
        ) : null}
        {onClose ? (
          <button
            type="button"
            className="sched-btn sched-btn--ghost sched-btn--icon sched-btn--sm"
            onClick={onClose}
            aria-label={t.scheduling.exportClose}
            style={{ minHeight: 48, minWidth: 44 }}
          >
            <IconX size={16} aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </>
  );
}
