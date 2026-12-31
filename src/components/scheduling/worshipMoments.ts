import type {
  SchedulingOrderItem,
  SchedulingServiceRoleView,
} from '../../types/scheduling';

interface SequencePosition {
  id: number;
  team?: string | null;
  team_id?: number | null;
  presentation_order?: number | null;
}

interface SequenceGroupAssignment {
  id: number;
  team?: number | null;
  team_name?: string;
  presentation_order?: number | null;
}

interface SequenceDepartment {
  id: number;
  name: string;
  color?: string;
  positions: SequencePosition[];
  group_assignments?: SequenceGroupAssignment[];
  department_assignments?: Array<{ id: number }>;
}

export type WorshipTeamMoment<TDepartment extends SequenceDepartment> = {
  kind: 'TEAM';
  key: string;
  order: number | null;
  teamId: number | null;
  name: string;
  department: TDepartment;
  positions: TDepartment['positions'];
  groupAssignments: NonNullable<TDepartment['group_assignments']>;
};

export type WorshipRoleMoment = {
  kind: 'SERVICE_ROLE';
  key: string;
  order: number | null;
  role: SchedulingServiceRoleView;
};

export type WorshipMoment<TDepartment extends SequenceDepartment> =
  | WorshipTeamMoment<TDepartment>
  | WorshipRoleMoment;

export interface WorshipFallbackDepartment<TDepartment extends SequenceDepartment> {
  department: TDepartment;
  positions: TDepartment['positions'];
  groupAssignments: NonNullable<TDepartment['group_assignments']>;
  departmentAssignments: NonNullable<TDepartment['department_assignments']>;
}

export interface WorshipSequence<TDepartment extends SequenceDepartment> {
  moments: Array<WorshipMoment<TDepartment>>;
  fallbackDepartments: Array<WorshipFallbackDepartment<TDepartment>>;
}

interface TeamBlock<TDepartment extends SequenceDepartment> {
  key: string;
  teamId: number | null;
  name: string;
  department: TDepartment;
  positions: TDepartment['positions'];
  groupAssignments: NonNullable<TDepartment['group_assignments']>;
}

/** Remove grupo-unidade quando o mesmo grupo já tem vagas nomeadas. */
export function withoutGroupUnitsForPositions<
  TPosition extends { team?: string | null; team_id?: number | null },
  TAssignment extends { team?: number | null; team_name?: string },
>(positions: TPosition[], assignments: TAssignment[]): TAssignment[] {
  if (positions.length === 0 || assignments.length === 0) return assignments;
  const teamIds = new Set(
    positions
      .map((position) => position.team_id)
      .filter((id): id is number => typeof id === 'number'),
  );
  const teamNames = new Set(
    positions
      .map((position) => (position.team ?? '').trim())
      .filter(Boolean),
  );
  return assignments.filter((assignment) => {
    if (assignment.team != null && teamIds.has(assignment.team)) return false;
    const name = (assignment.team_name ?? '').trim();
    return !name || !teamNames.has(name);
  });
}

/** Função que conduz o culto, fora da sequência de momentos. */
export function isLeadershipServiceRole(role: { name: string }): boolean {
  const normalized = role.name.trim().toLowerCase();
  return normalized === 'dirigente' || normalized === 'dirigente do culto';
}

export interface GroupedServiceRoles {
  inOrder: SchedulingServiceRoleView[];
  leadershipOutOfOrder: SchedulingServiceRoleView[];
  otherOutOfOrder: SchedulingServiceRoleView[];
}

/**
 * Agrupa as funções de culto como o detalhe e o cartão da agenda exibem:
 * as que entram nos Momentos do culto, a liderança fora da ordem (Dirigente)
 * e as demais funções fora da ordem.
 */
