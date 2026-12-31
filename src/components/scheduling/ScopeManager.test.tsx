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
  getDepartment: vi.fn(),
  listSectors: vi.fn(),
  listDepartmentRoles: vi.fn(),
  listSectorRoles: vi.fn(),
  searchScopeUsers: vi.fn(),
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

vi.mock('next/link', async () => {
  const ReactModule = await import('react');
  return {
    default: ({
      href,
      children,
      ...props
    }: {
      href: string;
      children: React.ReactNode;
    }) =>
      ReactModule.createElement('a', { href, ...props }, children),
  };
});

vi.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 1, name: 'Gestão Fictícia' } }),
}));

import ScopeManager from './ScopeManager';

const USERS = [
  { id: 1, name: 'Gestão Fictícia', photo_url: null },
  {
    id: 2,
    name: 'Pessoa Líder Fictícia',
    photo_url: 'https://exemplo.invalid/foto.jpg',
  },
  { id: 4, name: 'Pessoa Coordenadora Fictícia', photo_url: null },
];

const DEPARTMENT_ROLE = {
  id: 11,
  department: 3,
  department_name: 'Mídia Fictícia',
  user: 2,
  user_name: 'Pessoa Líder Fictícia',
  user_photo_url: 'https://exemplo.invalid/lider.jpg',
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
  user_photo_url: null,
  role: 'COORDINATOR',
  role_label: 'Coordenador(a)',
  is_active: true,
};

async function chooseOption(label: string, optionName: string, search?: string) {
  const combobox = screen.getByRole('combobox', { name: label });
  fireEvent.click(combobox);
  if (search) {
    fireEvent.change(combobox, { target: { value: search } });
  }
  let option: HTMLElement | undefined;
  await waitFor(() => {
    option = Array.from(
      document.querySelectorAll<HTMLElement>('[data-combobox-option]'),
    ).find((element) => element.textContent?.trim() === optionName);
    expect(option).toBeTruthy();
  });
  fireEvent.click(option as HTMLElement);
}

async function searchAndPickPerson(name: string, query = 'Pessoa') {
  fireEvent.change(screen.getByLabelText('Pessoa'), {
    target: { value: query },
  });
  const result = await screen.findByRole('button', { name });
  fireEvent.click(result);
}

