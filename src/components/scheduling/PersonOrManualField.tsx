import React, { useEffect, useState } from 'react';
import { TextInput } from '@mantine/core';
import { schedulingApi } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type { SchedulingServiceRolePerson } from '../../types/scheduling';
import LiveSearchField from './LiveSearchField';

interface PersonOrManualFieldProps {
  label: string;
  activityId: number;
  mode: 'registry' | 'manual';
  onModeChange: (mode: 'registry' | 'manual') => void;
  selectedId: number | null;
  selectedName: string;
  selectedIsVisitor?: boolean;
  onSelect: (person: SchedulingServiceRolePerson | null) => void;
  manualName: string;
  onManualNameChange: (value: string) => void;
  manualActionLabel?: string;
  onManualAction?: () => void;
  manualActionDisabled?: boolean;
  allowClear?: boolean;
  autoFocus?: boolean;
  id?: string;
}

/**
 * Campo reutilizável de pessoa: busca na igreja (membros ativos e visitantes
 * cadastrados) e, como exceção discreta, "Não está no cadastro? Informar
 * nome" (selo Visitante). Usado em "Pessoa" e em "Pessoa responsável".
 */
export default function PersonOrManualField({
  label,
  activityId,
  mode,
  onModeChange,
  selectedId,
  selectedName,
  selectedIsVisitor = false,
  onSelect,
  manualName,
  onManualNameChange,
  manualActionLabel,
  onManualAction,
  manualActionDisabled = false,
  allowClear = false,
  autoFocus = false,
  id,
}: PersonOrManualFieldProps) {
  const { t } = useLanguage();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SchedulingServiceRolePerson[]>([]);
  const [searched, setSearched] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const term = query.trim();
    if (!term) {
      setResults([]);
      setSearched(false);
      setLoading(false);
      return undefined;
    }
    let active = true;
    setLoading(true);
    setSearched(false);
    schedulingApi
      .searchServiceRolePeople(activityId, term)
      .then((data) => {
        if (!active) return;
        setResults(Array.isArray(data) ? data : []);
        setSearched(true);
      })
      .catch(() => {
        if (!active) return;
        setResults([]);
        setSearched(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [activityId, query]);

  if (mode === 'manual') {
    return (
      <div className="sched-person-manual-field" data-testid="manual-person-field">
        <TextInput
          id={id}
          label={t.scheduling.serviceRolePersonNameLabel}
          value={manualName}
          onChange={(event) => onManualNameChange(event.currentTarget.value)}
          maxLength={150}
          autoFocus={autoFocus}
          size="md"
          classNames={{ label: 'sched-field-label', input: 'sched-input' }}
        />
        {manualName.trim() ? (
          <span className="sched-tag sched-tag--soft sched-role-visitor-tag">
            {t.scheduling.visitorTag}
          </span>
        ) : null}
        {onManualAction ? (
          <button
            type="button"
            className="sched-btn sched-btn--secondary sched-btn--sm"
            onClick={onManualAction}
            disabled={manualActionDisabled}
            style={{ minHeight: 48 }}
          >
            {manualActionLabel ?? t.scheduling.serviceRoleAddPersonAction}
          </button>
        ) : null}
        <button
          type="button"
          className="sched-picker-link"
          onClick={() => onModeChange('registry')}
        >
          {t.scheduling.serviceRoleChooseFromRegistryAction}
        </button>
      </div>
    );
  }

  return (
    <div className="sched-person-registry-field">
      {selectedId != null && selectedName.trim() ? (
        <div className="sched-person-selected" data-testid="selected-person">
          <span>{selectedName}</span>
          {selectedIsVisitor ? (
            <span className="sched-tag sched-tag--soft sched-role-visitor-tag">
              {t.scheduling.visitorTag}
            </span>
          ) : null}
          {allowClear ? (
            <button
              type="button"
              className="sched-picker-link"
              onClick={() => onSelect(null)}
            >
              {t.scheduling.removeAction}
            </button>
          ) : null}
        </div>
      ) : null}
      <LiveSearchField
        id={id}
        label={label}
        value={query}
        onChange={setQuery}
        placeholder={t.scheduling.searchDirectoryPlaceholder}
        resultCount={searched ? results.length : undefined}
        emptyText={t.scheduling.searchNoResults}
        autoFocus={autoFocus}
        results={loading ? (
          <span className="sched-meta">{t.scheduling.loading}</span>
        ) : (
          results.map((person) => (
            <button
              key={person.id}
              type="button"
              className="sched-pick-chip"
              onClick={() => {
                onSelect(person);
                setQuery('');
                setResults([]);
                setSearched(false);
              }}
            >
              <span>{person.name}</span>
              {person.is_visitor ? (
                <span className="sched-tag sched-tag--soft sched-role-visitor-tag">
                  {t.scheduling.visitorTag}
                </span>
              ) : null}
            </button>
          ))
        )}
      />
      <button
        type="button"
        className="sched-picker-link"
        onClick={() => onModeChange('manual')}
      >
        {t.scheduling.serviceRoleNotListedAction}
      </button>
    </div>
  );
}
