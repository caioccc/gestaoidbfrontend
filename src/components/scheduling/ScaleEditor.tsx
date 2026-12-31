import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import {
  Alert,
  Card,
  Group,
  Loader,
  Menu,
  Modal,
  Stack,
  Text,
} from '@mantine/core';
import {
  IconDotsVertical,
  IconGripVertical,
  IconPlus,
} from '@tabler/icons-react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  schedulingApi,
  schedulingListItems,
  toSchedulingApiError,
} from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingActivityDetail,
  SchedulingCandidateCollaborator,
  SchedulingDepartment,
  SchedulingDepartmentFunction,
  SchedulingOrderItem,
  SchedulingRotationItem,
  SchedulingRotationSuggestedPerson,
  SchedulingScale,
  SchedulingScalePayload,
  SchedulingScaleSection,
  SchedulingServiceRoleView,
} from '../../types/scheduling';
import AddToServicePanel from './AddToServicePanel';
import CollaboratorFormModal from './CollaboratorFormModal';
import EditorActionBar from './EditorActionBar';
import EditorContextBar from './EditorContextBar';
import GroupBlockEditor from './GroupBlockEditor';
import MomentRow from './MomentRow';
import NoPeopleOption from './NoPeopleOption';
import PersonPickerInline from './PersonPickerInline';
import SchedulingActionToast from './SchedulingActionToast';
import ServiceRoleInlineEditor from './ServiceRoleInlineEditor';
import { participationNeedsReplacement } from './statusVisuals';
import {
  createServiceRoleDraft,
  hasRoleTarget,
  roleTargetSummary,
  rolesFingerprint,
  serviceRoleDraftsFromView,
  serviceRolePayloads,
  type ServiceRoleDraft,
} from './serviceRoleDrafts';
import {
  personOccupiesSlot,
  type EditorGroupAssignment,
  type EditorPerson,
  type EditorPickerOption,
  type EditorPosition,
  type EditorSection,
} from './editorTypes';

export interface ScaleEditorHandle {
  isDirty: () => boolean;
  save: () => Promise<boolean>;
  discard: () => void;
}

interface ScaleEditorProps {
  activity: SchedulingActivityDetail;
  onSaved?: () => void;
  onDirtyChange?: (dirty: boolean) => void;
  /** Navega para o detalhe (toast "Ver atividade" e pós-publicação). */
  onGoToActivity?: () => void;
  onPublished?: () => void;
  /** URL atual para o link de cadastro de funções (`returnTo`). */
  returnToHref?: string;
  focusPositionId?: number | null;
  replaceParticipationId?: number | null;
}

interface CollaboratorRow {
  id: string;
  name: string;
  teamName: string;
  teamId: number | null;
  functionIds: Set<number>;
}

interface PickerState {
  sectionIndex: number;
  positionKey: string;
  showAll: boolean;
  search: string;
  replacePersonId: string | null;
}

interface EditorBlock {
  key: string;
  sectionIndex: number;
  department: SchedulingDepartment;
  team: number | null;
  name: string;
  order: number | null;
  positions: EditorPosition[];
  chips: Array<{ id: string; label: string }>;
  groupUnit?: EditorGroupAssignment;
  ungrouped?: boolean;
}

interface ResolvedMoment {
  key: string;
  kind: 'TEAM' | 'SERVICE_ROLE';
  teamId: number | null;
  roleKey: string | null;
  name: string;
  order: number;
}

let keySequence = 0;
function nextKey(prefix: string): string {
  keySequence += 1;
  return `${prefix}-${keySequence}`;
}

function cloneSections(sections: EditorSection[]): EditorSection[] {
  return sections.map((section) => ({
    ...section,
    positions: section.positions.map((position) => ({
      ...position,
      collaborators: position.collaborators.map((person) => ({ ...person })),
    })),
    groupAssignments: section.groupAssignments.map((group) => ({ ...group })),
  }));
}

function cloneRoles(roles: ServiceRoleDraft[]): ServiceRoleDraft[] {
  return roles.map((role) => ({ ...role }));
}

const DEFAULT_FUNCTION_COUNT = 1;
const MAX_FUNCTION_COUNT = 99;

function functionDefaultCount(fn: SchedulingDepartmentFunction): number {
  const raw = fn.default_required_count ?? DEFAULT_FUNCTION_COUNT;
  if (!Number.isFinite(raw) || raw < 1) return DEFAULT_FUNCTION_COUNT;
  return Math.min(Math.max(Math.trunc(raw), 1), MAX_FUNCTION_COUNT);
}

function draftCollaboratorIds(sections: EditorSection[]): number[] {
  const ids = new Set<number>();
  sections.forEach((section) => {
    section.positions.forEach((position) => {
      position.collaborators.forEach((person) => {
        const id = Number(person.id);
        if (Number.isFinite(id)) ids.add(id);
      });
    });
  });
  return Array.from(ids);
}

function departmentUsedFunctions(
  department: SchedulingDepartment,
  options: { canManageAll: boolean; managedTeamIds: Set<number> },
): SchedulingDepartmentFunction[] {
  const activeTeamIds = new Set(
    (department.teams ?? [])
      .filter((team) => team.is_active)
      .map((team) => team.id),
  );
  return (department.functions ?? [])
    .filter((fn) => (
      fn.is_active
      && fn.used_in_activities === true
      && (fn.team == null || activeTeamIds.has(fn.team))
      && (
        options.canManageAll
        || (fn.team != null && options.managedTeamIds.has(fn.team))
      )
    ))
    .sort((left, right) => (
      (left.sort_order ?? 0) - (right.sort_order ?? 0)
      || left.name.localeCompare(right.name)
    ));
}

function positionOpenSlots(position: EditorPosition): number {
  const activeCount = position.collaborators
    .filter(personOccupiesSlot).length;
  const replaceableCount = position.collaborators
    .filter((person) => participationNeedsReplacement(
      person.status ?? '',
    )).length;
  return Math.max(
    position.requiredCount - activeCount - replaceableCount,
    0,
  );
}

function applyRotationSuggestions(
  sections: EditorSection[],
  departmentId: number,
  items: SchedulingRotationItem[],
): { sections: EditorSection[]; added: number } {
  const byFunction = new Map<number, SchedulingRotationSuggestedPerson[]>();
  items.forEach((item) => {
    if (item.suggested.length > 0) {
      byFunction.set(item.function, item.suggested);
    }
  });
  if (byFunction.size === 0) return { sections, added: 0 };
  const existingIds = new Set<number>(draftCollaboratorIds(sections));
  let added = 0;
  let anyChanged = false;
  const nextSections = sections.map((section) => {
    if (section.departmentId !== departmentId) return section;
    let changed = false;
    const positions = section.positions.map((position) => {
      const functionId = Number(position.functionId);
      if (!Number.isFinite(functionId)) return position;
      const suggestions = byFunction.get(functionId);
      if (!suggestions || suggestions.length === 0) return position;
      let openSlots = positionOpenSlots(position);
      if (openSlots <= 0) return position;
      const collaborators = [...position.collaborators];
      suggestions.forEach((suggestion) => {
        if (openSlots <= 0) return;
        if (existingIds.has(suggestion.collaborator_id)) return;
        collaborators.push({
          id: String(suggestion.collaborator_id),
          name: suggestion.name,
          status: 'PENDING',
        });
        existingIds.add(suggestion.collaborator_id);
        openSlots -= 1;
        added += 1;
      });
      if (collaborators.length === position.collaborators.length) {
        return position;
      }
      changed = true;
      return { ...position, collaborators };
    });
    if (!changed) return section;
    anyChanged = true;
    return { ...section, positions };
  });
  return {
    sections: anyChanged ? nextSections : sections,
    added,
  };
}

function sectionFingerprint(sections: EditorSection[]): string {
  return JSON.stringify(sections.map((section) => ({
    departmentId: section.departmentId,
    notes: section.notes,
    positions: section.positions.map((position) => ({
      id: position.id ?? null,
      functionId: position.functionId,
      teamId: position.teamId,
      requiredCount: position.requiredCount,
      collaborators: position.collaborators.map((person) => person.id),
    })),
    groupAssignments: section.groupAssignments.map((group) => group.teamId),
    departmentAssignment: section.departmentAssignment,
  })));
}

function orderFingerprint(keys: string[]): string {
  return keys.join(',');
}

function presentTeamIds(sections: EditorSection[]): number[] {
  const teams: number[] = [];
  const seen = new Set<number>();
  sections.forEach((section) => {
    section.positions.forEach((position) => {
      if (!position.teamId) return;
      const id = Number(position.teamId);
      if (!seen.has(id)) {
        seen.add(id);
        teams.push(id);
      }
    });
    section.groupAssignments.forEach((group) => {
      const id = Number(group.teamId);
      if (!seen.has(id)) {
        seen.add(id);
        teams.push(id);
      }
    });
  });
  return teams;
}

function resolveOrderedKeys(
  sections: EditorSection[],
  roles: ServiceRoleDraft[],
  orderKeys: string[],
): string[] {
  const teams = presentTeamIds(sections);
  const inOrderRoles = roles.filter((role) => role.inWorshipOrder);
  const valid = new Set<string>();
  teams.forEach((id) => valid.add(`TEAM:${id}`));
  inOrderRoles.forEach((role) => valid.add(`ROLE:${role.key}`));
  const ordered: string[] = [];
  const seen = new Set<string>();
  orderKeys.forEach((key) => {
    if (valid.has(key) && !seen.has(key)) {
      seen.add(key);
      ordered.push(key);
    }
  });
  teams.forEach((id) => {
    const key = `TEAM:${id}`;
    if (!seen.has(key)) {
      seen.add(key);
      ordered.push(key);
    }
  });
  inOrderRoles.forEach((role) => {
    const key = `ROLE:${role.key}`;
    if (!seen.has(key)) {
      seen.add(key);
      ordered.push(key);
    }
  });
  return ordered;
}

