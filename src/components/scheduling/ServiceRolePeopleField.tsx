import React, { useState } from 'react';
import { Avatar } from '@mantine/core';
import { IconX } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import type { SchedulingServiceRolePerson } from '../../types/scheduling';
import PersonOrManualField from './PersonOrManualField';
import {
  createServiceRolePersonDraft,
  personDisplayName,
  type ServiceRolePersonDraft,
} from './serviceRoleDrafts';

interface ServiceRolePeopleFieldProps {
  label: string;
  help?: string;
  activityId: number;
  people: ServiceRolePersonDraft[];
  onChange: (people: ServiceRolePersonDraft[]) => void;
  idPrefix: string;
}

/**
 * Lista de pessoas de uma função de culto com adição pelo cadastro da igreja
 * ou nome manual (visitante). Permite várias pessoas; cada uma pode ser
 * removida individualmente.
 */
export default function ServiceRolePeopleField({
  label,
  help,
  activityId,
  people,
  onChange,
  idPrefix,
}: ServiceRolePeopleFieldProps) {
  const { t } = useLanguage();
  const [addMode, setAddMode] = useState<'registry' | 'manual'>('registry');
  const [manualName, setManualName] = useState('');

  const addRegistryPerson = (person: SchedulingServiceRolePerson | null) => {
    if (!person) return;
    if (people.some((item) => item.memberId === person.id)) return;
    onChange([
      ...people,
      createServiceRolePersonDraft({
        memberId: person.id,
        memberName: person.name,
        isVisitor: Boolean(person.is_visitor),
        photoUrl: person.photo_url,
      }),
    ]);
  };

  const addManualPerson = () => {
    const name = manualName.trim();
    if (!name) return;
    const duplicate = people.some((item) => (
      item.memberId == null
      && item.manualName.trim().toLowerCase() === name.toLowerCase()
    ));
    if (!duplicate) {
      onChange([
        ...people,
        createServiceRolePersonDraft({
          manualName: name,
          isVisitor: true,
        }),
      ]);
    }
    setManualName('');
  };

  return (
    <div
      className="sched-role-people-field"
      data-testid="service-role-people-field"
    >
      <span className="sched-field-label">{label}</span>
      {help ? (
        <p className="sched-meta" style={{ margin: 0 }}>{help}</p>
      ) : null}
      {people.length > 0 ? (
        <ul className="sched-role-people-list">
          {people.map((person) => {
            const name = personDisplayName(person);
            return (
              <li key={person.key} className="sched-role-person-item">
                <span className="sched-role-person-name">
                  <Avatar
                    size={40}
                    radius="xl"
                    src={person.photoUrl || undefined}
                    name={name}
                    alt=""
                    aria-hidden="true"
                  />
                  <span>{name}</span>
                  {person.isVisitor ? (
                    <span className="sched-tag sched-tag--soft sched-role-visitor-tag">
                      {t.scheduling.visitorTag}
                    </span>
                  ) : null}
                </span>
                <button
                  type="button"
                  className="sched-btn sched-btn--ghost sched-btn--sm sched-btn--danger-ghost"
                  aria-label={t.scheduling.serviceRoleRemovePersonAria
                    .replace('{name}', name)}
                  onClick={() => onChange(
                    people.filter((item) => item.key !== person.key),
                  )}
                  style={{ minHeight: 48 }}
                >
                  <IconX size={14} aria-hidden="true" />
                  {t.scheduling.removeAction}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}
      <PersonOrManualField
        id={`${idPrefix}-person-add`}
        label={t.scheduling.serviceRolePersonSearchLabel}
        activityId={activityId}
        mode={addMode}
        onModeChange={(mode) => {
          setAddMode(mode);
          if (mode === 'manual') setManualName('');
        }}
        selectedId={null}
        selectedName=""
        onSelect={addRegistryPerson}
        manualName={manualName}
        onManualNameChange={setManualName}
        manualActionLabel={t.scheduling.serviceRoleAddPersonAction}
        onManualAction={addManualPerson}
        manualActionDisabled={!manualName.trim()}
      />
    </div>
  );
}
