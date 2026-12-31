import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  Alert,
  Anchor,
  Avatar,
  Button,
  Container,
  Group,
  Loader,
  Menu,
  Modal,
  Stack,
  Switch,
  Text,
} from '@mantine/core';
import {
  IconCalendarEvent,
  IconCheck,
  IconCopy,
  IconDotsVertical,
  IconEdit,
  IconPlus,
  IconRefresh,
  IconUsers,
  IconUserX,
} from '@tabler/icons-react';
import AuthGuard from '../../../components/AuthGuard';
import Layout from '../../../components/Layout';
import ActivityStatusBadge from '../../../components/scheduling/ActivityStatusBadge';
import AbsenceNoticeSheet, {
  type AbsenceNoticeTarget,
} from '../../../components/scheduling/AbsenceNoticeSheet';
import OrderBadge from '../../../components/scheduling/OrderBadge';
import {
  PendingAcknowledgmentDialog,
} from '../../../components/scheduling/PendingAcknowledgmentPanel';
import ReasonDialog from '../../../components/scheduling/ReasonDialog';
import ScaleCopySheet from '../../../components/scheduling/ScaleCopySheet';
import ScaleEditor, {
  type ScaleEditorHandle,
} from '../../../components/scheduling/ScaleEditor';
import { copyResultMessage } from '../../../components/scheduling/scaleCopyMessage';
import SchedulingActionToast from '../../../components/scheduling/SchedulingActionToast';
import SchedulingModuleNav from '../../../components/scheduling/SchedulingModuleNav';
import ServiceRoleList from '../../../components/scheduling/ServiceRoleList';
import StatusBadge from '../../../components/scheduling/StatusBadge';
import SummaryStrip from '../../../components/scheduling/SummaryStrip';
import UnitRow from '../../../components/scheduling/UnitRow';
import UseScaleModal from '../../../components/scheduling/UseScaleModal';
import {
  participationNeedsReplacement,
  resolveActivityStatus,
} from '../../../components/scheduling/statusVisuals';
import type { StatusKey } from '../../../components/scheduling/statusVisuals';
import {
  buildWorshipSequence,
  groupServiceRoles,
  withoutGroupUnitsForPositions,
} from '../../../components/scheduling/worshipMoments';
import { schedulingApi, toSchedulingApiError } from '../../../api/scheduling';
import { useLanguage } from '../../../i18n';
import type {
  SchedulingActivityDetail,
  SchedulingAbsencePayload,
  SchedulingAbsenceResponse,
  SchedulingActivityDepartmentDetail,
  SchedulingPendingAcknowledgmentResponse,
} from '../../../types/scheduling';
import {
  formatActivityDate,
  formatSchedulingTimestamp,
  formatUpdatedAt,
  parseLocalDate,
} from '../../../utils/schedulingFormat';

type ActionKind = 'participation' | 'group' | 'department';

interface UndoTarget {
  kind: ActionKind;
  id: number;
  name: string;
}

const EDIT_SWITCH_CLASS_NAMES = {
  root: 'sched-switch-field',
  body: 'sched-switch-body',
  track: 'sched-switch-track',
  thumb: 'sched-switch-thumb',
  label: 'sched-switch-label',
  description: 'sched-switch-desc',
};

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function unitStatusKey(status: string, state: string): StatusKey {
  if (status === 'ABSENCE_NOTICED') return 'ABSENCE_NOTICED';
  if (state === 'CONFIRMED') return 'CONFIRMED';
  if (state === 'PENDING') return 'PENDING';
  if (state === 'ASSIGNED') return 'ASSIGNED';
  return 'OPEN';
}