function mapOrderKeysFromResponse(
  orderItems: SchedulingOrderItem[] | undefined,
  roles: ServiceRoleDraft[],
): string[] {
  const roleKeyById = new Map<number, string>();
  roles.forEach((role) => {
    if (role.id != null) roleKeyById.set(role.id, role.key);
  });
  const keys: string[] = [];
  (orderItems ?? []).forEach((item) => {
    if (item.kind === 'TEAM' && item.team != null) {
      keys.push(`TEAM:${item.team}`);
    } else if (item.kind === 'SERVICE_ROLE' && item.service_role != null) {
      const roleKey = roleKeyById.get(item.service_role);
      if (roleKey) keys.push(`ROLE:${roleKey}`);
    }
  });
  return keys;
}

function mergeSavedRoles(
  drafts: ServiceRoleDraft[],
  saved: SchedulingServiceRoleView[],
): ServiceRoleDraft[] {
  const savedById = new Map<number, SchedulingServiceRoleView>();
  saved.forEach((role) => savedById.set(role.id, role));
  const usedIds = new Set<number>();
  const withIds = drafts.map((draft) => {
    if (draft.id == null) return draft;
    const match = savedById.get(draft.id);
    if (!match) return draft;
    usedIds.add(match.id);
    return {
      ...draft,
      displayPerson: match.person ?? draft.displayPerson,
      isVisitor: Boolean(match.is_visitor ?? draft.isVisitor),
      memberName: match.member_name || draft.memberName,
      teamName: match.team_name || draft.teamName,
      departmentName: match.department_name || draft.departmentName,
      assignedMemberName: match.assigned_member_name
        || draft.assignedMemberName,
      assignedManualName: match.assigned_manual_name
        || draft.assignedManualName,
    };
  });
  const unmatched = saved.filter((role) => !usedIds.has(role.id));
  return withIds.map((draft) => {
    if (draft.id != null) return draft;
    const name = draft.name.trim();
    const index = unmatched.findIndex(
      (role) => role.name.trim() === name && !usedIds.has(role.id),
    );
    if (index < 0) return draft;
    const match = unmatched[index];
    usedIds.add(match.id);
    return {
      ...draft,
      id: match.id,
      displayPerson: match.person ?? draft.displayPerson,
      isVisitor: Boolean(match.is_visitor ?? draft.isVisitor),
      memberName: match.member_name || draft.memberName,
      teamName: match.team_name || draft.teamName,
      departmentName: match.department_name || draft.departmentName,
      assignedMemberName: match.assigned_member_name
        || draft.assignedMemberName,
      assignedManualName: match.assigned_manual_name
        || draft.assignedManualName,
    };
  });
}

interface SortableRowProps {
  id: string;
  disabled: boolean;
  dragLabel: string;
  children: (
    dragHandle: React.ReactNode,
    setNodeRef: (node: HTMLElement | null) => void,
    style: React.CSSProperties,
  ) => React.ReactNode;
}

function SortableRow({
  id,
  disabled,
  dragLabel,
  children,
}: SortableRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id, disabled });
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };
  const dragHandle = disabled ? null : (
    <button
      type="button"
      className="sched-btn sched-btn--ghost sched-btn--icon sched-btn--sm"
      {...attributes}
      {...(listeners ?? {})}
      aria-label={dragLabel}
      style={{ minHeight: 48, minWidth: 48 }}
    >
      <IconGripVertical size={16} aria-hidden="true" />
    </button>
  );
  return <>{children(dragHandle, setNodeRef, style)}</>;
}

