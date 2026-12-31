import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Box, Group, Stack, Text, UnstyledButton } from '@mantine/core';
import {
  IconChevronLeft,
  IconChevronRight,
} from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import type { SchedulingActivity } from '../../types/scheduling';
import {
  formatActivityDate,
  formatMonthLabel,
  monthParts,
  shiftMonth,
} from '../../utils/schedulingFormat';
import ActivityStatusBadge from './ActivityStatusBadge';
import SchedulingEmptyState from './SchedulingEmptyState';
import {
  StatusIcon,
  resolveActivityStatus,
  statusCssColor,
  statusLabel,
} from './statusVisuals';

interface SchedulingMonthCalendarProps {
  month: string;
  activities: SchedulingActivity[];
  onMonthChange?: (month: string) => void;
  today?: Date;
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function toLocalIso(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}`;
}

function defaultSelectedDate(
  month: string,
  activities: SchedulingActivity[],
  todayIso: string,
): string {
  if (todayIso.startsWith(month)) return todayIso;
  const first = activities.find((activity) =>
    activity.date.startsWith(month),
  );
  return first?.date ?? `${month}-01`;
}

function activityCounts(activity: SchedulingActivity) {
  return {
    missingCount: Math.max(
      activity.coverage.required - activity.coverage.filled,
      0,
    ) || undefined,
    pendingCount: activity.coverage.pending_confirmation || undefined,
  };
}

/**
 * Calendário mensal: grade + painel do dia lado a lado no desktop (abaixo no
 * mobile), chips com ícone e título, "Hoje" como etiqueta, legenda única e
 * ação explícita "Ver atividade" no painel do dia.
 */
export default function SchedulingMonthCalendar({
  month,
  activities,
  onMonthChange,
  today,
}: SchedulingMonthCalendarProps) {
  const { t } = useLanguage();
  const todayDate = today ?? new Date();
  const todayIso = toLocalIso(todayDate);
  const [selectedDate, setSelectedDate] = useState(() =>
    defaultSelectedDate(month, activities, todayIso),
  );
  const selectedDayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setSelectedDate(defaultSelectedDate(month, activities, todayIso));
  }, [month, activities, todayIso]);

  const { year, monthIndex } = monthParts(month);
  const monthName = t.scheduling.monthNames[monthIndex];
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const leadingBlanks = new Date(year, monthIndex, 1).getDay();
  const cells: Array<number | null> = [
    ...Array(leadingBlanks).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const activitiesByDate = useMemo(() => {
    const grouped = new Map<string, SchedulingActivity[]>();
    activities.forEach((activity) => {
      const list = grouped.get(activity.date) ?? [];
      list.push(activity);
      grouped.set(activity.date, list);
    });
    return grouped;
  }, [activities]);

  const selectedActivities = activitiesByDate.get(selectedDate) ?? [];

  const selectDay = (dateIso: string) => {
    setSelectedDate(dateIso);
    window.requestAnimationFrame(() => {
      const region = selectedDayRef.current;
      if (!region) return;
      if (typeof region.scrollIntoView === 'function') {
        region.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      if (typeof region.focus === 'function') {
        region.focus({ preventScroll: true });
      }
    });
  };

  const changeMonth = (delta: number) => {
    onMonthChange?.(shiftMonth(month, delta));
  };

  const goToday = () => {
    const targetMonth = `${todayDate.getFullYear()}-${pad(
      todayDate.getMonth() + 1,
    )}`;
    onMonthChange?.(targetMonth);
    selectDay(todayIso);
  };

  return (
    <Stack gap="sm">
      <style>{`
        .scheduling-calendar-chips { display: none; }
        .scheduling-calendar-dots { display: flex; }
        @media (min-width: 48em) {
          .scheduling-calendar-chips { display: grid; }
          .scheduling-calendar-dots { display: none; }
        }
      `}</style>

      {activities.length === 0 ? (
        <>
          <Group justify="space-between" align="center" wrap="wrap" gap="xs">
            <Text className="sched-cal-month">
              {formatMonthLabel(month, t.scheduling.monthNames)}
            </Text>
            <Group gap={4} wrap="nowrap">
              <button
                type="button"
                className="sched-btn sched-btn--ghost"
                style={{ minHeight: 48, minWidth: 48 }}
                aria-label={t.scheduling.calendarPreviousMonth}
                onClick={() => changeMonth(-1)}
              >
                <IconChevronLeft size={20} aria-hidden="true" />
              </button>
              <button
                type="button"
                className="sched-btn sched-btn--ghost"
                style={{ minHeight: 48 }}
                onClick={goToday}
              >
                {t.scheduling.calendarToday}
              </button>
              <button
                type="button"
                className="sched-btn sched-btn--ghost"
                style={{ minHeight: 48, minWidth: 48 }}
                aria-label={t.scheduling.calendarNextMonth}
                onClick={() => changeMonth(1)}
              >
                <IconChevronRight size={20} aria-hidden="true" />
              </button>
            </Group>
          </Group>
          <SchedulingEmptyState
            title={t.scheduling.calendarEmptyTitle}
            description={t.scheduling.calendarEmptyDescription}
          />
        </>
      ) : (
        <div className="sched-calendar-layout">
          <div className="sched-cal-card">
            <div className="sched-cal-head">
              <h3 className="sched-cal-month">
                {formatMonthLabel(month, t.scheduling.monthNames)}
              </h3>
              <Group gap={4} wrap="nowrap">
                <button
                  type="button"
                  className="sched-btn sched-btn--ghost sched-btn--sm"
                  style={{ minHeight: 48, minWidth: 48 }}
                  aria-label={t.scheduling.calendarPreviousMonth}
                  onClick={() => changeMonth(-1)}
                >
                  <IconChevronLeft size={18} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="sched-btn sched-btn--ghost sched-btn--sm"
                  style={{ minHeight: 48 }}
                  onClick={goToday}
                >
                  {t.scheduling.calendarToday}
                </button>
                <button
                  type="button"
                  className="sched-btn sched-btn--ghost sched-btn--sm"
                  style={{ minHeight: 48, minWidth: 48 }}
                  aria-label={t.scheduling.calendarNextMonth}
                  onClick={() => changeMonth(1)}
                >
                  <IconChevronRight size={18} aria-hidden="true" />
                </button>
              </Group>
            </div>

            <div
              aria-hidden="true"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                gap: 1,
                background: 'var(--line, #dce2df)',
                borderTop: '1px solid var(--line, #dce2df)',
              }}
            >
              {t.scheduling.weekdayShort.map((weekday) => (
                <span
                  key={weekday}
                  className="sched-cal-dow"
                  style={{
                    background: 'var(--surface-2, #f7f9f7)',
                    padding: '6px 8px',
                    fontSize: 11.5,
                    fontWeight: 650,
                    color: 'var(--muted, #566270)',
                  }}
                >
                  {weekday}
                </span>
              ))}
            </div>

            <div
              data-testid="month-calendar-grid"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
                gap: 1,
                background: 'var(--line, #dce2df)',
                overflowX: 'hidden',
              }}
            >
              {cells.map((day, index) => {
                if (day === null) {
                  return (
                    <div
                      key={`blank-${index}`}
                      aria-hidden="true"
                      style={{
                        minHeight: 84,
                        background: 'var(--surface-2, #f7f9f7)',
                      }}
                    />
                  );
                }
                const dateIso = `${year}-${pad(monthIndex + 1)}-${pad(day)}`;
                const dayActivities = activitiesByDate.get(dateIso) ?? [];
                const count = dayActivities.length;
                const isSelected = selectedDate === dateIso;
                const isToday = todayIso === dateIso;
                const weekday = t.scheduling.weekdayShort[
                  new Date(year, monthIndex, day).getDay()
                ];
                const countLabel = `${count} ${
                  count === 1
                    ? t.scheduling.calendarActivitySingular
                    : t.scheduling.calendarActivityPlural
                }`;
                const statusSummary = [
                  ...new Set(
                    dayActivities.map((activity) => statusLabel(
                      resolveActivityStatus(activity),
                      t.scheduling,
                      activityCounts(activity),
                    )),
                  ),
                ].join(', ');
                return (
                  <UnstyledButton
                    key={dateIso}
                    type="button"
                    className={`sched-cal-cell${
                      isSelected ? ' is-selected' : ''
                    }${isToday ? ' is-today' : ''}`}
                    onClick={() => selectDay(dateIso)}
                    aria-pressed={isSelected}
                    aria-current={isToday ? 'date' : undefined}
                    aria-label={`${weekday}, ${day} de ${monthName} de ${year} · ${countLabel}${
                      statusSummary ? ` · ${statusSummary}` : ''
                    }`}
                    style={{
                      minWidth: 0,
                      width: '100%',
                      minHeight: 84,
                      padding: '5px 6px 6px',
                      background: isSelected
                        ? 'var(--primary-soft, #e7eef6)'
                        : 'var(--surface, #ffffff)',
                      color: 'var(--ink, #16212e)',
                      textAlign: 'left',
                      boxShadow: isSelected
                        ? 'inset 0 0 0 2px var(--primary, #1f4468)'
                        : undefined,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 3,
                    }}
                  >
                    <Group justify="space-between" gap={4} wrap="nowrap">
                      <span
                        className="sched-cal-daynum"
                        style={{
                          fontSize: 12.5,
                          fontWeight: 650,
                          color: 'var(--ink, #16212e)',
                        }}
                      >
                        {day}
                      </span>
                      {isToday ? (
                        <span
                          className="sched-cal-today"
                          style={{
                            fontSize: 10,
                            fontWeight: 700,
                            color: 'var(--primary-ink, #1b3e60)',
                            background: 'var(--surface, #fff)',
                            border: '1px solid var(--primary, #1f4468)',
                            borderRadius: 999,
                            padding: '1px 5px',
                            lineHeight: 1.3,
                          }}
                        >
                          {t.scheduling.calendarToday}
                        </span>
                      ) : null}
                    </Group>
                    <Box
                      className="scheduling-calendar-dots"
                      aria-hidden="true"
                      style={{ gap: 3 }}
                    >
                      {dayActivities.slice(0, 3).map((activity) => (
                        <Box
                          key={activity.id}
                          style={{
                            width: 6,
                            height: 6,
                            borderRadius: '50%',
                            backgroundColor:
                              statusCssColor[activity.status]
                              ?? 'var(--mantine-color-gray-6)',
                          }}
                        />
                      ))}
                    </Box>
                    <Box
                      className="scheduling-calendar-chips"
                      style={{ gap: 3, gridTemplateColumns: '1fr' }}
                    >
                      {dayActivities.slice(0, 2).map((activity) => {
                        const effectiveStatus = resolveActivityStatus(
                          activity,
                        );
                        const isAttention = effectiveStatus === 'OPEN_SLOTS'
                          || effectiveStatus === 'PENDING_CONFIRMATION'
                          || effectiveStatus === 'SERVICE_ROLE_OPEN';
                        const toneClass = effectiveStatus === 'READY'
                          ? 'sched-cal-chip--good'
                          : isAttention
                            ? 'sched-cal-chip--warn'
                            : 'sched-cal-chip--neutral';
                        return (
                          <Box
                            key={activity.id}
                            aria-label={`${activity.title} · ${statusLabel(
                              effectiveStatus,
                              t.scheduling,
                              activityCounts(activity),
                            )}`}
                            className={`sched-cal-chip ${toneClass}`}
                            style={{
                              display: 'flex',
                              alignItems: 'flex-start',
                              gap: 4,
                              padding: '3px 5px',
                              borderRadius: 6,
                              fontSize: 10.5,
                              fontWeight: 600,
                              lineHeight: 1.25,
                              overflow: 'hidden',
                            }}
                          >
                            <Group gap={3} wrap="nowrap">
                              <StatusIcon status={effectiveStatus} size={11} />
                              <span>
                                {activity.start_time
                                  ? `${activity.start_time.slice(0, 5)} `
                                  : ''}
                                {activity.title}
                              </span>
                            </Group>
                          </Box>
                        );
                      })}
                      {dayActivities.length > 2 ? (
                        <Text size="xs" c="dimmed">
                          +{dayActivities.length - 2}
                        </Text>
                      ) : null}
                    </Box>
                  </UnstyledButton>
                );
              })}
            </div>

            <div
              data-testid="calendar-legend"
              aria-label={t.scheduling.calendarLegend}
              className="sched-cal-legend"
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: '6px 14px',
                padding: '10px 16px',
                borderTop: '1px solid var(--line, #dce2df)',
                fontSize: 12,
                color: 'var(--muted, #566270)',
              }}
            >
              {(
                [
                  'READY',
                  'OPEN_SLOTS',
                  'PENDING_CONFIRMATION',
                  'NO_SCALE',
                ] as const
              ).map((status) => (
                <span
                  key={status}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <StatusIcon status={status} size={12} />
                  <span>{statusLabel(status, t.scheduling)}</span>
                </span>
              ))}
            </div>
          </div>

          <div
            ref={selectedDayRef}
            role="region"
            aria-label={t.scheduling.calendarSelectedDay}
            tabIndex={-1}
            className="sched-day-panel"
            style={{ scrollMarginTop: 16 }}
          >
            <div className="sched-day-panel-head">
              <h3 className="sched-day-panel-title">
                {t.scheduling.calendarSelectedDay}
              </h3>
              <p className="sched-day-panel-sub">
                {formatActivityDate(
                  selectedDate,
                  null,
                  t.scheduling.weekdayShort,
                  { withYear: true },
                )}
              </p>
            </div>
            {selectedActivities.length === 0 ? (
              <p className="sched-day-item sched-day-item-meta">
                {t.scheduling.calendarNoActivitiesDay}
              </p>
            ) : (
              selectedActivities.map((activity) => (
                <div key={activity.id} className="sched-day-item">
                  <span className="sched-day-item-title">
                    {activity.title}
                  </span>
                  <span className="sched-day-item-meta">
                    {activity.start_time
                      ? activity.start_time.slice(0, 5)
                      : '—'}
                  </span>
                  {activity.attention.slice(0, 1).map((item) => (
                    <span key={item} className="sched-day-item-meta">
                      {item}
                    </span>
                  ))}
                  <div className="sched-day-item-foot">
                    <ActivityStatusBadge
                      status={resolveActivityStatus(activity)}
                      size="sm"
                      {...activityCounts(activity)}
                    />
                    <Link
                      href={`/escalas/atividade/${activity.id}`}
                      style={{
                        minHeight: 48,
                        display: 'inline-flex',
                        alignItems: 'center',
                        color: 'var(--primary-ink, #1b3e60)',
                        fontWeight: 600,
                        fontSize: 13.5,
                      }}
                    >
                      {t.scheduling.serviceCardOpenActivity}
                    </Link>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </Stack>
  );
}
