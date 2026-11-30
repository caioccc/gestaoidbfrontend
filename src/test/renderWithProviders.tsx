import React from 'react';
import { render, type RenderOptions } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { LanguageProvider } from '../i18n';

export function renderWithProviders(
  ui: React.ReactElement,
  options?: RenderOptions,
) {
  return render(
    <MantineProvider>
      <LanguageProvider>{ui}</LanguageProvider>
    </MantineProvider>,
    options,
  );
}
