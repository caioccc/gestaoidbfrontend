import { TextInput, type TextInputProps } from '@mantine/core';

export interface Time24InputProps extends Omit<TextInputProps, 'value' | 'onChange' | 'onBlur'> {
  value: string;
  onChange: (value: string) => void;
}

function formatTyping(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

function formatComplete(value: string): string {
  const digits = value.replace(/\D/g, '');
  if (!digits) return '';

  const hours = digits.length <= 2 ? digits.padStart(2, '0') : digits.slice(0, 2);
  const minutes = digits.length <= 2 ? '00' : digits.slice(2).padEnd(2, '0');

  return `${String(Math.min(23, Number(hours))).padStart(2, '0')}:${String(Math.min(59, Number(minutes))).padStart(2, '0')}`;
}

export default function Time24Input({ value, onChange, placeholder, ...rest }: Time24InputProps) {
  return (
    <TextInput
      {...rest}
      value={value}
      onChange={(event) => onChange(formatTyping(event.currentTarget.value))}
      onBlur={() => onChange(formatComplete(value))}
      placeholder={placeholder ?? 'HH:mm'}
      maxLength={5}
      inputMode="numeric"
    />
  );
}
