import React, { useState } from 'react';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../test/renderWithProviders';
import MaskedTextInput from './MaskedTextInput';

function CnpjInputHarness() {
  const [value, setValue] = useState('');
  return (
    <MaskedTextInput
      label="CNPJ"
      mask="XX.XXX.XXX/XXXX-00"
      definitions={{ X: /[A-Za-z0-9]/ }}
      value={value}
      onAccept={setValue}
    />
  );
}

describe('MaskedTextInput', () => {
  it('formats a numeric CNPJ while typing', async () => {
    renderWithProviders(<CnpjInputHarness />);

    await userEvent.type(screen.getByRole('textbox', { name: 'CNPJ' }), '26179257000146');

    expect(screen.getByRole('textbox', { name: 'CNPJ' })).toHaveValue(
      '26.179.257/0001-46',
    );
  });

  it('accepts letters in the alphanumeric CNPJ positions', async () => {
    renderWithProviders(<CnpjInputHarness />);

    await userEvent.type(screen.getByRole('textbox', { name: 'CNPJ' }), 'ab123cde456f78');

    expect(screen.getByRole('textbox', { name: 'CNPJ' })).toHaveValue(
      'ab.123.cde/456f-78',
    );
  });
});
