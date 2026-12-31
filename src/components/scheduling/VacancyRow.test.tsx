import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import VacancyRow from './VacancyRow';

describe('VacancyRow', () => {
  it('mostra a foto da pessoa selecionada quando disponível', () => {
    const photo = 'data:image/png;base64,foto-vaga';
    renderWithProviders(
      <VacancyRow
        position={{
          key: 'position-1',
          functionId: '10',
          functionName: 'Fotografia',
          teamId: '2',
          teamName: 'Câmera',
          requiredCount: 1,
          collaborators: [
            {
              id: '7',
              name: 'Pessoa Com Foto',
              photoUrl: photo,
              status: 'PENDING',
            },
            {
              id: '8',
              name: 'Pessoa Sem Foto',
              status: 'CONFIRMED',
            },
          ],
        }}
        functionName="Fotografia"
        pickerOpen={false}
        onOpenPicker={vi.fn()}
        onRemovePosition={vi.fn()}
        onRemovePerson={vi.fn()}
        onRemoveOpenSlot={vi.fn()}
      />,
    );

    const withPhoto = screen.getByText('Pessoa Com Foto').closest('li');
    expect(withPhoto?.querySelector('.sched-avatar img')?.getAttribute('src'))
      .toBe(photo);
    const withoutPhoto = screen.getByText('Pessoa Sem Foto').closest('li');
    expect(withoutPhoto?.querySelector('.sched-avatar img')).toBeNull();
    expect(withoutPhoto?.querySelector('.sched-avatar')?.textContent)
      .toContain('PS');
  });
});
