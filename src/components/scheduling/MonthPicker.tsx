import React from 'react';
import { Group, NativeSelect, TextInput } from '@mantine/core';
import { useLanguage } from '../../i18n';
import { monthParts } from '../../utils/schedulingFormat';

interface MonthPickerProps {
  value: string;
  onChange: (month: string) => void;
  label?: string;
  disabled?: boolean;
}

const MIN_YEAR = 2000;
const MAX_YEAR = 2100;

/**
 * Seletor de mês e ano com rótulos localizados. Evita o input nativo de mês,
 * que ignora o idioma da interface e exibe o mês conforme o navegador.
 */
export default function MonthPicker({
  value,
  onChange,
  label,
  disabled = false,
}: MonthPickerProps) {
  const { t } = useLanguage();
  const { year, monthIndex } = monthParts(value);
  const monthLabel = label ?? t.scheduling.monthLabel;

  const monthOptions = t.scheduling.monthNames.map((name, index) => ({
    value: String(index + 1).padStart(2, '0'),
    label: name,
  }));

  const handleMonth = (month: string | null) => {
    if (!month) return;
    onChange(`${year}-${month}`);
  };

  const handleYear = (raw: string) => {
    const parsed = Number(raw);
    if (!Number.isInteger(parsed) || parsed < MIN_YEAR || parsed > MAX_YEAR) {
      return;
    }
    const month = String(monthIndex + 1).padStart(2, '0');
    onChange(`${parsed}-${month}`);
  };

  return (
    <Group gap="xs" align="flex-end" wrap="wrap">
      <NativeSelect
        label={monthLabel}
        aria-label={monthLabel}
        value={String(monthIndex + 1).padStart(2, '0')}
        onChange={(event) => handleMonth(event.currentTarget.value)}
        data={monthOptions}
        disabled={disabled}
        size="md"
        style={{ minWidth: 140 }}
        styles={{ input: { minHeight: 48 } }}
      />
      <TextInput
        type="number"
        inputMode="numeric"
        label={t.scheduling.yearLabel}
        aria-label={t.scheduling.yearLabel}
        value={String(year)}
        onChange={(event) => handleYear(event.currentTarget.value)}
        min={MIN_YEAR}
        max={MAX_YEAR}
        disabled={disabled}
        size="md"
        w={96}
        styles={{ input: { minHeight: 48 } }}
      />
    </Group>
  );
}
