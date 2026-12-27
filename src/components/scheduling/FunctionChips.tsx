import React from 'react';
import { IconCheck, IconPlus } from '@tabler/icons-react';

export interface FunctionChipOption {
  id: string | number;
  label: string;
  disabled?: boolean;
}

interface FunctionChipsProps {
  options: FunctionChipOption[];
  /**
   * `add`: chips com "+" para adicionar vaga (ação);
   * `toggle`: chips com `aria-pressed` para marcar funções.
   */
  mode?: 'add' | 'toggle';
  selectedIds?: Array<string | number>;
  onSelect: (id: string | number) => void;
  /** Texto antes dos chips (ex.: "Adicionar vaga em:"). */
  label?: string;
  /** Nome acessível do grupo de chips. */
  ariaLabel: string;
  disabled?: boolean;
}

/**
 * Chips tocáveis de função: adicionar vaga ("+ Vocal") ou marcar funções
 * num modal (`aria-pressed` quando selecionável).
 */
export default function FunctionChips({
  options,
  mode = 'add',
  selectedIds = [],
  onSelect,
  label,
  ariaLabel,
  disabled = false,
}: FunctionChipsProps) {
  const selectable = mode === 'toggle';

  return (
    <div className="sched-fn-chips" role="group" aria-label={ariaLabel}>
      {label ? <span className="sched-fn-chips-label">{label}</span> : null}
      {options.map((option) => {
        const selected = selectable && selectedIds.includes(option.id);
        const Icon = selected ? IconCheck : IconPlus;
        return (
          <button
            key={option.id}
            type="button"
            className={`sched-fn-chip${selected ? ' sched-fn-chip--on' : ''}`}
            aria-pressed={selectable ? selected : undefined}
            disabled={disabled || option.disabled}
            onClick={() => onSelect(option.id)}
          >
            <Icon size={12} aria-hidden="true" />
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  );
}
