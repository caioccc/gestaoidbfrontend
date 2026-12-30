import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { schedulingDepartmentListFixture } from '../../test/schedulingFixtures';

const apiMocks = vi.hoisted(() => ({
  listDepartments: vi.fn(),
  getDepartment: vi.fn(),
  createDepartment: vi.fn(),
  updateDepartment: vi.fn(),
  deleteDepartment: vi.fn(),
  deleteDepartmentPermanently: vi.fn(),
  listSectors: vi.fn(),
}));

const authState = vi.hoisted(() => ({
  current: null as { is_staff?: boolean; role?: string | null } | null,
}));

const mediaDetailFixture = {
  ...schedulingDepartmentListFixture[0],
  leaders: [{ id: 3, name: 'Liderança Fictícia' }],
  teams: [
    {
      id: 2,
      department: 1,
      name: 'Câmera',
      is_active: true,
      sort_order: 0,
    },
  ],
  functions: [
    {
      id: 10,
      department: 1,
      team: 2,
      name: 'Fotografia',
      is_active: true,
      sort_order: 0,
    },
    {
      id: 11,
      department: 1,
      team: 2,
      name: 'Transmissão',
      is_active: true,
      sort_order: 1,
    },
  ],
  collaborators: [
    {
      id: 7,
      department: 1,
      member: 42,
      name: 'Pessoa Fictícia',
      source: 'MEMBER',
      has_account: true,
      is_active: true,
      photo_url: 'https://exemplo.invalid/foto.jpg',
      functions: [
        {
          id: 1,
          function: 10,
          function_name: 'Fotografia',
          is_primary: true,
          is_active: true,
        },
      ],
    },
    {
      id: 8,
      department: 1,
      member: 43,
      name: 'Pessoa Sem Função Fictícia',
      source: 'MEMBER',
      has_account: true,
      is_active: true,
      photo_url: null,
      functions: [],
    },
    {
      id: 10,
      department: 1,
      team: 2,
      team_name: 'Câmera',
      member: 45,
      name: 'Pessoa Geral Fictícia',
      source: 'MEMBER',
      has_account: true,
      is_active: true,
      photo_url: null,
      functions: [],
    },
  ],
};

const somDetailFixture = {
  ...schedulingDepartmentListFixture[1],
  teams: [],
  functions: [],
  collaborators: [
    {
      id: 9,
      department: 4,
      member: 44,
      name: 'Pessoa do Som Fictícia',
      source: 'MEMBER',
      has_account: true,
      is_active: true,
      photo_url: null,
      functions: [],
    },
  ],
};

vi.mock('next/router', () => ({
  useRouter: () => ({
    pathname: '/escalas/departamentos',
    query: {},
    push: vi.fn(),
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
    }) => ReactModule.createElement('a', { href, ...props }, children),
  };
});
vi.mock('../../components/AuthGuard', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('../../components/Layout', () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('../../contexts/AuthContext', async (importOriginal) => {
  const actual = await importOriginal<
    typeof import('../../contexts/AuthContext')
  >();
  return {
    ...actual,
    useAuth: () => ({ user: authState.current }),
  };
});
vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    listDepartments: apiMocks.listDepartments,
    getDepartment: apiMocks.getDepartment,
    createDepartment: apiMocks.createDepartment,
    updateDepartment: apiMocks.updateDepartment,
    deleteDepartment: apiMocks.deleteDepartment,
    deleteDepartmentPermanently: apiMocks.deleteDepartmentPermanently,
    listSectors: apiMocks.listSectors,
  },
  schedulingListItems: (data: unknown) =>
    Array.isArray(data)
      ? data
      : (data as { results: unknown[] }).results,
  toSchedulingApiError: (error: { detail?: string; status?: number }) => ({
    code: 'scheduling.request_failed',
    detail: error?.detail ?? 'Não foi possível concluir a operação.',
    status: error?.status ?? null,
  }),
}));

import EscalasDepartamentosPage from '../../pages/escalas/departamentos';

