import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import PersonPickerInline from './PersonPickerInline';

describe('PersonPickerInline', () => {
  it('mostra a foto das pessoas quando disponível', () => {
    const photo = 'data:image/png;base64,foto-picker';
    renderWithProviders(
      <PersonPickerInline
        title="Pessoas do grupo Câmera"
        options={[
          {
            id: '7',
            name: 'Pessoa Com Foto',
            teamName: 'Câmera',
            photoUrl: photo,
          },
          {
            id: '8',
            name: 'Pessoa Sem Foto',
            teamName: 'Câmera',
            photoUrl: null,
          },
        ]}
        search=""
        onSearchChange={vi.fn()}
        onPick={vi.fn()}
        onClose={vi.fn()}
        showAll={false}
        onToggleShowAll={vi.fn()}
      />,
    );

    const withPhoto = screen.getByRole('button', { name: /Pessoa Com Foto/ });
    expect(withPhoto.querySelector('img')?.getAttribute('src')).toBe(photo);
    const withoutPhoto = screen.getByRole('button', {
      name: /Pessoa Sem Foto/,
    });
    expect(withoutPhoto.querySelector('img')).toBeNull();
    expect(withoutPhoto.textContent).toContain('PS');
  });
});
