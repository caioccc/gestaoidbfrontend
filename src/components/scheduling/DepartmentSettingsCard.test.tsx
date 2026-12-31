import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import type { SchedulingDepartment } from '../../types/scheduling';

const mocks = vi.hoisted(() => ({
  updateDepartment: vi.fn(),
}));

vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    updateDepartment: mocks.updateDepartment,
  },
  toSchedulingApiError: (error: { detail?: string; status?: number }) => ({
    code: 'scheduling.request_failed',
    detail: error?.detail ?? 'Não foi possível concluir a operação.',
    status: error?.status ?? null,
  }),
}));

import DepartmentSettingsCard from './DepartmentSettingsCard';

const department = {
  id: 7,
  name: 'Mídia Fictícia',
  color: '#123456',
  active: true,
  planning_period: 'MONTH',
  confirmation_required: true,
} as SchedulingDepartment;

describe('DepartmentSettingsCard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('permite editar identidade, cor personalizada, regras e salvar', async () => {
    mocks.updateDepartment.mockResolvedValue({});
    const onChanged = vi.fn();
    renderWithProviders(
      <DepartmentSettingsCard department={department} onChanged={onChanged} />,
    );

    expect(screen.getByText('Configurações do departamento')).toBeTruthy();
    const customColor = screen.getByRole('radio', {
      name: 'Cor personalizada',
    });
    expect(customColor.getAttribute('aria-checked')).toBe('true');
    const azul = screen.getByRole('radio', { name: 'Azul' });
    expect(azul.getAttribute('aria-checked')).toBe('false');
    fireEvent.click(azul);
    expect(azul.getAttribute('aria-checked')).toBe('true');

    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: '  Novo Nome  ' },
    });
    const confirmation = screen.getByRole('switch', {
      name: 'Exigir confirmação das pessoas',
    });
    fireEvent.click(confirmation);
    fireEvent.click(screen.getByRole('button', {
      name: 'Salvar configurações',
    }));

    await waitFor(() => {
      expect(mocks.updateDepartment).toHaveBeenCalledWith(7, {
        name: 'Novo Nome',
        color: '#228be6',
        planning_period: 'MONTH',
        confirmation_required: false,
      });
    });
    expect((await screen.findAllByText('Configurações salvas.')).length).toBeGreaterThanOrEqual(1);
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  it('mostra erro calmo quando a API recusa o salvamento', async () => {
    mocks.updateDepartment.mockRejectedValue({
      detail: 'Nome de departamento inválido.',
      status: 400,
    });
    const onChanged = vi.fn();
    renderWithProviders(
      <DepartmentSettingsCard department={department} onChanged={onChanged} />,
    );

    fireEvent.click(screen.getByRole('button', {
      name: 'Salvar configurações',
    }));

    expect(await screen.findByText('Nome de departamento inválido.'))
      .toBeTruthy();
    expect(screen.getByText('Não foi possível salvar as configurações.'))
      .toBeTruthy();
    expect(onChanged).not.toHaveBeenCalled();
  });
});