describe('lista de departamentos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authState.current = null;
    apiMocks.listSectors.mockResolvedValue([]);
    apiMocks.listDepartments.mockResolvedValue(
      schedulingDepartmentListFixture,
    );
    apiMocks.getDepartment.mockImplementation((id: number) =>
      Promise.resolve(
        id === 1 ? mediaDetailFixture : somDetailFixture,
      ),
    );
  });

  it('lista os departamentos visíveis com link para cada um', async () => {
    renderWithProviders(<EscalasDepartamentosPage />);

    expect(
      await screen.findByRole('heading', { name: /Departamentos/i }),
    ).toBeTruthy();
    expect(await screen.findByText('Mídia Fictícia')).toBeTruthy();
    expect(screen.getByText('Som Fictício')).toBeTruthy();

    const mediaLink = screen.getByRole('link', {
      name: /Abrir departamento: Mídia Fictícia/i,
    });
    expect(mediaLink.getAttribute('href')).toBe(
      '/escalas/departamento/1',
    );
    expect(
      screen.getByRole('link', { name: /Abrir departamento: Som Fictício/i })
        .getAttribute('href'),
    ).toBe('/escalas/departamento/4');
    expect(screen.queryByText('Pode gerenciar a escala')).toBeNull();
    expect(screen.queryByText('Somente leitura')).toBeNull();
    expect(screen.queryByText('5 pessoas')).toBeNull();
    expect(screen.queryByText('3 pessoas')).toBeNull();
    expect(apiMocks.listDepartments).toHaveBeenCalledTimes(1);
    expect(apiMocks.getDepartment).toHaveBeenCalledWith(1);
    expect(apiMocks.getDepartment).toHaveBeenCalledWith(4);

    // Estrutura começa recolhida por padrão.
    expect(screen.queryByText('Câmera')).toBeNull();
    const mediaStructure = screen.getByRole('button', {
      name: /Ver estrutura: Mídia Fictícia/i,
    });
    expect(mediaStructure.getAttribute('aria-expanded')).toBe('false');
    const somStructure = screen.getByRole('button', {
      name: /Ver estrutura: Som Fictício/i,
    });
    expect(somStructure.getAttribute('aria-expanded')).toBe('false');

    fireEvent.click(mediaStructure);
    expect(mediaStructure.getAttribute('aria-expanded')).toBe('true');
    expect(await screen.findByText('Câmera')).toBeTruthy();
    expect(screen.getByText('Fotografia')).toBeTruthy();
    expect(screen.getByText('Pessoa Fictícia')).toBeTruthy();
    const avatar = screen.getByTestId('department-person-avatar-7');
    expect(avatar.querySelector('img')?.getAttribute('src'))
      .toBe('https://exemplo.invalid/foto.jpg');
    // Pessoas em lista vertical (um nome embaixo do outro), sem chips.
    const personRow = screen.getByText('Pessoa Fictícia').closest('li');
    expect(personRow?.className).not.toContain('sched-pick-chip');
    const personList = personRow?.closest('ul') as HTMLElement | null;
    expect(personList?.style.gridTemplateColumns).toBe('');
    expect(screen.getByText('Estrutura · 1 grupo')).toBeTruthy();
    expect(screen.getByText('Liderança')).toBeTruthy();
    expect(screen.getByText('Liderança Fictícia')).toBeTruthy();
    expect(screen.getByTestId('department-leader-avatar-3')).toBeTruthy();
    expect(screen.getByText('Nenhuma pessoa nesta função ainda.')).toBeTruthy();
    expect(screen.getByText('Sem função definida')).toBeTruthy();
    expect(screen.getByText('Pessoa Geral Fictícia')).toBeTruthy();
    expect(screen.queryByText('Sem grupo')).toBeNull();
    expect(screen.queryByText('Sem função')).toBeNull();

    // A lista não repete o acordeão "Pessoas": a estrutura já mostra as
    // pessoas por função/grupo.
    expect(screen.queryByTestId('department-people-toggle-1')).toBeNull();
    expect(screen.queryByTestId('department-people-panel-1')).toBeNull();
    expect(screen.queryByText('Pessoa Sem Função Fictícia')).toBeNull();

    // Departamento sem grupos nem funções mostra uma linha calma no lugar
    // do antigo bloco de pessoas.
    fireEvent.click(somStructure);
    expect(
      await screen.findByText(
        'Este departamento ainda não tem grupos ou funções cadastradas.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText('Pessoa do Som Fictícia')).toBeNull();
  });

  it('ordena os departamentos por nome, sem diferenciar maiúsculas', async () => {
    apiMocks.listDepartments.mockResolvedValue([
      schedulingDepartmentListFixture[1],
      schedulingDepartmentListFixture[0],
    ]);

    renderWithProviders(<EscalasDepartamentosPage />);

    await screen.findByText('Mídia Fictícia');
    const headings = screen.getAllByRole('heading', { level: 3 })
      .map((heading) => heading.textContent);
    expect(headings).toEqual(['Mídia Fictícia', 'Som Fictício']);
  });

  it('mostra estado vazio quando não há departamentos', async () => {
    apiMocks.listDepartments.mockResolvedValue([]);

    renderWithProviders(<EscalasDepartamentosPage />);

    expect(
      await screen.findByText(/Nenhum departamento disponível/i),
    ).toBeTruthy();
  });

  it('explica com calma quando a pessoa não pode ver departamentos', async () => {
    apiMocks.listDepartments.mockRejectedValue({ status: 403 });

    renderWithProviders(<EscalasDepartamentosPage />);

    expect(
      await screen.findByText(/Seus departamentos ficam em Minhas escalas/i),
    ).toBeTruthy();
    const alert = screen.getByRole('alert');
    expect(
      within(alert)
        .getByRole('link', { name: /Minhas escalas/i })
        .getAttribute('href'),
    ).toBe('/escalas/minhas');
  });

  it('permite tentar novamente após erro de carregamento', async () => {
    apiMocks.listDepartments
      .mockRejectedValueOnce(new Error('network'))
      .mockResolvedValueOnce(schedulingDepartmentListFixture);

    renderWithProviders(<EscalasDepartamentosPage />);

    fireEvent.click(
      await screen.findByRole('button', { name: /Tentar novamente/i }),
    );
    expect(await screen.findByText('Mídia Fictícia')).toBeTruthy();
    expect(apiMocks.listDepartments).toHaveBeenCalledTimes(2);
  });
});

