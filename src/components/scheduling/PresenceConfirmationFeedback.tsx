import React from 'react';
import { useLanguage } from '../../i18n';
import SchedulingActionToast from './SchedulingActionToast';
import type {
  ConfirmUndoTarget,
  PresenceNotice,
} from './usePresenceConfirmation';

interface PresenceConfirmationFeedbackProps {
  notice: PresenceNotice | null;
  undoTarget: ConfirmUndoTarget | null;
  undoing: boolean;
  error: string;
  onUndo: () => void;
  onCloseNotice: () => void;
  onCloseError: () => void;
}

/**
 * Feedback da confirmação rápida: sucesso com "Desfazer" e erro legível.
 */
export default function PresenceConfirmationFeedback({
  notice,
  undoTarget,
  undoing,
  error,
  onUndo,
  onCloseNotice,
  onCloseError,
}: PresenceConfirmationFeedbackProps) {
  const { t } = useLanguage();
  const message = notice?.kind === 'confirmed'
    ? t.scheduling.confirmSaved
    : notice?.kind === 'undone'
      ? t.scheduling.confirmUndone
      : '';
  const canUndo = notice?.kind === 'confirmed' && undoTarget !== null;

  return (
    <>
      {message ? (
        <SchedulingActionToast
          message={message}
          actionLabel={canUndo ? t.scheduling.undoAction : undefined}
          actionAriaLabel={canUndo && undoTarget
            ? `${t.scheduling.undoAction}: ${undoTarget.name}`
            : undefined}
          onAction={canUndo ? onUndo : undefined}
          actionLoading={undoing}
          onClose={onCloseNotice}
        />
      ) : null}
      {error ? (
        <SchedulingActionToast
          message={error}
          tone="error"
          onClose={onCloseError}
        />
      ) : null}
    </>
  );
}
