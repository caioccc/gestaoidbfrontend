import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';

const mocks = vi.hoisted(() => ({
  searchServiceRolePeople: vi.fn(),
}));

vi.mock('../../api/scheduling', () => ({
  schedulingApi: { searchServiceRolePeople: mocks.searchServiceRolePeople },
}));

import PersonOrManualField from './PersonOrManualField';

describe('PersonOrManualField', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('pesquisa no cadastro, mostra visitante/foto e seleciona a pessoa', async () => {
    mocks.searchServiceRolePeople.mockResolvedValue([
      {
        id: 50,
        name: 'Pessoa Visitante Busca',
        photo_url: '/media/visitante.png',
        is_visitor: true,
      },
      {
        id: 51,
        name: 'Pessoa Membro Busca',
        photo_url: null,
        is_visitor: false,
      },
    ]);
    const onSelect = vi.fn();
    renderWithProviders(
      <PersonOrManualField
        label="Pessoa"
        activityId={101}
        mode="registry"
        onModeChange={vi.fn()}
        selectedId={null}
        selectedName=""
        onSelect={onSelect}
        manualName=""
        onManualNameChange={vi.fn()}
        autoFocus
        id="pessoa-campo"
      />,
    );

    const input = screen.getByLabelText('Pessoa');
    expect(input.id).toBe('pessoa-campo');
    fireEvent.change(input, { target: { value: 'Busca' } });
    await waitFor(() => {
      expect(mocks.searchServiceRolePeople).toHaveBeenCalledWith(101, 'Busca');
    });
    expect(await screen.findByText('2 resultados')).toBeTruthy();
    const visitante = screen.getByRole('button', {
      name: /Pessoa Visitante Busca/i,
    });
    expect(document.querySelector(
      'img[src="/media/visitante.png"]',
    )).toBeTruthy();
    fireEvent.click(visitante);
    expect(onSelect).toHaveBeenCalledWith(expect.objectContaining({ id: 50 }));
    expect((input as HTMLInputElement).value).toBe('');

    fireEvent.click(screen.getByRole('button', {
      name: 'Não está no cadastro? Informar nome',
    }));
  });

  it('trata erro e resposta sem lista como busca vazia', async () => {
    mocks.searchServiceRolePeople.mockRejectedValueOnce(new Error('falhou'));
    renderWithProviders(
      <PersonOrManualField
        label="Pessoa"
        activityId={101}
        mode="registry"
        onModeChange={vi.fn()}
        selectedId={null}
        selectedName=""
        onSelect={vi.fn()}
        manualName=""
        onManualNameChange={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText('Pessoa'), {
      target: { value: 'nao-existe' },
    });
    expect(await screen.findByText('Nenhum resultado encontrado.'))
      .toBeTruthy();

    mocks.searchServiceRolePeople.mockResolvedValueOnce({ results: [] });
    fireEvent.change(screen.getByLabelText('Pessoa'), {
      target: { value: 'outra' },
    });
    expect(await screen.findByText('Nenhum resultado encontrado.'))
      .toBeTruthy();
  });

  it('mostra pessoa selecionada, visitante, foto e limpar', () => {
    const onSelect = vi.fn();
    renderWithProviders(
      <PersonOrManualField
        label="Pessoa"
        activityId={101}
        mode="registry"
        onModeChange={vi.fn()}
        selectedId={7}
        selectedName="Pessoa Selecionada"
        selectedIsVisitor
        selectedPhotoUrl="/media/selecionada.png"
        onSelect={onSelect}
        manualName=""
        onManualNameChange={vi.fn()}
        allowClear
      />,
    );

    expect(screen.getByTestId('selected-person').textContent)
      .toContain('Pessoa Selecionada');
    expect(screen.getByText('Visitante')).toBeTruthy();
    expect(document.querySelector(
      'img[src="/media/selecionada.png"]',
    )).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Remover' }));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('modo manual com visitante, ação opcional e troca de modo', () => {
    const onModeChange = vi.fn();
    const onManualAction = vi.fn();
    const onManualNameChange = vi.fn();
    renderWithProviders(
      <PersonOrManualField
        label="Pessoa"
        activityId={101}
        mode="manual"
        onModeChange={onModeChange}
        selectedId={null}
        selectedName=""
        onSelect={vi.fn()}
        manualName="Nome Manual"
        onManualNameChange={onManualNameChange}
        manualActionLabel="Adicionar manual"
        onManualAction={onManualAction}
        manualActionDisabled={false}
        autoFocus
        id="manual-id"
      />,
    );

    expect(screen.getByTestId('manual-person-field')).toBeTruthy();
    expect(screen.getByText('Visitante')).toBeTruthy();
    const input = screen.getByLabelText('Nome');
    expect(input.id).toBe('manual-id');
    fireEvent.change(input, { target: { value: 'Outro Nome' } });
    expect(onManualNameChange).toHaveBeenCalledWith('Outro Nome');
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar manual' }));
    expect(onManualAction).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', {
      name: 'Escolher do cadastro',
    }));
    expect(onModeChange).toHaveBeenCalledWith('registry');
  });

  it('modo manual sem ação opcional e sem nome', () => {
    renderWithProviders(
      <PersonOrManualField
        label="Pessoa"
        activityId={101}
        mode="manual"
        onModeChange={vi.fn()}
        selectedId={null}
        selectedName=""
        onSelect={vi.fn()}
        manualName="   "
        onManualNameChange={vi.fn()}
      />,
    );
    expect(screen.queryByText('Visitante')).toBeNull();
    expect(
      screen.queryByRole('button', { name: 'Adicionar' }),
    ).toBeNull();
  });
});
