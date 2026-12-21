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
});
