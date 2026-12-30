import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';

vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    listDepartments: vi.fn().mockResolvedValue([]),
    getDepartment: vi.fn(),
  },
  schedulingListItems: (data: unknown) => data,
}));

import ServiceRolesEditor, {
  serviceRolePayloads,
  type ServiceRoleDraft,
} from './ServiceRolesEditor';

describe('ServiceRolesEditor', () => {
  it('pede confirmação com verbo específico antes de remover função de culto', async () => {
    const onChange = vi.fn();
    const roles: ServiceRoleDraft[] = [
      {
        key: 'role-1',
        name: 'Dirigente do culto',
        targetType: 'MANUAL',
        memberId: null,
        teamId: null,
        departmentId: null,
        assignedMemberId: null,
        manualName: 'Pessoa Fictícia',
        inWorshipOrder: true,
      },
    ];

    renderWithProviders(
      <ServiceRolesEditor roles={roles} onChange={onChange} />,
    );

    fireEvent.click(
      screen.getByRole('button', { name: /remover função de culto/i }),
    );
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('Remover a função de culto Dirigente do culto?'),
    ).toBeTruthy();
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.click(
      within(dialog).getByRole('button', { name: /remover função de culto/i }),
    );
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it('oferece sugestões prontas de Dirigente, Preletor e Ofertório', () => {
    const onChange = vi.fn();
    renderWithProviders(
      <ServiceRolesEditor roles={[]} onChange={onChange} />,
    );

    expect(screen.getByText('Sugestões')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Dirigente' }));
    fireEvent.click(screen.getByRole('button', { name: 'Preletor' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ofertório' }));

    const drafted = onChange.mock.calls.map(
      (call) => (call[0] as ServiceRoleDraft[])[0],
    );
    expect(drafted[0]).toMatchObject({
      name: 'Dirigente',
      targetType: 'MEMBER',
      inWorshipOrder: false,
    });
    expect(drafted[0].id).toBeUndefined();
    expect(drafted[1]).toMatchObject({
      name: 'Preletor',
      targetType: 'MEMBER',
      inWorshipOrder: true,
    });
    expect(drafted[2]).toMatchObject({
      name: 'Ofertório',
      targetType: 'TEAM',
      inWorshipOrder: true,
    });
  });

  it('desabilita sugestão que já está nas funções e preserva as existentes', () => {
    const onChange = vi.fn();
    const saved: ServiceRoleDraft = {
      key: 'role-1',
      id: 7,
      name: 'Dirigente',
      targetType: 'MEMBER',
      memberId: '143',
      teamId: null,
      departmentId: null,
      assignedMemberId: null,
      manualName: '',
      inWorshipOrder: false,
    };
    renderWithProviders(
      <ServiceRolesEditor roles={[saved]} onChange={onChange} />,
    );

    const dirigente = screen.getByRole('button', {
      name: /Dirigente.*Já adicionada/i,
    }) as HTMLButtonElement;
    expect(dirigente.disabled).toBe(true);
    expect(screen.getByRole('button', { name: 'Preletor' }))
      .toHaveProperty('disabled', false);

    fireEvent.click(screen.getByRole('button', { name: 'Preletor' }));
    const next = onChange.mock.calls[0][0] as ServiceRoleDraft[];
    expect(next).toHaveLength(2);
    expect(next[0]).toBe(saved);
    expect(next[1]).toMatchObject({
      name: 'Preletor',
      targetType: 'MEMBER',
      inWorshipOrder: true,
    });
  });

  it('distingue função salva de nova e adiciona sem perder as existentes', () => {
    const onChange = vi.fn();
    const saved: ServiceRoleDraft = {
      key: 'role-1',
      id: 7,
      name: 'Teste2',
      targetType: 'MEMBER',
      memberId: '143',
      teamId: null,
      departmentId: null,
      assignedMemberId: null,
      manualName: '',
      inWorshipOrder: false,
    };

    renderWithProviders(
      <ServiceRolesEditor roles={[saved]} onChange={onChange} />,
    );

    expect(screen.getByText('Função salva')).toBeTruthy();
    fireEvent.click(
      screen.getByRole('button', { name: /adicionar função de culto/i }),
    );
    expect(onChange).toHaveBeenCalledTimes(1);
    const next = onChange.mock.calls[0][0] as ServiceRoleDraft[];
    expect(next).toHaveLength(2);
    expect(next[0]).toBe(saved);
    expect(next[1].name).toBe('');
    expect(next[1].id).toBeUndefined();
    expect(next[1].inWorshipOrder).toBe(true);
  });

  it('permite configurar se a função participa da ordem do culto', () => {
    const onChange = vi.fn();
    const role: ServiceRoleDraft = {
      key: 'role-1',
      name: 'Dirigente',
      targetType: 'MANUAL',
      memberId: null,
      teamId: null,
      departmentId: null,
      assignedMemberId: null,
      manualName: 'Pessoa Fictícia',
      inWorshipOrder: true,
    };

    renderWithProviders(
      <ServiceRolesEditor roles={[role]} onChange={onChange} />,
    );

    const checkbox = screen.getByRole('checkbox', {
      name: /participa da ordem do culto/i,
    }) as HTMLInputElement;
    expect(checkbox.checked).toBe(true);
    fireEvent.click(checkbox);
    expect(onChange).toHaveBeenCalledWith([{
      ...role,
      inWorshipOrder: false,
    }]);
    expect(
      serviceRolePayloads([{ ...role, inWorshipOrder: false }])[0]
        .in_worship_order,
    ).toBe(false);
  });
});
