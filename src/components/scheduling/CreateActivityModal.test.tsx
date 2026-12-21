import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { schedulingActivityDetailFixture } from '../../test/schedulingFixtures';

const mocks = vi.hoisted(() => ({
  createActivity: vi.fn(),
  listDepartments: vi.fn(),
  getDepartment: vi.fn(),
}));

vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    createActivity: mocks.createActivity,
    listDepartments: mocks.listDepartments,
    getDepartment: mocks.getDepartment,
  },
  schedulingListItems: (data: unknown) => data,
  toSchedulingApiError: () => ({
    code: 'scheduling.request_failed',
    detail: 'Não foi possível concluir a operação.',
    status: null,
  }),
}));

import CreateActivityModal from './CreateActivityModal';

describe('CreateActivityModal', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.createActivity.mockResolvedValue(schedulingActivityDetailFixture);
    mocks.listDepartments.mockResolvedValue([]);
  });

  it('usa linguagem de atividade e marca Fim como opcional', () => {
    renderWithProviders(
      <CreateActivityModal
        opened
        onClose={vi.fn()}
        onCreated={vi.fn()}
        defaultDate="2026-12-13"
        allowServiceRoles
      />,
    );

    expect(screen.getByText(
      /quando fizer sentido para esta atividade/i,
    )).toBeTruthy();
    expect(screen.getByLabelText('Fim (opcional)')).toBeTruthy();
  });

  it('inclui Dirigente por padrão ao ligar funções de culto e permite remover', async () => {
    renderWithProviders(
      <CreateActivityModal
        opened
        onClose={vi.fn()}
        onCreated={vi.fn()}
        defaultDate="2026-12-13"
        allowServiceRoles
      />,
    );

    fireEvent.click(
      screen.getByRole('switch', { name: /funções de culto/i }),
    );
    expect(await screen.findByDisplayValue('Dirigente')).toBeTruthy();
    expect(
      screen.getByRole('button', { name: /remover função de culto/i }),
    ).toBeTruthy();
  });

  it('exige título antes de salvar', async () => {
    const onCreated = vi.fn();
    renderWithProviders(
      <CreateActivityModal
        opened
        onClose={vi.fn()}
        onCreated={onCreated}
        defaultDate="2026-12-13"
      />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /salvar atividade/i }),
    );

    expect(
      await screen.findByText(
        'Não foi possível criar a atividade. Tente novamente.',
      ),
    ).toBeTruthy();
    expect(mocks.createActivity).not.toHaveBeenCalled();
    expect(onCreated).not.toHaveBeenCalled();
  });

  it('envia os dados e fecha ao criar', async () => {
    const onCreated = vi.fn();
    const onClose = vi.fn();
    renderWithProviders(
      <CreateActivityModal
        opened
        onClose={onClose}
        onCreated={onCreated}
        defaultDate="2026-12-13"
      />,
    );

    fireEvent.change(screen.getByLabelText(/Título/), {
      target: { value: 'Atividade Nova Fictícia' },
    });
    fireEvent.change(screen.getByLabelText(/Início/), {
      target: { value: '19:00' },
    });
    fireEvent.change(screen.getByLabelText(/Fim/), {
      target: { value: '20:00' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /salvar atividade/i }),
    );

    await waitFor(() => {
      expect(mocks.createActivity).toHaveBeenCalledWith({
        date: '2026-12-13',
        title: 'Atividade Nova Fictícia',
        start_time: '19:00',
        end_time: '20:00',
        requires_scale: true,
      });
    });
    await waitFor(() => {
      expect(onCreated).toHaveBeenCalledWith(
        schedulingActivityDetailFixture,
      );
    });
    expect(onClose).toHaveBeenCalled();
  });

  it('permite criar uma atividade sem escala', async () => {
    renderWithProviders(
      <CreateActivityModal
        opened
        onClose={vi.fn()}
        onCreated={vi.fn()}
        defaultDate="2026-12-13"
      />,
    );

    fireEvent.change(screen.getByLabelText(/Título/), {
      target: { value: 'Aviso Geral Fictício' },
    });
    fireEvent.click(
      screen.getByRole('switch', { name: /precisa de escala/i }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: /salvar atividade/i }),
    );

    await waitFor(() => {
      expect(mocks.createActivity).toHaveBeenCalledWith(
        expect.objectContaining({ requires_scale: false }),
      );
    });
  });

  it('mantém o modal aberto com erro calmo quando a API falha', async () => {
    const onClose = vi.fn();
    mocks.createActivity.mockRejectedValueOnce(new Error('falhou'));
    renderWithProviders(
      <CreateActivityModal
        opened
        onClose={onClose}
        onCreated={vi.fn()}
        defaultDate="2026-12-13"
      />,
    );

    fireEvent.change(screen.getByLabelText(/Título/), {
      target: { value: 'Atividade Nova Fictícia' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /salvar atividade/i }),
    );

    expect(
      await screen.findByText(
        'Não foi possível criar a atividade. Tente novamente.',
      ),
    ).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('fecha ao cancelar', () => {
    const onClose = vi.fn();
    renderWithProviders(
      <CreateActivityModal
        opened
        onClose={onClose}
        onCreated={vi.fn()}
        defaultDate="2026-12-13"
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /cancelar/i }));

    expect(onClose).toHaveBeenCalled();
  });
});
