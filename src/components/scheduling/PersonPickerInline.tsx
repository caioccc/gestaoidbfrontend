import React from 'react';
import { IconSearch, IconX } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import { initials, type EditorPickerOption } from './editorTypes';

interface PersonPickerInlineProps {
  title: string;
  options: EditorPickerOption[];
  search: string;
  onSearchChange: (value: string) => void;
  onPick: (person: EditorPickerOption) => void;
  onClose: () => void;
  showAll: boolean;
  onToggleShowAll: () => void;
  showAllLink?: boolean;
  emptyMessage?: string;
}

/**
 * Lista de pessoas aberta ali mesmo na vaga: pessoas compatíveis com a
 * função/grupo, busca por nome e link para ver todas as pessoas do escopo.
 */
export default function PersonPickerInline({
  title,
  options,
  search,
  onSearchChange,
  onPick,
  onClose,
  showAll,
  onToggleShowAll,
  showAllLink = true,
  emptyMessage,
}: PersonPickerInlineProps) {
  const { t } = useLanguage();
  const normalized = search.trim().toLowerCase();
  const visible = normalized
    ? options.filter((person) => (
      person.name.toLowerCase().includes(normalized)
      || (person.teamName ?? '').toLowerCase().includes(normalized)
    ))
    : options;

  return (
    <div className="sched-picker-panel" data-testid="person-picker-inline">
      <div className="sched-picker-head">
        <span className="sched-picker-title">{title}</span>
        <button
          type="button"
          className="sched-btn sched-btn--ghost sched-btn--icon sched-btn--sm"
          aria-label={t.scheduling.pickerCloseAria}
          onClick={onClose}
        >
          <IconX size={14} aria-hidden="true" />
        </button>
      </div>
      {visible.length > 0 ? (
        <div className="sched-picker-list">
          {visible.map((person) => (
            <button
              key={person.id}
              type="button"
              className="sched-pick-chip"
              onClick={() => onPick(person)}
            >
              <span className="sched-avatar sched-avatar--xs" aria-hidden="true">
                {person.photoUrl ? (
                  <img src={person.photoUrl} alt="" />
                ) : initials(person.name)}
              </span>
              <span>{person.name}</span>
            </button>
          ))}
        </div>
      ) : (
        <span className="sched-meta">
          {normalized
            ? t.scheduling.searchNoResults
            : (emptyMessage ?? t.scheduling.noCompatiblePeople)}
        </span>
      )}
      <div className="sched-picker-foot">
        <label className="sched-search-inline">
          <span className="sched-search-icon" aria-hidden="true">
            <IconSearch size={14} />
          </span>
          <input
            type="search"
            value={search}
            onChange={(event) => onSearchChange(event.currentTarget.value)}
            placeholder={t.scheduling.pickerSearchPlaceholder}
            aria-label={t.scheduling.pickerSearchPlaceholder}
          />
        </label>
        {showAllLink ? (
          <button
            type="button"
            className="sched-picker-link"
            aria-pressed={showAll}
            onClick={onToggleShowAll}
          >
            {t.scheduling.showAllPeople}
          </button>
        ) : null}
      </div>
    </div>
  );
}
