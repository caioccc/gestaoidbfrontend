import React, { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { schedulingDepartmentDetailFixture } from '../../test/schedulingFixtures';
import type { ServiceRoleDraft } from './serviceRoleDrafts';
import { createServiceRoleDraft } from './serviceRoleDrafts';

const apiMocks = vi.hoisted(() => ({
  searchServiceRolePeople: vi.fn(),
}));

vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    searchServiceRolePeople: apiMocks.searchServiceRolePeople,
  },
}));

import ServiceRoleInlineEditor from './ServiceRoleInlineEditor';

function Harness({
  initial,
  onDone = vi.fn(),
  onRemove = vi.fn(),
}: {
  initial: ServiceRoleDraft;
  onDone?: () => void;
  onRemove?: () => void;
}) {
  const [role, setRole] = useState(initial);
  return (
    <>
      <ServiceRoleInlineEditor
        role={role}
        activityId={101}
        departments={[schedulingDepartmentDetailFixture]}
        idPrefix="role-test"
        onChange={(updater) => setRole(updater)}
        onRemove={onRemove}
        onDone={onDone}
      />
      <output data-testid="draft-state">{JSON.stringify(role)}</output>
    </>
  );
}

function draftState(): ServiceRoleDraft {
  return JSON.parse(screen.getByTestId('draft-state').textContent ?? '{}');
}

describe('ServiceRoleInlineEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.searchServiceRolePeople.mockResolvedValue([]);
  });

  it('permite informar nome manual e volta ao cadastro em Pessoa', async () => {
    renderWithProviders(
      <Harness initial={createServiceRoleDraft({
        name: 'Preletor',
        targetType: 'MEMBER',
      })} />,
    );

    fireEvent.click(screen.getByRole('button', {
      name: 'Não está no cadastro? Informar nome',
    }));
    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Pessoa Visitante Fictícia' },
    });
    expect(screen.getByText('Visitante')).toBeTruthy();
    expect(draftState()).toMatchObject({
      targetType: 'MANUAL',
      manualName: 'Pessoa Visitante Fictícia',
    });

    fireEvent.click(screen.getByRole('button', {
      name: 'Escolher do cadastro',
    }));
    expect(draftState().targetType).toBe('MEMBER');
    expect(draftState().manualName).toBe('');
  });

  it('busca pessoa da igreja e marca visitante cadastrado', async () => {
    apiMocks.searchServiceRolePeople.mockResolvedValue([{
      id: 50,
      name: 'Pessoa Visitante Busca',
      photo_url: null,
      is_visitor: true,
    }]);
    renderWithProviders(
      <Harness initial={createServiceRoleDraft({
        name: 'Preletor',
        targetType: 'MEMBER',
      })} />,
    );

    fireEvent.change(screen.getByLabelText('Buscar pessoa da igreja'), {
      target: { value: 'visitante' },
    });
    await waitFor(() => expect(apiMocks.searchServiceRolePeople)
      .toHaveBeenCalledWith(101, 'visitante'));
    const result = await screen.findByRole('button', {
      name: /Pessoa Visitante Busca/i,
    });
    fireEvent.click(result);
    expect(draftState()).toMatchObject({
      targetType: 'MEMBER',
      memberId: 50,
      memberName: 'Pessoa Visitante Busca',
      isVisitor: true,
    });
    expect(within(screen.getByTestId('selected-person')).getByText('Visitante'))
      .toBeTruthy();
  });

  it('permite responsável manual pelo departamento e observação', async () => {
    renderWithProviders(
      <Harness initial={createServiceRoleDraft({
        name: 'Ofertório',
        targetType: 'DEPARTMENT',
        departmentId: 1,
        departmentName: 'Mídia Fictícia',
      })} />,
    );

    expect(screen.getByText(
      'Quem estiver à frente pelo departamento. Pode ficar em branco.',
    )).toBeTruthy();
    expect(screen.getByText('Pessoa responsável (opcional)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {
      name: 'Não está no cadastro? Informar nome',
    }));
    const manualInputs = screen.getAllByLabelText('Nome');
    fireEvent.change(manualInputs[manualInputs.length - 1], {
      target: { value: 'Pessoa Responsável Manual' },
    });
    expect(draftState()).toMatchObject({
      targetType: 'DEPARTMENT',
      departmentId: 1,
      assignedManualName: 'Pessoa Responsável Manual',
      assignedMemberId: null,
    });

    fireEvent.change(screen.getByLabelText('Observação (opcional)'), {
      target: { value: 'palavra no ofertório' },
    });
    expect(draftState().notes).toBe('palavra no ofertório');
    expect(screen.getByText('Visitante')).toBeTruthy();
  });

  it('alterna Faz parte dos Momentos do culto, alvo e ações', async () => {
    const onDone = vi.fn();
    const onRemove = vi.fn();
    renderWithProviders(
      <Harness
        initial={createServiceRoleDraft({
          name: 'Ofertório',
          targetType: 'MEMBER',
          memberId: 7,
          memberName: 'Pessoa Fictícia',
        })}
        onDone={onDone}
        onRemove={onRemove}
      />,
    );

    const toggle = screen.getByRole('switch', {
      name: /Faz parte dos Momentos do culto/i,
    });
    expect(toggle).toHaveProperty('checked', true);
    fireEvent.click(toggle);
    expect(draftState().inWorshipOrder).toBe(false);

    fireEvent.click(screen.getByRole('radio', { name: 'Grupo' }));
    expect(draftState().targetType).toBe('TEAM');
    expect(draftState().memberId).toBeNull();
    expect(screen.getAllByText('Grupo · Departamento').length)
      .toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('radio', { name: 'Departamento' }));
    expect(draftState().targetType).toBe('DEPARTMENT');
    expect(screen.getAllByText('Departamento').length)
      .toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', {
      name: /remover função de culto/i,
    }));
    expect(onRemove).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
