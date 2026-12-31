import React, { useId } from 'react';
import { TextInput } from '@mantine/core';
import { IconSearch } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';

interface LiveSearchFieldProps {
  /** Rótulo visível do campo (ex.: "Buscar pessoa da igreja"). */
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  /** Quantidade de resultados; quando informada, é anunciada via aria-live. */
  resultCount?: number;
  /** Conteúdo dos resultados (linhas selecionáveis etc.) anunciado no mesmo bloco. */
  results?: React.ReactNode;
  /** Texto para zero resultados (padrão do i18n). */
  emptyText?: string;
  disabled?: boolean;
  autoFocus?: boolean;
  id?: string;
  className?: string;
  /** Indica busca em andamento sem esconder os resultados já exibidos. */
  busy?: boolean;
}

/**
 * Busca ao digitar: sem botão "Buscar" e sem frase auxiliar. Com a busca
 * vazia nada é enumerado; ao digitar, a contagem e os resultados são
 * anunciados em região `aria-live="polite"`.
 */
export default function LiveSearchField({
  label,
  value,
  onChange,
  placeholder,
  resultCount,
  results,
  emptyText,
  disabled = false,
  autoFocus = false,
  id,
  className,
  busy = false,
}: LiveSearchFieldProps) {
  const { t } = useLanguage();
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hasQuery = value.trim().length > 0;
  const showResults = hasQuery && resultCount !== undefined;

  let countLabel = '';
  if (showResults && resultCount !== undefined) {
    if (resultCount === 0) {
      countLabel = emptyText ?? t.scheduling.searchNoResults;
    } else {
      const template = resultCount === 1
        ? t.scheduling.searchResultsOne
        : t.scheduling.searchResultsMany;
      countLabel = template.replace('{count}', String(resultCount));
    }
  }

  return (
    <div
      className={`sched-live-search${className ? ` ${className}` : ''}`}
      aria-busy={busy || undefined}
    >
      <TextInput
        id={inputId}
        label={label}
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
        placeholder={placeholder}
        leftSection={<IconSearch size={16} aria-hidden="true" />}
        disabled={disabled}
        autoFocus={autoFocus}
        size="md"
        classNames={{ input: 'sched-live-search-input' }}
      />
      <div
        className="sched-live-results"
        role="status"
        aria-live="polite"
        aria-atomic="true"
      >
        {showResults ? (
          <>
            <p className="sched-live-count">{countLabel}</p>
            {resultCount !== undefined && resultCount > 0 && results ? (
              <div className="sched-live-list">{results}</div>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}
