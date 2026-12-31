import { describe, expect, it } from 'vitest';
import {
  createServiceRoleDraft,
  hasRoleTarget,
  roleTargetSummary,
  rolesFingerprint,
  serviceRoleDraftFromView,
  serviceRolePayloads,
  type ServiceRoleDraft,
} from './serviceRoleDrafts';

function draft(overrides: Partial<ServiceRoleDraft> = {}): ServiceRoleDraft {
  return createServiceRoleDraft(overrides);
}

describe('rascunhos de função de culto', () => {
  it('mapeia alvos para payload sem misturar campos', () => {
    const payloads = serviceRolePayloads([
      draft({ id: 1, name: ' Dirigente ', targetType: 'MEMBER', memberId: 42, inWorshipOrder: false }),
      draft({ name: 'Ofertório', targetType: 'TEAM', teamId: 3 }),
      draft({
        name: 'Preletor',
        targetType: 'DEPARTMENT',
        departmentId: 2,
        assignedManualName: ' Pessoa Manual ',
        notes: ' palavra no ofertório ',
      }),
      draft({ name: 'Convite', targetType: 'MANUAL', manualName: ' Visitante ' }),
    ]);

    expect(payloads[0]).toMatchObject({
      id: 1,
      name: 'Dirigente',
      sort_order: 0,
      member: 42,
      team: null,
      department: null,
      assigned_member: null,
      assigned_manual_name: '',
      manual_name: '',
      in_worship_order: false,
    });
    expect(payloads[1]).toMatchObject({
      team: 3,
      member: null,
      department: null,
    });
    expect(payloads[2]).toMatchObject({
      department: 2,
      assigned_member: null,
      assigned_manual_name: 'Pessoa Manual',
      manual_name: '',
      notes: 'palavra no ofertório',
    });
    expect(payloads[3]).toMatchObject({
      name: 'Convite',
      manual_name: 'Visitante',
      member: null,
      assigned_manual_name: '',
    });
  });

  it('lê a função da API preservando responsável manual e visitante', () => {
    const role = serviceRoleDraftFromView({
      id: 7,
      name: 'Dirigente',
      person: 'Departamento · Mídia (Pessoa Manual)',
      target_type: 'DEPARTMENT',
      department_id: 1,
      department_name: 'Mídia',
      assigned_manual_name: 'Pessoa Manual',
      is_visitor: true,
      in_worship_order: false,
      notes: 'observação',
    });

    expect(role).toMatchObject({
      id: 7,
      name: 'Dirigente',
      targetType: 'DEPARTMENT',
      departmentId: 1,
      departmentName: 'Mídia',
      assignedManualName: 'Pessoa Manual',
      isVisitor: true,
      inWorshipOrder: false,
      notes: 'observação',
    });
    expect(roleTargetSummary(role)).toBe('Mídia (Pessoa Manual)');
    expect(hasRoleTarget(role)).toBe(true);
    expect(hasRoleTarget(draft({ targetType: 'MEMBER' }))).toBe(false);
    expect(hasRoleTarget(draft({
      targetType: 'MANUAL',
      manualName: 'Visitante',
    }))).toBe(true);
    expect(rolesFingerprint([role])).toBe(
      JSON.stringify(serviceRolePayloads([role])),
    );
  });

  it('lê alvo pessoa, equipe e nome manual da API', () => {
    const member = serviceRoleDraftFromView({
      id: 1,
      name: 'Preletor',
      person: 'Pessoa Fictícia',
      target_type: 'MEMBER',
      member_id: 12,
      member_name: 'Pessoa Fictícia',
    });
    expect(member).toMatchObject({
      targetType: 'MEMBER',
      memberId: 12,
      memberName: 'Pessoa Fictícia',
    });
    const team = serviceRoleDraftFromView({
      id: 2,
      name: 'Ofertório',
      person: 'Diáconos',
      target_type: 'TEAM',
      team_id: 3,
      team_name: 'Diáconos',
    });
    expect(team).toMatchObject({
      targetType: 'TEAM',
      teamId: 3,
      teamName: 'Diáconos',
    });
    const manual = serviceRoleDraftFromView({
      id: 3,
      name: 'Convite',
      person: 'Pessoa Visitante',
      target_type: 'MANUAL',
      manual_name: 'Pessoa Visitante',
    });
    expect(manual).toMatchObject({
      targetType: 'MANUAL',
      manualName: 'Pessoa Visitante',
    });
    expect(roleTargetSummary(manual)).toBe('Pessoa Visitante');
    expect(roleTargetSummary(member)).toBe('Pessoa Fictícia');
    expect(roleTargetSummary(team)).toBe('Diáconos');
  });
});
