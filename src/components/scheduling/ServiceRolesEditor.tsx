import React, { useEffect, useMemo, useState } from 'react';
import {
  Button,
  Card,
  Group,
  Loader,
  Modal,
  Select,
  Stack,
  Text,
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
}

interface ServiceRolesEditorProps {
  roles: ServiceRoleDraft[];
  onChange: (roles: ServiceRoleDraft[]) => void;
}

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

  return (
    <Stack gap="md">
      {optionsLoading ? (
        <Group gap="xs" role="status">
          <Loader size="sm" />
          <Text size="sm" c="dimmed">
            {t.scheduling.loading}
          </Text>
        </Group>
      ) : null}

      {roles.length === 0 ? (
        <Text size="sm" c="dimmed">
          {t.scheduling.serviceRolesEmpty}
        </Text>
      ) : null}

      {roles.map((role) => (
        <Card key={role.key} withBorder radius="sm" padding="sm">
          <Stack gap="sm">
            <Group align="flex-end" wrap="wrap" gap="sm">
              <TextInput
                label={t.scheduling.serviceRoleName}
                value={role.name}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  updateRole(role.key, (item) => ({ ...item, name: value }));
                }}
                size="md"
                style={{ flex: 1, minWidth: 180 }}
                styles={{ input: { minHeight: 48 } }}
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
                style={{ minWidth: 160 }}
                styles={{ input: { minHeight: 48 } }}
              />
              <Button
                variant="subtle"
                color="red"
                leftSection={<IconTrash size={16} />}
                onClick={() => setRemoveTarget(role)}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.removeServiceRoleAction}
              </Button>
            </Group>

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
                styles={{ input: { minHeight: 48 } }}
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
                styles={{ input: { minHeight: 48 } }}
              />
            ) : null}

            {role.targetType === 'DEPARTMENT' ? (
              <Group align="flex-end" wrap="wrap" gap="sm">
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
                  style={{ minWidth: 200 }}
                  styles={{ input: { minHeight: 48 } }}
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
                  style={{ minWidth: 200 }}
                  styles={{ input: { minHeight: 48 } }}
                />
              </Group>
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
                styles={{ input: { minHeight: 48 } }}
              />
            ) : null}
          </Stack>
        </Card>
      ))}

      <Group>
        <Button
          variant="light"
          leftSection={<IconPlus size={16} />}
          onClick={() => onChange([...roles, createEmptyServiceRole()])}
          style={{ minHeight: 48 }}
        >
          {t.scheduling.addServiceRole}
        </Button>
      </Group>

      <Modal
        opened={removeTarget !== null}
        onClose={() => setRemoveTarget(null)}
        title={t.scheduling.confirmRemoveServiceRoleTitle.replace(
          '{name}', removeTarget?.name.trim() || t.scheduling.serviceRoleName,
        )}
        size="md"
        closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
      >
        <Stack gap="md">
          <Text size="sm">
            {t.scheduling.confirmRemoveServiceRoleDescription}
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
                onChange(roles.filter((item) => item.key !== removeTarget.key));
                setRemoveTarget(null);
              }}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.removeServiceRoleAction}
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
