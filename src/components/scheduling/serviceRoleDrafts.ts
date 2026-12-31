import type {
  SchedulingServiceRolePayload,
  SchedulingServiceRoleTargetType,
  SchedulingServiceRoleView,
} from '../../types/scheduling';

export type ServiceRoleTargetType = 'MEMBER' | 'TEAM' | 'DEPARTMENT' | 'MANUAL';

/**
 * Rascunho editável de função de culto no editor inline. `key` é estável
 * durante a edição (mesmo antes de existir `id` no servidor).
 */
export interface ServiceRoleDraft {
  key: string;
  id?: number;
  name: string;
  targetType: ServiceRoleTargetType;
  memberId: number | null;
  memberName: string;
  teamId: number | null;
  teamName: string;
  departmentId: number | null;
  departmentName: string;
  assignedMemberId: number | null;
  assignedMemberName: string;
  assignedManualName: string;
  manualName: string;
  notes: string;
  inWorshipOrder: boolean;
  displayPerson: string;
  isVisitor: boolean;
}

let roleKeySequence = 0;

export function nextServiceRoleKey(): string {
  roleKeySequence += 1;
  return `service-role-${roleKeySequence}`;
}

export function createServiceRoleDraft(
  overrides: Partial<ServiceRoleDraft> = {},
): ServiceRoleDraft {
  return {
    key: nextServiceRoleKey(),
    name: '',
    targetType: 'MEMBER',
    memberId: null,
    memberName: '',
    teamId: null,
    teamName: '',
    departmentId: null,
    departmentName: '',
    assignedMemberId: null,
    assignedMemberName: '',
    assignedManualName: '',
    manualName: '',
    notes: '',
    inWorshipOrder: true,
    displayPerson: '',
    isVisitor: false,
    ...overrides,
  };
}

export function serviceRoleDraftFromView(
  role: SchedulingServiceRoleView,
): ServiceRoleDraft {
  let targetType: ServiceRoleTargetType = 'MANUAL';
  if (role.member_id) {
    targetType = 'MEMBER';
  } else if (role.team_id || role.team_name) {
    targetType = 'TEAM';
  } else if (role.department_id) {
    targetType = 'DEPARTMENT';
  } else if (role.manual_name) {
    targetType = 'MANUAL';
  } else if (role.target_type) {
    targetType = role.target_type as ServiceRoleTargetType;
  }
  return createServiceRoleDraft({
    id: role.id,
    name: role.name,
    targetType,
    memberId: role.member_id ?? null,
    memberName: role.member_name
      ?? (targetType === 'MEMBER' ? role.person : ''),
    teamId: role.team_id ?? null,
    teamName: role.team_name
      || (targetType === 'TEAM' ? role.person : ''),
    departmentId: role.department_id ?? null,
    departmentName: role.department_name ?? '',
    assignedMemberId: role.assigned_member_id ?? null,
    assignedMemberName: role.assigned_member_name ?? '',
    assignedManualName: role.assigned_manual_name ?? '',
    manualName: role.manual_name
      || (targetType === 'MANUAL' ? role.person : ''),
    notes: role.notes ?? '',
    inWorshipOrder: role.in_worship_order !== false,
    displayPerson: role.person ?? '',
    isVisitor: Boolean(role.is_visitor),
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
  return roles.map((role, index) => ({
    ...(role.id ? { id: role.id } : {}),
    name: role.name.trim(),
    sort_order: index,
    member: role.targetType === 'MEMBER' && role.memberId != null
      ? Number(role.memberId)
      : null,
    team: role.targetType === 'TEAM' && role.teamId != null
      ? Number(role.teamId)
      : null,
    department: role.targetType === 'DEPARTMENT' && role.departmentId != null
      ? Number(role.departmentId)
      : null,
    assigned_member: role.targetType === 'DEPARTMENT'
      && role.assignedMemberId != null
      ? Number(role.assignedMemberId)
      : null,
    assigned_manual_name: role.targetType === 'DEPARTMENT'
      ? role.assignedManualName.trim()
      : '',
    manual_name: role.targetType === 'MANUAL'
      ? role.manualName.trim()
      : '',
    notes: role.notes.trim(),
    in_worship_order: role.inWorshipOrder,
  }));
}

export function rolesFingerprint(roles: ServiceRoleDraft[]): string {
  return JSON.stringify(serviceRolePayloads(roles));
}

/** Texto amigável do alvo/pessoa para a linha de leitura. */
export function roleTargetSummary(role: ServiceRoleDraft): string {
  if (role.targetType === 'MEMBER') {
    return role.memberName.trim();
  }
  if (role.targetType === 'MANUAL') {
    return role.manualName.trim();
  }
  if (role.targetType === 'TEAM') {
    return role.teamName.trim();
  }
  const department = role.departmentName.trim();
  const responsible = role.assignedMemberName.trim()
    || role.assignedManualName.trim();
  if (!responsible) return department;
  return `${department} (${responsible})`;
}

export function hasRoleTarget(role: ServiceRoleDraft): boolean {
  if (role.targetType === 'MEMBER') return role.memberId != null;
  if (role.targetType === 'MANUAL') return Boolean(role.manualName.trim());
  if (role.targetType === 'TEAM') return role.teamId != null;
  return role.departmentId != null;
}
