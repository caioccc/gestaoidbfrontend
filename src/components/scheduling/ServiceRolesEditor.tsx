import React, { useEffect, useMemo, useState } from 'react';
import {
  Checkbox,
  Loader,
  Modal,
  Select,
  TextInput,
} from '@mantine/core';
import { IconPlus, IconTrash } from '@tabler/icons-react';
import { schedulingApi, schedulingListItems } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingDepartment,
  SchedulingServiceRolePayload,
  SchedulingServiceRoleTargetType,
  SchedulingServiceRoleView,
} from '../../types/scheduling';

export type ServiceRoleTargetType = 'MEMBER' | 'TEAM' | 'DEPARTMENT' | 'MANUAL';

export interface ServiceRoleDraft {
  key: string;
  id?: number;
  name: string;
  targetType: ServiceRoleTargetType;
  memberId: string | null;
  teamId: string | null;
  departmentId: string | null;
  assignedMemberId: string | null;
  manualName: string;
  notes?: string;
  inWorshipOrder: boolean;
}

interface ServiceRolesEditorProps {
  roles: ServiceRoleDraft[];
  onChange: (roles: ServiceRoleDraft[]) => void;
}

const FIELD_CLASS_NAMES = {
  label: 'sched-field-label',
  input: 'sched-input',
};

const CHECKBOX_CLASS_NAMES = {
  root: 'sched-checkbox-field',
  body: 'sched-checkbox-body',
  label: 'sched-checkbox-label',
  description: 'sched-checkbox-desc',
  input: 'sched-checkbox-input',
};

let roleKeySequence = 0;
export function nextServiceRoleKey(): string {
  roleKeySequence += 1;
  return `service-role-${roleKeySequence}`;
}

export function createEmptyServiceRole(
  defaultName = '',
): ServiceRoleDraft {
  return {
    key: nextServiceRoleKey(),
    name: defaultName,
    targetType: 'MEMBER',
    memberId: null,
    teamId: null,
    departmentId: null,
    assignedMemberId: null,
    manualName: '',
    inWorshipOrder: true,
  };
}

export function serviceRoleDraftsFromView(
  roles: SchedulingServiceRoleView[],
): ServiceRoleDraft[] {
  return roles.map((role) => {
    let targetType: ServiceRoleTargetType = 'MANUAL';
    if (role.member_id) {
      targetType = 'MEMBER';
    } else if (role.team_id) {
      targetType = 'TEAM';
    } else if (role.department_id) {
      targetType = 'DEPARTMENT';
    } else if (role.manual_name) {
      targetType = 'MANUAL';
    } else if (role.target_type) {
      targetType = role.target_type as ServiceRoleTargetType;
    }
    return {
      key: nextServiceRoleKey(),
      id: role.id,
      name: role.name,
      targetType,
      memberId: role.member_id ? String(role.member_id) : null,
      teamId: role.team_id ? String(role.team_id) : null,
      departmentId: role.department_id
        ? String(role.department_id)
        : null,
      assignedMemberId: role.assigned_member_id
        ? String(role.assigned_member_id)
        : null,
      manualName: role.manual_name ?? '',
      notes: role.notes ?? '',
      inWorshipOrder: role.in_worship_order !== false,
    };
  });
}

export function serviceRolePayloads(
  roles: ServiceRoleDraft[],
): SchedulingServiceRolePayload[] {
  return roles
    .filter((role) => role.name.trim())
    .map((role, index) => ({
      ...(role.id ? { id: role.id } : {}),
      name: role.name.trim(),
      sort_order: index,
      member: role.targetType === 'MEMBER' && role.memberId
        ? Number(role.memberId)
        : null,
      team: role.targetType === 'TEAM' && role.teamId
        ? Number(role.teamId)
        : null,
      department: role.targetType === 'DEPARTMENT' && role.departmentId
        ? Number(role.departmentId)
        : null,
      assigned_member: role.targetType === 'DEPARTMENT'
        && role.assignedMemberId
        ? Number(role.assignedMemberId)
        : null,
      manual_name: role.targetType === 'MANUAL'
        ? role.manualName.trim()
        : '',
      ...(role.notes ? { notes: role.notes } : {}),
      in_worship_order: role.inWorshipOrder,
    }));
}

/**
 * Funções de culto do evento (dirigente, preletor etc.). Pertencem à atividade,
 * não ao departamento; só a gestão da igreja edita.
 */
