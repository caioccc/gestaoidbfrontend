import React from 'react';
import {
  STATUS_VISUALS,
  TONE_CSS_COLOR,
  statusTone,
  type StatusKey,
} from './statusVisuals';

export const PARTICIPATION_STATUS_COLOR: Record<string, string> = {
  CONFIRMED: TONE_CSS_COLOR.good,
  PENDING: TONE_CSS_COLOR.warn,
  ASSIGNED: TONE_CSS_COLOR.neutral,
  ABSENCE_NOTICED: TONE_CSS_COLOR.warn,
  DECLINED: TONE_CSS_COLOR.bad,
  SUBSTITUTED: TONE_CSS_COLOR.neutral,
};

/**
 * Ícone colorido do estado de participação/grupo. Ícones e tons vêm da
 * mesma fonte única de `statusVisuals.tsx` usada pelo `StatusBadge`.
 */
export default function ParticipationStatusIcon({
  state,
  size = 14,
  color,
}: {
  state: string;
  size?: number;
  color?: string;
}) {
  const visual = STATUS_VISUALS[state as StatusKey];
  if (!visual || !(state in PARTICIPATION_STATUS_COLOR)) return null;
  const Icon = visual.icon;
  return (
    <span
      data-tone={statusTone(state as StatusKey)}
      style={{
        color: color ?? PARTICIPATION_STATUS_COLOR[state],
        display: 'inline-flex',
        flexShrink: 0,
      }}
    >
      <Icon size={size} aria-hidden="true" />
    </span>
  );
}
