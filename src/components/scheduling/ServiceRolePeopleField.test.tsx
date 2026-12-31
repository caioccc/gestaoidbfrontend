import React, { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { SchedulingServiceRolePerson } from '../../types/scheduling';
import {
  createServiceRolePersonDraft,
  type ServiceRolePersonDraft,
} from './serviceRoleDrafts';

vi.mock('./PersonOrManualField', () => ({
  default: (props: {
    onSelect: (person: SchedulingServiceRolePerson | null) => void;
    onModeChange: (mode: 'registry' | 'manual') => void;
    onManualNameChange: (value: string) => void;
    onManualAction?: () => void;
  }) => (
    <div data-testid="person-field-mock">
      <button
        type="button"
        onClick={() => props.onSelect({
          id: 50,
          name: 'Pessoa do Cadastro',
          photo_url: '/media/pessoa.png',
          is_visitor: false,
        })}
      >
        add-registry
      </button>
      <button type="button" onClick={() => props.onSelect(null)}>
        add-null
      </button>
      <button type="button" onClick={() => props.onModeChange('manual')}>
        mode-manual
      </button>
      <button
        type="button"
        onClick={() => props.onManualNameChange('  Pessoa Manual  ')}
      >
        name-manual
      </button>
      <button
        type="button"
        onClick={() => props.onManualNameChange('  pessoa manual  ')}
      >
        name-manual-duplicate
      </button>
      <button
        type="button"
        onClick={() => props.onManualNameChange('   ')}
      >
        name-blank
      </button>
      <button
        type="button"
        onClick={() => props.onManualAction?.()}
      >
        action-manual
      </button>
    </div>
  ),
}));

import ServiceRolePeopleField from './ServiceRolePeopleField';

function Harness({
  initial = [],
  help,
}: {
  initial?: ServiceRolePersonDraft[];
  help?: string;
}) {
  const [people, setPeople] = useState(initial);
  return (
    <ServiceRolePeopleField
      label="Pessoas"
      help={help}
      activityId={101}
      people={people}
      onChange={setPeople}
      idPrefix="field-test"
    />
  );
}

describe('ServiceRolePeopleField', () => {
  it('adiciona pelo cadastro, evita duplicado e remove com foto', () => {
    const onRemove = vi.fn();
    const { unmount } = renderWithProviders(
      <Harness
        help="Ajuda opcional"
        initial={[createServiceRolePersonDraft({
          memberId: 9,
          memberName: 'Pessoa Inicial',
          photoUrl: '/media/inicial.png',
        })]}
      />,
    );

    expect(screen.getByText('Ajuda opcional')).toBeTruthy();
    expect(screen.getByText('Pessoa Inicial')).toBeTruthy();
    expect(document.querySelector('img[src="/media/inicial.png"]'))
      .toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'add-null' }));
    expect(screen.getByText('Pessoa Inicial')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'add-registry' }));
    expect(screen.getByText('Pessoa do Cadastro')).toBeTruthy();
    expect(document.querySelector('img[src="/media/pessoa.png"]')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'add-registry' }));
    expect(screen.getAllByText('Pessoa do Cadastro')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', {
      name: 'Remover Pessoa do Cadastro',
    }));
    expect(screen.queryByText('Pessoa do Cadastro')).toBeNull();
    unmount();
    void onRemove;
  });

  it('adiciona manual como visitante, ignora vazio/duplicado e troca de modo', () => {
    renderWithProviders(<Harness />);
    expect(screen.queryByText('Pessoas')).toBeTruthy();
    expect(screen.getAllByText('Pessoas').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: 'mode-manual' }));
    fireEvent.click(screen.getByRole('button', { name: 'action-manual' }));
    expect(screen.queryByText('Pessoa Manual')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'name-manual' }));
    fireEvent.click(screen.getByRole('button', { name: 'action-manual' }));
    expect(screen.getByText('Pessoa Manual')).toBeTruthy();
    expect(screen.getByText('Visitante')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'mode-manual' }));
    fireEvent.click(screen.getByRole('button', {
      name: 'name-manual-duplicate',
    }));
    fireEvent.click(screen.getByRole('button', { name: 'action-manual' }));
    expect(screen.getAllByText('Pessoa Manual')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'name-blank' }));
    fireEvent.click(screen.getByRole('button', { name: 'action-manual' }));
    expect(screen.getAllByText('Pessoa Manual')).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', {
      name: 'Remover Pessoa Manual',
    }));
    expect(screen.queryByText('Pessoa Manual')).toBeNull();
  });
});
