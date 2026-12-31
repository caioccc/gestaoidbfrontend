import type {
  SchedulingServiceRolePayload,
  SchedulingServiceRolePersonEntry,
  SchedulingServiceRoleTargetType,
  SchedulingServiceRoleView,
} from '../../types/scheduling';

export type ServiceRoleTargetType = 'MEMBER' | 'TEAM' | 'DEPARTMENT' | 'MANUAL';

export interface ServiceRolePersonDraft {
  key: string;
  memberId: number | null;
  memberName: string;
  manualName: string;
  isVisitor: boolean;
  photoUrl?: string | null;
}

/**
 * Rascunho editável de função de culto no editor inline. `key` é estável
 * durante a edição (mesmo antes de existir `id` no servidor). As pessoas
 * ficam em `people`: para alvo pessoa são quem exerce a função; para alvo
 * grupo/departamento são as pessoas responsáveis opcionais.
 */
export interface ServiceRoleDraft {
  key: string;
  id?: number;
  name: string;
  targetType: ServiceRoleTargetType;
  teamId: number | null;
  teamName: string;
  departmentId: number | null;
  departmentName: string;
  people: ServiceRolePersonDraft[];
  notes: string;
  inWorshipOrder: boolean;
}

let roleKeySequence = 0;
let personKeySequence = 0;

export function nextServiceRoleKey(): string {
  roleKeySequence += 1;
  return `service-role-${roleKeySequence}`;
}

export function nextServiceRolePersonKey(): string {
  personKeySequence += 1;
  return `service-role-person-${personKeySequence}`;
}

export function personDisplayName(person: ServiceRolePersonDraft): string {
  return person.memberName.trim() || person.manualName.trim();
}

export function createServiceRolePersonDraft(
  overrides: Partial<ServiceRolePersonDraft> = {},
): ServiceRolePersonDraft {
  return {
    key: nextServiceRolePersonKey(),
    memberId: null,
    memberName: '',
    manualName: '',
    isVisitor: false,
    photoUrl: null,
    ...overrides,
  };
}

export function createServiceRoleDraft(
  overrides: Partial<ServiceRoleDraft> = {},
): ServiceRoleDraft {
  return {
    key: nextServiceRoleKey(),
    name: '',
    targetType: 'MEMBER',
    teamId: null,
    teamName: '',
    departmentId: null,
    departmentName: '',
    people: [],
    notes: '',
    inWorshipOrder: true,
    ...overrides,
  };
}

function personDraftFromEntry(
  entry: SchedulingServiceRolePersonEntry,
): ServiceRolePersonDraft | null {
  const memberId = entry.member ?? null;
  const memberName = (entry.member_name || '').trim();
  const manualName = (entry.manual_name || '').trim();
  const name = (entry.name || memberName || manualName || '').trim();
  if (!name) return null;
  if (memberId != null) {
    return createServiceRolePersonDraft({
      memberId,
      memberName: memberName || name,
      isVisitor: Boolean(entry.is_visitor),
      photoUrl: entry.member_photo_url ?? null,
    });
  }
  return createServiceRolePersonDraft({
    manualName: manualName || name,
    isVisitor: entry.is_visitor !== false,
    photoUrl: null,
  });
}

export function peopleFromRoleView(
  role: SchedulingServiceRoleView,
  targetType: ServiceRoleTargetType,
): ServiceRolePersonDraft[] {
  if (Array.isArray(role.people)) {
    return role.people
      .map(personDraftFromEntry)
      .filter((person): person is ServiceRolePersonDraft => person !== null);
  }
  const isPersonTarget = targetType === 'MEMBER' || targetType === 'MANUAL';
  if (isPersonTarget) {
    if (role.member_id != null) {
      const name = (role.member_name
        || role.person
        || '').trim();
      if (!name) return [];
      return [createServiceRolePersonDraft({
        memberId: role.member_id,
        memberName: name,
        isVisitor: Boolean(role.is_visitor),
      })];
    }
    const manual = (role.manual_name || role.person || '').trim();
    if (!manual) return [];
    return [createServiceRolePersonDraft({
      manualName: manual,
      isVisitor: role.is_visitor !== false,
    })];
  }
  if (role.assigned_member_id != null) {
    const name = (role.assigned_member_name || '').trim();
    if (!name) return [];
    return [createServiceRolePersonDraft({
      memberId: role.assigned_member_id,
      memberName: name,
      isVisitor: Boolean(role.is_visitor),
    })];
  }
  const assignedManual = (role.assigned_manual_name || '').trim();
  if (assignedManual) {
    return [createServiceRolePersonDraft({
      manualName: assignedManual,
      isVisitor: true,
    })];
  }
  const assignedName = (role.assigned_member_name || '').trim();
  if (assignedName) {
    return [createServiceRolePersonDraft({
      manualName: assignedName,
      isVisitor: false,
    })];
  }
  return [];
}

