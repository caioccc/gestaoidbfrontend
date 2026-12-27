import React from 'react';
import { IconChevronLeft, IconChevronRight } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import {
  formatMonthLabel,
  shiftMonth,
} from '../../utils/schedulingFormat';

interface MonthStepperProps {
  /** Mês selecionado em YYYY-MM. */
  value: string;
  onChange: (month: string) => void;
  /** Data de referência do botão "Hoje"; padrão: hoje no fuso local. */
  today?: Date;
  /** Rótulo acessível do grupo de navegação de mês (padrão: "Mês"). */
  label?: string;
  disabled?: boolean;
}

function localMonth(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

/**
 * Navegação de período ‹ Dezembro de 2026 › + "Hoje", com nomes do i18n e
 * botões nativos (operável por teclado).
 */
export default function MonthStepper({
  value,
  onChange,
  today,
  label,
  disabled = false,
}: MonthStepperProps) {
  const { t } = useLanguage();
  const monthLabel = formatMonthLabel(value, t.scheduling.monthNames);
  const todayMonth = localMonth(today ?? new Date());

  return (
    <div className="sched-month-group">
      <div
        className="sched-month-stepper"
        role="group"
        aria-label={label ?? t.scheduling.monthLabel}
      >
        <button
          type="button"
          className="sched-ms-btn"
          aria-label={t.scheduling.calendarPreviousMonth}
          onClick={() => onChange(shiftMonth(value, -1))}
          disabled={disabled}
        >
          <IconChevronLeft size={16} aria-hidden="true" />
        </button>
        <span className="sched-ms-label" aria-live="polite">
          {monthLabel}
        </span>
        <button
          type="button"
          className="sched-ms-btn"
          aria-label={t.scheduling.calendarNextMonth}
          onClick={() => onChange(shiftMonth(value, 1))}
          disabled={disabled}
        >
          <IconChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
      <button
        type="button"
        className="sched-btn sched-btn--ghost"
        onClick={() => onChange(todayMonth)}
        disabled={disabled}
      >
        {t.scheduling.calendarToday}
      </button>
    </div>
  );
}
