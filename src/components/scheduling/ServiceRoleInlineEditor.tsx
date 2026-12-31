import React from 'react';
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
import ServiceRolePeopleField from './ServiceRolePeopleField';
import {
  createServiceRolePersonDraft,
  type ServiceRoleDraft,
} from './serviceRoleDrafts';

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
 * switch "Entra na ordem do culto", alvo (Pessoa, Grupo,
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
              const wasPerson = current.targetType === 'MEMBER'
                || current.targetType === 'MANUAL';
              const wasStructural = current.targetType === 'TEAM'
                || current.targetType === 'DEPARTMENT';
              if (next === 'MEMBER') {
                return {
                  ...current,
                  targetType: 'MEMBER',
                  teamId: null,
                  teamName: '',
                  departmentId: null,
                  departmentName: '',
                  people: wasPerson ? current.people : [],
                };
              }
              if (next === 'TEAM') {
                return {
                  ...current,
                  targetType: 'TEAM',
                  departmentId: null,
                  departmentName: '',
                  teamId: current.targetType === 'TEAM'
                    ? current.teamId
                    : null,
                  teamName: current.targetType === 'TEAM'
                    ? current.teamName
                    : '',
                  people: wasStructural ? current.people : [],
                };
              }
              return {
                ...current,
                targetType: 'DEPARTMENT',
                teamId: null,
                teamName: '',
                departmentId: current.targetType === 'DEPARTMENT'
                  ? current.departmentId
                  : null,
                departmentName: current.targetType === 'DEPARTMENT'
                  ? current.departmentName
                  : '',
                people: wasStructural ? current.people : [],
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
        <ServiceRolePeopleField
          label={t.scheduling.serviceRolePeopleLabel}
          help={t.scheduling.serviceRolePeopleHelp}
          activityId={activityId}
          people={role.people}
          onChange={(people) => onChange((current) => ({
            ...current,
            targetType: people.length > 0
              && people.every((person) => person.memberId == null)
              ? 'MANUAL'
              : 'MEMBER',
            people,
          }))}
          idPrefix={`${idPrefix}-people`}
        />
      ) : null}

      {targetKind === 'TEAM' ? (
        <>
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
          <ServiceRolePeopleField
            label={t.scheduling.assignedMemberLabel}
            help={t.scheduling.serviceRoleResponsibleHelp}
            activityId={activityId}
            people={role.people}
            onChange={(people) => onChange((current) => ({
              ...current,
              people,
            }))}
            idPrefix={`${idPrefix}-assigned-people`}
          />
        </>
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
              const leaderPeople = (department?.leaders ?? [])
                .filter((leader) => (leader.name || '').trim())
                .map((leader) => (
                  leader.member_id != null
                    ? createServiceRolePersonDraft({
                      memberId: leader.member_id,
                      memberName: leader.name,
                      isVisitor: false,
                      photoUrl: leader.photo_url ?? null,
                    })
                    : createServiceRolePersonDraft({
                      manualName: leader.name,
                      isVisitor: true,
                    })
                ));
              onChange((current) => ({
                ...current,
                targetType: 'DEPARTMENT',
                departmentId: department?.id ?? null,
                departmentName: department?.name ?? '',
                people: leaderPeople,
              }));
            }}
            searchable
            size="md"
            classNames={FIELD_CLASS_NAMES}
          />
          <ServiceRolePeopleField
            label={t.scheduling.assignedMemberLabel}
            help={t.scheduling.serviceRoleResponsibleHelp}
            activityId={activityId}
            people={role.people}
            onChange={(people) => onChange((current) => ({
              ...current,
              people,
            }))}
            idPrefix={`${idPrefix}-assigned-people`}
          />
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
