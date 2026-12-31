import React from 'react';
import { IconPlus, IconTrash, IconX } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import StatusBadge from './StatusBadge';
import {
  participationNeedsReplacement,
  type StatusKey,
} from './statusVisuals';
import {
  initials,
  personOccupiesSlot,
  type EditorPosition,
} from './editorTypes';

interface VacancyRowProps {
  position: EditorPosition;
  functionName: string;
  pickerOpen: boolean;
  onOpenPicker: (replacePersonId?: string) => void;
  onRemovePosition: () => void;
  onRemovePerson: (personId: string) => void;
  onRemoveOpenSlot: () => void;
  picker?: React.ReactNode;
}

/**
 * Vaga na edição por toque, no mesmo desenho da listagem/detalhe: a função
 * no topo e cada pessoa ou "Escolher pessoa" em uma linha abaixo, com
 * avatar grande e estado à direita.
 */
export default function VacancyRow({
  position,
  functionName,
  pickerOpen,
  onOpenPicker,
  onRemovePosition,
  onRemovePerson,
  onRemoveOpenSlot,
  picker,
}: VacancyRowProps) {
  const { t } = useLanguage();
  // Pessoas ativas ocupam vagas; ausentes/recusadas oferecem substituto na
  // própria linha; substituídas são histórico e não contam como vaga.
  const activeCount = position.collaborators.filter(
    personOccupiesSlot,
  ).length;
  const replaceableCount = position.collaborators.filter(
    (person) => participationNeedsReplacement(person.status ?? ''),
  ).length;
  const missingSlots = Math.max(
    position.requiredCount - activeCount - replaceableCount,
    0,
  );
  const canRemoveOpenSlot = position.requiredCount > Math.max(
    activeCount + replaceableCount,
    1,
  );

  return (
    <>
      <div className="sched-vaga-editor" data-testid="vacancy-row">
        <div className="sched-vaga-editor-head">
          <span className="sched-slot-role">{functionName}</span>
          <span className="sched-vaga-actions">
            <button
              type="button"
              className="sched-btn sched-btn--ghost sched-btn--icon sched-btn--danger-ghost"
              aria-label={t.scheduling.removeSlotAria.replace(
                '{function}', functionName,
              )}
              title={t.scheduling.removePositionAction}
              onClick={onRemovePosition}
              style={{ minHeight: 48, minWidth: 44 }}
            >
              <IconTrash size={15} aria-hidden="true" />
            </button>
          </span>
        </div>
        <ul className="sched-vaga-people-list">
          {position.collaborators.map((person) => (
            <li key={person.id} className="sched-person-row">
              <span className="sched-avatar" aria-hidden="true">
                {person.photoUrl ? (
                  <img src={person.photoUrl} alt="" />
                ) : initials(person.name)}
              </span>
              <span className="sched-person-info">
                <span className="sched-person-name">{person.name}</span>
                {person.replacesName ? (
                  <span className="sched-person-note">
                    {t.scheduling.substitutingPerson.replace(
                      '{name}', person.replacesName,
                    )}
                  </span>
                ) : null}
              </span>
              <StatusBadge
                status={(person.status ?? 'PENDING') as StatusKey}
                size="sm"
              />
              {participationNeedsReplacement(person.status ?? '') ? (
                <button
                  type="button"
                  className="sched-btn sched-btn--secondary sched-btn--sm"
                  aria-label={`${t.scheduling.scheduleSubstituteAction}: ${person.name}`}
                  aria-expanded={pickerOpen}
                  onClick={() => onOpenPicker(person.id)}
                  style={{ minHeight: 48 }}
                >
                  <IconPlus size={14} aria-hidden="true" />
                  {t.scheduling.scheduleSubstituteAction}
                </button>
              ) : null}
              <button
                type="button"
                className="sched-btn sched-btn--ghost sched-btn--icon sched-btn--sm sched-btn--danger-ghost"
                aria-label={t.scheduling.removePersonAria
                  .replace('{name}', person.name)
                  .replace('{function}', functionName)}
                onClick={() => onRemovePerson(person.id)}
                style={{ minHeight: 48, minWidth: 44 }}
              >
                <IconX size={15} aria-hidden="true" />
              </button>
            </li>
          ))}
          {Array.from({ length: missingSlots }).map((_, index) => (
            <li key={`open-${position.key}-${index}`} className="sched-ph-row">
              <button
                type="button"
                className="sched-vaga-open"
                aria-label={`${t.scheduling.choosePersonAction}: ${functionName}`}
                aria-expanded={pickerOpen}
                onClick={() => onOpenPicker()}
              >
                <span className="sched-ph-avatar" aria-hidden="true" />
                <span className="sched-ph-text">
                  {t.scheduling.choosePersonAction}
                </span>
              </button>
              {canRemoveOpenSlot ? (
                <button
                  type="button"
                  className="sched-btn sched-btn--ghost sched-btn--icon sched-btn--sm sched-btn--danger-ghost sched-vaga-slot-remove"
                  aria-label={t.scheduling.removeOpenSlotAria.replace(
                    '{function}', functionName,
                  )}
                  title={t.scheduling.removePositionAction}
                  onClick={onRemoveOpenSlot}
                  style={{ minHeight: 48, minWidth: 44 }}
                >
                  <IconX size={15} aria-hidden="true" />
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      </div>
      {pickerOpen && picker ? picker : null}
    </>
  );
}
