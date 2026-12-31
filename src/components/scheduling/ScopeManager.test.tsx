import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import {
  hasAccessibleName,
  hasMinimumTouchTarget,
} from '../../test/schedulingA11y';

const apiMocks = vi.hoisted(() => ({
  listDepartments: vi.fn(),
  listSectors: vi.fn(),
  listDepartmentRoles: vi.fn(),
  listSectorRoles: vi.fn(),
  listScopeUsers: vi.fn(),
  createDepartmentRole: vi.fn(),
  updateDepartmentRole: vi.fn(),
  deleteDepartmentRole: vi.fn(),
  createSectorRole: vi.fn(),
  updateSectorRole: vi.fn(),
  deleteSectorRole: vi.fn(),
}));

vi.mock('../../api/scheduling', () => ({
  schedulingApi: apiMocks,
  schedulingListItems: (data: unknown) => (
    Array.isArray(data) ? data : (data as { results: unknown[] }).results
  ),
  toSchedulingApiError: (error: { detail?: string; status?: number } | null) => ({
    code: error?.status === 403
      ? 'scheduling.scope_denied'
      : 'scheduling.request_failed',
    detail: error?.detail ?? 'Não foi possível concluir a operação.',
    status: error?.status ?? null,
  }),
}));

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, name: 'Gestão Fictícia' } }),
}));

import ScopeManager from './ScopeManager';

const DEPARTMENT_ROLE = {
  id: 11,
  department: 3,
  department_name: 'Mídia Fictícia',
  user: 2,
  user_name: 'Pessoa Líder Fictícia',
  role: 'LEADER',
  role_label: 'Líder',
  is_active: true,
};

const SECTOR_ROLE = {
  id: 12,
  sector: 5,
  sector_name: 'Comunicação Fictícia',
  user: 4,
  user_name: 'Pessoa Coordenadora Fictícia',
  role: 'COORDINATOR',
  role_label: 'Coordenador(a)',
  is_active: true,
};

