import React, { useState } from 'react';
import {
  SegmentedControl,
  Select,
  Switch,
  TextInput,
  Textarea,
} from '@mantine/core';
import { IconTrash } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import type { SchedulingDepartment } from '../../types/scheduling';
import PersonOrManualField from './PersonOrManualField';
import type { ServiceRoleDraft } from './serviceRoleDrafts';

interface ServiceRoleInlineEditorProps {
  role: ServiceRoleDraft;
  activityId: number;
  departments: SchedulingDepartment[];
  idPrefix: string;
  nameError?: string;
  onChange: (updater: (role: ServiceRoleDraft) => ServiceRoleDraft) => void;
  onRemove: () => void;
  onDone: () => void;
}

const FIELD_CLASS_NAMES = {
  label: 'sched-field-label',
  input: 'sched-input',
};

const SWITCH_CLASS_NAMES = {
  root: 'sched-switch-field',
  body: 'sched-switch-body',
  track: 'sched-switch-track',
  thumb: 'sched-switch-thumb',
  label: 'sched-switch-label',
  description: 'sched-switch-desc',
};

/**
 * Editor de função de culto inline (uma função expandida por vez): nome,
 * switch "Faz parte dos Momentos do culto", alvo (Pessoa, Grupo,
 * Departamento), pessoa responsável opcional, observação e remoção. Não
 * salva sozinho — quem salva é a barra única do editor.
 */
