import { describe, expect, it } from 'vitest';
import {
  createServiceRoleDraft,
  createServiceRolePersonDraft,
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
  it('mapeia alvos e pessoas para o payload sem misturar campos', () => {
    const payloads = serviceRolePayloads([
      draft({
        id: 1,
        name: ' Dirigente ',
        targetType: 'MEMBER',
        people: [
          createServiceRolePersonDraft({
            memberId: 42,
            memberName: 'Pessoa Fictícia',
          }),
          createServiceRolePersonDraft({
            manualName: ' Pessoa Manual ',
            isVisitor: true,
          }),
        ],
        inWorshipOrder: false,
      }),
      draft({
        name: 'Ofertório',
        targetType: 'TEAM',
        teamId: 3,
        people: [createServiceRolePersonDraft({
          memberId: 7,
          memberName: 'Pessoa do Grupo',
        })],
      }),
      draft({
        name: 'Preletor',
        targetType: 'DEPARTMENT',
        departmentId: 2,
        people: [createServiceRolePersonDraft({
          manualName: ' Pessoa Manual ',
          isVisitor: true,
        })],
        notes: ' palavra no ofertório ',
      }),
      draft({
        name: 'Convite',
        targetType: 'MANUAL',
        people: [createServiceRolePersonDraft({
          manualName: ' Visitante ',
          isVisitor: true,
        })],
      }),
    ]);

    expect(payloads[0]).toEqual({
      id: 1,
      name: 'Dirigente',
      sort_order: 0,
      team: null,
      department: null,
      people: [
        { member: 42 },
        { manual_name: 'Pessoa Manual' },
      ],
      notes: '',
      in_worship_order: false,
    });
    expect(payloads[1]).toMatchObject({
      team: 3,
      department: null,
      people: [{ member: 7 }],
    });
    expect(payloads[2]).toMatchObject({
      department: 2,
      people: [{ manual_name: 'Pessoa Manual' }],
      notes: 'palavra no ofertório',
    });
    expect(payloads[3]).toMatchObject({
      name: 'Convite',
      people: [{ manual_name: 'Visitante' }],
    });
    expect('member' in payloads[0]).toBe(false);
    expect('manual_name' in payloads[0]).toBe(false);
  });

  it('não envia pessoas como alvo quando o grupo/departamento não foi escolhido', () => {
    const [payload] = serviceRolePayloads([
      draft({
        name: 'Ofertório',
        targetType: 'TEAM',
        teamId: null,
        people: [createServiceRolePersonDraft({
          memberId: 7,
          memberName: 'Pessoa do Grupo',
        })],
      }),
    ]);
    expect(payload).toMatchObject({ team: null, people: [] });
  });

  it('lê a função da API com várias pessoas responsáveis', () => {
    const role = serviceRoleDraftFromView({
      id: 7,
      name: 'Dirigente',
      person: 'Departamento · Mídia (Pessoa Manual, Pessoa Visitante)',
      target_type: 'DEPARTMENT',
      department_id: 1,
      department_name: 'Mídia',
      people: [
        {
          id: 1,
          member: null,
          member_name: '',
          manual_name: 'Pessoa Manual',
          name: 'Pessoa Manual',
          is_visitor: true,
          member_photo_url: null,
        },
        {
          id: 2,
          member: null,
          member_name: '',
          manual_name: 'Pessoa Visitante',
          name: 'Pessoa Visitante',
          is_visitor: true,
          member_photo_url: null,
        },
      ],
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
      inWorshipOrder: false,
      notes: 'observação',
    });
    expect(role.people.map((person) => person.manualName))
      .toEqual(['Pessoa Manual', 'Pessoa Visitante']);
    expect(role.people.every((person) => person.isVisitor)).toBe(true);
    expect(roleTargetSummary(role))
      .toBe('Mídia (Pessoa Manual, Pessoa Visitante)');
    expect(hasRoleTarget(role)).toBe(true);
    expect(hasRoleTarget(draft({ targetType: 'MEMBER' }))).toBe(false);
    expect(hasRoleTarget(draft({
      targetType: 'MANUAL',
      people: [createServiceRolePersonDraft({ manualName: 'Visitante' })],
    }))).toBe(true);
    expect(rolesFingerprint([role])).toBe(
      JSON.stringify(serviceRolePayloads([role])),
    );
  });

  it('lê alvo pessoa, equipe e nome manual no formato legado da API', () => {
    const member = serviceRoleDraftFromView({
      id: 1,
      name: 'Preletor',
      person: 'Pessoa Fictícia',
      target_type: 'MEMBER',
      member_id: 12,
      member_name: 'Pessoa Fictícia',
    });
    expect(member.people).toHaveLength(1);
    expect(member.people[0]).toMatchObject({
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
    expect(manual.people[0]).toMatchObject({
      manualName: 'Pessoa Visitante',
      isVisitor: true,
    });
    expect(roleTargetSummary(manual)).toBe('Pessoa Visitante');
    expect(roleTargetSummary(member)).toBe('Pessoa Fictícia');
    expect(roleTargetSummary(team)).toBe('Diáconos');
  });
});
