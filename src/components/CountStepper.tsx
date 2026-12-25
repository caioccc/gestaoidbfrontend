import { ActionIcon, TextInput } from '@mantine/core';
import { IconMinus, IconPlus } from '@tabler/icons-react';

/** Contador `-` valor `+` com alvos de toque grandes e teclado numérico. */
export default function CountStepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <TextInput
      label={label}
      inputMode="numeric"
      value={String(value)}
      onChange={(e) => onChange(Number(e.currentTarget.value.replace(/\D/g, '')))}
      onFocus={(e) => e.currentTarget.select()}
      size="md"
      styles={{ input: { textAlign: 'center' } }}
      leftSectionWidth={44}
      leftSectionPointerEvents="all"
      leftSection={
        <ActionIcon
          variant="light"
          size="lg"
          disabled={value <= 0}
          onClick={() => onChange(Math.max(0, value - 1))}
          aria-label={`${label} -1`}
        >
          <IconMinus size={18} />
        </ActionIcon>
      }
      rightSectionWidth={44}
      rightSection={
        <ActionIcon variant="light" size="lg" onClick={() => onChange(value + 1)} aria-label={`${label} +1`}>
          <IconPlus size={18} />
        </ActionIcon>
      }
    />
  );
}