describe('lista de departamentos — gestão da igreja', () => {
  const inactiveDepartment = {
    ...schedulingDepartmentListFixture[1],
    id: 12,
    name: 'Departamento Inativo Fictício',
    active: false,
  };

  const mockDetails = (extra: Record<number, unknown> = {}) => {
    apiMocks.getDepartment.mockImplementation((id: number) => {
      if (extra[id]) return Promise.resolve(extra[id]);
      return Promise.resolve(
        id === 1 ? mediaDetailFixture : somDetailFixture,
      );
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    authState.current = { is_staff: false, role: 'SECRETARIA' };
    apiMocks.listDepartments.mockResolvedValue(
      schedulingDepartmentListFixture,
    );
    mockDetails();
    apiMocks.listSectors.mockResolvedValue([]);
    apiMocks.updateDepartment.mockResolvedValue({});
    apiMocks.deleteDepartment.mockResolvedValue(undefined);
    apiMocks.deleteDepartmentPermanently.mockResolvedValue(undefined);
  });

  it('mostra Novo departamento para ADMIN, Secretaria, Admin Técnico e Pastor', async () => {
    const users = [
      { is_staff: false, role: 'SECRETARIA' },
      { is_staff: false, role: 'ADMIN_TECNICO' },
      { is_staff: false, role: 'PASTOR' },
      { is_staff: true, role: null },
    ];
    for (const user of users) {
      authState.current = user;
      const { unmount } = renderWithProviders(<EscalasDepartamentosPage />);
      expect(
        await screen.findByRole('button', { name: /Novo departamento/i }),
      ).toBeTruthy();
      unmount();
    }
  });

  it('não mostra ações de gestão para liderança ou voluntário', async () => {
    apiMocks.listDepartments.mockResolvedValue([
      schedulingDepartmentListFixture[0],
      inactiveDepartment,
    ]);
    mockDetails({
      12: {
        ...somDetailFixture,
        id: 12,
        name: 'Departamento Inativo Fictício',
        active: false,
      },
    });
    authState.current = { is_staff: false, role: 'MEMBRO' };

    renderWithProviders(<EscalasDepartamentosPage />);

    expect(await screen.findByText('Mídia Fictícia')).toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Novo departamento/i }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Desativar departamento/i }),
    ).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: /Departamentos desativados \(1\)/i }),
    );
    expect(await screen.findByText('Departamento Inativo Fictício'))
      .toBeTruthy();
    expect(
      screen.queryByRole('button', { name: /Reativar departamento/i }),
    ).toBeNull();
    expect(
      screen.queryByRole('button', { name: /Excluir definitivamente/i }),
    ).toBeNull();
  });

  it('cria departamento, recarrega a lista e oferece abrir o criado', async () => {
    const created = {
      ...schedulingDepartmentListFixture[0],
      id: 9,
      name: 'Acolhimento',
      color: '#2f9e44',
      active: true,
      teams: [],
      functions: [],
      collaborators: [],
    };
    apiMocks.listDepartments
      .mockResolvedValueOnce(schedulingDepartmentListFixture)
      .mockResolvedValueOnce([...schedulingDepartmentListFixture, created]);
    mockDetails({ 9: created });
    apiMocks.createDepartment.mockResolvedValue(created);

    renderWithProviders(<EscalasDepartamentosPage />);

    await screen.findByText('Mídia Fictícia');
    fireEvent.click(
      screen.getByRole('button', { name: /Novo departamento/i }),
    );
    expect(
      await screen.findByText(/Informe o nome e a cor/i),
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Nome do departamento/i), {
      target: { value: 'Acolhimento' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Criar departamento/i }),
    );

    await waitFor(() => {
      expect(apiMocks.createDepartment).toHaveBeenCalledWith({
        name: 'Acolhimento',
        color: '#228be6',
        sector: null,
      });
    });
    expect(
      await screen.findByText('Departamento Acolhimento criado.'),
    ).toBeTruthy();
    await waitFor(() => {
      expect(apiMocks.listDepartments).toHaveBeenCalledTimes(2);
    });
    const links = await screen.findAllByRole('link', {
      name: /Abrir departamento: Acolhimento/i,
    });
    expect(
      links.some(
        (link) => link.getAttribute('href') === '/escalas/departamento/9',
      ),
    ).toBe(true);
  });

  it('confirma e desativa um departamento ativo', async () => {
    renderWithProviders(<EscalasDepartamentosPage />);

    await screen.findByText('Mídia Fictícia');
    fireEvent.click(
      screen.getByRole('button', {
        name: /Desativar departamento: Mídia Fictícia/i,
      }),
    );
    expect(
      await screen.findByText('Desativar o departamento Mídia Fictícia?'),
    ).toBeTruthy();
    const dialog = screen.getByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Desativar' }),
    );

    await waitFor(() => {
      expect(apiMocks.deleteDepartment).toHaveBeenCalledWith(1);
    });
    expect(
      await screen.findByText('Departamento Mídia Fictícia desativado.'),
    ).toBeTruthy();
    await waitFor(() => {
      expect(apiMocks.listDepartments).toHaveBeenCalledTimes(2);
    });
  });

  it('mostra departamentos desativados e permite reativar', async () => {
    apiMocks.listDepartments.mockResolvedValue([
      schedulingDepartmentListFixture[0],
      inactiveDepartment,
    ]);
    mockDetails({
      12: {
        ...somDetailFixture,
        id: 12,
        name: 'Departamento Inativo Fictício',
        active: false,
      },
    });

    renderWithProviders(<EscalasDepartamentosPage />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: /Departamentos desativados \(1\)/i,
      }),
    );
    expect(await screen.findByText('Departamento Inativo Fictício'))
      .toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', {
        name: /Reativar departamento: Departamento Inativo Fictício/i,
      }),
    );

    await waitFor(() => {
      expect(apiMocks.updateDepartment).toHaveBeenCalledWith(12, {
        is_active: true,
      });
    });
    expect(
      await screen.findByText(
        'Departamento Departamento Inativo Fictício reativado.',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(apiMocks.listDepartments).toHaveBeenCalledTimes(2);
    });
  });

  it('confirma a exclusão definitiva de um departamento desativado', async () => {
    apiMocks.listDepartments.mockResolvedValue([
      schedulingDepartmentListFixture[0],
      inactiveDepartment,
    ]);
    mockDetails({
      12: {
        ...somDetailFixture,
        id: 12,
        name: 'Departamento Inativo Fictício',
        active: false,
      },
    });

    renderWithProviders(<EscalasDepartamentosPage />);

    fireEvent.click(
      await screen.findByRole('button', {
        name: /Departamentos desativados \(1\)/i,
      }),
    );
    fireEvent.click(
      await screen.findByRole('button', {
        name: /Excluir definitivamente o departamento: Departamento Inativo Fictício/i,
      }),
    );
    expect(
      await screen.findByText(
        'Excluir definitivamente o departamento Departamento Inativo Fictício?',
      ),
    ).toBeTruthy();
    const dialog = screen.getByRole('dialog');
    fireEvent.click(
      within(dialog).getByRole('button', { name: 'Excluir definitivamente' }),
    );

    await waitFor(() => {
      expect(apiMocks.deleteDepartmentPermanently).toHaveBeenCalledWith(12);
    });
    expect(
      await screen.findByText(
        'Departamento Departamento Inativo Fictício excluído definitivamente.',
      ),
    ).toBeTruthy();
    await waitFor(() => {
      expect(apiMocks.listDepartments).toHaveBeenCalledTimes(2);
    });
  });
});
