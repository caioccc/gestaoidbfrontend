import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  Modal,
  Select,
  Stack,
  Text,
} from '@mantine/core';
import {
  IconArrowLeft,
  IconCopy,
  IconPlus,
  IconTrash,
  IconUserPlus,
  IconUsers,
} from '@tabler/icons-react';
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
  SchedulingOrderItem,
  SchedulingScale,
  SchedulingScalePayload,
  SchedulingScaleSection,
} from '../../types/scheduling';
import CollaboratorFormModal from './CollaboratorFormModal';
import EditorActionBar from './EditorActionBar';
import EditorContextBar from './EditorContextBar';
import FunctionChips from './FunctionChips';
import GroupBlockEditor from './GroupBlockEditor';
import NoPeopleOption from './NoPeopleOption';
import OrderStrip from './OrderStrip';
import PersonPickerInline from './PersonPickerInline';
import SchedulingActionToast from './SchedulingActionToast';
import {
  personOccupiesSlot,
  type EditorGroupAssignment,
  type EditorPerson,
  type EditorPickerOption,
  type EditorPosition,
  type EditorSection,
} from './editorTypes';

interface ScaleEditorProps {
  activity: SchedulingActivityDetail;
  onSaved?: () => void;
  /** Destino do "Voltar para a atividade", preservando a origem quando houver. */
  backHref?: string;
  /** Vaga aberta vinda do detalhe ("Escalar pessoa") para abrir o seletor. */
  focusPositionId?: number | null;
  /** Participação com ausência/recusa vinda do detalhe para substituição. */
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

type RemoveTarget =
  | { type: 'department'; sectionIndex: number; name: string }
  | { type: 'group'; sectionIndex: number; groupKey: string; name: string }
  | { type: 'position'; sectionIndex: number; positionKey: string; name: string };

interface EditorBlock {
  team: number | null;
  name: string;
  order: number | null;
  positions: EditorPosition[];
  chips: Array<{ id: string; label: string }>;
  groupUnit?: EditorGroupAssignment;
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

function orderFingerprint(items: SchedulingOrderItem[]): string {
  return items
    .map((item) => `${item.kind}:${item.team ?? item.service_role}`)
    .join(',');
}

function fallbackOrderItems(data: SchedulingScale): SchedulingOrderItem[] {
  const items: SchedulingOrderItem[] = [];
  const seen = new Set<string>();
  const addTeam = (teamId: number | null | undefined, name: string) => {
    if (teamId == null) return;
    const key = `TEAM:${teamId}`;
    if (seen.has(key)) return;
    seen.add(key);
    items.push({
      kind: 'TEAM',
      team: teamId,
      service_role: null,
      name,
      order: items.length + 1,
    });
  };
  data.sections.forEach((section) => {
    (section.group_order ?? []).forEach((row) => {
      addTeam(row.team, row.team_name);
    });
    section.positions.forEach((position) => {
      addTeam(position.team, position.team_name);
    });
    (section.group_assignments ?? []).forEach((assignment) => {
      addTeam(assignment.team, assignment.team_name);
    });
  });
  const roles = [...(data.service_roles ?? [])]
    .filter((role) => role.in_worship_order !== false)
    .sort((left, right) => {
    const leftOrder = left.presentation_order
      ?? left.sort_order ?? Number.MAX_SAFE_INTEGER;
    const rightOrder = right.presentation_order
      ?? right.sort_order ?? Number.MAX_SAFE_INTEGER;
    return leftOrder - rightOrder || (left.id ?? 0) - (right.id ?? 0);
  });
  roles.forEach((role) => {
    if (role.id == null) return;
    const key = `SERVICE_ROLE:${role.id}`;
    if (seen.has(key)) return;
    seen.add(key);
    items.push({
      kind: 'SERVICE_ROLE',
      team: null,
      service_role: role.id,
      name: role.name,
      order: items.length + 1,
    });
  });
  return items.map((item, index) => ({ ...item, order: index + 1 }));
}


/**
 * Editor de escala por toque: a escala aparece como ela é (grupos em ordem,
 * vagas em linhas, vaga → pessoa) e se edita com toques, sem formulário de
 * função/grupo/vagas/pessoas. Preserva as regras de negócio existentes.
 */
export default function ScaleEditor({
  activity,
  onSaved,
  backHref,
  focusPositionId,
  replaceParticipationId,
}: ScaleEditorProps) {
  const { t } = useLanguage();
  const isScaleCoordinator = Boolean(activity.can_manage_all_scale);
  const [scale, setScale] = useState<SchedulingScale | null>(null);
  const [departments, setDepartments] = useState<SchedulingDepartment[]>([]);
  const [sections, setSections] = useState<EditorSection[]>([]);
  const [savedSections, setSavedSections] = useState<EditorSection[]>([]);
  const [baseline, setBaseline] = useState('');
  const [orderItems, setOrderItems] = useState<SchedulingOrderItem[]>([]);
  const [savedOrderItems, setSavedOrderItems] = useState<SchedulingOrderItem[]>(
    [],
  );
  const [orderBaseline, setOrderBaseline] = useState('');
  const [candidates, setCandidates] = useState<
    Record<number, SchedulingCandidateCollaborator[]>
  >({});
  const [picker, setPicker] = useState<PickerState | null>(null);
  const focusHandledRef = useRef(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<RemoveTarget | null>(null);
  const [error, setError] = useState('');
  const [errorCode, setErrorCode] = useState('');
  const [savedMessage, setSavedMessage] = useState('');
  const [publishWarnings, setPublishWarnings] = useState<string[]>([]);
  const [publishOpen, setPublishOpen] = useState(false);
  const [copyOpen, setCopyOpen] = useState(false);
  const copyDate = activity.date.slice(0, 7);
  const [copyCandidates, setCopyCandidates] = useState<
    Array<{ value: string; label: string }>
  >([]);
  const [copySourceId, setCopySourceId] = useState<string | null>(null);
  const [copying, setCopying] = useState(false);
  const [collaboratorDepartment, setCollaboratorDepartment] =
    useState<SchedulingDepartment | null>(null);
  const departmentMap = useMemo(() => {
    const map = new Map<number, SchedulingDepartment>();
    departments.forEach((department) => map.set(department.id, department));
    return map;
  }, [departments]);

  const resolvedOrderItems = useMemo<SchedulingOrderItem[]>(() => {
    const teamNames = new Map<number, string>();
    departments.forEach((department) => {
      (department.teams ?? []).forEach((team) => {
        teamNames.set(team.id, team.name);
      });
    });
    const presentTeams = new Set<number>();
    sections.forEach((section) => {
      section.positions.forEach((position) => {
        if (position.teamId) {
          const teamId = Number(position.teamId);
          presentTeams.add(teamId);
          if (position.teamName && !teamNames.has(teamId)) {
            teamNames.set(teamId, position.teamName);
          }
        }
      });
      section.groupAssignments.forEach((assignment) => {
        presentTeams.add(Number(assignment.teamId));
      });
    });
    const roles = (scale?.service_roles ?? []).filter(
      (role) => role.in_worship_order !== false,
    );
    const roleNames = new Map<number, string>();
    const presentRoles = new Set<number>();
    roles.forEach((role) => {
      if (role.id != null) {
        roleNames.set(role.id, role.name);
        presentRoles.add(role.id);
      }
    });
    const items: SchedulingOrderItem[] = [];
    const seen = new Set<string>();
    const push = (item: SchedulingOrderItem) => {
      const key = `${item.kind}:${item.team ?? item.service_role}`;
      if (seen.has(key)) return;
      seen.add(key);
      items.push({ ...item, order: items.length + 1 });
    };
    orderItems.forEach((item) => {
      if (
        item.kind === 'TEAM'
        && item.team != null
        && presentTeams.has(item.team)
      ) {
        push({
          ...item,
          name: teamNames.get(item.team) ?? item.name,
        });
      } else if (
        item.kind === 'SERVICE_ROLE'
        && item.service_role != null
        && presentRoles.has(item.service_role)
      ) {
        push({
          ...item,
          name: roleNames.get(item.service_role) ?? item.name,
        });
      }
    });
    presentTeams.forEach((teamId) => {
      push({
        kind: 'TEAM',
        team: teamId,
        service_role: null,
        name: teamNames.get(teamId) ?? String(teamId),
        order: items.length + 1,
      });
    });
    roles.forEach((role) => {
      if (role.id == null) return;
      push({
        kind: 'SERVICE_ROLE',
        team: null,
        service_role: role.id,
        name: role.name,
        order: items.length + 1,
      });
    });
    return items;
  }, [orderItems, sections, departments, scale]);

  const manageableIds = useMemo(
    () => new Set(
      isScaleCoordinator
        ? departments.map((department) => department.id)
        : departments
          .filter(
            (department) => department.can_manage
              || (department.managed_team_ids?.length ?? 0) > 0,
          )
          .map((department) => department.id),
    ),
    [departments, isScaleCoordinator],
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
          setCandidates((current) => ({ ...current, [departmentId]: [] }));
        });
    });
  };

  const mapSectionData = (section: SchedulingScaleSection): EditorSection => {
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
      departmentAssignmentStatus: departmentAssignments[0]?.status ?? null,
    };
  };

  const applyScale = (data: SchedulingScale) => {
    const mapped = data.sections.map(mapSectionData);
    setScale(data);
    setSections(mapped);
    setSavedSections(cloneSections(mapped));
    setBaseline(sectionFingerprint(mapped));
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
    const normalizedOrder = (
      data.order_items && data.order_items.length > 0
        ? data.order_items
        : fallbackOrderItems(data)
    ).map((item, index) => ({ ...item, order: index + 1 }));
    setOrderItems(normalizedOrder);
    setSavedOrderItems(normalizedOrder.map((item) => ({ ...item })));
    setOrderBaseline(orderFingerprint(normalizedOrder));
    const departmentIds = data.sections.map(
      (section) => section.department,
    );
    if (departmentIds.length > 0) {
      loadCandidateRows(departmentIds);
    }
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
        const list = schedulingListItems(departmentData)
          .filter(
            (department) => isScaleCoordinator
              || department.can_manage
              || (department.managed_team_ids?.length ?? 0) > 0,
          );
        const details = await Promise.all(
          list.map((department) => schedulingApi.getDepartment(department.id)),
        );
        if (!active) return;
        setDepartments(details);
        const manageable = new Set(
          details.map((department) => department.id),
        );
        if (scaleData.sections.some(
          (section) => manageable.has(section.department),
        )) {
          applyScale({
            ...scaleData,
            sections: scaleData.sections.filter(
              (section) => manageable.has(section.department),
            ),
          });
        } else {
          const fromActivity: EditorSection[] = activity.departments
            .filter((department) => manageable.has(department.id))
            .map((department) => ({
              departmentId: department.id,
              notes: '',
              positions: [],
              groupAssignments: [],
              departmentAssignment: false,
              departmentAssignmentStatus: null,
            }));
          setScale(scaleData);
          setSections(fromActivity);
          setSavedSections(cloneSections(fromActivity));
          setBaseline(sectionFingerprint(fromActivity));
          const initialOrder = fallbackOrderItems({
            ...scaleData,
            sections: scaleData.sections.filter(
              (section) => manageable.has(section.department),
            ),
          });
          setOrderItems(initialOrder);
          setSavedOrderItems(initialOrder.map((item) => ({ ...item })));
          setOrderBaseline(orderFingerprint(initialOrder));
          if (fromActivity.length > 0) {
            loadCandidateRows(
              fromActivity.map((section) => section.departmentId),
            );
          }
        }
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

  const addSection = (departmentId: string | null) => {
    if (!departmentId) return;
    const numericId = Number(departmentId);
    if (sections.some((section) => section.departmentId === numericId)) {
      return;
    }
    setSections((current) => [
      ...current,
      {
        departmentId: numericId,
        notes: '',
        positions: [],
        groupAssignments: [],
        departmentAssignment: false,
        departmentAssignmentStatus: null,
      },
    ]);
    loadCandidateRows([numericId]);
  };

  const addVacancy = (sectionIndex: number, functionId: string) => {
    const section = sections[sectionIndex];
    const department = departmentMap.get(section.departmentId);
    const fn = (department?.functions ?? []).find(
      (item) => String(item.id) === functionId,
    );
    if (!fn) return;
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
      // O registro anterior (ausência/recusa) fica preservado no backend como
      // SUBSTITUTED; na vaga aparece só a pessoa nova com "Substituindo <nome>".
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

  const moveOrderItem = (key: string, direction: -1 | 1) => {
    if (!scale?.can_reorder_groups) return;
    const items = resolvedOrderItems.map((item) => ({ ...item }));
    const index = items.findIndex(
      (item) => `${item.kind}:${item.team ?? item.service_role}` === key,
    );
    const swapIndex = index + direction;
    if (index < 0 || swapIndex < 0 || swapIndex >= items.length) return;
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
    setOrderItems(items.map((item, position) => ({
      ...item,
      order: position + 1,
    })));
  };

  const buildPayload = (): SchedulingScalePayload => {
    const selected = sections.filter((section) => (
      manageableIds.has(section.departmentId)
    ));
    const payload: SchedulingScalePayload = {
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
      moment_order: resolvedOrderItems.map((item) => ({
        kind: item.kind,
        id: Number(
          item.kind === 'TEAM' ? item.team : item.service_role,
        ),
      })),
      notes: scale?.notes ?? '',
    };
    return payload;
  };

  const save = () => {
    setSaving(true);
    setError('');
    setErrorCode('');
    setSavedMessage('');
    setPublishWarnings([]);
    schedulingApi
      .saveScale(activity.id, buildPayload())
      .then((data) => {
        applyScale({
          ...data,
          sections: data.sections.filter(
            (section) => manageableIds.has(section.department),
          ),
        });
        setSavedMessage(
          data.status === 'PUBLISHED'
            ? t.scheduling.scaleSavedPublished
            : t.scheduling.scaleSavedDraft,
        );
        onSaved?.();
      })
      .catch((saveError) => {
        const normalized = toSchedulingApiError(saveError);
        setError(normalized.detail);
        setErrorCode(normalized.code);
      })
      .finally(() => setSaving(false));
  };

  const openPublishConfirm = () => {
    if (!scale || saving || publishing || isPublished) return;
    setSaving(true);
    setError('');
    setErrorCode('');
    setSavedMessage('');
    setPublishWarnings([]);
    schedulingApi
      .saveScale(activity.id, buildPayload())
      .then((data) => {
        applyScale({
          ...data,
          sections: data.sections.filter(
            (section) => manageableIds.has(section.department),
          ),
        });
        setPublishOpen(true);
      })
      .catch((saveError) => {
        const normalized = toSchedulingApiError(saveError);
        setError(normalized.detail);
        setErrorCode(normalized.code);
      })
      .finally(() => setSaving(false));
  };

  const publish = () => {
    setPublishing(true);
    setError('');
    setErrorCode('');
    setSavedMessage('');
    schedulingApi
      .publishScale(activity.id)
      .then((data) => {
        applyScale({
          ...data,
          sections: data.sections.filter(
            (section) => manageableIds.has(section.department),
          ),
        });
        setPublishWarnings(data.warnings ?? []);
        setPublishOpen(false);
        onSaved?.();
      })
      .catch((publishError) => {
        const normalized = toSchedulingApiError(publishError);
        setError(normalized.detail);
        setErrorCode(normalized.code);
        setPublishOpen(false);
      })
      .finally(() => setPublishing(false));
  };

  const openCopy = () => {
    const departmentId = sections[0]?.departmentId
      ?? activity.departments[0]?.id;
    if (!departmentId) return;
    setCopyOpen(true);
    setCopySourceId(null);
    schedulingApi
      .overview({
        month: copyDate,
        scope: `department:${departmentId}`,
        department: departmentId,
      })
      .then((data) => {
        setCopyCandidates(
          data.activities
            .filter((item) => item.id !== activity.id)
            .map((item) => ({
              value: String(item.id),
              label: `${item.date} · ${item.title}`,
            })),
        );
      })
      .catch(() => setCopyCandidates([]));
  };

  const copyPrevious = () => {
    if (!copySourceId) return;
    setCopying(true);
    setError('');
    schedulingApi
      .copyScale(activity.id, Number(copySourceId))
      .then((data) => {
        applyScale(data);
        setSavedMessage(t.scheduling.copyScaleSuccess);
        setCopyOpen(false);
        onSaved?.();
      })
      .catch((copyError) => {
        setError(toSchedulingApiError(copyError).detail);
      })
      .finally(() => setCopying(false));
  };

  const discard = () => {
    setSections(cloneSections(savedSections));
    setOrderItems(savedOrderItems.map((item) => ({ ...item })));
    setPicker(null);
    setError('');
    setErrorCode('');
    setSavedMessage('');
    setPublishWarnings([]);
  };

  const isGroupLeader = departments.length > 0
    && departments.every((department) => !department.can_manage);
  const managedGroupNames = departments.flatMap((department) => (
    (department.teams ?? [])
      .filter((team) => (
        team.is_active
        && (department.managed_team_ids ?? []).includes(team.id)
      ))
      .map((team) => team.name)
  ));

  const departmentOptions = departments
    .filter((department) => (
      manageableIds.has(department.id)
      && !sections.some(
        (section) => section.departmentId === department.id,
      )
    ))
    .map((department) => ({
      value: String(department.id),
      label: department.name,
    }));

  const isPublished = scale?.status === 'PUBLISHED';
  const canPublish = !saving && !publishing && !isPublished;
  const dirty = sectionFingerprint(sections) !== baseline
    || orderFingerprint(resolvedOrderItems) !== orderBaseline;
  const editorTitle = isGroupLeader
    ? t.scheduling.editGroupScaleTitle
    : (scale?.exists
      ? t.scheduling.editScaleAction
      : t.scheduling.editScaleTitle);
  const contextText = scale?.can_reorder_groups
    ? t.scheduling.editorContextDirector
    : isGroupLeader
      ? t.scheduling.editorContextGroup.replace(
        '{group}', managedGroupNames.join(', '),
      )
      : t.scheduling.editorContextDepartment;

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

  if (departments.length === 0) {
    return (
      <Alert color="yellow" title={t.scheduling.departmentDeniedTitle}>
        {t.scheduling.departmentDeniedDescription}
      </Alert>
    );
  }

  const renderDepartmentSection = (
    section: EditorSection,
    sectionIndex: number,
  ) => {
    const department = departmentMap.get(section.departmentId);
    if (!department) return null;
    const deptCanManageAll = Boolean(department.can_manage)
      || isScaleCoordinator;
    const managedTeamIds = new Set(department.managed_team_ids ?? []);
    const teamNameById = new Map<number, string>();
    (department.teams ?? []).forEach((team) => {
      teamNameById.set(team.id, team.name);
    });
    const allFunctions = (department.functions ?? []).map((item) => ({
      id: String(item.id),
      label: item.name,
      team: item.team ?? null,
      isActive: item.is_active,
    }));
    const functionNames = new Map<string, string>(
      allFunctions.map((item) => [item.id, item.label]),
    );
    const persistedFunctionIds = new Set(
      section.positions
        .filter((position) => position.id && position.functionId)
        .map((position) => position.functionId as string),
    );
    const allowedFunctions = allFunctions.filter((item) => (
      (deptCanManageAll
        || (item.team != null && managedTeamIds.has(item.team)))
      && (item.isActive || persistedFunctionIds.has(item.id))
    ));
    const activeChipFunctions = allowedFunctions.filter(
      (item) => item.isActive,
    );
    const collaboratorRows: CollaboratorRow[] = (
      candidates[department.id] ?? []
    ).filter((collaborator) => (
      collaborator.is_active
      && (deptCanManageAll
        || (collaborator.team != null
          && managedTeamIds.has(collaborator.team)))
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
    const sectionTeamIds = new Set<number>();
    section.positions.forEach((position) => {
      if (position.teamId) sectionTeamIds.add(Number(position.teamId));
    });
    section.groupAssignments.forEach((assignment) => {
      sectionTeamIds.add(Number(assignment.teamId));
    });
    const scaleGroups = resolvedOrderItems
      .filter((item) => (
        item.kind === 'TEAM'
        && item.team != null
        && sectionTeamIds.has(item.team)
      ))
      .map((item) => ({
        team: item.team as number,
        name: item.name,
        order: item.order,
      }));
    const blocks: EditorBlock[] = [];
    const blocksByTeam = new Map<number, EditorBlock>();
    scaleGroups.forEach((group) => {
      const block: EditorBlock = {
        team: group.team,
        name: group.name,
        order: group.order,
        positions: section.positions.filter(
          (position) => position.teamId === String(group.team),
        ),
        chips: activeChipFunctions
          .filter((item) => item.team === group.team)
          .map((item) => ({ id: item.id, label: item.label })),
        groupUnit: section.groupAssignments.find(
          (unit) => unit.teamId === String(group.team),
        ),
      };
      blocks.push(block);
      blocksByTeam.set(group.team, block);
    });
    activeChipFunctions.forEach((item) => {
      if (item.team == null || blocksByTeam.has(item.team)) return;
      const name = teamNameById.get(item.team)
        ?? section.positions.find(
          (position) => position.teamId === String(item.team),
        )?.teamName
        ?? String(item.team);
      const block: EditorBlock = {
        team: item.team,
        name,
        order: null,
        positions: [],
        chips: activeChipFunctions
          .filter((fn) => fn.team === item.team)
          .map((fn) => ({ id: fn.id, label: fn.label })),
      };
      blocks.push(block);
      blocksByTeam.set(item.team, block);
    });
    const ungroupedPositions = section.positions.filter(
      (position) => !position.teamId,
    );
    const ungroupedChips = activeChipFunctions
      .filter((item) => item.team == null)
      .map((item) => ({ id: item.id, label: item.label }));
    if (ungroupedPositions.length > 0 || ungroupedChips.length > 0) {
      blocks.push({
        team: null,
        name: t.scheduling.teamOptional,
        order: null,
        positions: ungroupedPositions,
        chips: ungroupedChips,
      });
    }
    return (
      <Card
        key={section.departmentId}
        withBorder
        radius="md"
        padding="md"
      >
        <Stack gap="md">
          <Group justify="space-between" align="center" wrap="wrap">
            <Group gap="xs">
              <Text fw={700} component="h3">
                {department.name}
              </Text>
              <Badge variant="light">
                {t.scheduling.departmentScope}
              </Badge>
            </Group>
            <Group gap="xs" wrap="wrap">
              <Button
                variant="subtle"
                leftSection={<IconUserPlus size={16} aria-hidden="true" />}
                onClick={() => setCollaboratorDepartment(department)}
                style={{ minHeight: 48 }}
              >
                {deptCanManageAll
                  ? t.scheduling.addPersonToDepartment
                  : t.scheduling.addPersonToGroup}
              </Button>
              {deptCanManageAll ? (
                <Button
                  variant="subtle"
                  color="red"
                  leftSection={<IconTrash size={16} aria-hidden="true" />}
                  onClick={() => setRemoveTarget({
                    type: 'department',
                    sectionIndex,
                    name: department.name,
                  })}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.removeDepartmentAction}
                </Button>
              ) : null}
            </Group>
          </Group>

          {blocks.length === 0 ? (
            <div className="sched-empty-state" data-testid="editor-empty-state">
              <span className="sched-empty-icon" aria-hidden="true">
                <IconUsers size={20} />
              </span>
              <p className="sched-empty-title">
                {t.scheduling.groupBlockNoFunctions}
              </p>
              <p className="sched-empty-text">
                {t.scheduling.groupNoFunctionsDescription}
              </p>
              <div className="sched-empty-actions">
                <Button
                  component={Link}
                  href={`/escalas/departamento/${department.id}`}
                  leftSection={<IconPlus size={16} aria-hidden="true" />}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.registerFunctionInGroupAction}
                </Button>
                <Button
                  component={Link}
                  href={backHref ?? `/escalas/atividade/${activity.id}`}
                  variant="default"
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.backToActivityAction}
                </Button>
              </div>
            </div>
          ) : blocks.map((block) => (
            <GroupBlockEditor
              key={block.team ?? 'none'}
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
              onRemoveGroupUnit={() => setRemoveTarget({
                type: 'group',
                sectionIndex,
                groupKey: block.groupUnit?.key ?? '',
                name: block.name,
              })}
              onAddVacancy={(functionId) => addVacancy(
                sectionIndex, functionId,
              )}
              onOpenPicker={(positionKey, replacePersonId) => openPicker(
                sectionIndex, positionKey, replacePersonId ?? null,
              )}
              onRemovePosition={(position) => {
                setPicker(null);
                setRemoveTarget({
                  type: 'position',
                  sectionIndex,
                  positionKey: position.key,
                  name: functionNames.get(position.functionId ?? '')
                    ?? position.functionName
                    ?? t.scheduling.functionLabel,
                });
              }}
              onRemovePerson={(position, personId) => removePerson(
                sectionIndex, position.key, personId,
              )}
              onRemoveOpenSlot={(position) => removeOpenSlot(
                sectionIndex, position.key,
              )}
              renderPicker={(position) => {
                if (
                  !picker
                  || picker.sectionIndex !== sectionIndex
                  || picker.positionKey !== position.key
                ) {
                  return null;
                }
                const rowsWithoutSelected = collaboratorRows.filter(
                  (row) => !position.collaborators.some(
                    (person) => person.id === row.id,
                  ),
                );
                const blockRows = block.team != null
                  ? rowsWithoutSelected.filter(
                    (row) => row.teamId === block.team,
                  )
                  : rowsWithoutSelected;
                const options = (picker.showAll
                  ? rowsWithoutSelected
                  : blockRows
                ).map(({ id, name, teamName }) => ({ id, name, teamName }));
                return (
                  <PersonPickerInline
                    title={block.team != null
                      ? t.scheduling.pickerTitleGroup.replace(
                        '{group}', block.name,
                      )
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
              }}
              functionNames={functionNames}
            />
          ))}

          {deptCanManageAll ? (
            <NoPeopleOption
              departmentName={department.name}
              active={section.departmentAssignment}
              status={section.departmentAssignmentStatus}
              onActivate={() => updateSection(sectionIndex, (current) => ({
                ...current,
                departmentAssignment: true,
                departmentAssignmentStatus: 'PENDING',
              }))}
              onRemove={() => updateSection(sectionIndex, (current) => ({
                ...current,
                departmentAssignment: false,
                departmentAssignmentStatus: null,
              }))}
            />
          ) : null}
        </Stack>
      </Card>
    );
  };

  return (
    <Stack gap="md">
      <Group justify="space-between" align="flex-start" wrap="wrap">
        <div>
          <Text component="h2" fw={700} size="lg">
            {editorTitle}
          </Text>
          {scale?.exists ? (
            <span className="sched-tag sched-tag--soft" style={{ marginTop: 4 }}>
              {scale.status === 'PUBLISHED'
                ? t.scheduling.publishedVersionLabel.replace(
                  '{version}', String(scale.version),
                )
                : t.scheduling.draftVersionLabel.replace(
                  '{version}', String(scale.version),
                )}
            </span>
          ) : null}
        </div>
        <Group gap="xs" wrap="wrap">
          <Button
            variant="subtle"
            onClick={openCopy}
            leftSection={<IconCopy size={16} aria-hidden="true" />}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.copyPreviousScaleLabel}
          </Button>
          <Button
            component={Link}
            href={backHref ?? `/escalas/atividade/${activity.id}`}
            variant="default"
            leftSection={<IconArrowLeft size={16} aria-hidden="true" />}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.backToActivityAction}
          </Button>
        </Group>
      </Group>

      {isPublished ? (
        <Text size="sm" c="dimmed">
          {t.scheduling.editScalePublishedHelp}
        </Text>
      ) : null}

      <EditorContextBar text={contextText} />

      <OrderStrip
        items={resolvedOrderItems.map((item) => ({
          key: `${item.kind}:${item.team ?? item.service_role}`,
          name: item.name,
          kind: item.kind,
        }))}
        canReorder={Boolean(scale?.can_reorder_groups)}
        onMove={moveOrderItem}
        helpText={scale?.can_reorder_groups
          ? t.scheduling.orderStripHelpEditable
          : t.scheduling.orderStripHelpReadOnly}
      />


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

      {sections.map(renderDepartmentSection)}

      {!isGroupLeader && departmentOptions.length > 0 ? (
        <FunctionChips
          options={departmentOptions.map((option) => ({
            id: option.value,
            label: option.label,
          }))}
          onSelect={(selectedId) => addSection(String(selectedId))}
          label={t.scheduling.addDepartmentSection}
          ariaLabel={t.scheduling.addDepartmentSection}
        />
      ) : null}

      {error ? (
        <Alert
          color={errorCode === 'scheduling.time_conflict' ? 'orange' : 'red'}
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
        onSave={save}
        onDiscard={discard}
        onPublish={openPublishConfirm}
      />

      {savedMessage ? (
        <SchedulingActionToast
          message={savedMessage}
          onClose={() => setSavedMessage('')}
        />
      ) : null}

      <Modal
        opened={removeTarget !== null}
        onClose={() => setRemoveTarget(null)}
        title={
          removeTarget?.type === 'department'
            ? t.scheduling.confirmRemoveDepartmentTitle.replace(
              '{department}', removeTarget.name,
            )
            : removeTarget?.type === 'group'
              ? t.scheduling.confirmRemoveGroupTitle.replace(
                '{group}', removeTarget.name,
              )
              : removeTarget
                ? t.scheduling.confirmRemovePositionTitle.replace(
                  '{function}', removeTarget.name,
                )
                : ''
        }
        size="md"
        classNames={{ content: 'scheduling-surface' }}
        closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
      >
        <Stack gap="md">
          <Text size="sm">
            {removeTarget?.type === 'department'
              ? t.scheduling.confirmRemoveDepartmentDescription
              : removeTarget?.type === 'group'
                ? t.scheduling.confirmRemoveGroupDescription
                : t.scheduling.confirmRemovePositionDescription}
          </Text>
          <Group justify="flex-end" gap="sm">
            <Button
              variant="default"
              onClick={() => setRemoveTarget(null)}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.cancelAction}
            </Button>
            <Button
              color="red"
              onClick={() => {
                if (!removeTarget) return;
                if (removeTarget.type === 'department') {
                  setSections((current) => current.filter(
                    (_, index) => index !== removeTarget.sectionIndex,
                  ));
                } else if (removeTarget.type === 'group') {
                  updateSection(
                    removeTarget.sectionIndex,
                    (current) => ({
                      ...current,
                      groupAssignments: current.groupAssignments.filter(
                        (group) => group.key !== removeTarget.groupKey,
                      ),
                    }),
                  );
                } else {
                  updateSection(
                    removeTarget.sectionIndex,
                    (current) => ({
                      ...current,
                      positions: current.positions.filter(
                        (position) => position.key !== removeTarget.positionKey,
                      ),
                    }),
                  );
                }
                setRemoveTarget(null);
              }}
              style={{ minHeight: 48 }}
            >
              {removeTarget?.type === 'department'
                ? t.scheduling.removeDepartmentAction
                : removeTarget?.type === 'group'
                  ? t.scheduling.removeGroupUnitAction
                  : t.scheduling.removePositionAction}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={publishOpen}
        onClose={() => setPublishOpen(false)}
        title={t.scheduling.publishConfirmTitle}
        classNames={{ content: 'scheduling-surface' }}
      >
        <Stack gap="md">
          <Text size="sm">{t.scheduling.publishConfirmDescription}</Text>
          <Group justify="flex-end" gap="sm">
            <Button
              variant="default"
              onClick={() => setPublishOpen(false)}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.cancelAction}
            </Button>
            <Button
              onClick={publish}
              loading={publishing}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.publishScale}
            </Button>
          </Group>
        </Stack>
      </Modal>

      <Modal
        opened={copyOpen}
        onClose={() => setCopyOpen(false)}
        title={t.scheduling.copyScaleTitle}
        classNames={{ content: 'scheduling-surface' }}
      >
        <Stack gap="md">
          <Text size="sm">{t.scheduling.copyScaleDescription}</Text>
          <Select
            label={t.scheduling.copyPreviousScale}
            data={copyCandidates}
            value={copySourceId}
            onChange={setCopySourceId}
            searchable
            size="md"
            styles={{ input: { minHeight: 48 } }}
          />
          <Group justify="flex-end" gap="sm">
            <Button
              variant="default"
              onClick={() => setCopyOpen(false)}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.cancelAction}
            </Button>
            <Button
              onClick={copyPrevious}
              loading={copying}
              disabled={!copySourceId}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.copyScaleAction}
            </Button>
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
}
