import type {
  SchedulingDepartmentAssignmentStatus,
  SchedulingGroupAssignmentStatus,
  SchedulingParticipationStatus,
} from '../../types/scheduling';

export interface EditorPerson {
  id: string;
  participationId?: number;
  name: string;
  teamName?: string;
  photoUrl?: string | null;
  status?: SchedulingParticipationStatus;
  replacesId?: string;
  replacesName?: string;
}

export interface EditorPosition {
  key: string;
  id?: number;
  functionId: string | null;
  functionName?: string;
  teamId: string | null;
  teamName?: string;
  requiredCount: number;
  collaborators: EditorPerson[];
}

export interface EditorGroupAssignment {
  key: string;
  id?: number;
  teamId: string;
  status?: SchedulingGroupAssignmentStatus;
}

export interface EditorSection {
  departmentId: number;
  notes: string;
  positions: EditorPosition[];
  groupAssignments: EditorGroupAssignment[];
  departmentAssignment: boolean;
  departmentAssignmentStatus?: SchedulingDepartmentAssignmentStatus | null;
}

export interface EditorPickerOption {
  id: string;
  name: string;
  teamName?: string;
  photoUrl?: string | null;
}

/**
 * Pessoa ocupa uma vaga exigida? PENDING/CONFIRMED contam; ausência avisada,
 * recusada ou substituída deixam a vaga aberta para reposição.
 */
export function personOccupiesSlot(person: EditorPerson): boolean {
  return person.status === undefined
    || person.status === 'PENDING'
    || person.status === 'CONFIRMED';
}

export function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}