describe('ScopeManager', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.listDepartments.mockResolvedValue([
      { id: 3, name: 'Mídia Fictícia' },
      { id: 4, name: 'Louvor Fictício' },
    ]);
    apiMocks.getDepartment.mockImplementation(async (id: number) => {
      if (id === 3) {
        return {
          id: 3,
          name: 'Mídia Fictícia',
          color: '#228be6',
          active: true,
          planning_period: 'MONTH',
          confirmation_required: true,
          leaders: [{
            id: 2,
            name: 'Pessoa Líder Fictícia',
            photo_url: 'https://exemplo.invalid/foto.jpg',
          }],
          teams: [{
            id: 2,
            department: 3,
            name: 'Câmera',
            is_active: true,
            sort_order: 0,
            leaders: [{
              id: 4,
              name: 'Pessoa Coordenadora Fictícia',
            }],
          }],
        };
      }
      return {
        id: 4,
        name: 'Louvor Fictício',
        active: true,
        planning_period: 'MONTH',
        confirmation_required: true,
        leaders: [],
        teams: [],
      };
    });
    apiMocks.listSectors.mockResolvedValue([
      { id: 5, name: 'Comunicação Fictícia' },
    ]);
    apiMocks.listDepartmentRoles.mockResolvedValue([DEPARTMENT_ROLE]);
    apiMocks.listSectorRoles.mockResolvedValue([SECTOR_ROLE]);
    apiMocks.searchScopeUsers.mockImplementation(
      async (term: string) => USERS.filter((user) => (
        user.name.toLowerCase().includes(term.trim().toLowerCase())
      )),
    );
    apiMocks.createDepartmentRole.mockResolvedValue({ ...DEPARTMENT_ROLE, id: 20 });
    apiMocks.createSectorRole.mockResolvedValue({ ...SECTOR_ROLE, id: 21 });
    apiMocks.deleteDepartmentRole.mockResolvedValue(undefined);
    apiMocks.deleteSectorRole.mockResolvedValue(undefined);
  });

  it('lista os escopos concedidos em linhas compactas com foto', async () => {
    renderWithProviders(<ScopeManager />);

    expect((await screen.findAllByText('Pessoa Líder Fictícia')).length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Mídia Fictícia/).length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Pessoa Coordenadora Fictícia/).length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Comunicação Fictícia/).length)
      .toBeGreaterThanOrEqual(1);
    expect(document.querySelector(
      'img[src="https://exemplo.invalid/lider.jpg"]',
    )).toBeTruthy();
    expect(apiMocks.searchScopeUsers).not.toHaveBeenCalled();
  });

  it('busca a pessoa cadastrada ao digitar, com foto e sem enumerar vazio', async () => {
    renderWithProviders(<ScopeManager />);
    await screen.findAllByText('Pessoa Líder Fictícia');

    expect(apiMocks.searchScopeUsers).not.toHaveBeenCalled();
    expect(screen.getByText('Somente pessoas cadastradas na igreja.'))
      .toBeTruthy();
    fireEvent.change(screen.getByLabelText('Pessoa'), {
      target: { value: 'Líder' },
    });

    const result = await screen.findByRole('button', {
      name: 'Pessoa Líder Fictícia',
    });
    expect(apiMocks.searchScopeUsers).toHaveBeenCalledWith('Líder');
    expect(document.querySelector(
      'img[src="https://exemplo.invalid/foto.jpg"]',
    )).toBeTruthy();
    expect(hasMinimumTouchTarget(result)).toBe(true);

    fireEvent.change(screen.getByLabelText('Pessoa'), {
      target: { value: '' },
    });
    expect(
      screen.queryByRole('button', { name: 'Pessoa Líder Fictícia' }),
    ).toBeNull();
  });

  it('permite pesquisar no alvo e no papel antes de escolher', async () => {
    renderWithProviders(<ScopeManager />);
    await screen.findAllByText('Pessoa Líder Fictícia');

    await chooseOption(
      'Departamento ou setor', 'Comunicação Fictícia', 'Comunicação',
    );
    await chooseOption('Papel', 'Coordenador(a)', 'Coord');

    expect(
      (screen.getByRole('combobox', {
        name: 'Departamento ou setor',
      }) as HTMLInputElement).value,
    ).toBe('Comunicação Fictícia');
    expect(
      (screen.getByRole('combobox', { name: 'Papel' }) as HTMLInputElement)
        .value,
    ).toBe('Coordenador(a)');
  });

  it('concede escopo de departamento com poucos passos e recarrega a lista', async () => {
    renderWithProviders(<ScopeManager />);
    await screen.findAllByText('Pessoa Líder Fictícia');

    await chooseOption('Departamento ou setor', 'Mídia Fictícia', 'Mídia');
    await chooseOption('Papel', 'Coordenador(a)', 'Coord');
    await searchAndPickPerson('Pessoa Líder Fictícia');

    expect((await screen.findAllByText('Pessoa Líder Fictícia')).length)
      .toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('button', { name: 'Trocar' })).toBeTruthy();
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

  it('concede escopo de setor escolhendo o setor na mesma busca', async () => {
    renderWithProviders(<ScopeManager />);
    await screen.findAllByText('Pessoa Líder Fictícia');

    await chooseOption(
      'Departamento ou setor', 'Comunicação Fictícia', 'Comunicação',
    );
    await searchAndPickPerson(
      'Pessoa Coordenadora Fictícia', 'Coordenadora',
    );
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

    await chooseOption('Departamento ou setor', 'Mídia Fictícia', 'Mídia');
    await searchAndPickPerson('Gestão Fictícia', 'Gestão');

    expect(
      await screen.findByText(/Você não pode alterar o seu próprio escopo/i),
    ).toBeTruthy();
    expect(
      (screen.getByRole('button', { name: /conceder escopo/i }) as
        HTMLButtonElement).disabled,
    ).toBe(true);
    expect(apiMocks.createDepartmentRole).not.toHaveBeenCalled();
  });

  it('avisa antes do envio quando a pessoa já tem aquele papel no alvo', async () => {
    renderWithProviders(<ScopeManager />);
    await screen.findAllByText('Pessoa Líder Fictícia');

    await chooseOption('Departamento ou setor', 'Mídia Fictícia', 'Mídia');
    await searchAndPickPerson('Pessoa Líder Fictícia');

    expect(
      await screen.findByText(
        'Esta pessoa já tem este papel neste departamento.',
      ),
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
        name: /Remover Líder de Pessoa Líder Fictícia em Mídia Fictícia/i,
      }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(
      'Remover escopo de Pessoa Líder Fictícia?',
    )).toBeTruthy();
    expect(within(dialog).getByText(
      'O papel de Líder em Mídia Fictícia será removido.',
    )).toBeTruthy();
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

    await chooseOption('Departamento ou setor', 'Mídia Fictícia', 'Mídia');
    await chooseOption('Papel', 'Secretariado', 'Secret');
    await searchAndPickPerson('Pessoa Coordenadora Fictícia', 'Coordenadora');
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

    for (const label of ['Departamento ou setor', 'Papel']) {
      expect(screen.getByRole('combobox', { name: label })).toBeTruthy();
    }
    expect(screen.getByRole('textbox', { name: 'Pessoa' })).toBeTruthy();
    screen.getAllByRole('button').forEach((button) => {
      expect(hasAccessibleName(button)).toBe(true);
    });
  });

  it('integra os departamentos e grupos à lista, com remoção e atalho para a Estrutura', async () => {
    renderWithProviders(<ScopeManager />);
    await screen.findAllByText('Pessoa Líder Fictícia');

    expect(screen.queryByRole('region', { name: 'Organograma' })).toBeNull();
    const section = screen.getByRole('region', {
      name: 'Lideranças e escopos',
    });
    const mediaCard = within(section).getByRole('article', {
      name: 'Mídia Fictícia',
    });
    expect(within(mediaCard).getByText('Liderança')).toBeTruthy();
    expect(within(mediaCard).getAllByText('Pessoa Líder Fictícia').length)
      .toBeGreaterThanOrEqual(1);
    expect(within(mediaCard).getByText('Câmera')).toBeTruthy();
    expect(within(mediaCard).getByText('Pessoa Coordenadora Fictícia'))
      .toBeTruthy();
    const removeButton = within(mediaCard).getByRole('button', {
      name: 'Remover Líder de Pessoa Líder Fictícia em Mídia Fictícia',
    });
    expect(hasMinimumTouchTarget(removeButton)).toBe(true);
    const shortcut = within(mediaCard).getByRole('link', {
      name: 'Abrir departamento: Mídia Fictícia',
    });
    expect(shortcut.getAttribute('href')).toBe(
      '/escalas/departamento/3?tab=structure',
    );

    const sectorCard = within(section).getByRole('article', {
      name: 'Setor: Comunicação Fictícia',
    });
    expect(within(sectorCard).getByText('Pessoa Coordenadora Fictícia'))
      .toBeTruthy();
    expect(within(sectorCard).getByRole('button', {
      name: /Remover Coordenador\(a\) de Pessoa Coordenadora Fictícia/,
    })).toBeTruthy();
  });
});
