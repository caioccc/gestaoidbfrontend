import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { renderWithProviders } from '../../test/renderWithProviders';

const apiMocks = vi.hoisted(() => ({
  copyPreview: vi.fn(),
  copyCandidates: vi.fn(),
  copyScale: vi.fn(),
}));

vi.mock('../../api/scheduling', () => ({
  schedulingApi: {
    copyPreview: apiMocks.copyPreview,
    copyCandidates: apiMocks.copyCandidates,
    copyScale: apiMocks.copyScale,
  },
  toSchedulingApiError: (error: {
    status?: number;
    code?: string;
    detail?: string;
  }) => ({
    code: error?.code ?? 'scheduling.request_failed',
    detail: error?.detail ?? 'Não foi possível concluir a operação.',
    status: error?.status ?? null,
  }),
}));

import ScaleCopySheet from './ScaleCopySheet';

const SOURCE = {
  id: 41,
  title: 'Culto da Manhã',
  date: '2026-12-07',
  start_time: '09:00',
};

function previewFixture(overrides: Record<string, unknown> = {}) {
  return {
    code: '',
    has_previous: true,
    previous: SOURCE,
    source: SOURCE,
    can_manage_service_roles: true,
    departments: [
      {
        id: 1,
        name: 'Mídia',
        color: '#1F4468',
        positions_count: 2,
        people_count: 2,
        items: [
          {
            kind: 'team',
            team: 3,
            name: 'Câmera',
            already_present: false,
            positions_count: 2,
            people_count: 2,
            has_group_assignment: false,
            positions: [{
              function: 10,
              function_name: 'Fotografia',
              required_count: 2,
              people: ['Pessoa Fictícia 1'],
            }],
          },
          {
            kind: 'team',
            team: 4,
            name: 'Som',
            already_present: true,
            positions_count: 0,
            people_count: 0,
            has_group_assignment: false,
            positions: [],
          },
          {
            kind: 'department_assignment',
            team: null,
            name: '',
            already_present: false,
            positions_count: 0,
            people_count: 0,
            has_group_assignment: false,
            positions: [],
          },
        ],
      },
      {
        id: 2,
        name: 'Louvor',
        color: '#93500A',
        positions_count: 1,
        people_count: 1,
        items: [
          {
            kind: 'unassigned',
            team: null,
            name: '',
            already_present: false,
            positions_count: 1,
            people_count: 1,
            has_group_assignment: false,
            positions: [{
              function: 20,
              function_name: 'Vocal',
              required_count: 1,
              people: ['Pessoa do Louvor'],
            }],
          },
        ],
      },
    ],
    service_roles: [
      {
        name: 'Dirigente',
        already_present: false,
        target_type: 'MEMBER',
        target_label: 'Pessoa Fictícia 1',
        notes: '',
        people_only: true,
        available: true,
      },
      {
        name: 'Ofertório',
        already_present: false,
        target_type: 'DEPARTMENT',
        target_label: 'Mídia',
        notes: '',
        people_only: false,
        available: true,
      },
      {
        name: 'Preletor',
        already_present: true,
        target_type: 'MEMBER',
        target_label: 'Pessoa',
        notes: '',
        people_only: true,
        available: true,
      },
    ],
    skipped: [
      {
        type: 'person_inactive',
        name: 'Ana Souza',
        detail: 'inativa no departamento',
        reason_code: 'inactive',
        department: 1,
      },
      {
        type: 'person_conflict',
        name: 'João Lima',
        detail: 'já escalada em outra atividade no mesmo horário',
        reason_code: 'time_conflict',
        department: 1,
      },
      {
        type: 'function_missing',
        name: 'Som Antigo',
        detail: 'a função não existe mais no departamento',
        reason_code: 'function_missing',
        department: 1,
      },
      {
        type: 'group_inactive',
        name: 'Grupo Inativo',
        detail: 'o grupo está inativo',
        reason_code: 'group_inactive',
        department: 1,
      },
    ],
    has_copyable: true,
    ...overrides,
  };
}

const copyResult = {
  id: 7,
  activity: 101,
  status: 'DRAFT',
  status_label: 'Rascunho',
  version: 0,
  published_at: null,
  updated_at: null,
  exists: true,
  notes: '',
  sections: [],
  service_roles: [],
  can_manage: true,
  source: SOURCE,
  applied: {
    created: true,
    positions: 2,
    people: 2,
    group_assignments: 0,
    department_assignments: 0,
    service_roles: 1,
    order_copied: false,
  },
  skipped: [],
};

