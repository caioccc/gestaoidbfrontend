import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { schedulingDepartmentListFixture } from '../../test/schedulingFixtures';

const mocks = vi.hoisted(() => ({
  createDepartment: vi.fn(),
  listSectors: vi.fn(),
}));

vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    createDepartment: mocks.createDepartment,
    listSectors: mocks.listSectors,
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

import CreateDepartmentModal from './CreateDepartmentModal';

describe('CreateDepartmentModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listSectors.mockResolvedValue([]);
    mocks.createDepartment.mockResolvedValue({
      ...schedulingDepartmentListFixture[0],
      id: 9,
      name: 'Acolhimento',
      color: '#2f9e44',
      active: true,
    });
  });

  it('pede nome e cor, sem as demais configurações', async () => {
    renderWithProviders(
      <CreateDepartmentModal
        opened
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );

    expect(
      await screen.findByText(/Informe o nome e a cor/i),
    ).toBeTruthy();
    expect(screen.getByLabelText(/Nome do departamento/i)).toBeTruthy();
    expect(
      screen.getByRole('radiogroup', { name: /Cor/i }),
    ).toBeTruthy();
    expect(screen.queryByRole('switch')).toBeNull();
    expect(screen.queryByText(/Período de planejamento/i)).toBeNull();
  });

  it('exige o nome antes de criar', async () => {
    const onCreated = vi.fn();
    renderWithProviders(
      <CreateDepartmentModal
        opened
        onClose={vi.fn()}
        onCreated={onCreated}
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /Criar departamento/i }),
    );

    expect(
      await screen.findByText(
        'Informe o nome do departamento para continuar.',
      ),
    ).toBeTruthy();
    expect(mocks.createDepartment).not.toHaveBeenCalled();
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('envia nome sem espaços, cor e setor opcional', async () => {
    mocks.listSectors.mockResolvedValue([
      { id: 7, name: 'Comunicação' },
    ]);
    const onCreated = vi.fn();
    const onClose = vi.fn();
    renderWithProviders(
      <CreateDepartmentModal
        opened
        onClose={onClose}
        onCreated={onCreated}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Nome do departamento/i), {
      target: { value: '  Acolhimento  ' },
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Verde' }));
    const sectorInput = await screen.findByRole('combobox', {
      name: /Setor/i,
    });
    fireEvent.click(sectorInput);
    fireEvent.click(await screen.findByText('Comunicação'));
    fireEvent.click(
      screen.getByRole('button', { name: /Criar departamento/i }),
    );

    await waitFor(() => {
      expect(mocks.createDepartment).toHaveBeenCalledWith({
        name: 'Acolhimento',
        color: '#2f9e44',
        sector: 7,
      });
    });
    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledWith(
        expect.objectContaining({ id: 9, name: 'Acolhimento' }),
      );
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('envia setor nulo quando não escolhido', async () => {
    renderWithProviders(
      <CreateDepartmentModal
        opened
        onClose={vi.fn()}
        onCreated={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Nome do departamento/i), {
      target: { value: 'Acolhimento' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Criar departamento/i }),
    );

    await waitFor(() => {
      expect(mocks.createDepartment).toHaveBeenCalledWith({
        name: 'Acolhimento',
        color: '#228be6',
        sector: null,
      });
    });
  });

  it('mantém o modal aberto com erro calmo quando a API recusa', async () => {
    mocks.createDepartment.mockRejectedValueOnce({
      detail: 'Já existe um departamento com este nome nesta igreja.',
      status: 400,
    });
    const onClose = vi.fn();
    renderWithProviders(
      <CreateDepartmentModal
        opened
        onClose={onClose}
        onCreated={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Nome do departamento/i), {
      target: { value: 'Mídia' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Criar departamento/i }),
    );

    expect(
      await screen.findByText(
        'Já existe um departamento com este nome nesta igreja.',
      ),
    ).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('fecha ao cancelar', () => {
    const onClose = vi.fn();
    renderWithProviders(
      <CreateDepartmentModal
        opened
        onClose={onClose}
        onCreated={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Cancelar/i }));

    expect(onClose).toHaveBeenCalled();
  });
});