export function groupServiceRoles(
  serviceRoles: SchedulingServiceRoleView[] | undefined,
): GroupedServiceRoles {
  const roles = serviceRoles ?? [];
  const outOfOrder = roles
    .filter((role) => role.in_worship_order === false)
    .map((role) => ({ ...role, presentation_order: null }));
  return {
    inOrder: roles.filter((role) => role.in_worship_order !== false),
    leadershipOutOfOrder: outOfOrder.filter(isLeadershipServiceRole),
    otherOutOfOrder: outOfOrder.filter(
      (role) => !isLeadershipServiceRole(role),
    ),
  };
}

/**
 * Monta a sequência visual única do culto a partir de `order_items`.
 *
 * Grupos e funções de culto são intercalados exatamente na ordem persistida
 * no backend. Departamentos sem grupo (ou com funções sem grupo) continuam
 * em um bloco de apoio ao final, para não sumirem da escala.
 */
export function buildWorshipSequence<TDepartment extends SequenceDepartment>(
  departments: TDepartment[],
  serviceRoles: SchedulingServiceRoleView[] | undefined,
  orderItems: SchedulingOrderItem[] | undefined,
): WorshipSequence<TDepartment> {
  const blocksByKey = new Map<string, TeamBlock<TDepartment>>();
  const allBlocks: Array<TeamBlock<TDepartment>> = [];
  const blocksByDepartment = new Map<number, Array<TeamBlock<TDepartment>>>();
  const unplacedPositions = new Map<number, TDepartment['positions']>();
  const unplacedGroups = new Map<
    number,
    NonNullable<TDepartment['group_assignments']>
  >();

  const addBlock = (
    key: string,
    teamId: number | null,
    name: string,
    department: TDepartment,
  ): TeamBlock<TDepartment> => {
    const block: TeamBlock<TDepartment> = {
      key,
      teamId,
      name,
      department,
      positions: [] as unknown as TDepartment['positions'],
      groupAssignments: [] as unknown as NonNullable<
        TDepartment['group_assignments']
      >,
    };
    blocksByKey.set(key, block);
    allBlocks.push(block);
    const list = blocksByDepartment.get(department.id) ?? [];
    list.push(block);
    blocksByDepartment.set(department.id, list);
    return block;
  };

  departments.forEach((department) => {
    department.positions.forEach((position) => {
      const teamId = position.team_id ?? null;
      const teamName = (position.team ?? '').trim();
      if (teamId == null && !teamName) {
        const list = unplacedPositions.get(department.id)
          ?? ([] as unknown as TDepartment['positions']);
        list.push(position);
        unplacedPositions.set(department.id, list);
        return;
      }
      const key = teamId != null
        ? `id:${teamId}`
        : `name:${department.id}:${teamName}`;
      let block = blocksByKey.get(key);
      if (!block) {
        block = addBlock(key, teamId, teamName, department);
      } else if (!block.name && teamName) {
        block.name = teamName;
      }
      block.positions.push(position);
    });

    (department.group_assignments ?? []).forEach((assignment) => {
      const teamId = assignment.team ?? null;
      const teamName = (assignment.team_name ?? '').trim();
      if (teamId == null && !teamName) {
        const list = unplacedGroups.get(department.id)
          ?? ([] as unknown as NonNullable<
            TDepartment['group_assignments']
          >);
        list.push(assignment);
        unplacedGroups.set(department.id, list);
        return;
      }
      let block = teamId != null
        ? blocksByKey.get(`id:${teamId}`)
        : undefined;
      if (!block && teamName) {
        block = blocksByKey.get(`name:${department.id}:${teamName}`);
      }
      if (!block) {
        const key = teamId != null
          ? `id:${teamId}`
          : `name:${department.id}:${teamName}`;
        block = addBlock(key, teamId, teamName, department);
      } else if (teamId != null && block.teamId == null) {
        block.teamId = teamId;
        block.key = `id:${teamId}`;
        blocksByKey.set(block.key, block);
        if (!block.name && teamName) block.name = teamName;
      }
      block.groupAssignments.push(assignment);
    });
  });

  const roles = serviceRoles ?? [];
  const rolesById = new Map<number, SchedulingServiceRoleView>();
  roles.forEach((role) => rolesById.set(role.id, role));

  const moments: Array<WorshipMoment<TDepartment>> = [];
  const usedBlocks = new Set<TeamBlock<TDepartment>>();
  const usedRoles = new Set<number>();

  if (!orderItems) {
    // Sem ordem persistida (ex.: atividade ainda sem escala): mostra os
    // grupos e funções na ordem natural, sem numeração inventada.
    allBlocks.forEach((block) => {
      usedBlocks.add(block);
      moments.push({
        kind: 'TEAM',
        key: `TEAM:${block.teamId ?? block.name}:${block.department.id}`,
        order: null,
        teamId: block.teamId,
        name: block.name,
        department: block.department,
        positions: block.positions,
        groupAssignments: withoutGroupUnitsForPositions(
          block.positions,
          block.groupAssignments,
        ),
      });
    });
    roles
      .filter((role) => role.in_worship_order !== false)
      .forEach((role) => {
        usedRoles.add(role.id);
        moments.push({
          kind: 'SERVICE_ROLE',
          key: `SERVICE_ROLE:${role.id}`,
          order: role.presentation_order ?? null,
          role,
        });
      });
  }

  (orderItems ?? []).forEach((item) => {
    if (item.kind === 'TEAM') {
      let block = item.team != null
        ? blocksByKey.get(`id:${item.team}`)
        : undefined;
      if (!block) {
        block = allBlocks.find(
          (candidate) => candidate.name === item.name,
        );
      }
      if (!block || usedBlocks.has(block)) return;
      usedBlocks.add(block);
      const name = block.name || item.name;
      moments.push({
        kind: 'TEAM',
        key: `TEAM:${item.team ?? name}:${block.department.id}`,
        order: item.order,
        teamId: block.teamId,
        name,
        department: block.department,
        positions: block.positions,
        groupAssignments: withoutGroupUnitsForPositions(
          block.positions,
          block.groupAssignments,
        ),
      });
      return;
    }
    if (item.kind === 'SERVICE_ROLE' && item.service_role != null) {
      const role = rolesById.get(item.service_role);
      if (!role || usedRoles.has(role.id)) return;
      usedRoles.add(role.id);
      moments.push({
        kind: 'SERVICE_ROLE',
        key: `SERVICE_ROLE:${role.id}`,
        order: item.order,
        role,
      });
    }
  });

  const fallbackDepartments: Array<
    WorshipFallbackDepartment<TDepartment>
  > = [];
  departments.forEach((department) => {
    const deptBlocks = blocksByDepartment.get(department.id) ?? [];
    const orderedBlocks = deptBlocks.filter((block) => usedBlocks.has(block));
    const leftoverBlocks = deptBlocks.filter(
      (block) => !usedBlocks.has(block),
    );
    const positions = [
      ...leftoverBlocks.flatMap((block) => block.positions),
      ...(unplacedPositions.get(department.id) ?? []),
    ] as unknown as TDepartment['positions'];
    const groupAssignments = [
      ...leftoverBlocks.flatMap((block) => block.groupAssignments),
      ...(unplacedGroups.get(department.id) ?? []),
    ] as unknown as NonNullable<TDepartment['group_assignments']>;
    const departmentAssignments = (
      department.department_assignments ?? []
    ) as unknown as NonNullable<TDepartment['department_assignments']>;
    const hasOrderedTeam = orderedBlocks.length > 0;
    if (
      hasOrderedTeam
      && positions.length === 0
      && groupAssignments.length === 0
      && departmentAssignments.length === 0
    ) {
      return;
    }
    fallbackDepartments.push({
      department,
      positions,
      groupAssignments,
      departmentAssignments,
    });
  });

  return { moments, fallbackDepartments };
}
