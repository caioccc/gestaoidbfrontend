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
