import React from 'react';
import {
  IconAlertTriangle,
  IconArrowLeft,
  IconBan,
  IconCalendarOff,
  IconCheck,
  IconCircleDashed,
  IconClock,
  IconPencil,
  IconUser,
} from '@tabler/icons-react';
import type { TranslationDict } from '../../i18n';
import type { SchedulingActivityStatus } from '../../types/scheduling';

/**
 * Fonte única de rótulos, ícones e tons de status do módulo de Escalas.
 * `StatusBadge`, `ActivityStatusBadge` e `ParticipationStatusIcon` leem daqui.
 */
export type StatusTone = 'good' | 'warn' | 'neutral' | 'bad';

export type StatusKey =
  | SchedulingActivityStatus
  | 'SCALE_NOT_MOUNTED'
  | 'SERVICE_ROLE_OPEN'
  | 'CONFIRMED'
  | 'PENDING'
  | 'ASSIGNED'
  | 'ABSENCE_NOTICED'
  | 'OPEN'
  | 'DECLINED'
  | 'SUBSTITUTED';

type SchedulingTranslations = TranslationDict['scheduling'];

type StatusLabelKey =
  | 'statusReady'
  | 'statusNoScale'
  | 'statusCancelled'
  | 'statusScaleNotMounted'
  | 'statusServiceRoleOpen'
  | 'statusConfirmed'
  | 'statusPendingConfirmation'
  | 'statusAssigned'
  | 'statusAbsenceNoticed'
  | 'statusDeclined'
  | 'statusSubstituted'
  | 'positionOpenSlot';

type StatusIconComponent = React.ComponentType<{
  size?: number | string;
  'aria-hidden'?: boolean | 'true' | 'false';
  className?: string;
}>;

interface StatusVisual {
  tone: StatusTone;
  icon: StatusIconComponent;
  labelKey?: StatusLabelKey;
}

export const STATUS_VISUALS: Record<StatusKey, StatusVisual> = {
  READY: { tone: 'good', icon: IconCheck, labelKey: 'statusReady' },
  OPEN_SLOTS: { tone: 'warn', icon: IconAlertTriangle },
  PENDING_CONFIRMATION: { tone: 'warn', icon: IconClock },
  NO_SCALE: { tone: 'neutral', icon: IconCalendarOff, labelKey: 'statusNoScale' },
  CANCELLED: { tone: 'bad', icon: IconBan, labelKey: 'statusCancelled' },
  SCALE_NOT_MOUNTED: {
    tone: 'neutral',
    icon: IconPencil,
    labelKey: 'statusScaleNotMounted',
  },
  SERVICE_ROLE_OPEN: {
    tone: 'warn',
    icon: IconAlertTriangle,
    labelKey: 'statusServiceRoleOpen',
  },
  CONFIRMED: { tone: 'good', icon: IconCheck, labelKey: 'statusConfirmed' },
  PENDING: {
    tone: 'warn',
    icon: IconClock,
    labelKey: 'statusPendingConfirmation',
  },
  ASSIGNED: { tone: 'neutral', icon: IconUser, labelKey: 'statusAssigned' },
  ABSENCE_NOTICED: {
    tone: 'warn',
    icon: IconAlertTriangle,
    labelKey: 'statusAbsenceNoticed',
  },
  OPEN: { tone: 'neutral', icon: IconCircleDashed, labelKey: 'positionOpenSlot' },
  DECLINED: { tone: 'bad', icon: IconBan, labelKey: 'statusDeclined' },
  SUBSTITUTED: {
    tone: 'neutral',
    icon: IconArrowLeft,
    labelKey: 'statusSubstituted',
  },
};

export const TONE_CSS_COLOR: Record<StatusTone, string> = {
  good: 'var(--good, var(--mantine-color-green-6))',
  warn: 'var(--warn, var(--mantine-color-orange-6))',
  neutral: 'var(--muted, var(--mantine-color-gray-6))',
  bad: 'var(--bad, var(--mantine-color-red-6))',
};

export interface StatusCounts {
  /** Pessoas em falta na atividade (OPEN_SLOTS). */
  missingCount?: number;
  /** Confirmações pendentes na atividade (PENDING_CONFIRMATION). */
  pendingCount?: number;
}

export interface ActivityStatusSource {
  status: SchedulingActivityStatus;
  requires_scale?: boolean;
  coverage?: {
    required: number;
    filled: number;
    pending_confirmation: number;
  };
  departments?: Array<{
    status?: SchedulingActivityStatus;
    positions?: Array<{ state?: string }>;
    group_assignments?: Array<{ state?: string }>;
    department_assignments?: Array<{ state?: string }>;
  }>;
  service_roles?: Array<{
    person?: string;
    has_responsible?: boolean;
  }>;
}

/** Pessoa fora da contagem ativa que pode ser substituída na mesma vaga. */
export function participationNeedsReplacement(status: string): boolean {
  return status === 'ABSENCE_NOTICED' || status === 'DECLINED';
}

/** Alguma função de culto está sem pessoa, grupo, departamento ou nome. */
export function serviceRoleMissing(activity: ActivityStatusSource): boolean {
  if (!Array.isArray(activity.service_roles)) return false;
  return activity.service_roles.some((role) => (
    role.has_responsible === false
    || (
      role.has_responsible === undefined
      && !(role.person ?? '').trim()
    )
  ));
}

