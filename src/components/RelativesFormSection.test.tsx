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

  it('permite vincular o parente a um membro existente para reaproveitar a foto', () => {
    const onChange = vi.fn();
    renderSection({
      linkedMemberOptions: [{ value: '9', label: 'João Oliveira · #0009' }],
      onChange,
    });

    const select = screen.getByTestId('member-relative-linked-member-0');
    expect(select).toBeTruthy();
    expect(screen.getByText('Membro vinculado')).toBeTruthy();
    expect(screen.getByText(/Usado para exibir a foto/)).toBeTruthy();
  });

  it('não mostra o responsável legal fora do cadastro de menor', () => {
    renderSection();

    expect(screen.queryByTestId('member-relative-guardian-0')).toBeNull();
  });
});
