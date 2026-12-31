import { useCallback, useState } from 'react';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import { useLanguage } from '../../i18n';

export interface ConfirmUndoTarget {
  id: number;
  name: string;
  kind: 'participation' | 'group' | 'department';
}

export interface PresenceNotice {
  kind: 'confirmed' | 'undone';
}

/**
 * Confirmação de presença em um toque, com "Desfazer" imediato.
 *
 * Usado onde a liderança já vê as pessoas (agenda e página do departamento),
 * para confirmar sem precisar abrir o detalhe da atividade.
 */
export default function usePresenceConfirmation(onChanged: () => void) {
  const { t } = useLanguage();
  const [busyParticipation, setBusyParticipation] = useState<number | null>(
    null,
  );
  const [busyGroupAssignment, setBusyGroupAssignment] = useState<
    number | null
  >(null);
  const [busyDepartmentAssignment, setBusyDepartmentAssignment] = useState<
    number | null
  >(null);
  const [notice, setNotice] = useState<PresenceNotice | null>(null);
  const [undoTarget, setUndoTarget] = useState<ConfirmUndoTarget | null>(null);
  const [error, setError] = useState('');
  const [undoing, setUndoing] = useState(false);

  const confirmParticipation = useCallback((
    participationId: number,
    name: string,
  ) => {
    setBusyParticipation(participationId);
    setError('');
    setNotice(null);
    setUndoTarget(null);
    schedulingApi
      .confirmOnBehalf(participationId)
      .then(() => {
        setNotice({ kind: 'confirmed' });
        setUndoTarget({
          id: participationId, name, kind: 'participation',
        });
        onChanged();
      })
      .catch((confirmError) => {
        setError(
          toSchedulingApiError(confirmError).detail
          || t.scheduling.errorGeneric,
        );
      })
      .finally(() => setBusyParticipation(null));
  }, [onChanged, t]);

  const confirmGroupAssignment = useCallback((
    assignmentId: number,
    name: string,
  ) => {
    setBusyGroupAssignment(assignmentId);
    setError('');
    setNotice(null);
    setUndoTarget(null);
    schedulingApi
      .confirmGroupAssignment(assignmentId)
      .then(() => {
        setNotice({ kind: 'confirmed' });
        setUndoTarget({ id: assignmentId, name, kind: 'group' });
        onChanged();
      })
      .catch((confirmError) => {
        setError(
          toSchedulingApiError(confirmError).detail
          || t.scheduling.errorGeneric,
        );
      })
      .finally(() => setBusyGroupAssignment(null));
  }, [onChanged, t]);

  const confirmDepartmentAssignment = useCallback((
    assignmentId: number,
    name: string,
  ) => {
    setBusyDepartmentAssignment(assignmentId);
    setError('');
    setNotice(null);
    setUndoTarget(null);
    schedulingApi
      .confirmDepartmentAssignment(assignmentId)
      .then(() => {
        setNotice({ kind: 'confirmed' });
        setUndoTarget({ id: assignmentId, name, kind: 'department' });
        onChanged();
      })
      .catch((confirmError) => {
        setError(
          toSchedulingApiError(confirmError).detail
          || t.scheduling.errorGeneric,
        );
      })
      .finally(() => setBusyDepartmentAssignment(null));
  }, [onChanged, t]);

  const undo = useCallback(() => {
    if (!undoTarget) return Promise.resolve();
    setUndoing(true);
    setError('');
    const request = undoTarget.kind === 'group'
      ? schedulingApi.confirmGroupAssignment(undoTarget.id, true)
      : undoTarget.kind === 'department'
        ? schedulingApi.confirmDepartmentAssignment(undoTarget.id, true)
        : schedulingApi.undoConfirmOnBehalf(undoTarget.id);
    return request
      .then(() => {
        setNotice({ kind: 'undone' });
        setUndoTarget(null);
        onChanged();
      })
      .catch((undoError) => {
        setError(
          toSchedulingApiError(undoError).detail
          || t.scheduling.errorGeneric,
        );
      })
      .finally(() => setUndoing(false));
  }, [onChanged, t, undoTarget]);

  const clearNotice = useCallback(() => {
    setNotice(null);
    setUndoTarget(null);
  }, []);

  const clearError = useCallback(() => setError(''), []);

  return {
    busyParticipation,
    busyGroupAssignment,
    busyDepartmentAssignment,
    notice,
    undoTarget,
    error,
    undoing,
    confirmParticipation,
    confirmGroupAssignment,
    confirmDepartmentAssignment,
    undo,
    clearNotice,
    clearError,
  };
}
