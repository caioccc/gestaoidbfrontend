import React from 'react';
import { IconTrash, IconUsers } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import FunctionChips from './FunctionChips';
import OrderBadge from './OrderBadge';
import StatusBadge from './StatusBadge';
import VacancyRow from './VacancyRow';
import type { StatusKey } from './statusVisuals';
import type {
  EditorGroupAssignment,
  EditorPosition,
} from './editorTypes';
import type { SchedulingGroupAssignmentStatus } from '../../types/scheduling';

interface GroupBlockEditorProps {
  group: {
    team: number | null;
    name: string;
    order: number | null;
  };
  positions: EditorPosition[];
  functionOptions: Array<{ id: string; label: string }>;
  groupUnit?: EditorGroupAssignment;
  activePickerKey: string | null;
  onScaleWholeGroup: () => void;
  onRemoveGroupUnit: () => void;
  onAddVacancy: (functionId: string) => void;
  onOpenPicker: (
    positionKey: string,
    replacePersonId?: string,
  ) => void;
  onRemovePosition: (position: EditorPosition) => void;
  onRemovePerson: (position: EditorPosition, personId: string) => void;
  onRemoveOpenSlot: (position: EditorPosition) => void;
  renderPicker: (position: EditorPosition) => React.ReactNode;
  functionNames: Map<string, string>;
  embedded?: boolean;
}

function unitStatusKey(status?: SchedulingGroupAssignmentStatus): StatusKey {
  if (status === 'CONFIRMED') return 'CONFIRMED';
  if (status === 'ABSENCE_NOTICED') return 'ABSENCE_NOTICED';
  return 'PENDING';
}

/**
 * Bloco do grupo no editor: cabeçalho com ordem e "Escalar grupo inteiro",
 * vagas em linhas (vaga → pessoa) e chips "Adicionar vaga em".
 */
export default function GroupBlockEditor({
  group,
  positions,
  functionOptions,
  groupUnit,
  activePickerKey,
  onScaleWholeGroup,
  onRemoveGroupUnit,
  onAddVacancy,
  onOpenPicker,
  onRemovePosition,
  onRemovePerson,
  onRemoveOpenSlot,
  renderPicker,
  functionNames,
  embedded = false,
}: GroupBlockEditorProps) {
  const { t } = useLanguage();
  const hasActivePicker = positions.some(
    (position) => position.key === activePickerKey,
  );
  const canRemoveGroup = group.team != null
    && (positions.length > 0 || Boolean(groupUnit));

  const groupActions = (
    <>
      {group.team != null && !groupUnit ? (
        <span className="sched-gb-actions">
          <button
            type="button"
            className="sched-btn sched-btn--ghost sched-btn--sm"
            aria-label={`${t.scheduling.scaleWholeGroup}: ${group.name}`}
            onClick={onScaleWholeGroup}
            style={{ minHeight: 48 }}
          >
            <IconUsers size={14} aria-hidden="true" />
            {t.scheduling.scaleWholeGroup}
          </button>
        </span>
      ) : null}
      {groupUnit ? (
        <span className="sched-gb-unit">
          <StatusBadge status={unitStatusKey(groupUnit.status)} />
        </span>
      ) : null}
      {canRemoveGroup ? (
        <button
          type="button"
          className="sched-btn sched-btn--ghost sched-btn--sm sched-btn--danger-ghost"
          aria-label={`${t.scheduling.removeGroupUnitAction}: ${group.name}`}
          onClick={onRemoveGroupUnit}
          style={{ minHeight: 48 }}
        >
          <IconTrash size={14} aria-hidden="true" />
          {t.scheduling.removeGroupUnitAction}
        </button>
      ) : null}
    </>
  );

  return (
    <section
      className={`sched-group-editor${hasActivePicker ? ' is-active' : ''}`}
      data-testid={`group-block-${group.team ?? 'none'}`}
      aria-label={group.name}
    >
      {embedded ? (
        <div className="sched-gb-embedded-actions">{groupActions}</div>
      ) : (
        <div className="sched-gb-head">
          {group.order != null ? (
            <OrderBadge order={group.order} name={group.name} size="sm" />
          ) : null}
          <span className="sched-icon-box" aria-hidden="true">
            <IconUsers size={15} />
          </span>
          <span className="sched-unit-name">{group.name}</span>
          {groupActions}
        </div>
      )}

      {positions.length > 0 ? (
        <div className="sched-vaga-list">
          {positions.map((position) => (
            <VacancyRow
              key={position.key}
              position={position}
              functionName={
                functionNames.get(position.functionId ?? '')
                ?? position.functionName
                ?? t.scheduling.functionLabel
              }
              pickerOpen={position.key === activePickerKey}
              onOpenPicker={(replacePersonId) => (
                onOpenPicker(position.key, replacePersonId)
              )}
              onRemovePosition={() => onRemovePosition(position)}
              onRemovePerson={(personId) => onRemovePerson(position, personId)}
              onRemoveOpenSlot={() => onRemoveOpenSlot(position)}
              picker={renderPicker(position)}
            />
          ))}
        </div>
      ) : null}

      {functionOptions.length > 0 ? (
        <FunctionChips
          options={functionOptions}
          onSelect={(selectedId) => onAddVacancy(String(selectedId))}
          label={t.scheduling.addSlotInLabel}
          ariaLabel={t.scheduling.addSlotInLabel}
        />
      ) : positions.length === 0 && group.team != null && !groupUnit ? (
        <p className="sched-group-empty-note">
          {t.scheduling.groupBlockNoFunctions}
        </p>
      ) : null}
    </section>
  );
}
