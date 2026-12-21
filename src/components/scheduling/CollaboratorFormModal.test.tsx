import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { schedulingDepartmentDetailFixture } from '../../test/schedulingFixtures';

const apiMocks = vi.hoisted(() => ({
  searchCandidates: vi.fn(),
  createCollaborator: vi.fn(),
  updateCollaborator: vi.fn(),
}));

vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    searchCandidates: apiMocks.searchCandidates,
    createCollaborator: apiMocks.createCollaborator,
    updateCollaborator: apiMocks.updateCollaborator,
  },
  toSchedulingApiError: (error: { detail?: string }) => ({
    code: 'scheduling.request_failed',
    detail: error?.detail ?? 'Não foi possível concluir a operação.',
    status: null,
  }),
}));

import CollaboratorFormModal from './CollaboratorFormModal';

describe('CollaboratorFormModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.searchCandidates.mockResolvedValue({
      collaborators: [],
      directory: [
        {
          member_id: 43,
          name: 'Pessoa do Diretório',
          has_account: false,
          status: 'ACTIVE',
          already_linked: false,
        },
      ],
    });
    apiMocks.createCollaborator.mockResolvedValue({ id: 9 });
    apiMocks.updateCollaborator.mockResolvedValue({ id: 7 });
  });

  it('busca pessoa na igreja e vincula a pessoa revisada', async () => {
    const onSaved = vi.fn();
    renderWithProviders(
      <CollaboratorFormModal
        opened
        onClose={vi.fn()}
        department={schedulingDepartmentDetailFixture}
        onSaved={onSaved}
      />,
    );

    fireEvent.change(
      screen.getByPlaceholderText('Digite o nome'),
      { target: { value: 'Pessoa' } },
    );
    fireEvent.click(
      screen.getByRole('button', { name: /buscar pessoa na igreja/i }),
    );

    expect(await screen.findByText('Pessoa do Diretório')).toBeTruthy();
    expect(screen.queryByText(/acesso ao app/i)).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: /Pessoa do Diretório/i }),
    );
    expect(
      screen.getByRole('button', { name: /salvar pessoa/i }),
    ).not.toBeDisabled();
    fireEvent.click(
      screen.getByRole('button', { name: /salvar pessoa/i }),
    );

    await waitFor(() => expect(onSaved).toHaveBeenCalled());
    expect(apiMocks.createCollaborator).toHaveBeenCalledWith(1, {
      member: 43,
      team: null,
      functions: [],
    });
  });

  it('preenche o grupo automaticamente ao escolher uma função de grupo', async () => {
    renderWithProviders(
      <CollaboratorFormModal
        opened
        onClose={vi.fn()}
        department={schedulingDepartmentDetailFixture}
        onSaved={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('radio', { name: 'Cadastro manual' }));
    fireEvent.change(await screen.findByLabelText('Nome'), {
      target: { value: 'Pessoa Nova Fictícia' },
    });
    const functionsInput = screen.getAllByLabelText('Funções')
      .find((element) => element.tagName === 'INPUT') as HTMLInputElement;
    fireEvent.click(functionsInput);
    fireEvent.click(await screen.findByText('Fotografia · Câmera'));
    expect(screen.getByDisplayValue('Câmera')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /salvar pessoa/i }),
    );

    await waitFor(() => expect(apiMocks.createCollaborator).toHaveBeenCalledWith(
      1,
      {
        manual_name: 'Pessoa Nova Fictícia',
        manual_phone: '',
        team: 2,
        functions: [{ function: 10, is_primary: true }],
      },
    ));
  });

  it('mostra título de edição e Cancelar no rodapé', () => {
    renderWithProviders(
      <CollaboratorFormModal
        opened
        onClose={vi.fn()}
        department={schedulingDepartmentDetailFixture}
        collaborator={schedulingDepartmentDetailFixture.collaborators![0]}
      />,
    );

    expect(screen.getByText('Editar pessoa')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();
  });

  it('permite o cadastro manual excepcional com nome e telefone', async () => {
    renderWithProviders(
      <CollaboratorFormModal
        opened
        onClose={vi.fn()}
        department={schedulingDepartmentDetailFixture}
        onSaved={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('radio', { name: 'Cadastro manual' }));
    fireEvent.change(await screen.findByLabelText('Nome'), {
      target: { value: 'Visitante Fictício' },
    });
    fireEvent.change(screen.getByLabelText('Telefone (opcional)'), {
      target: { value: '+55 83 90000-0000' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /salvar pessoa/i }),
    );

    expect(apiMocks.createCollaborator).toHaveBeenCalledWith(1, {
      manual_name: 'Visitante Fictício',
      manual_phone: '+55 83 90000-0000',
      team: null,
      functions: [],
    });
  });
});
