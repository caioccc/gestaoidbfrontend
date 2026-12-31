import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import NoPeopleOption from './NoPeopleOption';

describe('NoPeopleOption', () => {
  it('ativa o departamento inteiro quando inativo', () => {
    const onActivate = vi.fn();
    const onRemove = vi.fn();
    renderWithProviders(
      <NoPeopleOption
        departmentName="Mídia"
        active={false}
        onActivate={onActivate}
        onRemove={onRemove}
      />,
    );

    expect(screen.getByText('Escalar sem nomear pessoas')).toBeTruthy();
    expect(screen.getByText('O departamento assume a atividade inteira, sem vagas nem nomes.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Remover' })).toBeNull();
    fireEvent.click(screen.getByRole('button', {
      name: 'Escalar o departamento inteiro',
    }));
    expect(onActivate).toHaveBeenCalledTimes(1);
    expect(onRemove).not.toHaveBeenCalled();
  });

  it('mostra estado da unidade e remove quando ativo', () => {
    const onRemove = vi.fn();
    renderWithProviders(
      <NoPeopleOption
        departmentName="Mídia"
        active
        status={null}
        onActivate={vi.fn()}
        onRemove={onRemove}
      />,
    );
    expect(screen.getByText('Aguardando confirmação')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remover' }));
    expect(onRemove).toHaveBeenCalledTimes(1);

    renderWithProviders(
      <NoPeopleOption
        departmentName="Mídia"
        active
        status="CONFIRMED"
        onActivate={vi.fn()}
        onRemove={onRemove}
      />,
    );
    expect(screen.getAllByText('Confirmada').length).toBeGreaterThanOrEqual(1);

    renderWithProviders(
      <NoPeopleOption
        departmentName="Mídia"
        active
        status="ABSENCE_NOTICED"
        onActivate={vi.fn()}
        onRemove={onRemove}
      />,
    );
    expect(screen.getAllByText('Ausência avisada').length)
      .toBeGreaterThanOrEqual(1);
  });
});