export function serviceRoleDraftFromView(
  role: SchedulingServiceRoleView,
): ServiceRoleDraft {
  let targetType: ServiceRoleTargetType = 'MANUAL';
  if (role.team_id || role.team_name) {
    targetType = 'TEAM';
  } else if (role.department_id) {
    targetType = 'DEPARTMENT';
  } else if (role.member_id || role.target_type === 'MEMBER') {
    targetType = 'MEMBER';
  } else if (role.manual_name || role.target_type === 'MANUAL') {
    targetType = 'MANUAL';
  } else if (role.target_type) {
    targetType = role.target_type as ServiceRoleTargetType;
  }
  return createServiceRoleDraft({
    id: role.id,
    name: role.name,
    targetType,
    teamId: role.team_id ?? null,
    teamName: role.team_name
      || (targetType === 'TEAM' ? role.person : ''),
    departmentId: role.department_id ?? null,
    departmentName: role.department_name ?? '',
    people: peopleFromRoleView(role, targetType),
    notes: role.notes ?? '',
    inWorshipOrder: role.in_worship_order !== false,
  });
}

export function serviceRoleDraftsFromView(
  roles: SchedulingServiceRoleView[],
): ServiceRoleDraft[] {
  return roles.map(serviceRoleDraftFromView);
}

export function serviceRolePayloads(
  roles: ServiceRoleDraft[],
): SchedulingServiceRolePayload[] {
  return roles.map((role, index) => {
    const isTeam = role.targetType === 'TEAM';
    const isDepartment = role.targetType === 'DEPARTMENT';
    const structural = isTeam || isDepartment;
    const hasUnit = isTeam
      ? role.teamId != null
      : isDepartment && role.departmentId != null;
    const people = structural && !hasUnit
      ? []
      : role.people
        .map((person) => {
          if (person.memberId != null && person.memberName.trim()) {
            return { member: Number(person.memberId) };
          }
          const manualName = person.manualName.trim();
          return manualName ? { manual_name: manualName } : null;
        })
        .filter((person): person is { member: number } | {
          manual_name: string;
        } => person !== null);
    return {
      ...(role.id ? { id: role.id } : {}),
      name: role.name.trim(),
      sort_order: index,
      team: isTeam && role.teamId != null ? Number(role.teamId) : null,
      department: isDepartment && role.departmentId != null
        ? Number(role.departmentId)
        : null,
      people,
      notes: role.notes.trim(),
      in_worship_order: role.inWorshipOrder,
    };
  });
}

export function rolesFingerprint(roles: ServiceRoleDraft[]): string {
  return JSON.stringify(serviceRolePayloads(roles));
}

/** Texto amigável do alvo/pessoa para a linha de leitura. */
export function roleTargetSummary(role: ServiceRoleDraft): string {
  const peopleNames = role.people
    .map(personDisplayName)
    .filter(Boolean)
    .join(', ');
  if (role.targetType === 'TEAM') {
    return role.teamName.trim();
  }
  if (role.targetType === 'DEPARTMENT') {
    const department = role.departmentName.trim();
    if (!peopleNames) return department;
    return `${department} (${peopleNames})`;
  }
  return peopleNames;
}

export function hasRoleTarget(role: ServiceRoleDraft): boolean {
  if (role.targetType === 'TEAM') return role.teamId != null;
  if (role.targetType === 'DEPARTMENT') return role.departmentId != null;
  return role.people.some((person) => Boolean(personDisplayName(person)));
}
