import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import EditorActionBar from './EditorActionBar';

function renderBar(overrides: Partial<
React.ComponentProps<typeof EditorActionBar>
> = {}) {
  renderWithProviders(
    <EditorActionBar
      dirty={false}
      saving={false}
      publishing={false}
      isPublished={false}
      canPublish
      onSave={vi.fn()}
      onDiscard={vi.fn()}
      onPublish={vi.fn()}
      {...overrides}
    />,
  );
}

describe('EditorActionBar', () => {
  it('em rascunho salvo e limpo, Publicar escala é a ação primária', () => {
    renderBar();
    const publish = screen.getByRole('button', { name: /publicar escala/i });
    const save = screen.getByRole('button', { name: /salvar alterações/i });
    expect(publish.getAttribute('data-variant')).toBe('filled');
    expect(save.getAttribute('data-variant')).toBe('default');
  });

  it('com alterações não salvas, Salvar alterações é a ação primária', () => {
    renderBar({ dirty: true });
    const publish = screen.getByRole('button', { name: /publicar escala/i });
    const save = screen.getByRole('button', { name: /salvar alterações/i });
    expect(save.getAttribute('data-variant')).toBe('filled');
    expect(publish.getAttribute('data-variant')).toBe('light');
  });

  it('escala publicada não mostra Publicar e mantém Salvar primário', () => {
    renderBar({ isPublished: true });
    expect(screen.queryByRole('button', { name: /publicar escala/i }))
      .toBeNull();
    expect(
      screen.getByRole('button', { name: /salvar alterações/i })
        .getAttribute('data-variant'),
    ).toBe('filled');
  });
});