export default function EscalaAtividadePage() {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const [activity, setActivity] = useState<SchedulingActivityDetail | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyParticipation, setBusyParticipation] = useState<number | null>(
    null,
  );
  const [busyGroupAssignment, setBusyGroupAssignment] = useState<
    number | null
  >(null);
  const [busyDepartmentAssignment, setBusyDepartmentAssignment] = useState<
    number | null
  >(null);
  const [actionNotice, setActionNotice] = useState('');
  const [undoTarget, setUndoTarget] = useState<UndoTarget | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [actionError, setActionError] = useState('');
  const [absenceTarget, setAbsenceTarget] = useState<UndoTarget | null>(null);
  const [reasonTarget, setReasonTarget] = useState<{
    id: number;
    name: string;
  } | null>(null);
  const [ackModalOpen, setAckModalOpen] = useState(false);
  const [ackUndoing, setAckUndoing] = useState(false);
  const editorRef = useRef<ScaleEditorHandle | null>(null);
  const [editorDirty, setEditorDirty] = useState(false);
  const [finishConfirmOpen, setFinishConfirmOpen] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [editActivityOpen, setEditActivityOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const [copyMode, setCopyMode] = useState<'repeat' | 'copy'>('repeat');
  const [copyInitialSource, setCopyInitialSource] = useState<number | null>(
    null,
  );
  const [useScaleOpen, setUseScaleOpen] = useState(false);
  const copyFromHandledRef = useRef('');
  const [copyNotice, setCopyNotice] = useState('');
  const [editRequiresScale, setEditRequiresScale] = useState(true);
  const [savingActivity, setSavingActivity] = useState(false);
  const [editActivityError, setEditActivityError] = useState('');
  const id = Number(router.query.id);
  const editing = router.query.edit === '1';
  const fromQuery = typeof router.query.from === 'string'
    ? router.query.from
    : '';
  const fromDepartmentId = fromQuery.startsWith('department:')
    ? Number(fromQuery.split(':')[1])
    : NaN;
  const focusSlotId = typeof router.query.slot === 'string'
    && /^\d+$/.test(router.query.slot)
    ? Number(router.query.slot)
    : null;
  const replaceParticipationId =
    typeof router.query.replace === 'string'
    && /^\d+$/.test(router.query.replace)
      ? Number(router.query.replace)
      : null;
  const copyFromQuery =
    typeof router.query.copyFrom === 'string'
    && /^\d+$/.test(router.query.copyFrom)
      ? Number(router.query.copyFrom)
      : null;

  useEffect(() => {
    if (!Number.isFinite(id) || id <= 0) {
      setLoading(false);
      setError(true);
      return undefined;
    }
    let active = true;
    setLoading(true);
    setError(false);
    schedulingApi
      .getActivity(id)
      .then((data) => {
        if (active) setActivity(data);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  const confirmPresence = (participationId: number, name: string) => {
    setBusyParticipation(participationId);
    setActionError('');
    setActionNotice('');
    setUndoTarget(null);
    schedulingApi
      .confirmOnBehalf(participationId)
      .then(() => {
        setActionNotice(t.scheduling.confirmSaved);
        setUndoTarget({ kind: 'participation', id: participationId, name });
        setReloadKey((value) => value + 1);
      })
      .catch((confirmError) => {
        setActionError(toSchedulingApiError(confirmError).detail);
      })
      .finally(() => setBusyParticipation(null));
  };

  const confirmGroupPresence = (assignmentId: number, name: string) => {
    setBusyGroupAssignment(assignmentId);
    setActionError('');
    setActionNotice('');
    setUndoTarget(null);
    schedulingApi
      .confirmGroupAssignment(assignmentId)
      .then(() => {
        setActionNotice(t.scheduling.confirmSaved);
        setUndoTarget({ kind: 'group', id: assignmentId, name });
        setReloadKey((value) => value + 1);
      })
      .catch((confirmError) => {
        setActionError(toSchedulingApiError(confirmError).detail);
      })
      .finally(() => setBusyGroupAssignment(null));
  };

  const confirmDepartmentPresence = (assignmentId: number, name: string) => {
    setBusyDepartmentAssignment(assignmentId);
    setActionError('');
    setActionNotice('');
    setUndoTarget(null);
    schedulingApi
      .confirmDepartmentAssignment(assignmentId)
      .then(() => {
        setActionNotice(t.scheduling.confirmSaved);
        setUndoTarget({ kind: 'department', id: assignmentId, name });
        setReloadKey((value) => value + 1);
      })
      .catch((confirmError) => {
        setActionError(toSchedulingApiError(confirmError).detail);
      })
      .finally(() => setBusyDepartmentAssignment(null));
  };

  const performUndo = (kind: ActionKind, targetId: number) => {
    setActionError('');
    const undoRequest = kind === 'group'
      ? schedulingApi.confirmGroupAssignment(targetId, true)
      : kind === 'department'
        ? schedulingApi.confirmDepartmentAssignment(targetId, true)
        : schedulingApi.undoConfirmOnBehalf(targetId);
    return undoRequest
      .then(() => {
        setActionNotice(t.scheduling.confirmUndone);
        setUndoTarget(null);
        setReloadKey((value) => value + 1);
      })
      .catch((undoError) => {
        setActionError(toSchedulingApiError(undoError).detail);
      });
  };

  const undoConfirm = () => {
    if (!undoTarget) return;
    setUndoing(true);
    performUndo(undoTarget.kind, undoTarget.id)
      .finally(() => setUndoing(false));
  };

  const undoParticipation = (participationId: number) => {
    setBusyParticipation(participationId);
    performUndo('participation', participationId)
      .finally(() => setBusyParticipation(null));
  };

  const undoGroupAssignment = (assignmentId: number) => {
    setBusyGroupAssignment(assignmentId);
    performUndo('group', assignmentId)
      .finally(() => setBusyGroupAssignment(null));
  };

  const undoDepartmentAssignment = (assignmentId: number) => {
    setBusyDepartmentAssignment(assignmentId);
    performUndo('department', assignmentId)
      .finally(() => setBusyDepartmentAssignment(null));
  };

  const openAbsence = (kind: ActionKind, targetId: number, name: string) => {
    setAbsenceTarget({ kind, id: targetId, name });
    setActionError('');
    setUndoTarget(null);
  };

  const submitAbsence = (
    target: AbsenceNoticeTarget,
    payload: SchedulingAbsencePayload,
  ): Promise<SchedulingAbsenceResponse> => {
    const absenceRequest = target.kind === 'group'
      ? schedulingApi.noticeGroupAssignmentAbsence(target.id, payload)
      : target.kind === 'department'
        ? schedulingApi.noticeDepartmentAssignmentAbsence(target.id, payload)
        : schedulingApi.noticeAbsence(target.id, payload);
    return absenceRequest.then((response) => {
      setUndoTarget(null);
      setActionNotice(t.scheduling.absenceSaved);
      setReloadKey((value) => value + 1);
      return response;
    });
  };

  const openAckModal = () => {
    setActionError('');
    setActionNotice('');
    setUndoTarget(null);
    setAckModalOpen(true);
  };

  const handleAckUpdated = (response: SchedulingPendingAcknowledgmentResponse) => {
    setActivity(response.activity);
    setAckModalOpen(false);
    setActionError('');
    setUndoTarget(null);
    setActionNotice(t.scheduling.pendingAckSaved);
  };

  const undoAcknowledgment = () => {
    if (!activity || ackUndoing) return;
    setAckUndoing(true);
    setActionError('');
    setActionNotice('');
    setUndoTarget(null);
    schedulingApi
      .undoPendingAcknowledgment(activity.id)
      .then((response) => {
        setActivity(response.activity);
        setActionNotice(t.scheduling.pendingAckUndone);
      })
      .catch((undoError) => {
        setActionError(
          toSchedulingApiError(undoError).detail
          || t.scheduling.pendingAckUndoError,
        );
      })
      .finally(() => setAckUndoing(false));
  };

  const openEditActivity = () => {
    if (!activity) return;
    setEditRequiresScale(activity.requires_scale);
    setEditActivityError('');
    setEditActivityOpen(true);
  };

  const openCopySheet = (mode: 'repeat' | 'copy') => {
    setCopyMode(mode);
    setCopyInitialSource(null);
    setCopyOpen(true);
  };

  useEffect(() => {
    if (copyFromQuery == null || !activity || activity.id !== id) return;
    const token = `${activity.id}:${copyFromQuery}`;
    if (copyFromHandledRef.current === token) return;
    copyFromHandledRef.current = token;
    setCopyMode('copy');
    setCopyInitialSource(copyFromQuery);
    setCopyOpen(true);
  }, [copyFromQuery, activity, id]);

  const saveActivity = () => {
    if (!activity || savingActivity) return;
    setSavingActivity(true);
    setEditActivityError('');
    schedulingApi
      .updateActivity(activity.id, { requires_scale: editRequiresScale })
      .then((data) => {
        setActivity(data);
        setEditActivityOpen(false);
        setActionError('');
        setActionNotice(t.scheduling.activityUpdated);
      })
      .catch((saveError) => {
        setEditActivityError(
          toSchedulingApiError(saveError).detail
            || t.scheduling.activityUpdateError,
        );
      })
      .finally(() => setSavingActivity(false));
  };

  const description = activity
    ? formatActivityDate(
        activity.date,
        activity.start_time,
        t.scheduling.weekdayShort,
        { withYear: true },
      )
    : t.scheduling.activityDescription;
  const fromDepartment = activity && Number.isFinite(fromDepartmentId)
    ? activity.departments.find((department) => department.id === fromDepartmentId)
    : undefined;
  const orderedDepartments = activity
    ? [
        ...activity.departments.filter(
          (department) =>
            department.status === 'OPEN_SLOTS'
            || department.status === 'PENDING_CONFIRMATION',
        ),
        ...activity.departments.filter(
          (department) =>
            department.status !== 'OPEN_SLOTS'
            && department.status !== 'PENDING_CONFIRMATION',
        ),
      ]
    : [];
  const editHref = activity
    ? `/escalas/atividade/${activity.id}?edit=1${
      fromQuery ? `&from=${encodeURIComponent(fromQuery)}` : ''
    }`
    : '';
  const detailHref = activity
    ? `/escalas/atividade/${activity.id}${
      fromQuery ? `?from=${encodeURIComponent(fromQuery)}` : ''
    }`
    : '';
  const finishHref = activity && Number.isFinite(fromDepartmentId)
    ? `/escalas/departamento/${fromDepartmentId}`
    : detailHref;
  const requestFinishEditing = () => {
    if (editorDirty) {
      setFinishConfirmOpen(true);
    } else {
      router.push(finishHref);
    }
  };
  const saveAndFinishEditing = () => {
    if (finishing) return;
    setFinishing(true);
    editorRef.current
      ?.save()
      .then((saved) => {
        if (saved) {
          setFinishConfirmOpen(false);
          router.push(finishHref);
        }
      })
      .finally(() => setFinishing(false));
  };
  const discardAndFinishEditing = () => {
    editorRef.current?.discard();
    setFinishConfirmOpen(false);
    router.push(finishHref);
  };

  const sequence = activity
    ? buildWorshipSequence(
      activity.departments,
      activity.service_roles,
      activity.order_items,
    )
    : null;
  const {
    leadershipOutOfOrder: leadershipRoles,
    otherOutOfOrder: otherOutOfOrderRoles,
  } = groupServiceRoles(activity?.service_roles);
  const unifiedMomentDeptIds = new Set<number>();
  const firstMomentKeyByDept = new Map<number, string>();
  sequence?.moments.forEach((moment) => {
    if (moment.kind !== 'TEAM') return;
    unifiedMomentDeptIds.add(moment.department.id);
    if (!firstMomentKeyByDept.has(moment.department.id)) {
      firstMomentKeyByDept.set(moment.department.id, moment.key);
    }
  });

  const missingTotal = activity
    ? Math.max(activity.coverage.required - activity.coverage.filled, 0)
    : 0;
  const pendingTotal = activity?.coverage.pending_confirmation ?? 0;
  const effectiveStatus = activity ? resolveActivityStatus(activity) : null;
  const openPosition = activity?.departments
    .flatMap((department) => department.positions)
    .find((position) => position.required > position.filled);
  const openGroupName = openPosition?.team?.trim() ?? '';
  const hasAnyStatusAction = Boolean(
    activity?.departments.some((department) => (
      department.positions.some((position) => (
        position.people.some((person) => person.can_update_status)
      ))
      || (department.group_assignments ?? []).some((group) => (
        group.can_update_status
      ))
      || (department.department_assignments ?? []).some((assignment) => (
        assignment.can_update_status
      ))
    )),
  );

  const attentionText = activity?.attention?.[0] ?? '';
  const hasOccurred = Boolean(activity?.has_occurred);
  const activeAck = Boolean(activity?.pending_acknowledgment?.active);
  const canAcknowledgePending = Boolean(activity?.can_acknowledge_pending)
    && !hasOccurred;
  const ackResponsible = activity?.pending_acknowledgment
    ?.acknowledged_by_name?.trim()
    || t.scheduling.absenceReceiptUnknownUser;
  const ackTimestamp = formatSchedulingTimestamp(
    activity?.pending_acknowledgment?.acknowledged_at,
    locale,
  );
  const ackCategory = activity?.pending_acknowledgment?.reason_category
    === 'NO_SUBSTITUTE'
    ? t.scheduling.pendingAckReasonNoSubstitute
    : activity?.pending_acknowledgment?.reason_category === 'TEAM_REORGANIZED'
      ? t.scheduling.pendingAckReasonTeamReorganized
      : '';
  const attentionVariant = activity
    ? (activity.status === 'OPEN_SLOTS'
      || activity.status === 'PENDING_CONFIRMATION'
      ? (hasOccurred ? 'neutral' : 'warn')
      : activity.status === 'READY'
        ? 'good'
        : 'neutral')
    : 'neutral';
  const attentionLabel = activity && effectiveStatus
    ? (effectiveStatus === 'OPEN_SLOTS'
      ? (missingTotal > 1
        ? t.scheduling.missingPeople.replace('{count}', String(missingTotal))
        : t.scheduling.missingOnePerson)
      : effectiveStatus === 'PENDING_CONFIRMATION'
        ? (pendingTotal > 1
          ? t.scheduling.missingConfirmations.replace(
            '{count}', String(pendingTotal),
          )
          : t.scheduling.missingOneConfirmation)
        : effectiveStatus === 'READY'
          ? t.scheduling.statusReady
          : effectiveStatus === 'NO_SCALE'
            ? t.scheduling.statusNoScale
            : effectiveStatus === 'CANCELLED'
              ? t.scheduling.statusCancelled
              : effectiveStatus === 'SCALE_NOT_MOUNTED'
                ? t.scheduling.statusScaleNotMounted
                : effectiveStatus === 'SERVICE_ROLE_OPEN'
                  ? t.scheduling.statusServiceRoleOpen
                  : attentionText)
    : '';
  const attentionItems = activity
    ? activity.attention.map((item) => ({
      label: item,
      targetId: activity.departments.find((department) => (
        item.startsWith(`${department.name}:`)
      ))?.id != null
        ? `department-${activity.departments.find(
          (department) => item.startsWith(`${department.name}:`),
        )?.id}`
        : item.startsWith('Função de culto')
          ? 'activity-worship-order'
          : undefined,
    }))
    : [];

  const renderPersonActions = (
    personParticipation: number,
    personName: string,
    personStatus: string,
    positionId: number,
    absenceNoticeId?: number | null,
    hasReason?: boolean,
  ) => {
    if (!activity || !personStatus) return null;
    const content: React.ReactNode[] = [];
    if (hasReason && absenceNoticeId) {
      content.push(
        <Button
          key="reason"
          size="xs"
          variant="subtle"
          className="sched-action-ghost sched-action-ghost--neutral"
          aria-label={`${t.scheduling.reasonAction}: ${personName}`}
          onClick={() => setReasonTarget({
            id: absenceNoticeId,
            name: personName,
          })}
          style={{ minHeight: 48 }}
        >
          {t.scheduling.reasonAction}
        </Button>,
      );
    }
    if (activity.has_occurred) {
      if (content.length === 0) return null;
      return (
        <div
          role="group"
          aria-label={t.scheduling.personActionsLabel.replace(
            '{name}', personName,
          )}
          className="sched-row-actions"
        >
          {content}
        </div>
      );
    }
    const published = activity.scale?.status === 'PUBLISHED';
    const canReplace = activity.can_manage_scale
      && participationNeedsReplacement(personStatus);
    const busy = busyParticipation === personParticipation;
    if (published && personStatus === 'PENDING') {
      content.push(
        <Button
          key="confirm"
          size="xs"
          variant="subtle"
          className="sched-action-ghost sched-action-ghost--good"
          leftSection={<IconCheck size={14} aria-hidden="true" />}
          loading={busy}
          aria-label={t.scheduling.confirmPresenceAria.replace(
            '{name}', personName,
          )}
          onClick={() => confirmPresence(personParticipation, personName)}
          style={{ minHeight: 48 }}
        >
          {t.scheduling.confirmPresenceAction}
        </Button>,
      );
    }
    if (published && personStatus === 'CONFIRMED') {
      content.push(
        <Button
          key="undo"
          size="xs"
          variant="subtle"
          className="sched-action-ghost sched-action-ghost--neutral"
          leftSection={<IconRefresh size={14} aria-hidden="true" />}
          loading={busy}
          aria-label={t.scheduling.undoConfirmationAria.replace(
            '{name}', personName,
          )}
          onClick={() => undoParticipation(personParticipation)}
          style={{ minHeight: 48 }}
        >
          {t.scheduling.undoAction}
        </Button>,
      );
    }
    if (
      published
      && (personStatus === 'PENDING' || personStatus === 'CONFIRMED')
    ) {
      content.push(
        <Button
          key="absence"
          size="xs"
          variant="subtle"
          className="sched-action-ghost sched-action-ghost--bad"
          leftSection={<IconUserX size={14} aria-hidden="true" />}
          aria-label={t.scheduling.registerAbsenceAria.replace(
            '{name}', personName,
          )}
          onClick={() => openAbsence(
            'participation', personParticipation, personName,
          )}
          style={{ minHeight: 48 }}
        >
          {t.scheduling.registerAbsenceAction}
        </Button>,
      );
    }
    if (canReplace) {
      content.push(
        <Link
          key="replace"
          href={`${editHref}&slot=${positionId}&replace=${personParticipation}`}
          className="sched-btn sched-btn--secondary sched-btn--sm"
          aria-label={`${t.scheduling.scheduleSubstituteAction}: ${personName}`}
          style={{ minHeight: 48, textDecoration: 'none' }}
        >
          <IconPlus size={14} aria-hidden="true" />
          {t.scheduling.scheduleSubstituteAction}
        </Link>,
      );
    }
    if (content.length === 0) return null;
    return (
      <div
        role="group"
        aria-label={t.scheduling.personActionsLabel.replace(
          '{name}', personName,
        )}
        className="sched-row-actions"
      >
        {content}
      </div>
    );
  };

  const renderUnitActions = (
    kind: 'group' | 'department',
    assignmentId: number,
    displayName: string,
    status: string,
    canUpdate: boolean | undefined,
    busy: boolean,
    absenceNoticeId?: number | null,
    hasReason?: boolean,
  ) => {
    const content: React.ReactNode[] = [];
    if (hasReason && absenceNoticeId) {
      content.push(
        <Button
          key="reason"
          size="xs"
          variant="subtle"
          className="sched-action-ghost sched-action-ghost--neutral"
          aria-label={`${t.scheduling.reasonAction}: ${displayName}`}
          onClick={() => setReasonTarget({
            id: absenceNoticeId,
            name: displayName,
          })}
          style={{ minHeight: 48 }}
        >
          {t.scheduling.reasonAction}
        </Button>,
      );
    }
    if (
      activity
      && canUpdate
      && !activity.has_occurred
      && activity.scale?.status === 'PUBLISHED'
      && ['PENDING', 'CONFIRMED'].includes(status)
    ) {
      const handleConfirm = kind === 'group'
        ? () => confirmGroupPresence(assignmentId, displayName)
        : () => confirmDepartmentPresence(assignmentId, displayName);
      const handleUndo = kind === 'group'
        ? () => undoGroupAssignment(assignmentId)
        : () => undoDepartmentAssignment(assignmentId);
      if (status === 'PENDING') {
        content.push(
          <Button
            key="confirm"
            size="xs"
            variant="subtle"
            className="sched-action-ghost sched-action-ghost--good"
            leftSection={<IconCheck size={14} aria-hidden="true" />}
            loading={busy}
            aria-label={t.scheduling.confirmPresenceAria.replace(
              '{name}', displayName,
            )}
            onClick={handleConfirm}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.confirmPresenceAction}
          </Button>,
        );
      } else {
        content.push(
          <Button
            key="undo"
            size="xs"
            variant="subtle"
            className="sched-action-ghost sched-action-ghost--neutral"
            leftSection={<IconRefresh size={14} aria-hidden="true" />}
            loading={busy}
            aria-label={t.scheduling.undoConfirmationAria.replace(
              '{name}', displayName,
            )}
            onClick={handleUndo}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.undoAction}
          </Button>,
        );
      }
      content.push(
        <Button
          key="absence"
          size="xs"
          variant="subtle"
          className="sched-action-ghost sched-action-ghost--bad"
          leftSection={<IconUserX size={14} aria-hidden="true" />}
          aria-label={t.scheduling.registerAbsenceAria.replace(
            '{name}', displayName,
          )}
          onClick={() => openAbsence(kind, assignmentId, displayName)}
          style={{ minHeight: 48 }}
        >
          {t.scheduling.registerAbsenceAction}
        </Button>,
      );
    }
    if (content.length === 0) return null;
    return (
      <div
        role="group"
        aria-label={t.scheduling.personActionsLabel.replace(
          '{name}', displayName,
        )}
        className="sched-row-actions"
      >
        {content}
      </div>
    );
  };

  const renderDetailPosition = (
    position: SchedulingActivityDepartmentDetail['positions'][number],
  ) => {
    if (!activity) return null;
    const inactiveCount = position.people.filter(
      (person) => participationNeedsReplacement(person.status),
    ).length;
    const missing = Math.max(
      position.required
      - position.filled
      - (
        activity.can_manage_scale
          ? inactiveCount
          : 0
      ),
      0,
    );
    return (
      <div key={position.id} className="sched-slot">
        <div className="sched-slot-head">
          <span className="sched-slot-role">
            {position.function}
          </span>
        </div>
        {position.people.map((person) => {
          const canAct = Boolean(
            person.can_update_status
            && activity.scale?.status === 'PUBLISHED',
          );
          const canReplace = Boolean(
            activity.can_manage_scale
            && participationNeedsReplacement(person.status),
          );
          return (
            <div
              key={person.participation}
              className="sched-person-row"
            >
              <Avatar
                src={person.photo_url ?? undefined}
                name={person.name}
                alt=""
                size={36}
                radius="xl"
                aria-hidden="true"
                data-testid={`avatar-${person.participation}`}
              />
              <span className="sched-person-info">
                <span className="sched-person-name">
                  {person.name}
                </span>
                {person.replaces_name ? (
                  <span className="sched-person-note">
                    {t.scheduling.substitutingPerson.replace(
                      '{name}', person.replaces_name,
                    )}
                  </span>
                ) : null}
              </span>
              <StatusBadge
                status={person.status as StatusKey}
                size="sm"
              />
              {canAct || canReplace
                || (person.has_reason && person.absence_notice_id)
                ? renderPersonActions(
                  person.participation,
                  person.name,
                  person.status,
                  position.id,
                  person.absence_notice_id,
                  person.has_reason,
                )
                : null}
            </div>
          );
        })}
        {Array.from({ length: missing }).map((_, index) => (
          <div
            key={`open-${position.id}-${index}`}
            className="sched-ph-row"
          >
            <span
              className="sched-ph-avatar"
              aria-hidden="true"
            />
            <span className="sched-ph-text">
              {t.scheduling.positionOpenSlot}
            </span>
            {activity.can_manage_scale && !activity.has_occurred ? (
              <Link
                href={`${editHref}&slot=${position.id}`}
                className="sched-btn sched-btn--secondary sched-btn--sm sched-ph-action"
                style={{
                  minHeight: 48,
                  textDecoration: 'none',
                }}
              >
                <IconPlus size={14} aria-hidden="true" />
                {t.scheduling.schedulePersonAction}
              </Link>
            ) : null}
          </div>
        ))}
      </div>
    );
  };

  const renderGroupAssignmentRow = (
    group: NonNullable<
      SchedulingActivityDepartmentDetail['group_assignments']
    >[number],
    departmentName?: string,
    departmentColor?: string,
  ) => {
    const displayName = departmentName
      ? `${departmentName} · ${group.team_name}`
      : `${t.scheduling.groupWhole} · ${group.team_name}`;
    return (
      <UnitRow
        key={`group-${group.id}`}
        kind="group"
        name={group.team_name}
        departmentName={departmentName}
        departmentColor={departmentColor}
        status={unitStatusKey(group.status, group.state)}
        order={group.presentation_order}
        actions={renderUnitActions(
          'group',
          group.id,
          displayName,
          group.status,
          group.can_update_status,
          busyGroupAssignment === group.id,
          group.absence_notice_id,
          group.has_reason,
        )}
      />
    );
  };

  const renderDepartmentAssignmentInline = (
    assignment: NonNullable<
      SchedulingActivityDepartmentDetail['department_assignments']
    >[number],
  ) => {
    const displayName = assignment.department_name;
    return (
      <span
        key={`department-unit-${assignment.id}`}
        className="sched-dept-unit"
        data-testid={`department-unit-${assignment.id}`}
      >
        <StatusBadge
          status={unitStatusKey(assignment.status, assignment.state)}
        />
        {renderUnitActions(
          'department',
          assignment.id,
          displayName,
          assignment.status,
          assignment.can_update_status,
          busyDepartmentAssignment === assignment.id,
          assignment.absence_notice_id,
          assignment.has_reason,
        )}
      </span>
    );
  };

  const renderDepartment = (
    department: SchedulingActivityDepartmentDetail,
    content?: {
      positions: SchedulingActivityDepartmentDetail['positions'];
      groupAssignments?: NonNullable<
        SchedulingActivityDepartmentDetail['group_assignments']
      >;
      departmentAssignments?: NonNullable<
        SchedulingActivityDepartmentDetail['department_assignments']
      >;
    },
    withAnchor = true,
  ) => {
    if (!activity) return null;
    const positions = content?.positions ?? department.positions;
    const groupAssignments = withoutGroupUnitsForPositions(
      positions,
      content?.groupAssignments ?? department.group_assignments ?? [],
    );
    const departmentAssignments = content?.departmentAssignments
      ?? department.department_assignments ?? [];
    const groupMap = new Map<string, {
      teamName: string;
      order: number | null;
      positions: typeof positions;
    }>();
    positions.forEach((position) => {
      const teamName = position.team?.trim() ?? '';
      const key = teamName || '__sem_grupo__';
      if (!groupMap.has(key)) {
        groupMap.set(key, {
          teamName,
          order: typeof position.presentation_order === 'number'
            ? position.presentation_order
            : null,
          positions: [],
        });
      }
      const group = groupMap.get(key)!;
      if (
        group.order === null
        && typeof position.presentation_order === 'number'
      ) group.order = position.presentation_order;
      group.positions.push(position);
    });
    const groups = Array.from(groupMap.values());
    const showOrder = positions.some((position) => (
      typeof position.presentation_order === 'number'
    ));

    return (
      <section
        key={department.id}
        id={withAnchor ? `department-${department.id}` : undefined}
        className="sched-card"
      >
        <div className="sched-card-head">
          <h3 className="sched-card-title">
            <span
              className="sched-dot"
              aria-hidden="true"
              style={{
                backgroundColor: department.color || 'var(--primary)',
              }}
            />
            {department.name}
          </h3>
          {showOrder ? (
            <span className="sched-order-caption-right">
              {t.scheduling.presentationOrder}
            </span>
          ) : null}
          {departmentAssignments.map(renderDepartmentAssignmentInline)}
        </div>
        <div className="sched-card-body">
          {positions.length === 0
            && groupAssignments.length === 0
            && departmentAssignments.length === 0 ? (
            <p className="sched-meta">{t.scheduling.noPositions}</p>
          ) : null}
          {groups.length > 0 ? (
            <div className="sched-slot-list">
              {groups.map((group) => (
                <div
                  key={group.teamName || '__sem_grupo__'}
                  className="sched-slot-group"
                >
                  {group.teamName ? (
                    <div className="sched-grp-row">
                      {group.order !== null ? (
                        <OrderBadge
                          order={group.order}
                          name={group.teamName}
                          size="sm"
                        />
                      ) : null}
                      <span className="sched-grp-name">{group.teamName}</span>
                    </div>
                  ) : null}
                  {group.positions.map(renderDetailPosition)}
                </div>
              ))}
            </div>
          ) : null}

          {groupAssignments.map((group) => (
            renderGroupAssignmentRow(
              group, department.name, department.color,
            )
          ))}

        </div>
      </section>
    );
  };

  return (
    <AuthGuard>
      <Layout>
        <Container size="lg" py="md" className="scheduling-surface">
          <div className="sched-page-head">
            <div>
              <Group
                component="nav"
                aria-label={t.scheduling.breadcrumbLabel}
                gap={6}
                  wrap="wrap"
                  align="center"
                >
                  <Anchor
                    component={Link}
                    href="/escalas"
                    size="sm"
                    style={{
                      minHeight: 48,
                      display: 'inline-flex',
                      alignItems: 'center',
                    }}
                  >
                    {t.scheduling.breadcrumbSchedules}
                  </Anchor>
                  <Text size="sm" c="dimmed" aria-hidden="true">/</Text>
                  {fromDepartment ? (
                    <>
                      <Anchor
                        component={Link}
                        href="/escalas/departamentos"
                        size="sm"
                        style={{
                          minHeight: 48,
                          display: 'inline-flex',
                          alignItems: 'center',
                        }}
                      >
                        {t.scheduling.departmentsTitle}
                      </Anchor>
                      <Text size="sm" c="dimmed" aria-hidden="true">/</Text>
                      <Anchor
                        component={Link}
                        href={`/escalas/departamento/${fromDepartment.id}`}
                        size="sm"
                        style={{
                          minHeight: 48,
                          display: 'inline-flex',
                          alignItems: 'center',
                        }}
                      >
                        {fromDepartment.name}
                      </Anchor>
                    </>
                  ) : (
                    <Anchor
                      component={Link}
                      href="/escalas"
                      size="sm"
                      style={{
                        minHeight: 48,
                        display: 'inline-flex',
                        alignItems: 'center',
                      }}
                    >
                      {t.scheduling.churchAgenda}
                    </Anchor>
                  )}
                  <Text size="sm" c="dimmed" aria-hidden="true">/</Text>
                  <Text size="sm" fw={600} aria-current="page">
                    {activity?.title ?? t.scheduling.activityTitle}
                  </Text>
                </Group>
              <h1 className="sched-page-title">
                {activity?.title ?? t.scheduling.activityTitle}
              </h1>
              <p className="sched-page-sub sched-meta">
                {description}
                {activity?.category ? (
                  <>
                    <span className="sched-meta-sep" aria-hidden="true">·</span>
                    <span>{activity.category}</span>
                  </>
                ) : null}
                {activity?.location ? (
                  <>
                    <span className="sched-meta-sep" aria-hidden="true">·</span>
                    <span>{activity.location}</span>
                  </>
                ) : null}
              </p>
            </div>
            {!editing && activity ? (
              <div className="sched-head-actions">
                <ActivityStatusBadge
                  status={effectiveStatus ?? activity.status}
                  size="lg"
                  missingCount={missingTotal || undefined}
                  pendingCount={pendingTotal || undefined}
                />
                {activity.requires_scale
                  && activity.can_manage_scale
                  && !activity.has_occurred ? (
                  <Link
                    href={editHref}
                    className="sched-btn sched-btn--primary"
                    style={{ minHeight: 48, textDecoration: 'none' }}
                  >
                    <IconEdit size={16} aria-hidden="true" />
                    {effectiveStatus === 'SCALE_NOT_MOUNTED'
                      ? t.scheduling.manageScaleAction
                      : t.scheduling.editScaleAction}
                  </Link>
                ) : null}
                {activity.requires_scale
                  && !activity.can_manage_scale
                  && activity.can_manage_service_roles
                  && !activity.has_occurred ? (
                  <Link
                    href={editHref}
                    className="sched-btn sched-btn--primary"
                    style={{ minHeight: 48, textDecoration: 'none' }}
                  >
                    <IconEdit size={16} aria-hidden="true" />
                    {t.scheduling.editServiceRolesAction}
                  </Link>
                ) : null}
                {activity.requires_scale
                  && activity.can_manage_scale
                  && !activity.has_occurred
                  && effectiveStatus !== 'READY' ? (
                  <button
                    type="button"
                    className="sched-btn sched-btn--secondary"
                    onClick={() => openCopySheet('repeat')}
                    style={{ minHeight: 48 }}
                  >
                    <IconCopy size={15} aria-hidden="true" />
                    {t.scheduling.repeatLastScaleAction}
                  </button>
                ) : null}
                {(activity.can_manage
                  || (activity.requires_scale
                    && activity.can_manage_scale
                    && !activity.has_occurred))
                  && !activity.has_occurred ? (
                  <Menu
                    position="bottom-end"
                    width={260}
                    withinPortal
                    transitionProps={{ duration: 0 }}
                  >
                    <Menu.Target>
                      <button
                        type="button"
                        className="sched-btn sched-btn--secondary"
                        aria-label={t.scheduling.moreActionsLabel}
                        style={{ minHeight: 48 }}
                      >
                        <IconDotsVertical size={16} aria-hidden="true" />
                        {t.scheduling.moreActionsLabel}
                      </button>
                    </Menu.Target>
                    <Menu.Dropdown>
                      {activity.requires_scale
                        && activity.can_manage_scale
                        && activity.scale ? (
                        <Menu.Item
                          onClick={() => setUseScaleOpen(true)}
                          style={{ minHeight: 48 }}
                        >
                          {t.scheduling.useThisScaleAction}
                        </Menu.Item>
                      ) : null}
                      {activity.requires_scale && activity.can_manage_scale ? (
                        <Menu.Item
                          onClick={() => openCopySheet('copy')}
                          style={{ minHeight: 48 }}
                        >
                          {t.scheduling.copyFromAnotherActivityAction}
                        </Menu.Item>
                      ) : null}
                      {activity.can_manage ? (
                        <Menu.Item
                          onClick={openEditActivity}
                          style={{ minHeight: 48 }}
                        >
                          {t.scheduling.editActivityAction}
                        </Menu.Item>
                      ) : null}
                    </Menu.Dropdown>
                  </Menu>
                ) : null}
              </div>
            ) : editing && activity ? (
              <div className="sched-head-actions">
                <ActivityStatusBadge
                  status={effectiveStatus ?? activity.status}
                  size="lg"
                  missingCount={missingTotal || undefined}
                  pendingCount={pendingTotal || undefined}
                />
                <button
                  type="button"
                  className="sched-btn sched-btn--secondary"
                  onClick={requestFinishEditing}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.finishEditingAction}
                </button>
              </div>
            ) : null}
          </div>

          <SchedulingModuleNav />

          <Stack gap="md" mt="md">
            {copyNotice ? (
              <div
                className="sched-context-bar"
                role="status"
                data-testid="copy-context-band"
              >
                <p>{copyNotice}</p>
                {activity?.requires_scale
                  && activity.can_manage_scale
                  && !activity.has_occurred ? (
                  <Link
                    href={editHref}
                    className="sched-btn sched-btn--secondary sched-btn--sm"
                    style={{ minHeight: 48, textDecoration: 'none' }}
                  >
                    {t.scheduling.copyReviewScaleAction}
                  </Link>
                ) : null}
              </div>
            ) : null}
            {loading && !activity ? (
              <div
                className="sched-skeleton-stack"
                role="status"
                aria-label={t.scheduling.activityLoading}
              >
                {[0, 1, 2].map((index) => (
                  <div key={index} className="sched-card">
                    <div className="sched-card-body">
                      <div className="sched-skeleton sched-skeleton--title" />
                      <div className="sched-skeleton sched-skeleton--line" />
                      <div className="sched-skeleton sched-skeleton--line sched-skeleton--short" />
                    </div>
                  </div>
                ))}
                <span className="sched-sr-only">
                  {t.scheduling.activityLoading}
                </span>
              </div>
            ) : null}

            {!loading && error ? (
              <Alert color="red" title={t.scheduling.activityLoadError}>
                <Button
                  variant="light"
                  leftSection={<IconRefresh size={16} aria-hidden="true" />}
                  onClick={() => setReloadKey((value) => value + 1)}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.retry}
                </Button>
              </Alert>
            ) : null}

            {!error && activity ? (
              editing ? (
                activity.has_occurred ? (
                  <Alert
                    color="yellow"
                    title={t.scheduling.activityOccurredNote}
                  >
                    <Anchor
                      component={Link}
                      href={`/escalas/atividade/${activity.id}${
                        fromQuery
                          ? `?from=${encodeURIComponent(fromQuery)}`
                          : ''
                      }`}
                      size="sm"
                      style={{
                        minHeight: 48,
                        display: 'inline-flex',
                        alignItems: 'center',
                      }}
                    >
                      {t.scheduling.backToActivity}
                    </Anchor>
                  </Alert>
                ) : !activity.can_manage_scale
                  && !activity.can_manage_service_roles ? (
                  <Alert
                    color="yellow"
                    title={t.scheduling.editorDeniedTitle}
                  >
                    <Text size="sm">
                      {t.scheduling.editorDeniedDescription}
                    </Text>
                    <Anchor
                      component={Link}
                      href={detailHref}
                      size="sm"
                      style={{
                        minHeight: 48,
                        display: 'inline-flex',
                        alignItems: 'center',
                      }}
                    >
                      {t.scheduling.backToActivity}
                    </Anchor>
                  </Alert>
                ) : (
                  <ScaleEditor
                    ref={editorRef}
                    activity={activity}
                    focusPositionId={focusSlotId}
                    replaceParticipationId={replaceParticipationId}
                    returnToHref={editHref}
                    onDirtyChange={setEditorDirty}
                    onSaved={() => setReloadKey((value) => value + 1)}
                    onGoToActivity={() => router.push(detailHref)}
                    onPublished={() => router.push(detailHref)}
                  />
                )
              ) : (
                <>
                  {activity.requires_scale ? (
                    activeAck && !hasOccurred ? (
                      <div data-testid="pending-acknowledgment">
                        <SummaryStrip
                          variant="info"
                          ariaLabel={t.scheduling.pendingAckStateLabel}
                          message={(
                            <>
                              <strong>
                                {t.scheduling.pendingAckStateLabel}
                              </strong>
                              {` · ${attentionLabel}. `}
                              {`${t.scheduling.recordedByLabel}: `
                                + `${ackResponsible} · ${ackTimestamp}`}
                              {ackCategory ? ` · ${ackCategory}` : ''}
                              {'.'}
                              {hasOccurred
                                ? ` ${t.scheduling.activityOccurredNote}`
                                : ''}
                            </>
                          )}
                          items={attentionItems}
                          itemsLabel={t.scheduling.attentionListLabel}
                          action={canAcknowledgePending ? (
                            <button
                              type="button"
                              className="sched-btn sched-btn--ghost sched-btn--sm"
                              onClick={undoAcknowledgment}
                              disabled={ackUndoing}
                              style={{ minHeight: 48 }}
                            >
                              {t.scheduling.pendingAckUndoAction}
                            </button>
                          ) : null}
                        />
                      </div>
                    ) : (
                      <SummaryStrip
                        variant={attentionVariant}
                        compact={
                          activity.status === 'READY'
                          || activity.status === 'NO_SCALE'
                        }
                        message={(
                          <>
                            <strong>{attentionLabel}</strong>
                            {effectiveStatus === 'SCALE_NOT_MOUNTED'
                              && !activity.can_manage_scale
                              ? ` ${t.scheduling
                                .scaleNotMountedLeadershipNote}`
                              : null}
                            {hasOccurred
                              ? ` ${t.scheduling.activityOccurredNote}`
                              : openGroupName
                                && activity.status === 'OPEN_SLOTS'
                                ? ` ${t.scheduling
                                  .openSlotLeadershipNote.replace(
                                    '{group}', openGroupName,
                                  )}`
                                : activity.attention.length === 0
                                  && activity.status === 'READY'
                                  ? ` ${t.scheduling.attentionNothingDetail}`
                                  : ''}
                          </>
                        )}
                        items={hasOccurred ? [] : attentionItems}
                        itemsLabel={t.scheduling.attentionListLabel}
                        action={canAcknowledgePending ? (
                          <button
                            type="button"
                            className="sched-btn sched-btn--secondary sched-btn--sm"
                            onClick={openAckModal}
                            style={{ minHeight: 48 }}
                          >
                            {t.scheduling.pendingAckAction}
                          </button>
                        ) : null}
                      />
                    )
                  ) : null}

                  {sequence ? (
                    <>
                      <section
                        id="activity-worship-order"
                        className="sched-card"
                        data-testid="worship-order"
                        aria-label={t.scheduling.worshipOrder}
                      >
                        <div
                          className="sched-card-head"
                          style={{ alignItems: 'center', paddingBottom: 6 }}
                        >
                          <h3 className="sched-card-title">
                            {t.scheduling.worshipOrder}
                          </h3>
                          {activity.requires_scale
                            && activity.can_manage_scale
                            && !activity.has_occurred ? (
                            <Link
                              href={editHref}
                              className="sched-btn sched-btn--ghost sched-btn--sm"
                              style={{
                                minHeight: 48,
                                marginLeft: 'auto',
                                textDecoration: 'none',
                              }}
                            >
                              <IconEdit size={14} aria-hidden="true" />
                              {effectiveStatus === 'SCALE_NOT_MOUNTED'
                                ? t.scheduling.manageScaleAction
                                : t.scheduling.editScaleAction}
                            </Link>
                          ) : null}
                        </div>
                        <div className="sched-card-body">
                          {leadershipRoles.length > 0 ? (
                            <div
                              className="sched-outside-order"
                              data-testid="worship-leadership"
                            >
                              <p
                                className="sched-role-title"
                                style={{ margin: 0 }}
                              >
                                {t.scheduling.outsideOrderSubtitle}
                              </p>
                              <ServiceRoleList
                                roles={leadershipRoles}
                                withBorder={false}
                              />
                            </div>
                          ) : null}
                          {sequence.moments.length > 0 ? (
                            <div
                              className="sched-moment-list"
                              data-testid="worship-moment-list"
                            >
                              {sequence.moments.map((moment) => {
                                if (moment.kind === 'SERVICE_ROLE') {
                                  const role = moment.role.presentation_order
                                    === moment.order
                                    ? moment.role
                                    : {
                                      ...moment.role,
                                      presentation_order: moment.order,
                                    };
                                  return (
                                    <div
                                      key={moment.key}
                                      className="sched-moment"
                                      data-testid="worship-moment"
                                      data-kind="SERVICE_ROLE"
                                    >
                                      <ServiceRoleList
                                        roles={[role]}
                                        withBorder={false}
                                      />
                                    </div>
                                  );
                                }
                                const isAnchor = firstMomentKeyByDept.get(
                                  moment.department.id,
                                ) === moment.key;
                                const deptColor = moment.department.color
                                  || 'var(--primary)';
                                return (
                                  <div
                                    key={moment.key}
                                    id={isAnchor
                                      ? `department-${moment.department.id}`
                                      : undefined}
                                    className="sched-moment"
                                    data-testid="worship-moment"
                                    data-kind="TEAM"
                                  >
                                    {moment.positions.length > 0 ? (
                                      <div className="sched-slot-group">
                                        <div className="sched-grp-row">
                                          {moment.order != null ? (
                                            <OrderBadge
                                              order={moment.order}
                                              name={moment.name}
                                              size="sm"
                                            />
                                          ) : null}
                                          <span className="sched-grp-name">
                                            {moment.name}
                                          </span>
                                          <span className="sched-grp-meta">
                                            <span aria-hidden="true">·</span>
                                            <span
                                              className="sched-tag sched-dept-tag"
                                              style={{
                                                '--dept-color': deptColor,
                                              } as React.CSSProperties}
                                            >
                                              <span
                                                className="sched-dot"
                                                aria-hidden="true"
                                                style={{
                                                  backgroundColor: deptColor,
                                                }}
                                              />
                                              {moment.department.name}
                                            </span>
                                          </span>
                                        </div>
                                        {moment.positions.map(
                                          renderDetailPosition,
                                        )}
                                      </div>
                                    ) : null}
                                    {moment.groupAssignments.map((group) => (
                                      renderGroupAssignmentRow(
                                        group,
                                        moment.department.name,
                                        deptColor,
                                      )
                                    ))}
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div
                              className="sched-empty-state"
                              data-testid="worship-order-empty"
                            >
                              <span
                                className="sched-empty-icon"
                                aria-hidden="true"
                              >
                                <IconCalendarEvent size={20} />
                              </span>
                              <p className="sched-empty-title">
                                {activity.requires_scale
                                  ? t.scheduling.worshipMomentsEmptyTitle
                                  : t.scheduling.worshipMomentsNoScaleTitle}
                              </p>
                              <p className="sched-empty-text">
                                {!activity.requires_scale
                                  ? t.scheduling.worshipMomentsNoScaleText
                                  : activity.scale
                                    ? t.scheduling
                                      .worshipMomentsMountedEmptyText
                                    : t.scheduling.worshipMomentsEmptyText}
                              </p>
                              <div className="sched-empty-actions">
                                {!activity.requires_scale
                                  && activity.can_manage
                                  && !activity.has_occurred ? (
                                  <button
                                    type="button"
                                    className="sched-btn sched-btn--secondary"
                                    onClick={openEditActivity}
                                    style={{ minHeight: 48 }}
                                  >
                                    <IconEdit
                                      size={15}
                                      aria-hidden="true"
                                    />
                                    {t.scheduling.editActivityAction}
                                  </button>
                                ) : null}
                                {activity.requires_scale
                                  && !activity.scale
                                  && activity.can_manage_scale
                                  && !activity.has_occurred ? (
                                  <Link
                                    href={editHref}
                                    className="sched-btn sched-btn--primary"
                                    style={{
                                      minHeight: 48,
                                      textDecoration: 'none',
                                    }}
                                  >
                                    <IconEdit
                                      size={15}
                                      aria-hidden="true"
                                    />
                                    {t.scheduling.manageScaleAction}
                                  </Link>
                                ) : null}
                              </div>
                            </div>
                          )}
                        </div>
                      </section>

                      <section
                        className="sched-card"
                        data-testid="worship-other-outside"
                      >
                        <div className="sched-card-head">
                          <h3 className="sched-card-title">
                            {t.scheduling.departmentsLabel}
                          </h3>
                        </div>
                        <div className="sched-card-body">
                          {otherOutOfOrderRoles.length > 0 ? (
                            <div
                              className="sched-other-roles"
                              data-testid="worship-other-outside-roles"
                            >
                              <p
                                className="sched-role-title"
                                style={{ margin: 0 }}
                              >
                                {t.scheduling.otherServiceRolesSubtitle}
                              </p>
                              <ServiceRoleList
                                roles={otherOutOfOrderRoles}
                                withBorder={false}
                              />
                            </div>
                          ) : null}
                          {sequence.fallbackDepartments.length > 0 ? (
                            <>
                              {sequence.fallbackDepartments.map((entry) => (
                                <div
                                  key={entry.department.id}
                                  id={!unifiedMomentDeptIds.has(
                                    entry.department.id,
                                  )
                                    ? `department-${entry.department.id}`
                                    : undefined}
                                  className="sched-fallback-dept"
                                >
                                  <div className="sched-dept-head">
                                    <span
                                      className="sched-dot"
                                      aria-hidden="true"
                                      style={{
                                        backgroundColor:
                                          entry.department.color
                                          || 'var(--primary)',
                                      }}
                                    />
                                    <span className="sched-dept-name">
                                      {entry.department.name}
                                    </span>
                                    {entry.departmentAssignments.map(
                                      renderDepartmentAssignmentInline,
                                    )}
                                  </div>
                                  {entry.positions.map(
                                    renderDetailPosition,
                                  )}
                                  {withoutGroupUnitsForPositions(
                                    entry.positions,
                                    entry.groupAssignments,
                                  ).map((group) => (
                                    renderGroupAssignmentRow(
                                      group,
                                      entry.department.name,
                                      entry.department.color,
                                    )
                                  ))}
                                  {entry.positions.length === 0
                                    && entry.groupAssignments.length === 0
                                    && entry.departmentAssignments.length
                                      === 0 ? (
                                    <div
                                      data-testid={`department-empty-${entry.department.id}`}
                                    >
                                      <p className="sched-meta">
                                        {t.scheduling.noFunctionsDefinedYet}
                                      </p>
                                      {activity.requires_scale
                                        && activity.can_manage_scale
                                        && !activity.has_occurred ? (
                                        <Link
                                          href={editHref}
                                          className="sched-btn sched-btn--ghost sched-btn--sm"
                                          style={{
                                            minHeight: 48,
                                            textDecoration: 'none',
                                          }}
                                        >
                                          <IconEdit
                                            size={14}
                                            aria-hidden="true"
                                          />
                                          {t.scheduling.editScaleAction}
                                        </Link>
                                      ) : null}
                                    </div>
                                  ) : null}
                                </div>
                              ))}
                            </>
                          ) : otherOutOfOrderRoles.length > 0 ? null : (
                            <div
                              className="sched-empty-state"
                              data-testid="activity-departments-empty"
                            >
                              <span
                                className="sched-empty-icon"
                                aria-hidden="true"
                              >
                                <IconUsers size={20} />
                              </span>
                              <p className="sched-empty-title">
                                {activity.requires_scale
                                  ? t.scheduling
                                    .activityDepartmentsEmptyTitle
                                  : t.scheduling
                                    .activityDepartmentsNoScaleTitle}
                              </p>
                              <p className="sched-empty-text">
                                {!activity.requires_scale
                                  ? t.scheduling
                                    .activityDepartmentsNoScaleText
                                  : activity.scale
                                    ? t.scheduling
                                      .activityDepartmentsMountedEmptyText
                                    : t.scheduling
                                      .activityDepartmentsEmptyText}
                              </p>
                              <div className="sched-empty-actions">
                                {!activity.requires_scale
                                  && activity.can_manage
                                  && !activity.has_occurred ? (
                                  <button
                                    type="button"
                                    className="sched-btn sched-btn--secondary"
                                    onClick={openEditActivity}
                                    style={{ minHeight: 48 }}
                                  >
                                    <IconEdit
                                      size={15}
                                      aria-hidden="true"
                                    />
                                    {t.scheduling.editActivityAction}
                                  </button>
                                ) : null}
                                {activity.requires_scale
                                  && !activity.scale
                                  && activity.can_manage_scale
                                  && !activity.has_occurred ? (
                                  <Link
                                    href={editHref}
                                    className="sched-btn sched-btn--primary"
                                    style={{
                                      minHeight: 48,
                                      textDecoration: 'none',
                                    }}
                                  >
                                    <IconEdit
                                      size={15}
                                      aria-hidden="true"
                                    />
                                    {t.scheduling.manageScaleAction}
                                  </Link>
                                ) : null}
                              </div>
                            </div>
                          )}
                        </div>
                      </section>
                    </>
                  ) : null}

                  {activity.scale ? (
                    <p className="sched-meta-foot">
                      {(activity.scale.status === 'PUBLISHED'
                        ? t.scheduling.publishedVersionLabel
                        : t.scheduling.draftVersionLabel
                      ).replace('{version}', String(activity.scale.version))}
                      {activity.scale.updated_at
                        ? ` · ${t.scheduling.exportUpdatedAt} ${
                          formatUpdatedAt(activity.scale.updated_at)
                        }`
                        : ''}
                    </p>
                  ) : null}
                </>
              )
            ) : null}
          </Stack>

          {actionNotice ? (
            <SchedulingActionToast
              message={actionNotice}
              actionLabel={undoTarget
                && actionNotice === t.scheduling.confirmSaved
                ? t.scheduling.undoAction
                : undefined}
              actionAriaLabel={undoTarget
                ? `${t.scheduling.undoAction}: ${undoTarget.name}`
                : undefined}
              onAction={undoTarget
                && actionNotice === t.scheduling.confirmSaved
                ? undoConfirm
                : undefined}
              actionLoading={undoing}
              onClose={() => {
                setActionNotice('');
                setUndoTarget(null);
              }}
            />
          ) : null}
          {actionError ? (
            <SchedulingActionToast
              message={actionError}
              tone="error"
              onClose={() => setActionError('')}
            />
          ) : null}

          <Modal
            opened={finishConfirmOpen}
            onClose={() => setFinishConfirmOpen(false)}
            title={t.scheduling.finishEditingTitle}
            size="md"
            centered
            classNames={{
              content: 'scheduling-surface sched-modal-content',
              header: 'sched-modal-header',
              title: 'sched-modal-title',
              body: 'sched-modal-body',
              close: 'sched-modal-close',
            }}
            closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
          >
            <div className="sched-modal-stack">
              <p className="sched-modal-text">
                {t.scheduling.finishEditingDescription}
              </p>
              <div className="sched-modal-foot">
                <button
                  type="button"
                  className="sched-btn sched-btn--secondary"
                  onClick={() => setFinishConfirmOpen(false)}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.continueEditingAction}
                </button>
                <button
                  type="button"
                  className="sched-btn sched-btn--secondary"
                  onClick={discardAndFinishEditing}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.discardAction}
                </button>
                <button
                  type="button"
                  className="sched-btn sched-btn--primary"
                  onClick={saveAndFinishEditing}
                  disabled={finishing}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.saveAndFinishAction}
                </button>
              </div>
            </div>
          </Modal>

          <Modal
            opened={editActivityOpen}
            onClose={() => setEditActivityOpen(false)}
            title={(
              <>
                <span className="sched-modal-title-text">
                  {t.scheduling.editActivityTitle}
                </span>
                <span className="sched-modal-sub">
                  {t.scheduling.editActivityDescription}
                </span>
              </>
            )}
            size="md"
            centered
            classNames={{
              content: 'scheduling-surface sched-modal-content',
              header: 'sched-modal-header',
              title: 'sched-modal-title',
              body: 'sched-modal-body',
              close: 'sched-modal-close',
            }}
            closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
          >
            <div className="sched-modal-stack">
              {activity ? (
                <p className="sched-modal-text">
                  <strong>{activity.title}</strong>
                </p>
              ) : null}
              <Switch
                label={t.scheduling.requiresScaleLabel}
                description={t.scheduling.requiresScaleToggleDescription}
                checked={editRequiresScale}
                onChange={(event) => setEditRequiresScale(
                  event.currentTarget.checked,
                )}
                size="md"
                classNames={EDIT_SWITCH_CLASS_NAMES}
                data-testid="edit-requires-scale"
              />
              {activity?.requires_scale && !editRequiresScale
                && activity?.scale ? (
                <div className="sched-modal-warning">
                  {t.scheduling.requiresScaleOffWarning}
                </div>
              ) : null}
              {editActivityError ? (
                <div className="sched-modal-error" role="alert">
                  {editActivityError}
                </div>
              ) : null}
              <div className="sched-modal-foot">
                <button
                  type="button"
                  className="sched-btn sched-btn--secondary"
                  onClick={() => setEditActivityOpen(false)}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.cancelAction}
                </button>
                <button
                  type="button"
                  className="sched-btn sched-btn--primary"
                  onClick={saveActivity}
                  disabled={savingActivity}
                  style={{ minHeight: 48 }}
                >
                  {savingActivity
                    ? t.scheduling.savingScale
                    : t.scheduling.saveChangesAction}
                </button>
              </div>
            </div>
          </Modal>

          <PendingAcknowledgmentDialog
            opened={ackModalOpen}
            activityId={activity?.id ?? 0}
            onClose={() => setAckModalOpen(false)}
            onUpdated={handleAckUpdated}
          />

          <AbsenceNoticeSheet
            opened={absenceTarget !== null}
            target={absenceTarget}
            onClose={() => setAbsenceTarget(null)}
            onSubmit={submitAbsence}
          />

          <ReasonDialog
            opened={reasonTarget !== null}
            noticeId={reasonTarget?.id ?? null}
            targetName={reasonTarget?.name}
            onClose={() => setReasonTarget(null)}
          />

          <UseScaleModal
            opened={useScaleOpen}
            activityId={activity?.id ?? 0}
            onClose={() => setUseScaleOpen(false)}
            onChoose={(destinationId) => {
              setUseScaleOpen(false);
              if (!activity) return;
              router.push(
                `/escalas/atividade/${destinationId}?copyFrom=${activity.id}`,
              );
            }}
          />

          <ScaleCopySheet
            opened={copyOpen}
            mode={copyMode}
            initialSourceId={copyInitialSource}
            activityId={activity?.id ?? 0}
            activityDate={activity?.date ?? ''}
            departmentId={
              Number.isFinite(fromDepartmentId) ? fromDepartmentId : null
            }
            onClose={() => {
              setCopyOpen(false);
              setCopyInitialSource(null);
            }}
            onCopied={(result) => {
              setCopyNotice(copyResultMessage(result, {
                draft: t.scheduling.copySuccessDraft,
                merge: t.scheduling.copySuccessMerge,
              }));
              setCopyOpen(false);
              setReloadKey((value) => value + 1);
            }}
          />
        </Container>
      </Layout>
    </AuthGuard>
  );
}