export default function ServiceRolesEditor({
  roles,
  onChange,
}: ServiceRolesEditorProps) {
  const { t } = useLanguage();
  const [departments, setDepartments] = useState<SchedulingDepartment[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [removeTarget, setRemoveTarget] = useState<ServiceRoleDraft | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    schedulingApi
      .listDepartments()
      .then(async (data) => {
        if (!active) return;
        const list = schedulingListItems(data);
        const details = await Promise.all(
          list.map((department) => schedulingApi.getDepartment(department.id)),
        );
        if (active) setDepartments(details);
      })
      .catch(() => {
        if (active) setDepartments([]);
      })
      .finally(() => {
        if (active) setOptionsLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const departmentMap = useMemo(() => {
    const map = new Map<number, SchedulingDepartment>();
    departments.forEach((department) => map.set(department.id, department));
    return map;
  }, [departments]);

  const memberOptions = useMemo(() => {
    const map = new Map<string, string>();
    departments.forEach((department) => {
      (department.collaborators ?? []).forEach((collaborator) => {
        if (collaborator.member && collaborator.is_active) {
          map.set(
            String(collaborator.member),
            collaborator.name
              ?? collaborator.manual_name
              ?? String(collaborator.member),
          );
        }
      });
    });
    return Array.from(map.entries()).map(([value, label]) => ({
      value,
      label,
    }));
  }, [departments]);

  const teamOptions = useMemo(
    () => departments.flatMap((department) => (
      (department.teams ?? [])
        .filter((team) => team.is_active)
        .map((team) => ({
          value: String(team.id),
          label: `${team.name} · ${department.name}`,
        }))
    )),
    [departments],
  );

  const updateRole = (
    key: string,
    updater: (role: ServiceRoleDraft) => ServiceRoleDraft,
  ) => {
    onChange(roles.map((role) => (role.key === key ? updater(role) : role)));
  };

  const suggestions: Array<{
    key: string;
    name: string;
    targetType: ServiceRoleTargetType;
    inWorshipOrder: boolean;
  }> = [
    {
      key: 'dirigente',
      name: t.scheduling.serviceRoleDirigenteName,
      targetType: 'MEMBER',
      inWorshipOrder: false,
    },
    {
      key: 'preletor',
      name: t.scheduling.serviceRolePreletorName,
      targetType: 'MEMBER',
      inWorshipOrder: true,
    },
    {
      key: 'ofertorio',
      name: t.scheduling.serviceRoleOfertorioName,
      targetType: 'TEAM',
      inWorshipOrder: true,
    },
  ];

  const addSuggestion = (suggestion: (typeof suggestions)[number]) => {
    onChange([
      ...roles,
      {
        ...createEmptyServiceRole(suggestion.name),
        targetType: suggestion.targetType,
        inWorshipOrder: suggestion.inWorshipOrder,
      },
    ]);
  };

  return (
    <div className="sched-role-editor">
      <div data-testid="service-role-suggestions">
        <p className="sched-meta" style={{ margin: '0 0 8px' }}>
          {t.scheduling.serviceRoleSuggestionsLabel}
        </p>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 8,
            marginBottom: 12,
          }}
        >
          {suggestions.map((suggestion) => {
            const added = roles.some((role) => (
              role.name.trim().toLowerCase()
              === suggestion.name.trim().toLowerCase()
            ));
            const label = added
              ? `${suggestion.name} · ${t.scheduling.serviceRoleSuggestionAdded}`
              : suggestion.name;
            return (
              <button
                key={suggestion.key}
                type="button"
                className="sched-btn sched-btn--soft"
                onClick={() => addSuggestion(suggestion)}
                disabled={added}
                aria-label={added ? label : undefined}
                style={{ minHeight: 48 }}
              >
                <IconPlus size={16} aria-hidden="true" />
                {label}
              </button>
            );
          })}
        </div>
      </div>

      {optionsLoading ? (
        <div className="sched-role-editor-loading" role="status">
          <Loader size="sm" />
          <span>{t.scheduling.loading}</span>
        </div>
      ) : null}

      {roles.length === 0 ? (
        <p className="sched-role-editor-empty">
          {t.scheduling.serviceRolesEmpty}
        </p>
      ) : null}

      {roles.map((role) => (
        <section key={role.key} className="sched-role-editor-card">
          <div style={{ marginBottom: 8 }}>
            <span
              className="sched-tag sched-tag--soft"
              data-testid="service-role-kind"
            >
              {role.id
                ? t.scheduling.serviceRoleSavedLabel
                : t.scheduling.serviceRoleNewLabel}
            </span>
          </div>
          <div className="sched-role-editor-top">
            <div className="sched-role-editor-grid">
              <TextInput
                label={t.scheduling.serviceRoleName}
                value={role.name}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  updateRole(role.key, (item) => ({ ...item, name: value }));
                }}
                size="md"
                classNames={FIELD_CLASS_NAMES}
              />
              <Select
                label={t.scheduling.targetTypeLabel}
                data={[
                  { value: 'MEMBER', label: t.scheduling.targetMember },
                  { value: 'TEAM', label: t.scheduling.targetTeam },
                  {
                    value: 'DEPARTMENT',
                    label: t.scheduling.targetDepartment,
                  },
                  { value: 'MANUAL', label: t.scheduling.targetManual },
                ]}
                value={role.targetType}
                onChange={(value) => {
                  const targetType = (value as ServiceRoleTargetType)
                    ?? 'MEMBER';
                  updateRole(role.key, (item) => ({
                    ...item,
                    targetType,
                    memberId: null,
                    teamId: null,
                    departmentId: null,
                    assignedMemberId: null,
                  }));
                }}
                size="md"
                classNames={FIELD_CLASS_NAMES}
              />
            </div>
            <button
              type="button"
              className="sched-btn sched-btn--ghost sched-btn--icon sched-btn--sm sched-btn--danger-ghost"
              aria-label={t.scheduling.removeServiceRoleAction}
              title={t.scheduling.removeServiceRoleAction}
              onClick={() => setRemoveTarget(role)}
              style={{ minHeight: 48, minWidth: 44 }}
            >
              <IconTrash size={16} aria-hidden="true" />
            </button>
          </div>

          <Checkbox
            checked={role.inWorshipOrder}
            onChange={(event) => updateRole(role.key, (item) => ({
              ...item,
              inWorshipOrder: event.currentTarget.checked,
            }))}
            label={t.scheduling.inWorshipOrderLabel}
            description={t.scheduling.inWorshipOrderHint}
            size="md"
            classNames={CHECKBOX_CLASS_NAMES}
          />

          {role.targetType === 'MEMBER' ? (
            <Select
              label={t.scheduling.targetMember}
              data={memberOptions}
              value={role.memberId}
              onChange={(value) => updateRole(
                role.key,
                (item) => ({ ...item, memberId: value }),
              )}
              searchable
              size="md"
              classNames={FIELD_CLASS_NAMES}
            />
          ) : null}

          {role.targetType === 'TEAM' ? (
            <Select
              label={t.scheduling.targetTeam}
              data={teamOptions}
              value={role.teamId}
              onChange={(value) => updateRole(
                role.key,
                (item) => ({ ...item, teamId: value }),
              )}
              searchable
              size="md"
              classNames={FIELD_CLASS_NAMES}
            />
          ) : null}

          {role.targetType === 'DEPARTMENT' ? (
            <div className="sched-role-editor-grid">
              <Select
                label={t.scheduling.targetDepartment}
                data={departments.map((department) => ({
                  value: String(department.id),
                  label: department.name,
                }))}
                value={role.departmentId}
                onChange={(value) => updateRole(
                  role.key,
                  (item) => ({
                    ...item,
                    departmentId: value,
                    assignedMemberId: null,
                  }),
                )}
                searchable
                size="md"
                classNames={FIELD_CLASS_NAMES}
              />
              <Select
                label={t.scheduling.assignedMemberLabel}
                data={
                  (departmentMap.get(Number(role.departmentId))
                    ?.collaborators ?? [])
                    .filter((collaborator) => (
                      collaborator.member && collaborator.is_active
                    ))
                    .map((collaborator) => ({
                      value: String(collaborator.member),
                      label: collaborator.name
                        ?? collaborator.manual_name
                        ?? String(collaborator.member),
                    }))
                }
                value={role.assignedMemberId}
                onChange={(value) => updateRole(
                  role.key,
                  (item) => ({ ...item, assignedMemberId: value }),
                )}
                searchable
                clearable
                size="md"
                classNames={FIELD_CLASS_NAMES}
              />
            </div>
          ) : null}

          {role.targetType === 'MANUAL' ? (
            <TextInput
              label={t.scheduling.manualNameLabel}
              value={role.manualName}
              onChange={(event) => {
                const value = event.currentTarget.value;
                updateRole(
                  role.key,
                  (item) => ({ ...item, manualName: value }),
                );
              }}
              size="md"
              classNames={FIELD_CLASS_NAMES}
            />
          ) : null}
        </section>
      ))}

      <div className="sched-role-editor-add">
        <button
          type="button"
          className="sched-btn sched-btn--soft"
          onClick={() => onChange([...roles, createEmptyServiceRole()])}
          style={{ minHeight: 48 }}
        >
          <IconPlus size={16} aria-hidden="true" />
          {t.scheduling.addServiceRole}
        </button>
      </div>

      <Modal
        opened={removeTarget !== null}
        onClose={() => setRemoveTarget(null)}
        title={t.scheduling.confirmRemoveServiceRoleTitle.replace(
          '{name}', removeTarget?.name.trim() || t.scheduling.serviceRoleName,
        )}
        size="md"
        closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
        classNames={{
          content: 'scheduling-surface sched-modal-content',
          header: 'sched-modal-header',
          title: 'sched-modal-title',
          body: 'sched-modal-body',
          close: 'sched-modal-close',
        }}
      >
        <div className="sched-modal-stack">
          <p className="sched-modal-text">
            {t.scheduling.confirmRemoveServiceRoleDescription}
          </p>
          <div className="sched-modal-foot">
            <button
              type="button"
              className="sched-btn sched-btn--secondary"
              onClick={() => setRemoveTarget(null)}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.cancelAction}
            </button>
            <button
              type="button"
              className="sched-btn sched-btn--danger"
              onClick={() => {
                if (!removeTarget) return;
                onChange(roles.filter((item) => item.key !== removeTarget.key));
                setRemoveTarget(null);
              }}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.removeServiceRoleAction}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
