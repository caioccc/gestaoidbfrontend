import React from 'react';
import { TextInput, TextInputProps } from '@mantine/core';
import { IMaskInput } from 'react-imask';

export interface MaskedTextInputProps extends TextInputProps {
  mask: string;
  definitions?: Record<string, RegExp>;
  onAccept?: (value: string) => void;
}

export default function MaskedTextInput({
  mask,
  definitions,
  onAccept,
  ...rest
}: MaskedTextInputProps) {
  return (
    <TextInput
      component={IMaskInput}
      {...rest}
      {...({ mask, definitions, onAccept } as any)}
    />
  );
}
