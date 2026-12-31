import React, { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';
import { schedulingDepartmentDetailFixture } from '../../test/schedulingFixtures';
import type { ServiceRoleDraft } from './serviceRoleDrafts';
import {
  createServiceRoleDraft,
  createServiceRolePersonDraft,
} from './serviceRoleDrafts';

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
  departments = [schedulingDepartmentDetailFixture],
  onDone = vi.fn(),
  onRemove = vi.fn(),
}: {
  initial: ServiceRoleDraft;
  departments?: typeof schedulingDepartmentDetailFixture[];
  onDone?: () => void;
  onRemove?: () => void;
}) {
  const [role, setRole] = useState(initial);
  return (
    <>
      <ServiceRoleInlineEditor
        role={role}
        activityId={101}
        departments={departments}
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

  afterEach(() => {
    vi.useRealTimers();
  });

  it('adiciona pessoa manual como visitante e volta ao cadastro em Pessoa', async () => {
    renderWithProviders(
      <Harness initial={createServiceRoleDraft({
        name: 'Preletor',
        targetType: 'MEMBER',
      })} />,
    );

    expect(screen.getByText('Pessoas')).toBeTruthy();
    expect(screen.getByText('Adicione uma ou mais pessoas.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {
      name: 'Não está no cadastro? Informar nome',
    }));
    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Pessoa Visitante Fictícia' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(screen.getByText('Pessoa Visitante Fictícia')).toBeTruthy();
    expect(screen.getByText('Visitante')).toBeTruthy();
    expect(draftState()).toMatchObject({
      targetType: 'MANUAL',
      people: [
        {
          memberId: null,
          memberName: '',
          manualName: 'Pessoa Visitante Fictícia',
          isVisitor: true,
        },
      ],
    });

    fireEvent.click(screen.getByRole('button', {
      name: 'Escolher do cadastro',
    }));
    expect(screen.getByLabelText('Buscar pessoa da igreja')).toBeTruthy();
    expect(draftState().people).toHaveLength(1);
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
      people: [
        {
          memberId: 50,
          memberName: 'Pessoa Visitante Busca',
          isVisitor: true,
        },
      ],
    });
    const field = screen.getByTestId('service-role-people-field');
    expect(within(field).getByText('Visitante')).toBeTruthy();
  });

  it('permite adicionar mais de uma pessoa e remover individualmente', async () => {
    apiMocks.searchServiceRolePeople.mockResolvedValue([
      {
        id: 1,
        name: 'Pessoa Fictícia A',
        photo_url: null,
        is_visitor: false,
      },
      {
        id: 2,
        name: 'Pessoa Fictícia B',
        photo_url: null,
        is_visitor: false,
      },
    ]);
    renderWithProviders(
      <Harness initial={createServiceRoleDraft({
        name: 'Preletor',
        targetType: 'MEMBER',
      })} />,
    );

    fireEvent.change(screen.getByLabelText('Buscar pessoa da igreja'), {
      target: { value: 'pessoa' },
    });
    fireEvent.click(await screen.findByRole('button', {
      name: 'Pessoa Fictícia A',
    }));
    fireEvent.change(screen.getByLabelText('Buscar pessoa da igreja'), {
      target: { value: 'pessoa' },
    });
    fireEvent.click(await screen.findByRole('button', {
      name: 'Pessoa Fictícia B',
    }));

    expect(draftState().people.map((person) => person.memberName))
      .toEqual(['Pessoa Fictícia A', 'Pessoa Fictícia B']);
    const field = screen.getByTestId('service-role-people-field');
    expect(within(field).getByText('Pessoa Fictícia A')).toBeTruthy();
    expect(within(field).getByText('Pessoa Fictícia B')).toBeTruthy();

    fireEvent.click(within(field).getByRole('button', {
      name: 'Remover Pessoa Fictícia A',
    }));
    expect(draftState().people.map((person) => person.memberName))
      .toEqual(['Pessoa Fictícia B']);
  });

  it('permite pessoas responsáveis pelo departamento/grupo e observação', async () => {
    renderWithProviders(
      <Harness initial={createServiceRoleDraft({
        name: 'Ofertório',
        targetType: 'DEPARTMENT',
        departmentId: 1,
        departmentName: 'Mídia Fictícia',
      })} />,
    );

    expect(screen.getByText(
      'Quem estiver à frente pelo departamento ou grupo.',
    )).toBeTruthy();
    expect(screen.getByText('Pessoas responsáveis (opcional)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {
      name: 'Não está no cadastro? Informar nome',
    }));
    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Pessoa Responsável Manual' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(draftState()).toMatchObject({
      targetType: 'DEPARTMENT',
      departmentId: 1,
      people: [
        {
          manualName: 'Pessoa Responsável Manual',
          memberId: null,
          isVisitor: true,
        },
      ],
    });

    fireEvent.change(screen.getByLabelText('Observação (opcional)'), {
      target: { value: 'palavra no ofertório' },
    });
    expect(draftState().notes).toBe('palavra no ofertório');
    expect(screen.getByText('Visitante')).toBeTruthy();
  });

  it('traz as lideranças do departamento por padrão ao escolher o departamento', async () => {
    const departmentWithLeaders = {
      ...schedulingDepartmentDetailFixture,
      leaders: [
        {
          id: 9,
          name: 'Liderança Fictícia Um',
          member_id: 91,
          photo_url: 'data:image/png;base64,lider-um',
        },
        { id: 10, name: 'Liderança Fictícia Dois', member_id: 92 },
        { id: 11, name: 'Liderança Sem Cadastro', member_id: null },
      ],
    };
    renderWithProviders(
      <Harness
        departments={[departmentWithLeaders]}
        initial={createServiceRoleDraft({
          name: 'Dirigente',
          targetType: 'DEPARTMENT',
        })}
      />,
    );

    const departmentSelect = screen.getByRole('combobox', {
      name: 'Departamento',
    });
    fireEvent.click(departmentSelect);
    fireEvent.click(await screen.findByText('Mídia Fictícia'));

    expect(draftState()).toMatchObject({
      targetType: 'DEPARTMENT',
      departmentId: 1,
      people: [
        {
          memberId: 91,
          memberName: 'Liderança Fictícia Um',
          isVisitor: false,
        },
        {
          memberId: 92,
          memberName: 'Liderança Fictícia Dois',
          isVisitor: false,
        },
        {
          memberId: null,
          manualName: 'Liderança Sem Cadastro',
          isVisitor: true,
        },
      ],
    });
    const field = screen.getByTestId('service-role-people-field');
    expect(within(field).getByText('Liderança Fictícia Um')).toBeTruthy();
    expect(within(field).getByText('Liderança Fictícia Dois')).toBeTruthy();
    expect(within(field).getByText('Liderança Sem Cadastro')).toBeTruthy();
    expect(draftState().people[0].photoUrl)
      .toBe('data:image/png;base64,lider-um');
    expect(field.querySelector('img')?.getAttribute('src'))
      .toBe('data:image/png;base64,lider-um');

    fireEvent.click(within(field).getByRole('button', {
      name: 'Remover Liderança Fictícia Um',
    }));
    expect(draftState().people.map((person) => person.memberName))
      .toEqual(['Liderança Fictícia Dois', '']);
  });

  it('mostra a foto nas pessoas selecionadas e nos resultados da busca', async () => {
    const photo = 'data:image/png;base64,foto-pessoa';
    apiMocks.searchServiceRolePeople.mockResolvedValue([{
      id: 80,
      name: 'Pessoa Com Foto',
      photo_url: photo,
      is_visitor: false,
    }]);
    renderWithProviders(
      <Harness initial={createServiceRoleDraft({
        name: 'Preletor',
        targetType: 'MEMBER',
      })} />,
    );

    fireEvent.change(screen.getByLabelText('Buscar pessoa da igreja'), {
      target: { value: 'foto' },
    });
    const result = await screen.findByRole('button', {
      name: 'Pessoa Com Foto',
    });
    expect(result.querySelector('img')?.getAttribute('src')).toBe(photo);
    fireEvent.click(result);
    expect(draftState().people[0].photoUrl).toBe(photo);
    const field = screen.getByTestId('service-role-people-field');
    expect(field.querySelector('img')?.getAttribute('src')).toBe(photo);
  });

  it('aguarda o fim da digitação e mantém os resultados enquanto digita', async () => {
    vi.useFakeTimers();
    let resolveSecond: ((value: unknown) => void) | undefined;
    apiMocks.searchServiceRolePeople.mockResolvedValueOnce([{
      id: 70,
      name: 'Pessoa Resultado Um',
      photo_url: null,
      is_visitor: false,
    }]);
    renderWithProviders(
      <Harness initial={createServiceRoleDraft({
        name: 'Preletor',
        targetType: 'MEMBER',
      })} />,
    );
    const input = screen.getByLabelText('Buscar pessoa da igreja');

    fireEvent.change(input, { target: { value: 'p' } });
    fireEvent.change(input, { target: { value: 'pe' } });
    fireEvent.change(input, { target: { value: 'ped' } });
    expect(apiMocks.searchServiceRolePeople).not.toHaveBeenCalled();
    await act(async () => {
      vi.advanceTimersByTime(350);
    });
    expect(apiMocks.searchServiceRolePeople).toHaveBeenCalledTimes(1);
    expect(apiMocks.searchServiceRolePeople)
      .toHaveBeenCalledWith(101, 'ped');
    expect(screen.getByRole('button', { name: 'Pessoa Resultado Um' }))
      .toBeTruthy();
    expect(screen.getByText('1 resultado')).toBeTruthy();

    apiMocks.searchServiceRolePeople.mockImplementationOnce(
      () => new Promise((resolve) => { resolveSecond = resolve; }),
    );
    fireEvent.change(input, { target: { value: 'pedr' } });
    expect(screen.getByRole('button', { name: 'Pessoa Resultado Um' }))
      .toBeTruthy();
    expect(screen.getByText('1 resultado')).toBeTruthy();
    expect(screen.queryByText('Carregando...')).toBeNull();

    await act(async () => {
      vi.advanceTimersByTime(350);
    });
    expect(apiMocks.searchServiceRolePeople).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('button', { name: 'Pessoa Resultado Um' }))
      .toBeTruthy();
    expect(screen.queryByText('Nenhum resultado encontrado.')).toBeNull();

    await act(async () => {
      resolveSecond?.([{
        id: 71,
        name: 'Pessoa Resultado Dois',
        photo_url: null,
        is_visitor: false,
      }]);
      await Promise.resolve();
    });
    expect(screen.getByRole('button', { name: 'Pessoa Resultado Dois' }))
      .toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Pessoa Resultado Um' }))
      .toBeNull();
  });

  it('ignora resposta atrasada de uma busca já substituída', async () => {
    vi.useFakeTimers();
    let resolveOld: ((value: unknown) => void) | undefined;
    apiMocks.searchServiceRolePeople.mockImplementationOnce(
      () => new Promise((resolve) => { resolveOld = resolve; }),
    );
    renderWithProviders(
      <Harness initial={createServiceRoleDraft({
        name: 'Preletor',
        targetType: 'MEMBER',
      })} />,
    );
    const input = screen.getByLabelText('Buscar pessoa da igreja');
    fireEvent.change(input, { target: { value: 'an' } });
    await act(async () => {
      vi.advanceTimersByTime(350);
    });
    expect(apiMocks.searchServiceRolePeople).toHaveBeenCalledTimes(1);

    fireEvent.change(input, { target: { value: 'ana' } });
    await act(async () => {
      resolveOld?.([{
        id: 72,
        name: 'Pessoa Resposta Antiga',
        photo_url: null,
        is_visitor: false,
      }]);
      await Promise.resolve();
    });
    expect(screen.queryByRole('button', { name: 'Pessoa Resposta Antiga' }))
      .toBeNull();
  });

  it('alterna Entra na ordem do culto, alvo e ações', async () => {
    const onDone = vi.fn();
    const onRemove = vi.fn();
    renderWithProviders(
      <Harness
        initial={createServiceRoleDraft({
          name: 'Ofertório',
          targetType: 'MEMBER',
          people: [
            createServiceRolePersonDraft({
              memberId: 7,
              memberName: 'Pessoa Fictícia',
            }),
          ],
        })}
        onDone={onDone}
        onRemove={onRemove}
      />,
    );

    const toggle = screen.getByRole('switch', {
      name: /Entra na ordem do culto/i,
    });
    expect(toggle).toHaveProperty('checked', true);
    fireEvent.click(toggle);
    expect(draftState().inWorshipOrder).toBe(false);

    fireEvent.click(screen.getByRole('radio', { name: 'Grupo' }));
    expect(draftState().targetType).toBe('TEAM');
    expect(draftState().people).toEqual([]);
    expect(screen.getByText('Pessoas responsáveis (opcional)')).toBeTruthy();

    fireEvent.click(screen.getByRole('radio', { name: 'Departamento' }));
    expect(draftState().targetType).toBe('DEPARTMENT');

    fireEvent.click(screen.getByRole('radio', { name: 'Pessoa' }));
    expect(draftState().targetType).toBe('MEMBER');
    expect(screen.getByText('Pessoas')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', {
      name: /remover função de culto/i,
    }));
    expect(onRemove).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Concluir' }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