const ScaleEditor = forwardRef<ScaleEditorHandle, ScaleEditorProps>(
  function ScaleEditor({
    activity,
    onSaved,
    onDirtyChange,
    onGoToActivity,
    onPublished,
    returnToHref,
    focusPositionId,
    replaceParticipationId,
  }, ref) {
    const { t } = useLanguage();
    const isScaleCoordinator = Boolean(activity.can_manage_all_scale);
    const canManageScale = Boolean(activity.can_manage_scale);
    const canManageRoles = Boolean(activity.can_manage_service_roles);

    const [scale, setScale] = useState<SchedulingScale | null>(null);
    const [departments, setDepartments] = useState<SchedulingDepartment[]>([]);
    const [manageableIds, setManageableIds] = useState<Set<number>>(
      new Set(),
    );
    const [sections, setSections] = useState<EditorSection[]>([]);
    const [savedSections, setSavedSections] = useState<EditorSection[]>([]);
    const [baseline, setBaseline] = useState('');
    const [orderKeys, setOrderKeys] = useState<string[]>([]);
    const [savedOrderKeys, setSavedOrderKeys] = useState<string[]>([]);
    const [orderBaseline, setOrderBaseline] = useState('');
    const [roleDrafts, setRoleDrafts] = useState<ServiceRoleDraft[]>([]);
    const [savedRoleDrafts, setSavedRoleDrafts] = useState<ServiceRoleDraft[]>(
      [],
    );
    const [rolesBaseline, setRolesBaseline] = useState('');
    const [expandedRoleKey, setExpandedRoleKey] = useState<string | null>(
      null,
    );
    const [roleOrderSnapshot, setRoleOrderSnapshot] = useState<{
      key: string;
      inWorshipOrder: boolean;
    } | null>(null);
    const [roleErrors, setRoleErrors] = useState<Record<string, string>>({});
    const [addPanelOpen, setAddPanelOpen] = useState(false);
    const [announcement, setAnnouncement] = useState('');
    const [orderError, setOrderError] = useState('');
    const [candidates, setCandidates] = useState<
      Record<number, SchedulingCandidateCollaborator[]>
    >({});
    const [picker, setPicker] = useState<PickerState | null>(null);
    const focusHandledRef = useRef(false);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [publishing, setPublishing] = useState(false);
    const [error, setError] = useState('');
    const [errorCode, setErrorCode] = useState('');
    const [savedMessage, setSavedMessage] = useState('');
    const [publishWarnings, setPublishWarnings] = useState<string[]>([]);
    const [publishOpen, setPublishOpen] = useState(false);
    const [dismantleConfirmOpen, setDismantleConfirmOpen] = useState(false);
    const [collaboratorDepartment, setCollaboratorDepartment] =
      useState<SchedulingDepartment | null>(null);
    const canReorder = Boolean(
      activity.can_reorder_groups ?? scale?.can_reorder_groups ?? false,
    );
    const sectionsRef = useRef<EditorSection[]>([]);

    useEffect(() => {
      sectionsRef.current = sections;
    }, [sections]);

    const departmentMap = useMemo(() => {
      const map = new Map<number, SchedulingDepartment>();
      departments.forEach((department) => map.set(department.id, department));
      return map;
    }, [departments]);

    const manageableDepartments = useMemo(
      () => departments.filter((department) => (
        manageableIds.has(department.id)
      )),
      [departments, manageableIds],
    );

    const loadCandidateRows = (departmentIds: number[]) => {
      departmentIds.forEach((departmentId) => {
        schedulingApi
          .searchCandidates(departmentId)
          .then((data) => {
            setCandidates((current) => ({
              ...current,
              [departmentId]: data.collaborators,
            }));
          })
          .catch(() => {
            setCandidates((current) => ({
              ...current,
              [departmentId]: [],
            }));
          });
      });
    };

    const syncRotation = (
      departmentId: number,
      items: Array<{ function: SchedulingDepartmentFunction; count: number }>,
      excludeIds: number[],
    ) => {
      const requestItems = items
        .filter(({ function: fn, count }) => (
          fn.rotation_enabled !== false && count > 0
        ))
        .map(({ function: fn, count }) => ({
          function: fn.id,
          count,
          exclude_collaborator_ids: excludeIds,
        }));
      if (requestItems.length === 0) return;
      schedulingApi
        .suggestRotation(activity.id, {
          department: departmentId,
          items: requestItems,
        })
        .then((response) => {
          const result = applyRotationSuggestions(
            sectionsRef.current,
            departmentId,
            response.items ?? [],
          );
          if (result.added <= 0) return;
          sectionsRef.current = result.sections;
          setSections(result.sections);
          setAnnouncement(
            result.added === 1
              ? t.scheduling.rotationFilledOne
              : t.scheduling.rotationFilledMany.replace(
                '{count}', String(result.added),
              ),
          );
        })
        .catch(() => {
          // Sem sugestões: as vagas continuam abertas para escolha manual.
        });
    };

    const mapSectionData = (
      section: SchedulingScaleSection,
    ): EditorSection => {
      const departmentAssignments = section.department_assignments ?? [];
      return {
        departmentId: section.department,
        notes: section.notes,
        positions: section.positions.map((position) => ({
          key: nextKey('position'),
          id: position.id,
          functionId: String(position.function),
          functionName: position.function_name,
          teamId: position.team ? String(position.team) : null,
          teamName: position.team_name,
          requiredCount: position.required_count,
          collaborators: position.participations.map((participation) => ({
            id: String(participation.collaborator),
            participationId: participation.id,
            name: participation.collaborator_name,
            status: participation.status,
            replacesName: participation.replaces_name || undefined,
          })),
        })),
        groupAssignments: (section.group_assignments ?? [])
          .filter((assignment) => assignment.team != null)
          .map((assignment) => ({
            key: nextKey('group'),
            id: assignment.id,
            teamId: String(assignment.team),
            status: assignment.status,
          })),
        departmentAssignment: departmentAssignments.length > 0,
        departmentAssignmentStatus:
          departmentAssignments[0]?.status ?? null,
      };
    };

    const applyLoadedState = (
      scaleData: SchedulingScale,
      allDepartments: SchedulingDepartment[],
      manageable: Set<number>,
      filteredScaleSections: SchedulingScaleSection[],
      initialSections: EditorSection[],
      drafts: ServiceRoleDraft[],
      initialOrderKeys: string[],
    ) => {
      const mapped = initialSections;
      setScale({
        ...scaleData,
        sections: filteredScaleSections,
        service_roles: scaleData.service_roles,
      });
      setDepartments(allDepartments);
      setManageableIds(manageable);
      setSections(mapped);
      setSavedSections(cloneSections(mapped));
      setBaseline(sectionFingerprint(mapped));
      setRoleDrafts(drafts);
      setSavedRoleDrafts(cloneRoles(drafts));
      setRolesBaseline(rolesFingerprint(drafts));
      setRoleOrderSnapshot(null);
      const resolvedKeys = resolveOrderedKeys(
        mapped, drafts, initialOrderKeys,
      );
      setOrderKeys(resolvedKeys);
      setSavedOrderKeys([...resolvedKeys]);
      setOrderBaseline(orderFingerprint(resolvedKeys));
      let focusPicker: PickerState | null = null;
      if (!focusHandledRef.current && focusPositionId != null) {
        focusHandledRef.current = true;
        mapped.some((section, sectionIndex) => {
          const position = section.positions.find(
            (item) => item.id === focusPositionId,
          );
          if (!position) return false;
          const activeCount = position.collaborators.filter(
            personOccupiesSlot,
          ).length;
          if (activeCount >= position.requiredCount) return false;
          const target = replaceParticipationId != null
            ? position.collaborators.find(
              (item) => item.participationId === replaceParticipationId,
            )
            : undefined;
          focusPicker = {
            sectionIndex,
            positionKey: position.key,
            showAll: false,
            search: '',
            replacePersonId: target ? target.id : null,
          };
          return true;
        });
      }
      setPicker(focusPicker);
      const departmentIds = Array.from(
        new Set(mapped.map((section) => section.departmentId)),
      );
      if (departmentIds.length > 0) loadCandidateRows(departmentIds);
    };

    const applySavedScale = (
      data: SchedulingScale,
      currentDrafts: ServiceRoleDraft[],
    ) => {
      const filteredScaleSections = canManageScale
        ? data.sections.filter((section) => manageableIds.has(section.department))
        : data.sections;
      const mapped = filteredScaleSections.map(mapSectionData);
      setScale({
        ...data,
        sections: filteredScaleSections,
        service_roles: data.service_roles,
      });
      setSections(mapped);
      setSavedSections(cloneSections(mapped));
      setBaseline(sectionFingerprint(mapped));
      const mappedOrder = mapOrderKeysFromResponse(
        data.order_items, currentDrafts,
      );
      const resolvedKeys = resolveOrderedKeys(
        mapped, currentDrafts, mappedOrder,
      );
      setOrderKeys(resolvedKeys);
      setSavedOrderKeys([...resolvedKeys]);
      setOrderBaseline(orderFingerprint(resolvedKeys));
      setRoleDrafts(currentDrafts);
      setSavedRoleDrafts(cloneRoles(currentDrafts));
      setRolesBaseline(rolesFingerprint(currentDrafts));
      setRoleOrderSnapshot(null);
      const departmentIds = Array.from(
        new Set(mapped.map((section) => section.departmentId)),
      );
      if (departmentIds.length > 0) loadCandidateRows(departmentIds);
    };

    useEffect(() => {
      let active = true;
      setLoading(true);
      setError('');
      Promise.all([
        schedulingApi.getScale(activity.id),
        schedulingApi.listDepartments(),
      ])
        .then(async ([scaleData, departmentData]) => {
          if (!active) return;
          const summaries = schedulingListItems(departmentData);
          const details = await Promise.all(
            summaries.map((department) => (
              schedulingApi.getDepartment(department.id)
            )),
          );
          if (!active) return;
          const manageable = new Set(
            canManageScale
              ? details
                .filter((department) => (
                  isScaleCoordinator
                  || department.can_manage
                  || (department.managed_team_ids?.length ?? 0) > 0
                ))
                .map((department) => department.id)
              : [],
          );
          const scaleSectionsAll = scaleData.sections ?? [];
          const manageableSections = scaleSectionsAll.filter(
            (section) => manageable.has(section.department),
          );
          let initialSections: EditorSection[];
          if (!canManageScale) {
            initialSections = scaleSectionsAll.map(mapSectionData);
          } else if (manageableSections.length > 0) {
            initialSections = manageableSections.map(mapSectionData);
          } else {
            initialSections = activity.departments
              .filter((department) => manageable.has(department.id))
              .map((department) => ({
                departmentId: department.id,
                notes: '',
                positions: [],
                groupAssignments: [],
                departmentAssignment: false,
                departmentAssignmentStatus: null,
              }));
          }
          const sourceRoles: SchedulingServiceRoleView[] = (
            activity.service_roles && activity.service_roles.length > 0
              ? activity.service_roles
              : (scaleData.service_roles ?? []).map((role) => ({
                id: role.id ?? 0,
                name: role.name,
                person: role.member_name
                  || role.team_name
                  || role.department_name
                  || role.manual_name
                  || role.assigned_member_name
                  || '',
                target_type: role.member
                  ? 'MEMBER'
                  : role.team
                    ? 'TEAM'
                    : role.department
                      ? 'DEPARTMENT'
                      : 'MANUAL',
                in_worship_order: role.in_worship_order,
                member_id: role.member,
                member_name: role.member_name,
                team_id: role.team,
                team_name: role.team_name,
                department_id: role.department,
                department_name: role.department_name,
                assigned_member_id: role.assigned_member,
                assigned_member_name: role.assigned_member_name,
                assigned_manual_name: role.assigned_manual_name,
                manual_name: role.manual_name,
                notes: role.notes,
              }))
          );
          const drafts = serviceRoleDraftsFromView(sourceRoles);
          const mappedOrder = mapOrderKeysFromResponse(
            scaleData.order_items, drafts,
          );
          applyLoadedState(
            scaleData, details, manageable,
            canManageScale ? manageableSections : scaleSectionsAll,
            initialSections, drafts, mappedOrder,
          );
        })
        .catch((loadError) => {
          if (!active) return;
          setError(toSchedulingApiError(loadError).detail);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
      // O editor é recarregado somente ao trocar de atividade.
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activity.id]);

    const displayRoleDrafts = useMemo(() => (
      roleOrderSnapshot
        ? roleDrafts.map((role) => (
          role.key === roleOrderSnapshot.key
            ? { ...role, inWorshipOrder: roleOrderSnapshot.inWorshipOrder }
            : role
        ))
        : roleDrafts
    ), [roleDrafts, roleOrderSnapshot]);

    const resolvedMoments = useMemo<ResolvedMoment[]>(() => {
      const teamNames = new Map<number, string>();
      departments.forEach((department) => {
        (department.teams ?? []).forEach((team) => {
          teamNames.set(team.id, team.name);
        });
      });
      sections.forEach((section) => {
        section.positions.forEach((position) => {
          if (position.teamId && position.teamName) {
            const id = Number(position.teamId);
            if (!teamNames.has(id)) teamNames.set(id, position.teamName);
          }
        });
      });
      const keys = resolveOrderedKeys(sections, displayRoleDrafts, orderKeys);
      return keys.map((key, index) => {
        if (key.startsWith('TEAM:')) {
          const teamId = Number(key.slice(5));
          return {
            key,
            kind: 'TEAM' as const,
            teamId,
            roleKey: null,
            name: teamNames.get(teamId) ?? String(teamId),
            order: index + 1,
          };
        }
        const roleKey = key.slice(5);
        const draft = displayRoleDrafts.find((role) => role.key === roleKey);
        return {
          key,
          kind: 'SERVICE_ROLE' as const,
          teamId: null,
          roleKey,
          name: draft?.name.trim() || t.scheduling.serviceRoleName,
          order: index + 1,
        };
      });
    }, [sections, displayRoleDrafts, orderKeys, departments, t]);

    const resolvedKeys = resolvedMoments.map((moment) => moment.key);
    const momentOrderByKey = useMemo(() => {
      const map = new Map<string, number>();
      resolvedMoments.forEach((moment) => map.set(moment.key, moment.order));
      return map;
    }, [resolvedMoments]);

    const blocksByKey = useMemo(() => {
      const map = new Map<string, EditorBlock>();
      sections.forEach((section, sectionIndex) => {
        const department = departmentMap.get(section.departmentId);
        if (!department) return;
        const deptCanManageAll = Boolean(department.can_manage)
          || isScaleCoordinator;
        const managedTeamIds = new Set(department.managed_team_ids ?? []);
        const activeChipFunctions = (department.functions ?? []).filter(
          (fn) => (
            fn.is_active
            && (
              deptCanManageAll
              || (fn.team != null && managedTeamIds.has(fn.team))
            )
          ),
        );
        const teamNameById = new Map<number, string>();
        (department.teams ?? []).forEach((team) => {
          teamNameById.set(team.id, team.name);
        });
        const teamIds = new Set<number>();
        section.positions.forEach((position) => {
          if (position.teamId) teamIds.add(Number(position.teamId));
        });
        section.groupAssignments.forEach((assignment) => {
          teamIds.add(Number(assignment.teamId));
        });
        activeChipFunctions.forEach((fn) => {
          if (fn.team != null) teamIds.add(fn.team);
        });
        const orderedTeamIds = Array.from(teamIds).sort((left, right) => {
          const orderLeft = momentOrderByKey.get(`TEAM:${left}`) ?? 9999;
          const orderRight = momentOrderByKey.get(`TEAM:${right}`) ?? 9999;
          return orderLeft - orderRight
            || (teamNameById.get(left) ?? String(left))
              .localeCompare(teamNameById.get(right) ?? String(right));
        });
        orderedTeamIds.forEach((teamId) => {
          const key = `TEAM:${teamId}`;
          const name = teamNameById.get(teamId)
            ?? section.positions.find(
              (position) => position.teamId === String(teamId),
            )?.teamName
            ?? String(teamId);
          map.set(key, {
            key,
            sectionIndex,
            department,
            team: teamId,
            name,
            order: momentOrderByKey.get(key) ?? null,
            positions: section.positions.filter(
              (position) => position.teamId === String(teamId),
            ),
            chips: activeChipFunctions
              .filter((fn) => fn.team === teamId)
              .map((fn) => ({ id: String(fn.id), label: fn.name })),
            groupUnit: section.groupAssignments.find(
              (group) => group.teamId === String(teamId),
            ),
          });
        });
        const ungroupedPositions = section.positions.filter(
          (position) => !position.teamId,
        );
        const ungroupedChips = activeChipFunctions
          .filter((fn) => fn.team == null)
          .map((fn) => ({ id: String(fn.id), label: fn.name }));
        if (ungroupedPositions.length > 0 || ungroupedChips.length > 0) {
          map.set(`UNGROUPED:${section.departmentId}`, {
            key: `UNGROUPED:${section.departmentId}`,
            sectionIndex,
            department,
            team: null,
            name: t.scheduling.teamOptional,
            order: null,
            positions: ungroupedPositions,
            chips: ungroupedChips,
            ungrouped: true,
          });
        }
      });
      return map;
    }, [
      sections, departmentMap, isScaleCoordinator, momentOrderByKey, t,
    ]);

    const firstMomentKeyByDept = useMemo(() => {
      const map = new Map<number, string>();
      resolvedMoments.forEach((moment) => {
        if (moment.kind !== 'TEAM' || moment.teamId == null) return;
        const block = blocksByKey.get(moment.key);
        if (!block) return;
        if (!map.has(block.department.id)) {
          map.set(block.department.id, moment.key);
        }
      });
      return map;
    }, [resolvedMoments, blocksByKey]);

    const hasServiceRoles = roleDrafts.length > 0;
    const isEmptyList = sections.length === 0 && !hasServiceRoles;
    const isPublished = scale?.status === 'PUBLISHED';
    const scaleDirty = canManageScale && (
      sectionFingerprint(sections) !== baseline
      || orderFingerprint(resolvedKeys) !== orderBaseline
      || orderFingerprint(
        resolveOrderedKeys(sections, roleDrafts, orderKeys),
      ) !== orderBaseline
    );
    const rolesDirty = canManageRoles
      && rolesFingerprint(roleDrafts) !== rolesBaseline;
    const dirty = scaleDirty || rolesDirty;

    useEffect(() => {
      onDirtyChange?.(dirty);
    }, [dirty, onDirtyChange]);

    const visibleRoleErrors = useMemo(() => {
      const map = { ...roleErrors };
      const counts = new Map<string, number>();
      roleDrafts.forEach((role) => {
        const normalized = role.name.trim().toLowerCase();
        if (!normalized) return;
        counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
      });
      roleDrafts.forEach((role) => {
        const normalized = role.name.trim().toLowerCase();
        if (normalized && (counts.get(normalized) ?? 0) > 1) {
          map[role.key] = t.scheduling.serviceRoleNameDuplicate;
        }
      });
      return map;
    }, [roleDrafts, roleErrors, t]);

    const updateSection = (
      index: number,
      updater: (section: EditorSection) => EditorSection,
    ) => {
      setSections((current) => current.map((section, sectionIndex) => (
        sectionIndex === index ? updater(section) : section
      )));
    };

    const updatePosition = (
      sectionIndex: number,
      positionKey: string,
      updater: (position: EditorPosition) => EditorPosition,
    ) => {
      updateSection(sectionIndex, (section) => ({
        ...section,
        positions: section.positions.map((position) => (
          position.key === positionKey ? updater(position) : position
        )),
      }));
    };

    const addSection = (departmentId: string | number | null) => {
      if (departmentId == null || departmentId === '') return;
      const numericId = Number(departmentId);
      if (!Number.isFinite(numericId)) return;
      if (!manageableIds.has(numericId)) return;
      if (sections.some((section) => section.departmentId === numericId)) {
        return;
      }
      const department = departmentMap.get(numericId);
      const deptCanManageAll = Boolean(department?.can_manage)
        || isScaleCoordinator;
      const managedTeamIds = new Set(
        department?.managed_team_ids ?? [],
      );
      const usedFunctions = department
        ? departmentUsedFunctions(department, {
          canManageAll: deptCanManageAll,
          managedTeamIds,
        })
        : [];
      const teamNameById = new Map<number, string>();
      (department?.teams ?? []).forEach((team) => {
        teamNameById.set(team.id, team.name);
      });
      const positions: EditorPosition[] = usedFunctions.map((fn) => ({
        key: nextKey('position'),
        functionId: String(fn.id),
        functionName: fn.name,
        teamId: fn.team != null ? String(fn.team) : null,
        teamName: fn.team != null ? teamNameById.get(fn.team) : undefined,
        requiredCount: functionDefaultCount(fn),
        collaborators: [],
      }));
      setSections((current) => [
        ...current,
        {
          departmentId: numericId,
          notes: '',
          positions,
          groupAssignments: [],
          departmentAssignment: false,
          departmentAssignmentStatus: null,
        },
      ]);
      loadCandidateRows([numericId]);
      const rotationItems = usedFunctions
        .filter((fn) => fn.rotation_enabled !== false)
        .map((fn) => ({
          function: fn,
          count: functionDefaultCount(fn),
        }));
      if (rotationItems.length > 0) {
        syncRotation(
          numericId, rotationItems, draftCollaboratorIds(sections),
        );
      }
    };

    const addVacancy = (sectionIndex: number, functionId: string) => {
      const section = sections[sectionIndex];
      const department = departmentMap.get(section.departmentId);
      const fn = (department?.functions ?? []).find(
        (item) => String(item.id) === functionId,
      );
      if (!fn) return;
      const existingPosition = section.positions.find(
        (position) => position.functionId === functionId,
      );
      const newRequiredCount = existingPosition
        ? existingPosition.requiredCount + 1
        : 1;
      const activeCount = existingPosition
        ? existingPosition.collaborators.filter(personOccupiesSlot).length
        : 0;
      const replaceableCount = existingPosition
        ? existingPosition.collaborators.filter(
          (person) => participationNeedsReplacement(person.status ?? ''),
        ).length
        : 0;
      updateSection(sectionIndex, (current) => {
        const existing = current.positions.find(
          (position) => position.functionId === functionId,
        );
        if (existing) {
          return {
            ...current,
            positions: current.positions.map((position) => (
              position.key === existing.key
                ? { ...position, requiredCount: position.requiredCount + 1 }
                : position
            )),
          };
        }
        return {
          ...current,
          positions: [
            ...current.positions,
            {
              key: nextKey('position'),
              functionId,
              functionName: fn.name,
              teamId: fn.team != null ? String(fn.team) : null,
              teamName: (department?.teams ?? []).find(
                (team) => team.id === fn.team,
              )?.name,
              requiredCount: 1,
              collaborators: [],
            },
          ],
        };
      });
      if (fn.rotation_enabled !== false) {
        const missing = Math.max(
          newRequiredCount - activeCount - replaceableCount, 0,
        );
        if (missing > 0) {
          syncRotation(
            section.departmentId,
            [{ function: fn, count: missing }],
            draftCollaboratorIds(sections),
          );
        }
      }
    };

    const addGroupAssignmentForTeam = (
      sectionIndex: number,
      teamId: number | null,
    ) => {
      if (teamId == null) return;
      updateSection(sectionIndex, (current) => {
        if (
          current.groupAssignments.some(
            (group) => group.teamId === String(teamId),
          )
        ) {
          return current;
        }
        return {
          ...current,
          groupAssignments: [
            ...current.groupAssignments,
            { key: nextKey('group'), teamId: String(teamId) },
          ],
        };
      });
    };

    const openPicker = (
      sectionIndex: number,
      positionKey: string,
      replacePersonId: string | null = null,
    ) => {
      setPicker({
        sectionIndex,
        positionKey,
        showAll: false,
        search: '',
        replacePersonId,
      });
    };

    const pickPerson = (
      sectionIndex: number,
      positionKey: string,
      person: EditorPickerOption,
    ) => {
      const replacePersonId = picker
        && picker.sectionIndex === sectionIndex
        && picker.positionKey === positionKey
        ? picker.replacePersonId
        : null;
      updatePosition(sectionIndex, positionKey, (current) => {
        if (current.collaborators.some((item) => item.id === person.id)) {
          return current;
        }
        const activeCount = current.collaborators.filter(
          personOccupiesSlot,
        ).length;
        if (activeCount >= current.requiredCount) {
          return current;
        }
        const targetInactive = replacePersonId != null
          ? current.collaborators.find(
            (item) => item.id === replacePersonId
              && !personOccupiesSlot(item)
              && item.status !== 'SUBSTITUTED',
          )
          : undefined;
        const added: EditorPerson = {
          id: person.id,
          name: person.name,
          teamName: person.teamName,
          status: 'PENDING',
          replacesId: targetInactive?.id,
          replacesName: targetInactive?.name,
        };
        if (targetInactive) {
          return {
            ...current,
            collaborators: [
              ...current.collaborators.filter(
                (item) => item.id !== targetInactive.id,
              ),
              added,
            ],
          };
        }
        return {
          ...current,
          collaborators: [...current.collaborators, added],
        };
      });
      setPicker(null);
    };

    const removePerson = (
      sectionIndex: number,
      positionKey: string,
      personId: string,
    ) => {
      updatePosition(sectionIndex, positionKey, (current) => ({
        ...current,
        collaborators: current.collaborators.filter(
          (person) => person.id !== personId,
        ),
      }));
    };

    const removeOpenSlot = (
      sectionIndex: number,
      positionKey: string,
    ) => {
      updatePosition(sectionIndex, positionKey, (current) => {
        const minRequired = Math.max(current.collaborators.length, 1);
        if (current.requiredCount <= minRequired) return current;
        return { ...current, requiredCount: current.requiredCount - 1 };
      });
    };

    const handleRoleChange = (
      roleKey: string,
      updater: (role: ServiceRoleDraft) => ServiceRoleDraft,
    ) => {
      const currentRole = roleDrafts.find((role) => role.key === roleKey);
      if (!currentRole) return;
      const updated = updater(currentRole);
      setRoleDrafts((current) => current.map((role) => (
        role.key === roleKey ? updated : role
      )));
      if (currentRole.inWorshipOrder !== updated.inWorshipOrder) {
        setAnnouncement('');
      }
      setRoleErrors((current) => {
        if (!current[roleKey]) return current;
        const next = { ...current };
        delete next[roleKey];
        return next;
      });
    };

    const validateRoles = (): string | null => {
      const errors: Record<string, string> = { ...roleErrors };
      const counts = new Map<string, number>();
      roleDrafts.forEach((role) => {
        const normalized = role.name.trim().toLowerCase();
        if (normalized) {
          counts.set(normalized, (counts.get(normalized) ?? 0) + 1);
        }
      });
      let firstInvalid: string | null = null;
      roleDrafts.forEach((role) => {
        const normalized = role.name.trim().toLowerCase();
        if (!normalized) {
          errors[role.key] = t.scheduling.serviceRoleNameRequired;
          if (!firstInvalid) firstInvalid = role.key;
          return;
        }
        if ((counts.get(normalized) ?? 0) > 1) {
          errors[role.key] = t.scheduling.serviceRoleNameDuplicate;
          if (!firstInvalid) firstInvalid = role.key;
          return;
        }
        if (!hasRoleTarget(role)) {
          errors[role.key] = t.scheduling.serviceRoleTargetRequired;
          if (!firstInvalid) firstInvalid = role.key;
        }
      });
      setRoleErrors(errors);
      if (firstInvalid && expandedRoleKey !== firstInvalid) {
        const invalidRole = roleDrafts.find(
          (role) => role.key === firstInvalid,
        );
        if (invalidRole) openRoleEditor(invalidRole);
      }
      return firstInvalid;
    };

    const buildScalePayload = (
      currentDrafts: ServiceRoleDraft[],
    ): SchedulingScalePayload => {
      const selected = sections.filter((section) => (
        manageableIds.has(section.departmentId)
      ));
      const orderedKeys = resolveOrderedKeys(
        selected, currentDrafts, orderKeys,
      );
      const momentOrder: Array<{
        kind: 'TEAM' | 'SERVICE_ROLE';
        id: number;
      }> = [];
      orderedKeys.forEach((key) => {
        if (key.startsWith('TEAM:')) {
          momentOrder.push({ kind: 'TEAM', id: Number(key.slice(5)) });
          return;
        }
        const roleKey = key.slice(5);
        const draft = currentDrafts.find((role) => role.key === roleKey);
        if (draft?.id != null) {
          momentOrder.push({ kind: 'SERVICE_ROLE', id: draft.id });
        }
      });
      return {
        departments: selected.map((section) => ({
          department: section.departmentId,
          notes: section.notes,
          positions: section.positions
            .filter((position) => position.functionId)
            .map((position, index) => ({
              id: position.id,
              function: Number(position.functionId),
              team: position.teamId ? Number(position.teamId) : null,
              required_count: Math.max(position.requiredCount, 1),
              sort_order: index,
              collaborators: position.collaborators.map(
                (person) => Number(person.id),
              ),
              ...(position.collaborators.some((person) => person.replacesId)
                ? {
                  substitutions: position.collaborators.flatMap(
                    (person) => (
                      person.replacesId
                        ? [{
                          original: Number(person.replacesId),
                          substitute: Number(person.id),
                        }]
                        : []
                    ),
                  ),
                }
                : {}),
            })),
          group_assignments: section.groupAssignments
            .filter((group) => group.teamId)
            .map((group) => ({ team: Number(group.teamId) })),
          department_assignments: (
            section.departmentAssignment
              ? [{ department: section.departmentId }]
              : []
          ),
        })),
        moment_order: momentOrder,
        notes: scale?.notes ?? '',
      };
    };

    const persistChanges = async ({
      forceScale = false,
    }: { forceScale?: boolean } = {}): Promise<boolean> => {
      const invalidRole = validateRoles();
      if (invalidRole) return false;
      const scaleNeedsSave = canManageScale && (forceScale || scaleDirty);
      const rolesNeedSave = canManageRoles && rolesDirty;
      if (!scaleNeedsSave && !rolesNeedSave) return true;
      setSaving(true);
      setError('');
      setErrorCode('');
      setSavedMessage('');
      setPublishWarnings([]);
      setOrderError('');
      try {
        let draftsNow = roleDrafts;
        if (rolesNeedSave) {
          const detail = await schedulingApi.updateActivity(activity.id, {
            service_roles: serviceRolePayloads(roleDrafts),
          });
          draftsNow = mergeSavedRoles(
            roleDrafts, detail.service_roles ?? [],
          );
          setRoleDrafts(draftsNow);
          setSavedRoleDrafts(cloneRoles(draftsNow));
          setRolesBaseline(rolesFingerprint(draftsNow));
        }
        if (scaleNeedsSave) {
          const payload = buildScalePayload(draftsNow);
          const data = await schedulingApi.saveScale(activity.id, payload);
          applySavedScale(data, draftsNow);
          setSavedMessage(
            data.exists === false
              ? t.scheduling.scaleRemovedMessage
              : data.status === 'PUBLISHED'
                ? t.scheduling.scaleSavedPublished
                : t.scheduling.scaleSavedDraft,
          );
        } else if (rolesNeedSave) {
          setSavedMessage(t.scheduling.serviceRolesSaved);
        }
        onSaved?.();
        setRoleOrderSnapshot(null);
        return true;
      } catch (saveError) {
        const normalized = toSchedulingApiError(saveError);
        setError(normalized.detail);
        setErrorCode(normalized.code);
        return false;
      } finally {
        setSaving(false);
      }
    };

    const requestSave = async (): Promise<boolean> => {
      if (isEmptyList && scale?.exists) {
        setDismantleConfirmOpen(true);
        return false;
      }
      return persistChanges();
    };

    const confirmDismantle = () => {
      setDismantleConfirmOpen(false);
      void persistChanges();
    };

    const openPublishConfirm = async () => {
      if (
        !scale || saving || publishing || isPublished || isEmptyList
        || !canManageScale
      ) return;
      const ok = await persistChanges({ forceScale: true });
      if (ok) setPublishOpen(true);
    };

    const publish = () => {
      setPublishing(true);
      setError('');
      setErrorCode('');
      setSavedMessage('');
      schedulingApi
        .publishScale(activity.id)
        .then((data) => {
          applySavedScale(data, roleDrafts);
          setPublishWarnings(data.warnings ?? []);
          setPublishOpen(false);
          onSaved?.();
          onPublished?.();
        })
        .catch((publishError) => {
          const normalized = toSchedulingApiError(publishError);
          setError(normalized.detail);
          setErrorCode(normalized.code);
          setPublishOpen(false);
        })
        .finally(() => setPublishing(false));
    };

    const discard = () => {
      setSections(cloneSections(savedSections));
      setOrderKeys([...savedOrderKeys]);
      setRoleDrafts(cloneRoles(savedRoleDrafts));
      setExpandedRoleKey(null);
      setRoleOrderSnapshot(null);
      setRoleErrors({});
      setPicker(null);
      setError('');
      setErrorCode('');
      setOrderError('');
      setSavedMessage('');
      setPublishWarnings([]);
      setAnnouncement('');
    };

    useImperativeHandle(ref, () => ({
      isDirty: () => dirty,
      save: () => requestSave(),
      discard,
    }));

    const sensors = useSensors(
      useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
      useSensor(KeyboardSensor, {
        coordinateGetter: sortableKeyboardCoordinates,
      }),
    );

    const applyDirectOrder = (
      nextKeys: string[],
      previousKeys: string[],
    ) => {
      const items: Array<{ kind: 'TEAM' | 'SERVICE_ROLE'; id: number }> = [];
      for (const key of nextKeys) {
        if (key.startsWith('TEAM:')) {
          items.push({ kind: 'TEAM', id: Number(key.slice(5)) });
          continue;
        }
        const roleKey = key.slice(5);
        const draft = roleDrafts.find((role) => role.key === roleKey);
        if (draft?.id == null) {
          setOrderKeys(previousKeys);
          setOrderError(t.scheduling.orderNeedsScaleError);
          return;
        }
        items.push({ kind: 'SERVICE_ROLE', id: draft.id });
      }
      schedulingApi
        .reorderActivity(activity.id, items)
        .then(() => {
          setSavedOrderKeys([...nextKeys]);
          setOrderBaseline(orderFingerprint(nextKeys));
          setOrderError('');
        })
        .catch((reorderError: unknown) => {
          const normalized = toSchedulingApiError(reorderError);
          setOrderKeys(previousKeys);
          setOrderError(
            normalized.status === 400
              ? t.scheduling.orderNeedsScaleError
              : (normalized.detail || t.scheduling.orderNeedsScaleError),
          );
        });
    };

    const applyOrderKeys = (
      nextKeys: string[],
      movedKey: string,
      movedIndex: number,
    ) => {
      const previousKeys = resolvedKeys;
      setOrderKeys(nextKeys);
      const moved = resolvedMoments.find((moment) => moment.key === movedKey);
      if (moved) {
        setAnnouncement(
          t.scheduling.orderMovedAnnouncement
            .replace('{name}', moved.name)
            .replace('{order}', String(movedIndex + 1)),
        );
      }
      if (!canManageScale && canReorder) {
        applyDirectOrder(nextKeys, previousKeys);
      }
    };

    const moveMoment = (key: string, direction: -1 | 1) => {
      if (!canReorder) return;
      const index = resolvedKeys.indexOf(key);
      const target = index + direction;
      if (index < 0 || target < 0 || target >= resolvedKeys.length) return;
      const nextKeys = [...resolvedKeys];
      [nextKeys[index], nextKeys[target]] = [
        nextKeys[target], nextKeys[index],
      ];
      applyOrderKeys(nextKeys, key, target);
    };

    const handleDragEnd = (event: DragEndEvent) => {
      if (!canReorder) return;
      const { active, over } = event;
      if (!over || active.id === over.id) return;
      const oldIndex = resolvedKeys.indexOf(String(active.id));
      const newIndex = resolvedKeys.indexOf(String(over.id));
      if (oldIndex < 0 || newIndex < 0) return;
      const nextKeys = arrayMove(resolvedKeys, oldIndex, newIndex);
      applyOrderKeys(nextKeys, String(active.id), newIndex);
    };

    const addRoleDraft = (
      overrides: Partial<ServiceRoleDraft>,
      expand = true,
    ) => {
      const draft = createServiceRoleDraft(overrides);
      setRoleDrafts((current) => [...current, draft]);
      if (draft.inWorshipOrder) {
        setOrderKeys((keys) => [...keys, `ROLE:${draft.key}`]);
      }
      if (expand) setExpandedRoleKey(draft.key);
      return draft;
    };

    const addSuggestion = (name: string) => {
      if (!canManageRoles) return;
      const normalized = name.trim().toLowerCase();
      if (roleDrafts.some((role) => (
        role.name.trim().toLowerCase() === normalized
      ))) return;
      let inWorshipOrder = true;
      let targetType: ServiceRoleDraft['targetType'] = 'MEMBER';
      if (normalized === t.scheduling.serviceRoleDirigenteName.toLowerCase()) {
        inWorshipOrder = false;
      } else if (
        normalized === t.scheduling.serviceRoleOfertorioName.toLowerCase()
      ) {
        targetType = 'TEAM';
      }
      addRoleDraft({ name, inWorshipOrder, targetType });
    };

    const openRoleEditor = (role: ServiceRoleDraft) => {
      if (
        expandedRoleKey !== role.key
        || roleOrderSnapshot?.key !== role.key
      ) {
        setRoleOrderSnapshot({
          key: role.key,
          inWorshipOrder: role.inWorshipOrder,
        });
      }
      setExpandedRoleKey(role.key);
    };

    const closeRoleEditor = (role: ServiceRoleDraft) => {
      const name = role.name.trim();
      if (!name) {
        setRoleErrors((current) => ({
          ...current,
          [role.key]: t.scheduling.serviceRoleNameRequired,
        }));
        return;
      }
      const duplicate = roleDrafts.some((item) => (
        item.key !== role.key
        && item.name.trim().toLowerCase() === name.toLowerCase()
      ));
      if (duplicate) {
        setRoleErrors((current) => ({
          ...current,
          [role.key]: t.scheduling.serviceRoleNameDuplicate,
        }));
        return;
      }
      setRoleErrors((current) => {
        if (!current[role.key]) return current;
        const next = { ...current };
        delete next[role.key];
        return next;
      });
      setRoleOrderSnapshot(null);
      setExpandedRoleKey(null);
    };

    // Remoções no editor são rascunho até salvar: aplicam-se direto, sem modal.
    const removeDepartment = (sectionIndex: number) => {
      setPicker(null);
      setSections((current) => current.filter(
        (_, index) => index !== sectionIndex,
      ));
    };

    const removePosition = (sectionIndex: number, positionKey: string) => {
      setPicker(null);
      updateSection(sectionIndex, (current) => ({
        ...current,
        positions: current.positions.filter(
          (position) => position.key !== positionKey,
        ),
      }));
    };

    const removeGroup = (
      sectionIndex: number,
      teamId: number | null,
    ) => {
      if (teamId == null) return;
      updateSection(sectionIndex, (current) => ({
        ...current,
        positions: current.positions.filter(
          (position) => position.teamId !== String(teamId),
        ),
        groupAssignments: current.groupAssignments.filter(
          (group) => group.teamId !== String(teamId),
        ),
      }));
    };

    const removeRole = (roleKey: string) => {
      setRoleDrafts((current) => current.filter(
        (role) => role.key !== roleKey,
      ));
      setOrderKeys((keys) => keys.filter(
        (key) => key !== `ROLE:${roleKey}`,
      ));
      setRoleErrors((current) => {
        if (!current[roleKey]) return current;
        const next = { ...current };
        delete next[roleKey];
        return next;
      });
      if (expandedRoleKey === roleKey) {
        setRoleOrderSnapshot(null);
        setExpandedRoleKey(null);
      }
    };

    const isGroupLeader = canManageScale
      && manageableDepartments.length > 0
      && manageableDepartments.every((department) => !department.can_manage);
    const managedGroupNames = manageableDepartments.flatMap((department) => (
      (department.teams ?? [])
        .filter((team) => (
          team.is_active
          && (department.managed_team_ids ?? []).includes(team.id)
        ))
        .map((team) => team.name)
    ));
    const contextText = isGroupLeader
      ? t.scheduling.editorContextGroup.replace(
        '{group}', managedGroupNames.join(', '),
      )
      : t.scheduling.editorContextEditing;
    const canPublish = canManageScale && !saving && !publishing
      && !isPublished && !isEmptyList;

    if (loading) {
      return (
        <Stack align="center" py="xl" gap="sm" role="status">
          <Loader size="lg" />
          <Text size="sm" c="dimmed">
            {t.scheduling.loading}
          </Text>
        </Stack>
      );
    }

    const renderPickerFor = (
      sectionIndex: number,
      department: SchedulingDepartment,
      departmentId: number,
      position: EditorPosition,
      block: EditorBlock,
    ) => {
      if (
        !picker
        || picker.sectionIndex !== sectionIndex
        || picker.positionKey !== position.key
      ) {
        return null;
      }
      const deptCanManageAll = Boolean(department.can_manage)
        || isScaleCoordinator;
      const managedTeamIds = new Set(department.managed_team_ids ?? []);
      const collaboratorRows: CollaboratorRow[] = (
        candidates[departmentId] ?? []
      ).filter((collaborator) => (
        collaborator.is_active
        && (
          deptCanManageAll
          || (collaborator.team != null
            && managedTeamIds.has(collaborator.team))
        )
      )).map((collaborator) => ({
        id: String(collaborator.id),
        name: collaborator.name,
        teamName: collaborator.team_name ?? '',
        teamId: collaborator.team ?? null,
        functionIds: new Set(
          (collaborator.functions ?? [])
            .filter((link) => link.is_active !== false)
            .map((link) => link.function),
        ),
      }));
      const rowsWithoutSelected = collaboratorRows.filter(
        (row) => !position.collaborators.some(
          (person) => person.id === row.id,
        ),
      );
      const blockRows = block.team != null
        ? rowsWithoutSelected.filter((row) => row.teamId === block.team)
        : rowsWithoutSelected;
      const options = (picker.showAll ? rowsWithoutSelected : blockRows)
        .map(({ id, name, teamName }) => ({ id, name, teamName }));
      return (
        <PersonPickerInline
          title={block.team != null
            ? t.scheduling.pickerTitleGroup.replace('{group}', block.name)
            : t.scheduling.pickerTitleDepartment}
          options={options}
          search={picker.search}
          onSearchChange={(value) => setPicker((current) => (
            current ? { ...current, search: value } : current
          ))}
          onPick={(person) => pickPerson(
            sectionIndex, position.key, person,
          )}
          onClose={() => setPicker(null)}
          showAll={picker.showAll}
          onToggleShowAll={() => setPicker((current) => (
            current ? { ...current, showAll: !current.showAll } : current
          ))}
          showAllLink={block.team != null}
          emptyMessage={t.scheduling.noPeopleToPick}
        />
      );
    };

    const renderGroupBody = (block: EditorBlock) => {
      const department = block.department;
      const sectionIndex = block.sectionIndex;
      const functionNames = new Map<string, string>(
        (department.functions ?? []).map((fn) => [String(fn.id), fn.name]),
      );
      const deptCanManageAll = Boolean(department.can_manage)
        || isScaleCoordinator;
      if (!canManageScale) {
        return (
          <ul className="sched-readonly-positions">
            {block.positions.map((position) => (
              <li key={position.key}>
                <strong>{position.functionName}</strong>
                {' — '}
                {position.collaborators.length > 0
                  ? position.collaborators.map((p) => p.name).join(', ')
                  : t.scheduling.positionOpenSlot}
              </li>
            ))}
          </ul>
        );
      }
      return (
        <GroupBlockEditor
          embedded
          group={{
            team: block.team,
            name: block.name,
            order: block.order,
          }}
          positions={block.positions}
          functionOptions={block.chips}
          groupUnit={block.groupUnit}
          activePickerKey={
            picker && picker.sectionIndex === sectionIndex
              ? picker.positionKey
              : null
          }
          onScaleWholeGroup={() => addGroupAssignmentForTeam(
            sectionIndex, block.team,
          )}
          onRemoveGroupUnit={() => removeGroup(sectionIndex, block.team)}
          onAddVacancy={(functionId) => addVacancy(
            sectionIndex, functionId,
          )}
          onOpenPicker={(positionKey, replacePersonId) => openPicker(
            sectionIndex, positionKey, replacePersonId ?? null,
          )}
          onRemovePosition={(position) => removePosition(
            sectionIndex, position.key,
          )}
          onRemovePerson={(position, personId) => removePerson(
            sectionIndex, position.key, personId,
          )}
          onRemoveOpenSlot={(position) => removeOpenSlot(
            sectionIndex, position.key,
          )}
          renderPicker={(position) => renderPickerFor(
            sectionIndex,
            department,
            department.id,
            position,
            block,
          )}
          functionNames={functionNames}
        />
      );
    };

    const renderDepartmentMenu = (
      department: SchedulingDepartment,
      sectionIndex: number,
      section: EditorSection,
    ) => {
      if (!canManageScale) return null;
      const deptCanManageAll = Boolean(department.can_manage)
        || isScaleCoordinator;
      return (
        <Menu
          position="bottom-end"
          width={270}
          withinPortal
          transitionProps={{ duration: 0 }}
        >
          <Menu.Target>
            <button
              type="button"
              className="sched-btn sched-btn--ghost sched-btn--icon sched-btn--sm"
              aria-label={t.scheduling.departmentActionsAria.replace(
                '{department}', department.name,
              )}
              style={{ minHeight: 48, minWidth: 48 }}
            >
              <IconDotsVertical size={16} aria-hidden="true" />
            </button>
          </Menu.Target>
          <Menu.Dropdown>
            <Menu.Item
              onClick={() => setCollaboratorDepartment(department)}
              style={{ minHeight: 48 }}
            >
              {deptCanManageAll
                ? t.scheduling.addPersonToDepartment
                : t.scheduling.addPersonToGroup}
            </Menu.Item>
            {deptCanManageAll && !section.departmentAssignment ? (
              <Menu.Item
                onClick={() => updateSection(sectionIndex, (current) => ({
                  ...current,
                  departmentAssignment: true,
                  departmentAssignmentStatus: 'PENDING',
                }))}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.scaleDepartmentWholeAction}
              </Menu.Item>
            ) : null}
            {deptCanManageAll ? (
              <Menu.Item
                color="red"
                onClick={() => removeDepartment(sectionIndex)}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.departmentMenuRemove}
              </Menu.Item>
            ) : null}
          </Menu.Dropdown>
        </Menu>
      );
    };

    const renderRoleRow = (
      draft: ServiceRoleDraft,
      order: number | null,
      dragProps?: {
        dragHandle: React.ReactNode;
        setNodeRef: (node: HTMLElement | null) => void;
        style: React.CSSProperties;
      },
      canMove?: { up: boolean; down: boolean; onUp: () => void; onDown: () => void },
    ) => {
      const expanded = expandedRoleKey === draft.key;
      const panelId = `service-role-panel-${draft.key}`;
      const name = draft.name.trim() || t.scheduling.serviceRoleName;
      const summary = roleTargetSummary(draft);
      return (
        <MomentRow
          key={`ROLE:${draft.key}`}
          testId="service-role-moment-row"
          kind="SERVICE_ROLE"
          name={name}
          order={order}
          subtitle={summary}
          canReorder={canReorder && order != null}
          canMoveUp={canMove?.up}
          canMoveDown={canMove?.down}
          onMoveUp={canMove?.onUp}
          onMoveDown={canMove?.onDown}
          dragHandle={dragProps?.dragHandle}
          rowRef={dragProps?.setNodeRef}
          style={dragProps?.style}
          onToggle={canManageRoles
            ? () => {
              if (expanded) {
                closeRoleEditor(draft);
              } else {
                openRoleEditor(draft);
              }
            }
            : undefined}
          expanded={expanded}
          panelId={canManageRoles ? panelId : undefined}
        >
          {expanded && canManageRoles ? (
            <ServiceRoleInlineEditor
              key={draft.key}
              role={draft}
              activityId={activity.id}
              departments={departments}
              idPrefix={`role-${draft.key}`}
              nameError={visibleRoleErrors[draft.key]}
              onChange={(updater) => handleRoleChange(draft.key, updater)}
              onRemove={() => removeRole(draft.key)}
              onDone={() => closeRoleEditor(draft)}
            />
          ) : null}
        </MomentRow>
      );
    };

    const renderTeamRow = (
      moment: ResolvedMoment,
      dragProps?: {
        dragHandle: React.ReactNode;
        setNodeRef: (node: HTMLElement | null) => void;
        style: React.CSSProperties;
      },
      canMove?: { up: boolean; down: boolean; onUp: () => void; onDown: () => void },
    ) => {
      if (moment.teamId == null) return null;
      const block = blocksByKey.get(`TEAM:${moment.teamId}`);
      if (!block) return null;
      const department = block.department;
      const section = sections[block.sectionIndex];
      const isFirstOfDept = firstMomentKeyByDept.get(department.id)
        === moment.key;
      const actions = isFirstOfDept && section
        ? renderDepartmentMenu(department, block.sectionIndex, section)
        : null;
      return (
        <MomentRow
          key={moment.key}
          testId={`moment-team-${block.team}`}
          kind="TEAM"
          name={block.name}
          order={moment.order}
          departmentName={department.name}
          departmentColor={department.color}
          canReorder={canReorder}
          canMoveUp={canMove?.up}
          canMoveDown={canMove?.down}
          onMoveUp={canMove?.onUp}
          onMoveDown={canMove?.onDown}
          dragHandle={dragProps?.dragHandle}
          rowRef={dragProps?.setNodeRef}
          style={dragProps?.style}
          actions={actions}
        >
          {renderGroupBody(block)}
        </MomentRow>
      );
    };

    const renderMoment = (moment: ResolvedMoment, index: number) => {
      const canMove = {
        up: canReorder && index > 0,
        down: canReorder && index < resolvedMoments.length - 1,
        onUp: () => moveMoment(moment.key, -1),
        onDown: () => moveMoment(moment.key, 1),
      };
      const renderRow = (
        dragProps?: {
          dragHandle: React.ReactNode;
          setNodeRef: (node: HTMLElement | null) => void;
          style: React.CSSProperties;
        },
      ) => (
        moment.kind === 'TEAM'
          ? renderTeamRow(moment, dragProps, canMove)
          : (() => {
            const draft = roleDrafts.find(
              (role) => role.key === moment.roleKey,
            );
            if (!draft) return null;
            return renderRoleRow(draft, moment.order, dragProps, canMove);
          })()
      );
      if (!canReorder) return renderRow();
      return (
        <SortableRow
          key={moment.key}
          id={moment.key}
          disabled={false}
          dragLabel={t.scheduling.dragHandleAria.replace(
            '{name}', moment.name,
          )}
        >
          {(dragHandle, setNodeRef, style) => renderRow({
            dragHandle,
            setNodeRef,
            style,
          })}
        </SortableRow>
      );
    };

    const outOfOrderRoles = displayRoleDrafts.filter(
      (role) => !role.inWorshipOrder,
    );
    const inScaleDepartmentIds = new Set(
      sections.map((section) => section.departmentId),
    );

    return (
      <Stack gap="md">
        <EditorContextBar text={contextText} />
        {scale?.exists ? (
          <span className="sched-tag sched-tag--soft" style={{ alignSelf: 'flex-start' }}>
            {scale.status === 'PUBLISHED'
              ? t.scheduling.publishedVersionLabel.replace(
                '{version}', String(scale.version),
              )
              : t.scheduling.draftVersionLabel.replace(
                '{version}', String(scale.version),
              )}
          </span>
        ) : null}

        {isPublished ? (
          <Text size="sm" c="dimmed">
            {t.scheduling.editScalePublishedHelp}
          </Text>
        ) : null}

        {!canManageScale ? (
          <p className="sched-meta" style={{ margin: 0 }}>
            {t.scheduling.scaleReadOnlyNote}
          </p>
        ) : null}

        <p className="sched-meta" style={{ margin: 0 }}>
          {canReorder
            ? t.scheduling.orderStripHelpEditable
            : t.scheduling.orderReadOnlyNote}
        </p>
        <p className="sched-sr-only" role="status" aria-live="polite">
          {announcement}
        </p>

        {publishWarnings.length > 0 ? (
          <Alert color="orange" title={t.scheduling.publishWarningsTitle}>
            <Stack gap={4}>
              <Text size="sm">{t.scheduling.publishWarningsDescription}</Text>
              {publishWarnings.map((warning, index) => (
                <Text key={`${warning}-${index}`} size="sm">
                  {warning}
                </Text>
              ))}
            </Stack>
          </Alert>
        ) : null}

        <Card withBorder radius="md" padding="md" data-testid="editor-moments-card">
          <Stack gap="md">
            <Group justify="space-between" align="center">
              <Text fw={700} component="h3" className="sched-card-title">
                {t.scheduling.worshipOrder}
              </Text>
            </Group>

            {outOfOrderRoles.length > 0 ? (
              <div
                className="sched-outside-order"
                data-testid="editor-outside-order"
              >
                <p className="sched-role-title" style={{ margin: 0 }}>
                  {t.scheduling.outsideOrderSubtitle}
                </p>
                {outOfOrderRoles.map((display) => {
                  const draft = roleDrafts.find(
                    (role) => role.key === display.key,
                  ) ?? display;
                  return renderRoleRow(draft, null);
                })}
              </div>
            ) : null}

            {resolvedMoments.length > 0 ? (
              <div
                className="sched-order-section"
                data-testid="editor-order-section"
              >
                <p
                  className="sched-role-title"
                  data-testid="editor-order-subtitle"
                  style={{ margin: 0 }}
                >
                  {t.scheduling.orderSubtitle}
                </p>
                {canReorder ? (
                  <DndContext
                    sensors={sensors}
                    collisionDetection={closestCenter}
                    onDragEnd={handleDragEnd}
                  >
                    <SortableContext
                      items={resolvedKeys}
                      strategy={verticalListSortingStrategy}
                    >
                      <div
                        className="sched-moment-list"
                        data-testid="editor-moment-list"
                      >
                        {resolvedMoments.map(renderMoment)}
                      </div>
                    </SortableContext>
                  </DndContext>
                ) : (
                  <div
                    className="sched-moment-list"
                    data-testid="editor-moment-list"
                  >
                    {resolvedMoments.map(renderMoment)}
                  </div>
                )}
              </div>
            ) : (
              <p className="sched-meta" style={{ margin: 0 }}>
                {t.scheduling.worshipMomentsEmptyTitle}
              </p>
            )}

            {!canManageRoles && canManageScale ? (
              <p className="sched-meta" style={{ margin: 0 }}>
                {t.scheduling.serviceRolesReadOnlyNote}
              </p>
            ) : null}

            {canManageScale || canManageRoles ? (
              <>
                <AddToServicePanel
                  open={addPanelOpen}
                  onOpenChange={setAddPanelOpen}
                  roles={roleDrafts}
                  departments={manageableDepartments}
                  inScaleDepartmentIds={inScaleDepartmentIds}
                  canManageRoles={canManageRoles}
                  canManageScale={canManageScale}
                  onAddSuggestion={addSuggestion}
                  onAddRole={(name) => {
                    addRoleDraft({ name, inWorshipOrder: true });
                  }}
                  onAddDepartment={addSection}
                />
              </>
            ) : null}
          </Stack>
        </Card>

        {sections.length > 0 ? (
          <Card
            withBorder
            radius="md"
            padding="md"
            data-testid="editor-departments-card"
          >
            <Stack gap="md">
              <Text fw={700} component="h3" className="sched-card-title">
                {t.scheduling.departmentsLabel}
              </Text>
              {sections.map((section, sectionIndex) => {
                const department = departmentMap.get(section.departmentId);
                if (!department) return null;
                const deptCanManageAll = Boolean(department.can_manage)
                  || isScaleCoordinator;
                const hasMomentRow = firstMomentKeyByDept.has(department.id);
                const ungroupedBlock = blocksByKey.get(
                  `UNGROUPED:${section.departmentId}`,
                );
                const departmentTeamBlocks = Array.from(
                  blocksByKey.values(),
                ).filter((block) => (
                  block.sectionIndex === sectionIndex
                  && block.team != null
                  && !resolvedKeys.includes(block.key)
                ));
                const activeFunctions = (department.functions ?? []).filter(
                  (fn) => (
                    fn.is_active
                    && (
                      deptCanManageAll
                      || (
                        fn.team != null
                        && (department.managed_team_ids ?? []).includes(
                          fn.team,
                        )
                      )
                    )
                  ),
                );
                return (
                  <div
                    key={section.departmentId}
                    className="sched-editor-department"
                    data-testid={`editor-department-${department.id}`}
                  >
                    <div className="sched-dept-head">
                      <span
                        className="sched-dot"
                        aria-hidden="true"
                        style={{
                          backgroundColor:
                            department.color || 'var(--primary)',
                        }}
                      />
                      <span className="sched-dept-name">
                        {department.name}
                      </span>
                      {!hasMomentRow
                        ? renderDepartmentMenu(
                          department, sectionIndex, section,
                        )
                        : null}
                    </div>

                    {!canManageScale ? (
                      <p className="sched-meta">
                        {section.positions.length === 0
                          ? t.scheduling.departmentStillNoVacancies.replace(
                            '{department}', department.name,
                          )
                          : section.positions
                            .map((position) => position.functionName)
                            .join(', ')}
                      </p>
                    ) : (
                      <>
                        {ungroupedBlock ? (
                          <GroupBlockEditor
                            group={{
                              team: null,
                              name: t.scheduling.teamOptional,
                              order: null,
                            }}
                            positions={ungroupedBlock.positions}
                            functionOptions={ungroupedBlock.chips}
                            groupUnit={ungroupedBlock.groupUnit}
                            activePickerKey={
                              picker
                              && picker.sectionIndex === sectionIndex
                                ? picker.positionKey
                                : null
                            }
                            onScaleWholeGroup={() => {}}
                            onRemoveGroupUnit={() => {}}
                            onAddVacancy={(functionId) => addVacancy(
                              sectionIndex, functionId,
                            )}
                            onOpenPicker={(positionKey, replacePersonId) => (
                              openPicker(
                                sectionIndex,
                                positionKey,
                                replacePersonId ?? null,
                              )
                            )}
                            onRemovePosition={(position) => removePosition(
                              sectionIndex, position.key,
                            )}
                            onRemovePerson={(position, personId) => (
                              removePerson(
                                sectionIndex, position.key, personId,
                              )
                            )}
                            onRemoveOpenSlot={(position) => removeOpenSlot(
                              sectionIndex, position.key,
                            )}
                            renderPicker={(position) => renderPickerFor(
                              sectionIndex,
                              department,
                              department.id,
                              position,
                              ungroupedBlock,
                            )}
                            functionNames={new Map(
                              (department.functions ?? []).map((fn) => [
                                String(fn.id), fn.name,
                              ]),
                            )}
                          />
                        ) : null}

                        {departmentTeamBlocks.map((block) => (
                          <GroupBlockEditor
                            key={block.key}
                            group={{
                              team: block.team,
                              name: block.name,
                              order: null,
                            }}
                            positions={block.positions}
                            functionOptions={block.chips}
                            groupUnit={block.groupUnit}
                            activePickerKey={null}
                            onScaleWholeGroup={() => addGroupAssignmentForTeam(
                              sectionIndex, block.team,
                            )}
                            onRemoveGroupUnit={() => removeGroup(
                              sectionIndex, block.team,
                            )}
                            onAddVacancy={(functionId) => addVacancy(
                              sectionIndex, functionId,
                            )}
                            onOpenPicker={() => {}}
                            onRemovePosition={() => {}}
                            onRemovePerson={() => {}}
                            onRemoveOpenSlot={() => {}}
                            renderPicker={() => null}
                            functionNames={new Map(
                              (department.functions ?? []).map((fn) => [
                                String(fn.id), fn.name,
                              ]),
                            )}
                          />
                        ))}

                        {!ungroupedBlock
                          && departmentTeamBlocks.length === 0
                          && activeFunctions.length === 0 ? (
                            <div
                              className="sched-dept-empty"
                              data-testid={`editor-department-empty-${department.id}`}
                            >
                              <p className="sched-meta">
                                {t.scheduling.departmentStillNoVacancies
                                  .replace('{department}', department.name)}
                              </p>
                              <Link
                                href={
                                  `/escalas/departamento/${department.id}`
                                  + `?tab=structure${
                                    returnToHref
                                      ? `&returnTo=${encodeURIComponent(returnToHref)}`
                                      : ''
                                  }`
                                }
                                className="sched-btn sched-btn--ghost sched-btn--sm"
                                style={{
                                  minHeight: 48,
                                  textDecoration: 'none',
                                }}
                              >
                                <IconPlus size={14} aria-hidden="true" />
                                {t.scheduling
                                  .registerFunctionsInDepartmentAction
                                  .replace('{department}', department.name)}
                              </Link>
                            </div>
                          ) : null}

                        {deptCanManageAll ? (
                          <NoPeopleOption
                            departmentName={department.name}
                            active={section.departmentAssignment}
                            status={section.departmentAssignmentStatus}
                            onActivate={() => updateSection(
                              sectionIndex,
                              (current) => ({
                                ...current,
                                departmentAssignment: true,
                                departmentAssignmentStatus: 'PENDING',
                              }),
                            )}
                            onRemove={() => updateSection(
                              sectionIndex,
                              (current) => ({
                                ...current,
                                departmentAssignment: false,
                                departmentAssignmentStatus: null,
                              }),
                            )}
                          />
                        ) : null}
                      </>
                    )}
                  </div>
                );
              })}
            </Stack>
          </Card>
        ) : null}

        {orderError ? (
          <Alert color="orange" role="alert">
            {orderError}
          </Alert>
        ) : null}

        {error ? (
          <Alert
            color={errorCode === 'scheduling.time_conflict'
              ? 'orange'
              : 'red'}
            title={errorCode === 'scheduling.time_conflict'
              ? t.scheduling.conflictTitle
              : t.scheduling.scaleSaveError}
          >
            <Text size="sm">{error}</Text>
          </Alert>
        ) : null}

        <EditorActionBar
          dirty={dirty}
          saving={saving}
          publishing={publishing}
          isPublished={isPublished}
          canPublish={canPublish}
          showPublish={canManageScale}
          onSave={() => {
            void requestSave();
          }}
          onDiscard={discard}
          onPublish={() => {
            void openPublishConfirm();
          }}
        />

        {savedMessage ? (
          <SchedulingActionToast
            message={savedMessage}
            actionLabel={onGoToActivity
              ? t.scheduling.serviceCardOpenActivity
              : undefined}
            onAction={onGoToActivity}
            onClose={() => setSavedMessage('')}
          />
        ) : null}

        <Modal
          opened={publishOpen}
          onClose={() => setPublishOpen(false)}
          title={t.scheduling.publishConfirmTitle}
          classNames={{ content: 'scheduling-surface' }}
        >
          <Stack gap="md">
            <Text size="sm">{t.scheduling.publishConfirmDescription}</Text>
            <Group justify="flex-end" gap="sm">
              <button
                type="button"
                className="sched-btn sched-btn--secondary"
                onClick={() => setPublishOpen(false)}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.cancelAction}
              </button>
              <button
                type="button"
                className="sched-btn sched-btn--primary"
                onClick={publish}
                disabled={publishing}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.publishScale}
              </button>
            </Group>
          </Stack>
        </Modal>

        <Modal
          opened={dismantleConfirmOpen}
          onClose={() => setDismantleConfirmOpen(false)}
          title={t.scheduling.confirmDismantleScaleTitle}
          classNames={{ content: 'scheduling-surface' }}
          closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
        >
          <Stack gap="md">
            <Text size="sm">
              {t.scheduling.confirmDismantleScaleDescription}
            </Text>
            <Group justify="flex-end" gap="sm">
              <button
                type="button"
                className="sched-btn sched-btn--secondary"
                onClick={() => setDismantleConfirmOpen(false)}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.cancelAction}
              </button>
              <button
                type="button"
                className="sched-btn sched-btn--danger"
                onClick={confirmDismantle}
                disabled={saving}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.dismantleScaleAction}
              </button>
            </Group>
          </Stack>
        </Modal>

        {collaboratorDepartment ? (
          <CollaboratorFormModal
            opened={Boolean(collaboratorDepartment)}
            onClose={() => setCollaboratorDepartment(null)}
            department={collaboratorDepartment}
            fixedTeamId={collaboratorDepartment.can_manage
              ? null
              : (collaboratorDepartment.managed_team_ids?.[0] ?? null)}
            onSaved={() => {
              const departmentId = collaboratorDepartment.id;
              setCollaboratorDepartment(null);
              setSavedMessage(t.scheduling.collaboratorSaved);
              loadCandidateRows([departmentId]);
            }}
          />
        ) : null}
      </Stack>
    );
  },
);

export default ScaleEditor;
