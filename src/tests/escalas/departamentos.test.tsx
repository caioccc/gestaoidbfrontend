import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { schedulingDepartmentListFixture } from '../../test/schedulingFixtures';

const apiMocks = vi.hoisted(() => ({
  listDepartments: vi.fn(),
  getDepartment: vi.fn(),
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
vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    listDepartments: apiMocks.listDepartments,
    getDepartment: apiMocks.getDepartment,
  },
  schedulingListItems: (data: unknown) =>
    Array.isArray(data)
      ? data
      : (data as { results: unknown[] }).results,
  toSchedulingApiError: (error: { status?: number }) => ({
    code: 'scheduling.request_failed',
    detail: 'Não foi possível concluir a operação.',
    status: error?.status ?? null,
  }),
}));

import EscalasDepartamentosPage from '../../pages/escalas/departamentos';

describe('lista de departamentos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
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
      name: /Ver departamento: Mídia Fictícia/i,
    });
    expect(mediaLink.getAttribute('href')).toBe(
      '/escalas/departamento/1',
    );
    expect(
      screen.getByRole('link', { name: /Ver departamento: Som Fictício/i })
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
    expect(screen.getByText('Estrutura · 1 grupo')).toBeTruthy();
    expect(screen.getByText('Liderança')).toBeTruthy();
    expect(screen.getByText('Liderança Fictícia')).toBeTruthy();
    expect(screen.getByTestId('department-leader-avatar-3')).toBeTruthy();
    expect(screen.getByText('Nenhuma pessoa nesta função ainda.')).toBeTruthy();
    expect(screen.getByText('Sem função no grupo')).toBeTruthy();
    expect(screen.getByText('Pessoa Geral Fictícia')).toBeTruthy();
    expect(screen.queryByText('Sem grupo')).toBeNull();
    expect(screen.queryByText('Sem função')).toBeNull();

    // Departamento com grupos: Pessoas começa fechado e abre ao clicar.
    const mediaToggle = screen.getByTestId('department-people-toggle-1');
    expect(mediaToggle.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Pessoa Sem Função Fictícia')).toBeNull();
    fireEvent.click(mediaToggle);
    expect(mediaToggle.getAttribute('aria-expanded')).toBe('true');
    expect(await screen.findByText('Pessoa Sem Função Fictícia')).toBeTruthy();
    expect(screen.getByTestId('department-people-panel-1').style.maxHeight)
      .toBe('280px');

    // Departamento sem grupos e com pessoas: ao abrir a estrutura, Pessoas
    // vem aberto porque há pessoas a mostrar.
    fireEvent.click(somStructure);
    const somToggle = screen.getByTestId('department-people-toggle-4');
    expect(somToggle.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByText('Pessoa do Som Fictícia')).toBeTruthy();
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