function renderSheet(overrides: Partial<
React.ComponentProps<typeof ScaleCopySheet>
> = {}) {
  const onClose = vi.fn();
  const onCopied = vi.fn();
  renderWithProviders(
    <ScaleCopySheet
      opened
      activityId={101}
      activityDate="2026-12-14"
      onClose={onClose}
      onCopied={onCopied}
      {...overrides}
    />,
  );
  return { onClose, onCopied };
}

describe('ScaleCopySheet — prévia obrigatória de "Repetir a última escala"', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    apiMocks.copyPreview.mockResolvedValue(previewFixture());
    apiMocks.copyCandidates.mockResolvedValue({
      month: '2026-12',
      latest_id: 41,
      results: [],
    });
    apiMocks.copyScale.mockResolvedValue(copyResult);
  });

  it('mostra origem, checklist, já está na escala e pulados sem copiar sozinho', async () => {
    renderSheet();

    const dialog = await screen.findByRole('dialog');
    const title = await within(dialog).findByText('Repetir a última escala');
    await waitFor(() => expect(document.activeElement).toBe(title));
    expect(within(dialog).getByText('07/12 · Culto da Manhã')).toBeTruthy();
    expect(
      within(dialog).getByRole('button', { name: /escolher outra atividade/i }),
    ).toBeTruthy();

    const camera = within(dialog).getByRole('checkbox', {
      name: /Câmera.*2 vagas · 2 pessoas/i,
    }) as HTMLInputElement;
    expect(camera.checked).toBe(true);
    const som = within(dialog).getByRole('checkbox', {
      name: /Som.*Já está na escala/i,
    }) as HTMLInputElement;
    expect(som.disabled).toBe(true);
    expect(som.checked).toBe(false);

    expect(within(dialog).getByText('Não será copiado')).toBeTruthy();
    expect(within(dialog).getByText(
      '1 pessoa não será copiada — Ana Souza (inativa no departamento)',
    )).toBeTruthy();
    expect(within(dialog).getByText(
      '1 pessoa não será copiada — João Lima (já escalada em outra atividade no mesmo horário)',
    )).toBeTruthy();
    expect(within(dialog).getByText(
      '1 vaga não será copiada — a função “Som Antigo” não existe mais no departamento',
    )).toBeTruthy();
    expect(within(dialog).getByText(
      '1 grupo não será copiado — “Grupo Inativo” (está inativo)',
    )).toBeTruthy();
    expect(within(dialog).getByText(
      'Respostas, ausências e motivos anteriores não são copiados.',
    )).toBeTruthy();

    const dirigente = within(dialog).getByRole('checkbox', {
      name: /Dirigente/i,
    }) as HTMLInputElement;
    const ofertorio = within(dialog).getByRole('checkbox', {
      name: /Ofertório/i,
    }) as HTMLInputElement;
    expect(dirigente.checked).toBe(true);
    expect(ofertorio.checked).toBe(true);
    const preletor = within(dialog).getByRole('checkbox', {
      name: /Preletor.*Já está na escala/i,
    }) as HTMLInputElement;
    expect(preletor.disabled).toBe(true);

    const copyButton = within(dialog).getByRole('button', {
      name: /^Copiar$/,
    }) as HTMLButtonElement;
    expect(copyButton.disabled).toBe(false);
    expect(copyButton.style.minHeight).toBe('48px');
    expect(apiMocks.copyScale).not.toHaveBeenCalled();
  });

  it('desmarca departamento inteiro e desabilita Copiar sem seleção', async () => {
    renderSheet();
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('Repetir a última escala');

    const media = within(dialog).getByRole('checkbox', {
      name: 'Mídia',
    }) as HTMLInputElement;
    const louvor = within(dialog).getByRole('checkbox', {
      name: 'Louvor',
    }) as HTMLInputElement;
    const camera = within(dialog).getByRole('checkbox', {
      name: /Câmera/i,
    }) as HTMLInputElement;
    expect(media.checked).toBe(true);
    fireEvent.click(media);
    expect(camera.checked).toBe(false);
    expect(media.checked).toBe(false);

    fireEvent.click(louvor);
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /Dirigente/i }));
    fireEvent.click(within(dialog).getByRole('checkbox', { name: /Ofertório/i }));
    expect(within(dialog).getByText('Escolha ao menos um item para copiar.'))
      .toBeTruthy();
    const copyButton = within(dialog).getByRole('button', {
      name: /^Copiar$/,
    }) as HTMLButtonElement;
    expect(copyButton.disabled).toBe(true);

    fireEvent.click(media);
    expect(within(dialog).getByRole('button', { name: /^Copiar$/ }))
      .toHaveProperty('disabled', false);
  });

  it('copia com seleção explícita apenas ao tocar em Copiar', async () => {
    const { onCopied, onClose } = renderSheet();
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('Repetir a última escala');

    fireEvent.click(within(dialog).getByRole('button', { name: /^Copiar$/ }));

    await waitFor(() => expect(apiMocks.copyScale).toHaveBeenCalledTimes(1));
    const [activityId, sourceId, payload] = apiMocks.copyScale.mock.calls[0];
    expect(activityId).toBe(101);
    expect(sourceId).toBe(41);
    expect(payload.include_people).toBe(true);
    expect([...payload.selection.team_ids]).toEqual([3]);
    expect([...payload.selection.unassigned_department_ids]).toEqual([2]);
    expect([...payload.selection.department_assignment_ids]).toEqual([1]);
    expect([...payload.selection.service_role_names].sort()).toEqual([
      'Dirigente', 'Ofertório',
    ]);
    await waitFor(() => expect(onCopied).toHaveBeenCalledWith(copyResult));
    expect(onClose).toHaveBeenCalled();
  });

  it('copiar só a estrutura tira pessoas e funções de culto com pessoas', async () => {
    renderSheet();
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('Repetir a última escala');

    const structureOnly = within(dialog).getByRole('checkbox', {
      name: /Copiar só a estrutura \(sem pessoas\)/i,
    });
    expect(within(dialog).getByText(
      'Vagas, grupos e funções de culto; você escolhe as pessoas depois.',
    )).toBeTruthy();
    fireEvent.click(structureOnly);

    expect(within(dialog).queryByText(/Ana Souza/)).toBeNull();
    const dirigente = within(dialog).getByRole('checkbox', {
      name: /Dirigente/i,
    }) as HTMLInputElement;
    expect(dirigente.disabled).toBe(true);
    expect(dirigente.checked).toBe(false);
    expect(within(dialog).getByText(
      '1 função de culto não será copiada — “Dirigente” (depende de pessoas)',
    )).toBeTruthy();
    expect(within(dialog).getByRole('checkbox', {
      name: /Câmera.*2 vagas/,
    })).toBeTruthy();

    fireEvent.click(within(dialog).getByRole('button', { name: /^Copiar$/ }));
    await waitFor(() => expect(apiMocks.copyScale).toHaveBeenCalled());
    const payload = apiMocks.copyScale.mock.calls[0][2];
    expect(payload.include_people).toBe(false);
    expect([...payload.selection.service_role_names]).toEqual(['Ofertório']);
  });

  it('escolhe outra atividade qualquer mês com selo Última e estado vazio', async () => {
    apiMocks.copyCandidates.mockResolvedValueOnce({
      month: '2026-12',
      latest_id: 41,
      results: [
        {
          id: 41,
          title: 'Culto da Manhã',
          date: '2026-12-07',
          start_time: '09:00',
          positions: 4,
          people: 6,
          is_latest: true,
        },
        {
          id: 40,
          title: 'Conferência',
          date: '2026-12-05',
          start_time: '19:00',
          positions: 2,
          people: 3,
          is_latest: false,
        },
      ],
    });
    renderSheet();
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('Repetir a última escala');

    fireEvent.click(
      within(dialog).getByRole('button', { name: /escolher outra atividade/i }),
    );
    await waitFor(() => expect(apiMocks.copyCandidates).toHaveBeenCalledWith(
      101, '2026-12',
    ));
    const latest = await within(dialog).findByRole('button', {
      name: /07\/12 · Culto da Manhã.*Última/,
    });
    expect(latest.textContent).toMatch(/4 vagas · 6 pessoas/);
    const conference = within(dialog).getByRole('button', {
      name: /05\/12 · Conferência/,
    });
    expect(conference.textContent).not.toMatch(/Última/);

    apiMocks.copyPreview.mockResolvedValueOnce(previewFixture({
      source: {
        id: 40,
        title: 'Conferência',
        date: '2026-12-05',
        start_time: '19:00',
      },
    }));
    fireEvent.click(conference);
    await waitFor(() => expect(apiMocks.copyPreview).toHaveBeenCalledWith(
      101, 40, true,
    ));
    await within(dialog).findByText('05/12 · Conferência');

    apiMocks.copyCandidates.mockResolvedValueOnce({
      month: '2026-11',
      latest_id: 41,
      results: [],
    });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /escolher outra atividade/i }),
    );
    await within(dialog).findByText(
      'Nenhuma atividade anterior com escala neste mês.',
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: /ver mês anterior/i }),
    );
    await waitFor(() => expect(apiMocks.copyCandidates).toHaveBeenCalledWith(
      101, '2026-11',
    ));
  });

  it('abre já com a origem recebida pelo atalho origem → destino', async () => {
    renderSheet({ mode: 'copy', initialSourceId: 41 });
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('Copiar de outra atividade');
    await waitFor(() => expect(apiMocks.copyPreview).toHaveBeenCalledWith(
      101, 41, true,
    ));
    expect(await within(dialog).findByText('07/12 · Culto da Manhã'))
      .toBeTruthy();
  });

  it('alterna todos os meses, busca por título e volta para o mês', async () => {
    apiMocks.copyCandidates.mockImplementation(
      (_activityId: number, month?: string) => Promise.resolve(month
        ? {
          month,
          latest_id: 41,
          results: [
            {
              id: 41,
              title: 'Culto da Manhã',
              date: '2026-12-07',
              start_time: '09:00',
              positions: 4,
              people: 6,
              is_latest: true,
            },
          ],
        }
        : {
          month: null,
          latest_id: 41,
          results: [
            {
              id: 41,
              title: 'Culto da Manhã',
              date: '2026-12-07',
              start_time: '09:00',
              positions: 4,
              people: 6,
              is_latest: true,
            },
            {
              id: 30,
              title: 'Conferência de Novembro',
              date: '2026-11-20',
              start_time: '19:00',
              positions: 2,
              people: 3,
              is_latest: false,
            },
          ],
        }),
    );
    renderSheet();
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('07/12 · Culto da Manhã');
    fireEvent.click(
      within(dialog).getByRole('button', { name: /escolher outra atividade/i }),
    );
    await within(dialog).findByRole('button', {
      name: /07\/12 · Culto da Manhã/,
    });
    expect(within(dialog).queryByText(/Conferência de Novembro/)).toBeNull();

    fireEvent.click(
      within(dialog).getByRole('button', { name: /ver todos os meses/i }),
    );
    await waitFor(() => expect(apiMocks.copyCandidates).toHaveBeenCalledWith(
      101, undefined,
    ));
    const conference = await within(dialog).findByRole('button', {
      name: /20\/11 · Conferência de Novembro/,
    });
    expect(within(dialog).getByText('Todos os meses')).toBeTruthy();

    const search = within(dialog).getByRole('textbox', {
      name: /buscar atividade/i,
    });
    fireEvent.change(search, { target: { value: 'conf' } });
    expect(within(dialog).queryByRole('button', {
      name: /07\/12 · Culto da Manhã/,
    })).toBeNull();
    expect(conference).toBeTruthy();

    fireEvent.change(search, { target: { value: 'inexistente' } });
    expect(within(dialog).getByText(
      'Nenhuma atividade anterior encontrada.',
    )).toBeTruthy();

    fireEvent.change(search, { target: { value: '' } });
    fireEvent.click(
      within(dialog).getByRole('button', { name: /ver só este mês/i }),
    );
    await waitFor(() => expect(apiMocks.copyCandidates).toHaveBeenCalledWith(
      101, '2026-12',
    ));
    expect(within(dialog).queryByRole('button', {
      name: /20\/11 · Conferência de Novembro/,
    })).toBeNull();
  });

  it('mostra vazio geral quando nem em todos os meses há origem', async () => {
    apiMocks.copyCandidates.mockImplementation(
      (_activityId: number, month?: string) => Promise.resolve({
        month: month ?? null,
        latest_id: null,
        results: [],
      }),
    );
    renderSheet();
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('07/12 · Culto da Manhã');
    fireEvent.click(
      within(dialog).getByRole('button', { name: /escolher outra atividade/i }),
    );
    await within(dialog).findByText(
      'Nenhuma atividade anterior com escala neste mês.',
    );
    fireEvent.click(
      within(dialog).getByRole('button', { name: /ver todos os meses/i }),
    );
    expect(await within(dialog).findByText(
      'Nenhuma atividade anterior com escala.',
    )).toBeTruthy();
  });

  it('mostra estado vazio quando não há escala anterior', async () => {
    apiMocks.copyPreview.mockResolvedValue({
      code: 'no_previous_scale',
      has_previous: false,
      previous: null,
      source: null,
      can_manage_service_roles: false,
      departments: [],
      service_roles: [],
      skipped: [],
      has_copyable: false,
    });
    renderSheet();
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(
      'Ainda não há uma escala anterior para repetir nesta atividade. Monte a primeira do zero.',
    )).toBeTruthy();
    expect(within(dialog).queryByRole('button', { name: /^Copiar$/ }))
      .toBeNull();
    expect(within(dialog).getAllByRole('button', {
      name: /fechar|cancelar/i,
    }).length).toBeGreaterThan(0);
  });

  it('usa o texto de vazio do departamento quando aberto pelo departamento', async () => {
    apiMocks.copyPreview.mockResolvedValue({
      code: 'no_previous_scale',
      has_previous: false,
      previous: null,
      source: null,
      can_manage_service_roles: false,
      departments: [],
      service_roles: [],
      skipped: [],
      has_copyable: false,
    });
    renderSheet({ departmentId: 1 });
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(
      'Ainda não há uma escala anterior deste departamento para repetir. Monte a primeira do zero.',
    )).toBeTruthy();
  });

  it('abre com o título Copiar de outra atividade e usa o padrão de modal', async () => {
    renderSheet({ mode: 'copy' });
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('Copiar de outra atividade');
    expect(within(dialog).queryByText('Repetir a última escala')).toBeNull();
    expect(dialog.className).toContain('sched-modal-content');
    expect(dialog.className).toContain('scheduling-surface');
    expect(dialog.querySelector('.sched-modal-body')).toBeTruthy();
  });

  it('mostra tudo já está na escala e oferece escolher outra atividade', async () => {
    apiMocks.copyPreview.mockResolvedValue(previewFixture({
      has_copyable: false,
      departments: [
        {
          id: 1,
          name: 'Mídia',
          color: '#1F4468',
          positions_count: 0,
          people_count: 0,
          items: [{
            kind: 'team',
            team: 3,
            name: 'Câmera',
            already_present: true,
            positions_count: 0,
            people_count: 0,
            has_group_assignment: false,
            positions: [],
          }],
        },
      ],
      service_roles: [],
      skipped: [],
    }));
    renderSheet();
    const dialog = await screen.findByRole('dialog');
    expect(await within(dialog).findByText(
      'Tudo o que está na escala de 07/12 já está nesta atividade.',
    )).toBeTruthy();
    expect(within(dialog).getByRole('button', {
      name: /escolher outra atividade/i,
    })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: /^Copiar$/ }))
      .toHaveProperty('disabled', true);
  });

  it('mostra erro calmo quando a cópia falha e permite tentar de novo', async () => {
    apiMocks.copyScale.mockRejectedValueOnce({
      code: 'scheduling.request_failed',
      detail: 'Falha',
      status: 500,
    });
    renderSheet();
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('Repetir a última escala');
    fireEvent.click(within(dialog).getByRole('button', { name: /^Copiar$/ }));

    const alert = await within(dialog).findByRole('alert');
    expect(alert.textContent).toMatch(
      'Não foi possível copiar a escala agora. Tente novamente.',
    );
    expect(within(dialog).getByRole('button', { name: /^Copiar$/ }))
      .toHaveProperty('disabled', false);
  });

  it('na página do departamento mostra só o departamento da página', async () => {
    renderSheet({ departmentId: 1 });
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByText('Repetir a última escala');
    expect(within(dialog).queryByText('Vocal')).toBeNull();
    expect(within(dialog).getByRole('checkbox', { name: /Câmera/i }))
      .toBeTruthy();
    fireEvent.click(within(dialog).getByRole('button', { name: /^Copiar$/ }));
    await waitFor(() => expect(apiMocks.copyScale).toHaveBeenCalled());
    const payload = apiMocks.copyScale.mock.calls[0][2];
    expect([...payload.selection.team_ids]).toEqual([3]);
    expect([...payload.selection.unassigned_department_ids]).toEqual([]);
  });
});
