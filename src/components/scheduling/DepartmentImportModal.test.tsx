import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { schedulingDepartmentDetailFixture } from '../../test/schedulingFixtures';

const apiMocks = vi.hoisted(() => ({
  previewImport: vi.fn(),
  commitImport: vi.fn(),
}));

vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    previewImport: apiMocks.previewImport,
    commitImport: apiMocks.commitImport,
  },
  toSchedulingApiError: () => ({
    code: 'scheduling.request_failed',
    detail: 'Não foi possível concluir a operação.',
    status: null,
  }),
}));

import DepartmentImportModal from './DepartmentImportModal';

describe('DepartmentImportModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.previewImport.mockResolvedValue({
      active_members: 2,
      with_account: 1,
      without_account: 1,
      already_linked: 0,
      suggested: [
        {
          member_id: 42,
          name: 'Pessoa Com Conta',
          has_account: true,
          suggested_function: 10,
        },
        {
          member_id: 43,
          name: 'Pessoa Sem Conta',
          has_account: false,
          suggested_function: null,
        },
      ],
    });
    apiMocks.commitImport.mockResolvedValue({ created: 1, skipped: 0 });
  });

  it('mostra a prévia simplificada e importa somente a seleção revisada', async () => {
    const onImported = vi.fn();
    renderWithProviders(
      <DepartmentImportModal
        opened
        onClose={vi.fn()}
        departmentId={1}
        functions={schedulingDepartmentDetailFixture.functions}
        teams={schedulingDepartmentDetailFixture.teams}
        onImported={onImported}
      />,
    );

    expect(await screen.findByText('Pessoa Com Conta')).toBeTruthy();
    expect(screen.getByText('Pessoa Sem Conta')).toBeTruthy();
    expect(screen.getByText('2 pessoas encontradas · 0 já adicionadas'))
      .toBeTruthy();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeTruthy();
    expect(screen.queryByText('Sem conta')).toBeNull();
    expect(screen.queryByText('Sem acesso ao app')).toBeNull();
    expect(screen.getByText('Sugestão: Fotografia · Câmera')).toBeTruthy();

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[2]);

    fireEvent.click(
      screen.getByRole('button', { name: /importar selecionados/i }),
    );

    expect(apiMocks.commitImport).toHaveBeenCalledWith(1, {
      member_ids: [43],
    });
    expect(await screen.findByText('Importação concluída.')).toBeTruthy();
    expect(onImported).toHaveBeenCalled();
    expect(apiMocks.previewImport).toHaveBeenCalledWith(1, {});
  });

  it('envia a função sugerida ao importar a pessoa selecionada', async () => {
    apiMocks.commitImport.mockResolvedValue({ created: 1, skipped: 0 });
    renderWithProviders(
      <DepartmentImportModal
        opened
        onClose={vi.fn()}
        departmentId={1}
        functions={schedulingDepartmentDetailFixture.functions}
        teams={schedulingDepartmentDetailFixture.teams}
      />,
    );

    expect(await screen.findByText('Pessoa Com Conta')).toBeTruthy();
    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[1]);
    fireEvent.click(
      screen.getByRole('button', { name: /importar selecionados/i }),
    );

    expect(apiMocks.commitImport).toHaveBeenCalledWith(1, {
      member_ids: [42],
      functions_by_member: { '42': [10] },
    });
  });

  it('filtra pelo nome e vincula a seleção ao grupo escolhido', async () => {
    apiMocks.commitImport.mockResolvedValue({ created: 1, skipped: 0 });
    renderWithProviders(
      <DepartmentImportModal
        opened
        onClose={vi.fn()}
        departmentId={1}
        teams={[
          {
            id: 9,
            department: 1,
            name: 'Siloé',
            is_active: true,
            sort_order: 0,
          },
        ]}
        fixedTeamId={9}
      />,
    );

    expect(await screen.findByText('Pessoa Com Conta')).toBeTruthy();
    expect(screen.getByText(/Siloé/)).toBeTruthy();
    fireEvent.change(
      screen.getByPlaceholderText('Buscar pelo nome'),
      { target: { value: 'Sem Conta' } },
    );
    expect(screen.queryByText('Pessoa Com Conta')).toBeNull();
    expect(screen.getByText('Pessoa Sem Conta')).toBeTruthy();
    fireEvent.click(screen.getAllByRole('checkbox')[1]);
    fireEvent.click(
      screen.getByRole('button', { name: /importar selecionados/i }),
    );

    expect(apiMocks.commitImport).toHaveBeenCalledWith(1, {
      member_ids: [43],
      team: 9,
    });
  });
});
