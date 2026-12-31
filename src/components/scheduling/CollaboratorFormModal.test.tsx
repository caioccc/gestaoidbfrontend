import React from 'react';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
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
          area: 'Louvor',
          already_linked: false,
        },
      ],
    });
    apiMocks.createCollaborator.mockResolvedValue({ id: 9 });
    apiMocks.updateCollaborator.mockResolvedValue({ id: 7 });
  });

  afterEach(() => {
    vi.useRealTimers();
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

    expect(
      screen.queryByRole('button', { name: /buscar pessoa da igreja/i }),
    ).toBeNull();
    expect(await screen.findByText('Pessoa do Diretório')).toBeTruthy();
    expect(screen.getByText('Área de atuação: Louvor')).toBeTruthy();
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
    expect(
      screen.getByText('Informe o nome para continuar.'),
    ).toBeTruthy();
    fireEvent.change(await screen.findByLabelText('Nome'), {
      target: { value: 'Pessoa Nova Fictícia' },
    });
    expect(screen.queryByText('Informe o nome para continuar.')).toBeNull();
    const chip = screen.getByRole('button', { name: 'Fotografia · Câmera' });
    expect(chip.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(chip);
    expect(chip.getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByDisplayValue('Câmera')).toBeTruthy();
    expect(
      screen.getByText('Será cadastrada no grupo Câmera'),
    ).toBeTruthy();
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

  it('mostra foto e nome da pessoa sendo editada', () => {
    renderWithProviders(
      <CollaboratorFormModal
        opened
        onClose={vi.fn()}
        department={schedulingDepartmentDetailFixture}
        collaborator={schedulingDepartmentDetailFixture.collaborators![0]}
      />,
    );

    const identity = screen.getByTestId('collaborator-edit-identity');
    expect(within(identity).getByText('Pessoa Fictícia')).toBeTruthy();
    expect(within(identity).getByTestId('collaborator-edit-avatar'))
      .toBeTruthy();
  });

  it('mostra nome e cadastro manual na identidade ao editar pessoa manual', () => {
    renderWithProviders(
      <CollaboratorFormModal
        opened
        onClose={vi.fn()}
        department={schedulingDepartmentDetailFixture}
        collaborator={{
          id: 9,
          department: 1,
          member: null,
          manual_name: 'Pessoa Manual Fictícia',
          manual_phone: '',
          source: 'MANUAL',
          has_account: false,
          is_active: true,
          photo_url: null,
          functions: [],
        }}
      />,
    );

    const identity = screen.getByTestId('collaborator-edit-identity');
    expect(within(identity).getByText('Pessoa Manual Fictícia')).toBeTruthy();
    expect(within(identity).getByText('Cadastro manual')).toBeTruthy();
    expect(within(identity).getByTestId('collaborator-edit-avatar'))
      .toBeTruthy();
  });

  it('mostra foto nos resultados da busca e na pessoa selecionada', async () => {
    const photo = 'data:image/png;base64,foto-directory';
    apiMocks.searchCandidates.mockResolvedValue({
      collaborators: [],
      directory: [{
        member_id: 43,
        name: 'Pessoa do Diretório',
        has_account: false,
        status: 'ACTIVE',
        area: 'Louvor',
        already_linked: false,
        photo_url: photo,
      }],
    });
    renderWithProviders(
      <CollaboratorFormModal
        opened
        onClose={vi.fn()}
        department={schedulingDepartmentDetailFixture}
        onSaved={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText('Digite o nome'), {
      target: { value: 'Pessoa' },
    });
    const result = await screen.findByRole('button', {
      name: /Pessoa do Diretório/i,
    });
    expect(result.querySelector('img')?.getAttribute('src')).toBe(photo);
    fireEvent.click(result);
    const selected = screen.getByTestId('collaborator-selected-member');
    expect(selected.querySelector('img')?.getAttribute('src')).toBe(photo);
    expect(within(selected).getByText(/Pessoa do Diretório/)).toBeTruthy();
  });

  it('aguarda o fim da digitação e mantém resultados enquanto digita', async () => {
    vi.useFakeTimers();
    let resolveSecond: ((value: unknown) => void) | undefined;
    apiMocks.searchCandidates.mockResolvedValueOnce({
      collaborators: [],
      directory: [{
        member_id: 43,
        name: 'Pessoa Primeira Busca',
        has_account: false,
        status: 'ACTIVE',
        area: 'Louvor',
        already_linked: false,
        photo_url: null,
      }],
    });
    renderWithProviders(
      <CollaboratorFormModal
        opened
        onClose={vi.fn()}
        department={schedulingDepartmentDetailFixture}
        onSaved={vi.fn()}
      />,
    );
    const input = screen.getByPlaceholderText('Digite o nome');

    fireEvent.change(input, { target: { value: 'P' } });
    fireEvent.change(input, { target: { value: 'Pe' } });
    fireEvent.change(input, { target: { value: 'Pes' } });
    expect(apiMocks.searchCandidates).not.toHaveBeenCalled();
    expect(screen.queryByText('Nenhum resultado encontrado.')).toBeNull();
    await act(async () => {
      vi.advanceTimersByTime(350);
    });
    expect(apiMocks.searchCandidates).toHaveBeenCalledTimes(1);
    expect(apiMocks.searchCandidates).toHaveBeenCalledWith(1, 'Pes');
    expect(screen.getByRole('button', { name: /Pessoa Primeira Busca/i }))
      .toBeTruthy();
    expect(screen.getByText('1 resultado')).toBeTruthy();

    apiMocks.searchCandidates.mockImplementationOnce(
      () => new Promise((resolve) => { resolveSecond = resolve; }),
    );
    fireEvent.change(input, { target: { value: 'Pess' } });
    expect(screen.getByRole('button', { name: /Pessoa Primeira Busca/i }))
      .toBeTruthy();
    expect(screen.getByText('1 resultado')).toBeTruthy();
    expect(screen.queryByText('Carregando...')).toBeNull();
    expect(screen.queryByText('Nenhum resultado encontrado.')).toBeNull();

    await act(async () => {
      vi.advanceTimersByTime(350);
    });
    expect(apiMocks.searchCandidates).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: /Pessoa Primeira Busca/i }))
      .toBeTruthy();
    expect(screen.queryByText('Nenhum resultado encontrado.')).toBeNull();

    await act(async () => {
      resolveSecond?.({
        collaborators: [],
        directory: [{
          member_id: 44,
          name: 'Pessoa Segunda Busca',
          has_account: false,
          status: 'ACTIVE',
          area: 'Louvor',
          already_linked: false,
          photo_url: null,
        }],
      });
      await Promise.resolve();
    });
    expect(screen.getByRole('button', { name: /Pessoa Segunda Busca/i }))
      .toBeTruthy();
    expect(screen.queryByRole('button', { name: /Pessoa Primeira Busca/i }))
      .toBeNull();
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
