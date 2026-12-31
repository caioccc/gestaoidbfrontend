import axios from 'axios';
import { describe, expect, it, vi } from 'vitest';

vi.mock('./client', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    delete: vi.fn(),
  },
}));

import apiClient from './client';
import {
  schedulingApi,
  schedulingListItems,
  toSchedulingApiError,
} from './scheduling';
import { schedulingOverviewFixture } from '../test/schedulingFixtures';

describe('cliente de API de escalas', () => {
  it('traduz erros sem vazar o payload bruto', () => {
    const axiosError = new axios.AxiosError('falhou', 'ERR_BAD_RESPONSE');
    axiosError.response = {
      data: {
        code: 'scheduling.scope_denied',
        detail: 'Você não tem acesso a este departamento.',
      },
      status: 403,
      statusText: 'Forbidden',
      headers: {},
      config: {} as never,
    };

    expect(toSchedulingApiError(axiosError)).toEqual({
      code: 'scheduling.scope_denied',
      detail: 'Você não tem acesso a este departamento.',
      status: 403,
    });

    expect(toSchedulingApiError(new Error('inesperado'))).toEqual({
      code: 'scheduling.request_failed',
      detail: 'Não foi possível concluir a operação.',
      status: null,
    });

    const validationError = new axios.AxiosError('bad', 'ERR_BAD_REQUEST');
    validationError.response = {
      data: { positions: 'Esta vaga tem uma resposta registrada.' },
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: {} as never,
    };
    expect(toSchedulingApiError(validationError)).toEqual({
      code: 'scheduling.request_failed',
      detail: 'Esta vaga tem uma resposta registrada.',
      status: 400,
    });
  });

  it('cobre payloads aninhados, vazios e erros sem resposta no envelope seguro', () => {
    const noResponse = new axios.AxiosError('rede', 'ERR_NETWORK');
    expect(toSchedulingApiError(noResponse)).toEqual({
      code: 'scheduling.request_failed',
      detail: 'Não foi possível concluir a operação.',
      status: null,
    });

    const nestedError = new axios.AxiosError('bad', 'ERR_BAD_REQUEST');
    nestedError.response = {
      data: ['  ', [{ nested: ['Mensagem aninhada.'] }]],
      status: 400,
      statusText: 'Bad Request',
      headers: {},
      config: {} as never,
    };
    expect(toSchedulingApiError(nestedError)).toEqual({
      code: 'scheduling.request_failed',
      detail: 'Mensagem aninhada.',
      status: 400,
    });

    const emptyError = new axios.AxiosError('bad', 'ERR_BAD_REQUEST');
    emptyError.response = {
      data: { code: 123, detail: 456, entries: ['', [], {}] },
      status: 422,
      statusText: 'Unprocessable Entity',
      headers: {},
      config: {} as never,
    };
    expect(toSchedulingApiError(emptyError)).toEqual({
      code: 'scheduling.request_failed',
      detail: 'Não foi possível concluir a operação.',
      status: 422,
    });
  });

  it('normaliza listas paginadas e arrays', () => {
    expect(schedulingListItems([1, 2])).toEqual([1, 2]);
    expect(
      schedulingListItems({
        count: 1,
        next: null,
        previous: null,
        results: [1],
      }),
    ).toEqual([1]);
  });

  it('busca a visão mensal com os parâmetros do contrato', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: schedulingOverviewFixture,
    });

    const overview = await schedulingApi.overview({
      month: '2026-12',
      scope: 'church',
    });

    expect(apiClient.get).toHaveBeenCalledWith('/api/scheduling/overview/', {
      params: { month: '2026-12', scope: 'church' },
    });
    expect(overview.activities).toHaveLength(1);
  });

  it('publica a escala no endpoint correto', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { id: 9, status: 'PUBLISHED', version: 1 },
    });

    const scale = await schedulingApi.publishScale(101);

    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/scheduling/activities/101/scale/publish/',
      undefined,
    );
    expect(scale.version).toBe(1);
  });

  it('grava a ordem dos momentos no endpoint /order/', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { activity: 101, version: 1, order_items: [] },
    });

    await schedulingApi.reorderActivity(101, [
      { kind: 'TEAM', id: 3 },
      { kind: 'SERVICE_ROLE', id: 9 },
    ]);

    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/scheduling/activities/101/order/',
      { items: [{ kind: 'TEAM', id: 3 }, { kind: 'SERVICE_ROLE', id: 9 }] },
    );
  });

  it('busca pessoas da igreja para funções de culto com atividade e termo', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: [] });

    await schedulingApi.searchServiceRolePeople(101, 'Ana');

    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/scheduling/service-role-people/',
      { params: { activity: 101, search: 'Ana' } },
    );
  });

  it('lista atividades futuras que podem reusar esta escala', async () => {
    vi.mocked(apiClient.get).mockResolvedValue({ data: [] });

    await schedulingApi.useScaleCandidates(101);

    expect(apiClient.get).toHaveBeenCalledWith(
      '/api/scheduling/activities/101/scale/use-candidates/',
      { params: undefined },
    );
  });

  it('pede sugestões do rodízio por função no endpoint do contrato', async () => {
    vi.mocked(apiClient.post).mockResolvedValue({
      data: { items: [] },
    });

    await schedulingApi.suggestRotation(101, {
      department: 1,
      items: [{
        function: 10,
        count: 2,
        exclude_collaborator_ids: [7],
      }],
    });

    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/scheduling/activities/101/rotation-suggestions/',
      {
        department: 1,
        items: [{
          function: 10,
          count: 2,
          exclude_collaborator_ids: [7],
        }],
      },
    );
  });

  it('exercita todos os endpoints tipados do contrato', async () => {
    const client = apiClient as unknown as Record<string, ReturnType<typeof vi.fn>>;
    Object.values(client).forEach((method) => {
      method.mockResolvedValue({ data: {} });
    });

    const calls: Array<() => Promise<unknown>> = [
      () => schedulingApi.health(),
      () => schedulingApi.overview({ month: '2026-12' }),
      () => schedulingApi.overview({ month: '2026-12', scope: 'church' }),
      () => schedulingApi.getActivity(1),
      () => schedulingApi.createActivity({ date: '2026-12-13', title: 'Culto' }),
      () => schedulingApi.updateActivity(1, { title: 'Culto' }),
      () => schedulingApi.cancelActivity(1),
      () => schedulingApi.getScale(1),
      () => schedulingApi.saveScale(1, { departments: [], service_roles: [] }),
      () => schedulingApi.publishScale(1),
      () => schedulingApi.reorderActivity(1, [{ kind: 'TEAM', id: 2 }]),
      () => schedulingApi.searchServiceRolePeople(1, 'Ana'),
      () => schedulingApi.useScaleCandidates(1),
      () => schedulingApi.suggestRotation(1, {
        department: 1,
        items: [{ function: 10, count: 2 }],
      }),
      () => schedulingApi.copyPreview(1),
      () => schedulingApi.copyPreview(1, 2, false),
      () => schedulingApi.copyCandidates(1, '2026-12'),
      () => schedulingApi.copyScale(1, 2),
      () => schedulingApi.copyScale(1, 2, {
        include_people: false,
        selection: {
          team_ids: [3],
          unassigned_department_ids: [],
          department_assignment_ids: [],
          service_role_names: [],
        },
      }),
      () => schedulingApi.listDepartments(),
      () => schedulingApi.listDepartments({ scope: 'church' }),
      () => schedulingApi.getDepartment(1),
      () => schedulingApi.createDepartment({ name: 'Mídia' }),
      () => schedulingApi.updateDepartment(1, { name: 'Mídia' }),
      () => schedulingApi.deleteDepartment(1),
      () => schedulingApi.deleteDepartmentPermanently(1),
      () => schedulingApi.listSectors(),
      () => schedulingApi.listTeams(1),
      () => schedulingApi.createTeam({ department: 1, name: 'Câmera' }),
      () => schedulingApi.updateTeam(1, { name: 'Câmera' }),
      () => schedulingApi.deleteTeam(1),
      () => schedulingApi.listFunctions(1),
      () => schedulingApi.createFunction({ department: 1, name: 'Fotografia' }),
      () => schedulingApi.updateFunction(1, { name: 'Fotografia' }),
      () => schedulingApi.deleteFunction(1),
      () => schedulingApi.listCollaborators(1),
      () => schedulingApi.createCollaborator(1, { member: 2 }),
      () => schedulingApi.updateCollaborator(1, { is_active: false }),
      () => schedulingApi.deleteCollaborator(1),
      () => schedulingApi.previewImport(1, { ministry_areas: [2] }),
      () => schedulingApi.commitImport(1, { member_ids: [2] }),
      () => schedulingApi.mySchedule(),
      () => schedulingApi.confirmOnBehalf(1),
      () => schedulingApi.undoConfirmOnBehalf(1),
      () => schedulingApi.noticeAbsence(1, { reason: 'Compromisso' }),
      () => schedulingApi.confirmGroupAssignment(1),
      () => schedulingApi.confirmGroupAssignment(1, true),
      () => schedulingApi.noticeGroupAssignmentAbsence(1, {}),
      () => schedulingApi.listAbsenceNotices(),
      () => schedulingApi.listAbsenceNotices({ status: 'OPEN' }),
      () => schedulingApi.acknowledgePending(1),
      () => schedulingApi.acknowledgePending(1, {
        reason_category: 'NO_SUBSTITUTE',
      }),
      () => schedulingApi.undoPendingAcknowledgment(1),
      () => schedulingApi.exportPreview({ month: '2026-12' }),
      () => schedulingApi.exportPdf({ month: '2026-12' }),
      () => schedulingApi.exportText({ month: '2026-12' }),
      () => schedulingApi.myScheduleExport(),
      () => schedulingApi.listLegacy(),
      () => schedulingApi.listLegacy({ month: '2026-12' }),
      () => schedulingApi.getLegacy(1),
      () => schedulingApi.getSettings(),
      () => schedulingApi.updateSettings({ verse: 'Fictício' }),
    ];

    for (const call of calls) {
      await expect(call()).resolves.toBeDefined();
    }

    expect(client.get).toHaveBeenCalled();
    expect(client.post).toHaveBeenCalled();
    expect(client.put).toHaveBeenCalled();
    expect(client.patch).toHaveBeenCalled();
    expect(client.delete).toHaveBeenCalled();
    expect('confirmParticipation' in schedulingApi).toBe(false);
    expect('acknowledgeAbsence' in schedulingApi).toBe(false);
    expect('inviteCoverage' in schedulingApi).toBe(false);
    expect('remapCoverage' in schedulingApi).toBe(false);
    expect('closeCoverage' in schedulingApi).toBe(false);
    expect('alerts' in schedulingApi).toBe(false);
  });

  it('lista os avisos de ausência com filtros no endpoint do contrato', async () => {
    const client = apiClient as unknown as Record<string, ReturnType<typeof vi.fn>>;
    client.get.mockResolvedValue({ data: { results: [] } });

    await schedulingApi.listAbsenceNotices({
      status: 'OPEN',
      department: 3,
      month: '2026-12',
    });

    expect(client.get).toHaveBeenCalledWith(
      '/api/scheduling/absence-notices/',
      { params: { status: 'OPEN', department: 3, month: '2026-12' } },
    );
  });

  it('registra e desfaz a ciência de pendências conhecidas', async () => {
    const client = apiClient as unknown as Record<string, ReturnType<typeof vi.fn>>;
    client.post.mockResolvedValue({ data: {} });

    await schedulingApi.acknowledgePending(101, {
      reason_category: 'TEAM_REORGANIZED',
    });
    expect(client.post).toHaveBeenCalledWith(
      '/api/scheduling/activities/101/pending-acknowledgment/',
      { reason_category: 'TEAM_REORGANIZED' },
    );

    await schedulingApi.acknowledgePending(101);
    expect(client.post).toHaveBeenCalledWith(
      '/api/scheduling/activities/101/pending-acknowledgment/',
      {},
    );

    await schedulingApi.undoPendingAcknowledgment(101);
    expect(client.post).toHaveBeenCalledWith(
      '/api/scheduling/activities/101/pending-acknowledgment/',
      { undo: true },
    );
  });

  it('desfaz confirmação em nome no endpoint confirm-on-behalf', async () => {
    const client = apiClient as unknown as Record<string, ReturnType<typeof vi.fn>>;
    client.post.mockResolvedValue({ data: { id: 1, status: 'PENDING' } });

    await schedulingApi.undoConfirmOnBehalf(7);

    expect(client.post).toHaveBeenCalledWith(
      '/api/scheduling/participations/7/confirm-on-behalf/',
      { undo: true },
    );
  });

  it('cria, desativa e exclui departamentos nos endpoints corretos', async () => {
    const client = apiClient as unknown as Record<string, ReturnType<typeof vi.fn>>;
    client.post.mockResolvedValue({ data: { id: 3, name: 'Mídia' } });
    client.delete.mockResolvedValue({ data: undefined });
    client.get.mockResolvedValue({ data: { results: [] } });

    await schedulingApi.createDepartment({
      name: 'Mídia',
      color: '#228be6',
    });
    await schedulingApi.deleteDepartment(3);
    await schedulingApi.deleteDepartmentPermanently(3);
    await schedulingApi.listSectors();

    expect(client.post).toHaveBeenCalledWith(
      '/api/scheduling/departments/',
      { name: 'Mídia', color: '#228be6' },
    );
    expect(client.delete).toHaveBeenCalledWith(
      '/api/scheduling/departments/3/',
    );
    expect(client.delete).toHaveBeenCalledWith(
      '/api/scheduling/departments/3/?permanent=true',
    );
    expect(client.get).toHaveBeenCalledWith(
      '/api/scheduling/sectors/',
      { params: undefined },
    );
  });

  it('consulta o motivo da ausência no endpoint do contrato', async () => {
    const client = apiClient as unknown as Record<string, ReturnType<typeof vi.fn>>;
    client.get.mockResolvedValue({
      data: { id: 12, reason_text: 'Fictício', has_reason: true },
    });

    const reason = await schedulingApi.getAbsenceNoticeReason(12);

    expect(client.get).toHaveBeenCalledWith(
      '/api/scheduling/absence-notices/12/reason/',
      { params: undefined },
    );
    expect(reason.reason_text).toBe('Fictício');
  });

  it('lista e altera escopos nos endpoints de departamento e setor', async () => {
    const client = apiClient as unknown as Record<string, ReturnType<typeof vi.fn>>;
    client.get.mockResolvedValue({ data: [] });
    client.post.mockResolvedValue({ data: { id: 1 } });
    client.patch.mockResolvedValue({ data: { id: 1 } });
    client.delete.mockResolvedValue({ data: undefined });

    await schedulingApi.listDepartmentRoles();
    expect(client.get).toHaveBeenCalledWith(
      '/api/scheduling/department-roles/',
      { params: undefined },
    );
    await schedulingApi.createDepartmentRole({
      department: 3, user: 2, role: 'LEADER',
    });
    expect(client.post).toHaveBeenCalledWith(
      '/api/scheduling/department-roles/',
      { department: 3, user: 2, role: 'LEADER' },
    );
    await schedulingApi.updateDepartmentRole(1, { is_active: false });
    expect(client.patch).toHaveBeenCalledWith(
      '/api/scheduling/department-roles/1/',
      { is_active: false },
    );
    await schedulingApi.deleteDepartmentRole(1);
    expect(client.delete).toHaveBeenCalledWith(
      '/api/scheduling/department-roles/1/',
    );

    await schedulingApi.listSectorRoles();
    expect(client.get).toHaveBeenCalledWith(
      '/api/scheduling/sector-roles/',
      { params: undefined },
    );
    await schedulingApi.createSectorRole({
      sector: 5, user: 2, role: 'COORDINATOR',
    });
    expect(client.post).toHaveBeenCalledWith(
      '/api/scheduling/sector-roles/',
      { sector: 5, user: 2, role: 'COORDINATOR' },
    );
    await schedulingApi.updateSectorRole(4, { is_active: true });
    expect(client.patch).toHaveBeenCalledWith(
      '/api/scheduling/sector-roles/4/',
      { is_active: true },
    );
    await schedulingApi.deleteSectorRole(4);
    expect(client.delete).toHaveBeenCalledWith(
      '/api/scheduling/sector-roles/4/',
    );

    await schedulingApi.searchScopeUsers('Pessoa');
    expect(client.get).toHaveBeenCalledWith(
      '/api/scheduling/scope-users/',
      { params: { search: 'Pessoa' } },
    );
  });

  it('exporta a própria escala no endpoint alinhado ao contrato', async () => {
    const client = apiClient as unknown as Record<string, ReturnType<typeof vi.fn>>;
    client.get.mockResolvedValue({
      data: {
        text: 'MINHA ESCALA',
        version: 2,
        updated_at: '2026-12-20T12:00:00Z',
        official_url: 'https://exemplo.invalid/escalas',
        church_name: 'Igreja Fictícia',
        logo_url: null,
        participations: [],
      },
    });

    const result = await schedulingApi.myScheduleExport();

    expect(client.get).toHaveBeenCalledWith(
      '/api/scheduling/my-schedule/export/',
      { params: undefined },
    );
    expect(result.version).toBe(2);
    expect(result.participations).toEqual([]);
  });
});