/**
 * Traduz o status bruto da atividade no estado que a interface deve mostrar.
 *
 * O backend marca `OPEN_SLOTS` também quando a pendência é só uma função de
 * culto sem responsável (sem pessoa faltando) ou quando a escala nem foi
 * montada. Em visões recortadas por departamento/grupo, o status bruto é
 * global e pode refletir outra parte da igreja; por isso o recorte visível
 * (departamentos e funções de culto) decide o selo, sem confundir "nada
 * pendente neste recorte" com "função de culto sem responsável".
 */
export function resolveActivityStatus(
  activity: ActivityStatusSource,
): StatusKey {
  if (
    activity.status === 'READY'
    || activity.status === 'NO_SCALE'
    || activity.status === 'CANCELLED'
  ) {
    return activity.status;
  }
  const departments = activity.departments;
  const structured = departments !== undefined && departments.some(
    (department) => (
      (department.positions?.length ?? 0) > 0
      || (department.group_assignments?.length ?? 0) > 0
      || (department.department_assignments?.length ?? 0) > 0
    ),
  );
  if (
    activity.requires_scale === true
    && departments !== undefined
    && !structured
    && (activity.service_roles?.length ?? 0) === 0
  ) {
    return 'SCALE_NOT_MOUNTED';
  }
  if (Array.isArray(activity.service_roles)) {
    const missingRole = serviceRoleMissing(activity);
    const statuses = (departments ?? [])
      .map((department) => department.status)
      .filter((value): value is SchedulingActivityStatus => Boolean(value));
    if (statuses.length > 0) {
      if (statuses.includes('OPEN_SLOTS')) return 'OPEN_SLOTS';
      if (statuses.includes('PENDING_CONFIRMATION')) {
        return 'PENDING_CONFIRMATION';
      }
      if (missingRole) return 'SERVICE_ROLE_OPEN';
      return 'READY';
    }
    if (activity.coverage) {
      const missing = Math.max(
        activity.coverage.required - activity.coverage.filled, 0,
      );
      if (missing > 0) return 'OPEN_SLOTS';
      if (activity.coverage.pending_confirmation > 0) {
        return 'PENDING_CONFIRMATION';
      }
    }
    if (departments !== undefined) {
      const items = departments.flatMap((department) => [
        ...(department.positions ?? []),
        ...(department.group_assignments ?? []),
        ...(department.department_assignments ?? []),
      ]);
      if (items.some((item) => item.state === 'OPEN')) return 'OPEN_SLOTS';
      if (items.some((item) => item.state === 'PENDING')) {
        return 'PENDING_CONFIRMATION';
      }
      if (missingRole) return 'SERVICE_ROLE_OPEN';
      return 'READY';
    }
    if (missingRole) return 'SERVICE_ROLE_OPEN';
    return activity.status;
  }
  // Fonte sem `service_roles` estruturado (ex.: exportação/preview):
  // mantém a leitura antiga por cobertura/estado.
  if (activity.coverage) {
    const missing = Math.max(
      activity.coverage.required - activity.coverage.filled, 0,
    );
    if (missing > 0) return 'OPEN_SLOTS';
    if (activity.coverage.pending_confirmation > 0) {
      return 'PENDING_CONFIRMATION';
    }
    return 'SERVICE_ROLE_OPEN';
  }
  if (departments !== undefined) {
    const items = departments.flatMap((department) => [
      ...(department.positions ?? []),
      ...(department.group_assignments ?? []),
      ...(department.department_assignments ?? []),
    ]);
    if (items.some((item) => item.state === 'OPEN')) return 'OPEN_SLOTS';
    if (items.some((item) => item.state === 'PENDING')) {
      return 'PENDING_CONFIRMATION';
    }
    return 'SERVICE_ROLE_OPEN';
  }
  return activity.status;
}

export function statusLabel(
  status: StatusKey,
  t: SchedulingTranslations,
  counts: StatusCounts = {},
): string {
  if (status === 'OPEN_SLOTS') {
    const count = counts.missingCount ?? 1;
    return count > 1
      ? t.missingPeople.replace('{count}', String(count))
      : t.missingOnePerson;
  }
  if (status === 'PENDING_CONFIRMATION') {
    const count = counts.pendingCount ?? 1;
    return count > 1
      ? t.missingConfirmations.replace('{count}', String(count))
      : t.missingOneConfirmation;
  }
  const { labelKey } = STATUS_VISUALS[status];
  return labelKey ? String(t[labelKey]) : status;
}

export function statusTone(status: StatusKey): StatusTone {
  return STATUS_VISUALS[status]?.tone ?? 'neutral';
}

export function StatusIcon({
  status,
  size = 14,
}: {
  status: StatusKey;
  size?: number;
}) {
  const Icon = STATUS_VISUALS[status]?.icon ?? IconAlertTriangle;
  return <Icon size={size} aria-hidden="true" />;
}

// Mapa legado mantido para compatibilidade com chamadas existentes.
export const statusMantineColor: Record<SchedulingActivityStatus, string> = {
  READY: 'green',
  OPEN_SLOTS: 'orange',
  PENDING_CONFIRMATION: 'yellow',
  NO_SCALE: 'gray',
  CANCELLED: 'red',
};

export const statusCssColor: Record<SchedulingActivityStatus, string> = {
  READY: TONE_CSS_COLOR.good,
  OPEN_SLOTS: TONE_CSS_COLOR.warn,
  PENDING_CONFIRMATION: TONE_CSS_COLOR.warn,
  NO_SCALE: TONE_CSS_COLOR.neutral,
  CANCELLED: TONE_CSS_COLOR.bad,
};
