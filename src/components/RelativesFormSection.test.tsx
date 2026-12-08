import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../test/renderWithProviders';
import RelativesFormSection from './RelativesFormSection';
import type {
  LinkedMemberOption,
  RelativeFormValue,
} from './RelativesFormSection';

const relatives: RelativeFormValue[] = [
  {
    name: 'João Oliveira',
    kinship: 'PAI',
    birth_date: null,
    phone: '(83) 98888-0002',
    is_guardian: false,
  },
];

const linkedOptions: LinkedMemberOption[] = [
  {
    value: '9',
    label: 'João Oliveira · #0009',
    name: 'João Oliveira',
    birth_date: new Date(1980, 0, 2),
    phone: '(83) 98888-0002',
  },
];

const renderSection = (props: Partial<React.ComponentProps<typeof RelativesFormSection>> = {}) =>
  renderWithProviders(
    <RelativesFormSection
      relatives={relatives}
      errors={{}}
      kinshipOptions={[
        { value: 'PAI', label: 'Pai' },
        { value: 'FILHO', label: 'Filho(a)' },
      ]}
      locale="pt-BR"
      onAdd={vi.fn()}
      onRemove={vi.fn()}
      onChange={vi.fn()}
      testIdPrefix="member"
      {...props}
    />,
  );

const selectOption = async (testId: string, label: string) => {
  const input = await screen.findByTestId(testId);
  fireEvent.click(input);
  fireEvent.keyDown(input, { key: 'ArrowDown' });

  const listboxId = input.getAttribute('aria-controls');
  const listbox = listboxId ? document.getElementById(listboxId) : null;
  await waitFor(() => {
    expect(listbox?.querySelectorAll('[role="option"]').length).toBeGreaterThan(0);
  });

  const option = Array.from(
    listbox?.querySelectorAll('[role="option"]') ?? [],
  ).find((item) => item.textContent?.includes(label));
  expect(option).toBeTruthy();
  fireEvent.click(option!);
};

describe('RelativesFormSection', () => {
  it('mostra o responsável legal e propaga a alteração no cadastro de menor', () => {
    const onChange = vi.fn();
    renderSection({ showGuardian: true, onChange });

    const checkbox = screen.getByTestId('member-relative-guardian-0');
    expect(checkbox).not.toBeChecked();
    fireEvent.click(checkbox);

    expect(onChange).toHaveBeenCalledWith(0, 'is_guardian', true);
  });

  it('oferece os modos manual e vinculado no cadastro staff', () => {
    const onChange = vi.fn();
    renderSection({ linkedMemberOptions: linkedOptions, onChange });

    expect(screen.getByTestId('member-relative-mode-0')).toBeTruthy();
    expect(screen.getByText('Informar os dados manualmente')).toBeTruthy();
    expect(screen.getByText('Vincular membro existente')).toBeTruthy();
    expect(screen.queryByTestId('member-relative-linked-member-0')).toBeNull();

    fireEvent.click(screen.getByText('Vincular membro existente'));

    expect(onChange).toHaveBeenCalledWith(0, 'mode', 'LINKED');
    expect(onChange).toHaveBeenCalledWith(0, 'linked_member', null);
  });

  it('preenche nome, nascimento e telefone a partir do membro escolhido', async () => {
    const onChange = vi.fn();
    renderSection({
      relatives: [{ ...relatives[0], mode: 'LINKED' }],
      linkedMemberOptions: linkedOptions,
      onChange,
    });

    expect(screen.getByText('Membro vinculado')).toBeTruthy();
    expect(screen.getByText(/Nome, data de nascimento e telefone/)).toBeTruthy();

    await selectOption('member-relative-linked-member-0', 'João Oliveira');

    expect(onChange).toHaveBeenCalledWith(0, 'linked_member', 9);
    expect(onChange).toHaveBeenCalledWith(0, 'name', 'João Oliveira');
    expect(onChange).toHaveBeenCalledWith(0, 'birth_date', new Date(1980, 0, 2));
    expect(onChange).toHaveBeenCalledWith(0, 'phone', '(83) 98888-0002');
    expect(onChange).toHaveBeenCalledWith(0, 'reciprocal_kinship', null);
  });

  it('mostra somente a busca e o parentesco no modo vinculado', () => {
    renderSection({
      relatives: [{
        ...relatives[0],
        mode: 'LINKED',
        linked_member: 9,
        name: 'João Oliveira',
        birth_date: new Date(1980, 0, 2),
      }],
      linkedMemberOptions: linkedOptions,
    });

    expect(screen.getByTestId('member-relative-linked-member-0')).toBeTruthy();
    expect(screen.getByTestId('member-relative-kinship-0')).toBeTruthy();
    expect(screen.queryByTestId('member-relative-name-0')).toBeNull();
    expect(screen.queryByTestId('member-relative-birth-0')).toBeNull();
    expect(screen.queryByTestId('member-relative-phone-0')).toBeNull();
    expect(
      (screen.getByTestId('member-relative-kinship-0') as HTMLInputElement).disabled
    ).toBe(false);
  });

  it('pede o parentesco recíproco quando o vínculo é Filho', async () => {
    const onChange = vi.fn();
    renderSection({
      relatives: [{
        ...relatives[0],
        mode: 'LINKED',
        linked_member: 9,
        kinship: 'FILHO',
        name: 'João Oliveira',
      }],
      linkedMemberOptions: linkedOptions,
      onChange,
    });

    expect(screen.getByTestId('member-relative-reciprocal-kinship-0')).toBeTruthy();
    expect(screen.getByText(/No cadastro de João Oliveira/)).toBeTruthy();

    await selectOption('member-relative-reciprocal-kinship-0', 'Pai');

    expect(onChange).toHaveBeenCalledWith(0, 'reciprocal_kinship', 'PAI');
  });

  it('não mostra o responsável legal fora do cadastro de menor', () => {
    renderSection();

    expect(screen.queryByTestId('member-relative-guardian-0')).toBeNull();
  });

  it('não mostra o modo vinculado no formulário público', () => {
    renderSection();

    expect(screen.queryByTestId('member-relative-mode-0')).toBeNull();
    expect(screen.queryByTestId('member-relative-linked-member-0')).toBeNull();
    expect(
      (screen.getByTestId('member-relative-name-0') as HTMLInputElement).readOnly
    ).toBe(false);
  });
});
