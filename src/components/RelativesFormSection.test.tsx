import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';
import RelativesFormSection from './RelativesFormSection';
import type { RelativeFormValue } from './RelativesFormSection';

const relatives: RelativeFormValue[] = [
  {
    name: 'João Oliveira',
    kinship: 'PAI',
    birth_date: null,
    phone: '(83) 98888-0002',
    is_guardian: false,
  },
];

const renderSection = (props: Partial<React.ComponentProps<typeof RelativesFormSection>> = {}) =>
  renderWithProviders(
    <RelativesFormSection
      relatives={relatives}
      errors={{}}
      kinshipOptions={[{ value: 'PAI', label: 'Pai' }]}
      locale="pt-BR"
      onAdd={vi.fn()}
      onRemove={vi.fn()}
      onChange={vi.fn()}
      testIdPrefix="member"
      {...props}
    />,
  );

describe('RelativesFormSection', () => {
  it('mostra o responsável legal e propaga a alteração no cadastro de menor', () => {
    const onChange = vi.fn();
    renderSection({ showGuardian: true, onChange });

    const checkbox = screen.getByTestId('member-relative-guardian-0');
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);

    expect(onChange).toHaveBeenCalledWith(0, 'is_guardian', true);
  });

  it('não mostra o responsável legal fora do cadastro de menor', () => {
    renderSection();

    expect(screen.queryByTestId('member-relative-guardian-0')).toBeNull();
  });
});