describe('ScopeManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.listDepartments.mockResolvedValue([
      { id: 3, name: 'Mídia Fictícia' },
      { id: 4, name: 'Louvor Fictício' },
    ]);
    apiMocks.listSectors.mockResolvedValue([
      { id: 5, name: 'Comunicação Fictícia' },
    ]);
    apiMocks.listDepartmentRoles.mockResolvedValue([DEPARTMENT_ROLE]);
    apiMocks.listSectorRoles.mockResolvedValue([SECTOR_ROLE]);
    apiMocks.listScopeUsers.mockResolvedValue([
      { id: 1, name: 'Gestão Fictícia' },
      { id: 2, name: 'Pessoa Líder Fictícia' },
      { id: 4, name: 'Pessoa Coordenadora Fictícia' },
    ]);
    apiMocks.createDepartmentRole.mockResolvedValue({ ...DEPARTMENT_ROLE, id: 20 });
    apiMocks.createSectorRole.mockResolvedValue({ ...SECTOR_ROLE, id: 21 });
    apiMocks.deleteDepartmentRole.mockResolvedValue(undefined);
    apiMocks.deleteSectorRole.mockResolvedValue(undefined);
  });

  it('lista os escopos concedidos com alvo, pessoa e papel', async () => {
    renderWithProviders(<ScopeManager />);

    expect(await screen.findAllByText('Pessoa Líder Fictícia')).toBeTruthy();
    expect(screen.getAllByText(/Mídia Fictícia/).length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Pessoa Coordenadora Fictícia/).length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Comunicação Fictícia/).length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Líder').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Coordenador(a)').length)
      .toBeGreaterThanOrEqual(1);
  });

  it('concede escopo de departamento e recarrega a lista', async () => {
    renderWithProviders(<ScopeManager />);
    await screen.findAllByText('Pessoa Líder Fictícia');

    fireEvent.change(screen.getByLabelText('Departamento'), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByLabelText('Pessoa'), {
      target: { value: '2' },
    });
    fireEvent.change(screen.getByLabelText('Papel'), {
      target: { value: 'COORDINATOR' },
    });
    const submit = screen.getByRole('button', { name: /conceder escopo/i });
    expect(hasMinimumTouchTarget(submit)).toBe(true);
    fireEvent.click(submit);

    await waitFor(() => {
      expect(apiMocks.createDepartmentRole).toHaveBeenCalledWith({
        department: 3,
        user: 2,
        role: 'COORDINATOR',
      });
    });
    expect(await screen.findByText('Escopo concedido.')).toBeTruthy();
    expect(apiMocks.listDepartmentRoles).toHaveBeenCalledTimes(2);
  });

  it('concede escopo de setor quando o tipo é setor', async () => {
    renderWithProviders(<ScopeManager />);
    await screen.findAllByText('Pessoa Líder Fictícia');

    fireEvent.change(screen.getByLabelText('Tipo de escopo'), {
      target: { value: 'sector' },
    });
    fireEvent.change(await screen.findByLabelText('Setor'), {
      target: { value: '5' },
    });
    fireEvent.change(screen.getByLabelText('Pessoa'), {
      target: { value: '4' },
    });
    fireEvent.change(screen.getByLabelText('Papel'), {
      target: { value: 'LEADER' },
    });
    fireEvent.click(screen.getByRole('button', { name: /conceder escopo/i }));

    await waitFor(() => {
      expect(apiMocks.createSectorRole).toHaveBeenCalledWith({
        sector: 5,
        user: 4,
        role: 'LEADER',
      });
    });
    expect(apiMocks.createDepartmentRole).not.toHaveBeenCalled();
  });

  it('valida os campos obrigatórios antes de chamar a API', async () => {
    renderWithProviders(<ScopeManager />);
    await screen.findAllByText('Pessoa Líder Fictícia');

    fireEvent.click(screen.getByRole('button', { name: /conceder escopo/i }));

    expect(
      await screen.findByText(/Escolha o tipo, o alvo, a pessoa e o papel/i),
    ).toBeTruthy();
    expect(apiMocks.createDepartmentRole).not.toHaveBeenCalled();
    expect(apiMocks.createSectorRole).not.toHaveBeenCalled();
  });

  it('impede alterar o próprio escopo na interface', async () => {
    renderWithProviders(<ScopeManager />);
    await screen.findAllByText('Pessoa Líder Fictícia');

    fireEvent.change(screen.getByLabelText('Departamento'), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByLabelText('Pessoa'), {
      target: { value: '1' },
    });
    fireEvent.change(screen.getByLabelText('Papel'), {
      target: { value: 'LEADER' },
    });

    expect(
      await screen.findByText(/Você não pode alterar o seu próprio escopo/i),
    ).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: /conceder escopo/i }) as
        HTMLButtonElement).disabled,
    ).toBe(true);
    expect(apiMocks.createDepartmentRole).not.toHaveBeenCalled();
  });

  it('remove escopo somente após confirmação', async () => {
    renderWithProviders(<ScopeManager />);
    await screen.findAllByText('Pessoa Líder Fictícia');

    fireEvent.click(
      screen.getByRole('button', {
        name: /Remover escopo de Pessoa Líder Fictícia em Mídia Fictícia/i,
      }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Remover escopo\?/i)).toBeTruthy();
    expect(apiMocks.deleteDepartmentRole).not.toHaveBeenCalled();

    fireEvent.click(
      within(dialog).getByRole('button', { name: /^Remover escopo$/i }),
    );

    await waitFor(() => {
      expect(apiMocks.deleteDepartmentRole).toHaveBeenCalledWith(11);
    });
    expect(await screen.findByText('Escopo removido.')).toBeTruthy();
    expect(apiMocks.listDepartmentRoles).toHaveBeenCalledTimes(2);
  });

  it('mostra erro calmo do backend sem vazar dados', async () => {
    apiMocks.createDepartmentRole.mockRejectedValue({
      status: 403,
      detail: 'Você não tem permissão para alterar este escopo.',
    });
    renderWithProviders(<ScopeManager />);
    await screen.findAllByText('Pessoa Líder Fictícia');

    fireEvent.change(screen.getByLabelText('Departamento'), {
      target: { value: '3' },
    });
    fireEvent.change(screen.getByLabelText('Pessoa'), {
      target: { value: '2' },
    });
    fireEvent.change(screen.getByLabelText('Papel'), {
      target: { value: 'LEADER' },
    });
    fireEvent.click(screen.getByRole('button', { name: /conceder escopo/i }));

    expect(
      await screen.findByText(
        'Você não tem permissão para alterar este escopo.',
      ),
    ).toBeTruthy();
  });

  it('mantém rótulos acessíveis nos campos e ações', async () => {
    renderWithProviders(<ScopeManager />);
    await screen.findAllByText('Pessoa Líder Fictícia');

    for (const label of ['Tipo de escopo', 'Departamento', 'Pessoa', 'Papel']) {
      expect(hasAccessibleName(screen.getByLabelText(label))).toBe(true);
    }
    screen.getAllByRole('button').forEach((button) => {
      expect(hasAccessibleName(button)).toBe(true);
    });
  });
});