export default function ServiceRoleInlineEditor({
  role,
  activityId,
  departments,
  idPrefix,
  nameError,
  onChange,
  onRemove,
  onDone,
}: ServiceRoleInlineEditorProps) {
  const { t } = useLanguage();
  const nameId = `${idPrefix}-name`;
  const nameErrorId = `${idPrefix}-name-error`;
  const targetKind = role.targetType === 'MANUAL'
    ? 'MEMBER'
    : role.targetType;
  const teamOptions = departments.flatMap((department) => (
    (department.teams ?? [])
      .filter((team) => team.is_active !== false)
      .map((team) => ({
        value: String(team.id),
        label: `${team.name} · ${department.name}`,
      }))
  ));
  const departmentOptions = departments.map((department) => ({
    value: String(department.id),
    label: department.name,
  }));
  const [assignedMode, setAssignedMode] = useState<'registry' | 'manual'>(
    role.assignedManualName.trim() && role.assignedMemberId == null
      ? 'manual'
      : 'registry',
  );

  return (
    <div
      className="sched-role-inline-editor"
      data-testid="service-role-inline-editor"
    >
      <TextInput
        id={nameId}
        label={t.scheduling.serviceRoleName}
        value={role.name}
        onChange={(event) => {
          const value = event.currentTarget.value;
          onChange((current) => ({ ...current, name: value }));
        }}
        maxLength={100}
        autoFocus
        size="md"
        classNames={FIELD_CLASS_NAMES}
        aria-invalid={nameError ? true : undefined}
        aria-describedby={nameError ? nameErrorId : undefined}
      />
      {nameError ? (
        <p
          id={nameErrorId}
          className="sched-field-error"
          role="alert"
        >
          {nameError}
        </p>
      ) : null}

      <Switch
        label={t.scheduling.serviceRoleWorshipOrderSwitch}
        description={t.scheduling.serviceRoleWorshipOrderSwitchHelp}
        checked={role.inWorshipOrder}
        onChange={(event) => {
          const checked = event.currentTarget.checked;
          onChange((current) => ({
            ...current,
            inWorshipOrder: checked,
          }));
        }}
        size="md"
        classNames={SWITCH_CLASS_NAMES}
        data-testid="service-role-in-worship-order"
      />

      <div className="sched-role-target">
        <span className="sched-field-label">
          {t.scheduling.targetTypeLabel}
        </span>
        <SegmentedControl
          value={targetKind}
          onChange={(value) => {
            const next = value as 'MEMBER' | 'TEAM' | 'DEPARTMENT';
            onChange((current) => {
              if (next === 'MEMBER') {
                return {
                  ...current,
                  targetType: 'MEMBER',
                  teamId: null,
                  teamName: '',
                  departmentId: null,
                  departmentName: '',
                  assignedMemberId: null,
                  assignedMemberName: '',
                  assignedManualName: '',
                };
              }
              if (next === 'TEAM') {
                return {
                  ...current,
                  targetType: 'TEAM',
                  memberId: null,
                  memberName: '',
                  manualName: '',
                  departmentId: null,
                  departmentName: '',
                  assignedMemberId: null,
                  assignedMemberName: '',
                  assignedManualName: '',
                };
              }
              return {
                ...current,
                targetType: 'DEPARTMENT',
                memberId: null,
                memberName: '',
                manualName: '',
                teamId: null,
                teamName: '',
              };
            });
          }}
          data={[
            { value: 'MEMBER', label: t.scheduling.targetMember },
            { value: 'TEAM', label: t.scheduling.targetTeam },
            { value: 'DEPARTMENT', label: t.scheduling.targetDepartment },
          ]}
          aria-label={t.scheduling.targetTypeLabel}
          size="md"
          fullWidth
        />
      </div>

      {targetKind === 'MEMBER' ? (
        <PersonOrManualField
          id={`${idPrefix}-member`}
          label={t.scheduling.serviceRolePersonSearchLabel}
          activityId={activityId}
          mode={role.targetType === 'MANUAL' ? 'manual' : 'registry'}
          onModeChange={(mode) => {
            onChange((current) => {
              if (mode === 'manual') {
                return {
                  ...current,
                  targetType: 'MANUAL',
                  memberId: null,
                  memberName: '',
                };
              }
              return {
                ...current,
                targetType: 'MEMBER',
                manualName: '',
              };
            });
          }}
          selectedId={role.memberId}
          selectedName={role.memberName}
          selectedIsVisitor={role.isVisitor}
          onSelect={(person) => {
            onChange((current) => ({
              ...current,
              targetType: 'MEMBER',
              memberId: person?.id ?? null,
              memberName: person?.name ?? '',
              manualName: '',
              isVisitor: Boolean(person?.is_visitor),
              displayPerson: person?.name ?? '',
            }));
          }}
          manualName={role.manualName}
          onManualNameChange={(value) => {
            onChange((current) => ({
              ...current,
              targetType: 'MANUAL',
              manualName: value,
              memberId: null,
              memberName: '',
              isVisitor: Boolean(value.trim()),
            }));
          }}
        />
      ) : null}

      {targetKind === 'TEAM' ? (
        <Select
          label={t.scheduling.serviceRoleGroupSearchLabel}
          data={teamOptions}
          value={role.teamId != null ? String(role.teamId) : null}
          onChange={(value) => {
            const team = departments.flatMap(
              (department) => department.teams ?? [],
            ).find((item) => String(item.id) === value);
            onChange((current) => ({
              ...current,
              targetType: 'TEAM',
              teamId: team?.id ?? null,
              teamName: team?.name ?? '',
            }));
          }}
          searchable
          clearable
          size="md"
          classNames={FIELD_CLASS_NAMES}
        />
      ) : null}

      {targetKind === 'DEPARTMENT' ? (
        <>
          <Select
            label={t.scheduling.serviceRoleDepartmentLabel}
            data={departmentOptions}
            value={role.departmentId != null ? String(role.departmentId) : null}
            onChange={(value) => {
              const department = departments.find(
                (item) => String(item.id) === value,
              );
              setAssignedMode('registry');
              onChange((current) => ({
                ...current,
                targetType: 'DEPARTMENT',
                departmentId: department?.id ?? null,
                departmentName: department?.name ?? '',
                assignedMemberId: null,
                assignedMemberName: '',
                assignedManualName: '',
              }));
            }}
            searchable
            size="md"
            classNames={FIELD_CLASS_NAMES}
          />
          <div className="sched-role-responsible">
            <PersonOrManualField
              id={`${idPrefix}-responsible`}
              label={t.scheduling.assignedMemberLabel}
              activityId={activityId}
              mode={assignedMode}
              onModeChange={(mode) => {
                setAssignedMode(mode);
                onChange((current) => {
                  if (mode === 'manual') {
                    return {
                      ...current,
                      assignedMemberId: null,
                      assignedMemberName: '',
                    };
                  }
                  return {
                    ...current,
                    assignedManualName: '',
                  };
                });
              }}
              selectedId={role.assignedMemberId}
              selectedName={role.assignedMemberName}
              onSelect={(person) => {
                setAssignedMode('registry');
                onChange((current) => ({
                  ...current,
                  assignedMemberId: person?.id ?? null,
                  assignedMemberName: person?.name ?? '',
                  assignedManualName: '',
                }));
              }}
              manualName={role.assignedManualName}
              onManualNameChange={(value) => {
                onChange((current) => ({
                  ...current,
                  assignedManualName: value,
                  assignedMemberId: null,
                  assignedMemberName: '',
                }));
              }}
              allowClear
            />
            <p className="sched-meta" style={{ margin: 0 }}>
              {t.scheduling.serviceRoleResponsibleHelp}
            </p>
          </div>
        </>
      ) : null}

      <Textarea
        label={t.scheduling.serviceRoleNotesLabel}
        placeholder={t.scheduling.serviceRoleNotesPlaceholder}
        value={role.notes}
        onChange={(event) => {
          const value = event.currentTarget.value;
          onChange((current) => ({ ...current, notes: value }));
        }}
        maxLength={200}
        minRows={1}
        size="md"
        classNames={FIELD_CLASS_NAMES}
      />

      <div className="sched-role-inline-actions">
        <button
          type="button"
          className="sched-btn sched-btn--ghost sched-btn--danger-ghost"
          onClick={onRemove}
          style={{ minHeight: 48 }}
        >
          <IconTrash size={15} aria-hidden="true" />
          {t.scheduling.removeServiceRoleAction}
        </button>
        <button
          type="button"
          className="sched-btn sched-btn--secondary"
          onClick={onDone}
          style={{ minHeight: 48 }}
        >
          {t.scheduling.serviceRoleDoneAction}
        </button>
      </div>
    </div>
  );
}
