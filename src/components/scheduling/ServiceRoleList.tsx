import React from 'react';
import { Avatar } from '@mantine/core';
import {
  IconBuilding,
  IconUser,
  IconUsers,
} from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import OrderBadge from './OrderBadge';
import type {
  SchedulingServiceRoleTargetType,
  SchedulingServiceRoleView,
} from '../../types/scheduling';

interface ServiceRoleListProps {
  roles: SchedulingServiceRoleView[];
  withBorder?: boolean;
  showTitle?: boolean;
}

interface DisplayPerson {
  key: string;
  name: string;
  isVisitor: boolean;
  photoUrl: string | null;
}

const TARGET_ICONS: Record<SchedulingServiceRoleTargetType, React.ReactNode> = {
  DEPARTMENT: <IconBuilding size={15} aria-hidden="true" />,
  TEAM: <IconUsers size={15} aria-hidden="true" />,
  MEMBER: <IconUser size={15} aria-hidden="true" />,
  MANUAL: <IconUser size={15} aria-hidden="true" />,
};

function rolePeople(role: SchedulingServiceRoleView): DisplayPerson[] {
  const targetType = role.target_type ?? 'MANUAL';
  const isPersonTarget = targetType === 'MEMBER' || targetType === 'MANUAL';
  if (Array.isArray(role.people)) {
    return role.people
      .map((person, index) => ({
        key: `${role.id}-p-${person.id ?? index}`,
        name: (
          person.name
          || person.member_name
          || person.manual_name
          || ''
        ).trim(),
        isVisitor: Boolean(person.is_visitor),
        photoUrl: person.member_photo_url ?? null,
      }))
      .filter((person) => person.name);
  }
  const personLabel = isPersonTarget
    ? role.person
    : role.assigned_member_name;
  if (personLabel) {
    return [{
      key: `${role.id}-legacy`,
      name: personLabel,
      isVisitor: Boolean(role.is_visitor),
      photoUrl: (isPersonTarget
        ? role.member_photo_url
        : role.assigned_member_photo_url) ?? null,
    }];
  }
  if (!isPersonTarget && role.assigned_manual_name) {
    return [{
      key: `${role.id}-legacy-manual`,
      name: role.assigned_manual_name,
      isVisitor: true,
      photoUrl: null,
    }];
  }
  return [];
}

/**
 * Funções de culto com a mesma gramática no cartão, no detalhe e na
 * exportação: ícone do tipo, nome e alvo (tag neutra ou colorida do
 * departamento). As pessoas ficam sempre embaixo do nome da função, uma por
 * linha, com foto quando houver, selo Visitante e a observação da função.
 */
export default function ServiceRoleList({
  roles,
  withBorder = true,
  showTitle = false,
}: ServiceRoleListProps) {
  const { t } = useLanguage();

  return (
    <div
      role="list"
      data-testid="service-role-list"
      className={withBorder ? 'sched-service-roles' : undefined}
      style={
        withBorder
          ? undefined
          : { display: 'flex', flexDirection: 'column', gap: 2 }
      }
    >
      {showTitle ? (
        <p className="sched-role-title">{t.scheduling.serviceRolesLabel}</p>
      ) : null}
      {roles.map((role) => {
        const targetType = role.target_type ?? 'MANUAL';
        const icon = TARGET_ICONS[targetType];
        const isPersonTarget = targetType === 'MEMBER'
          || targetType === 'MANUAL';
        const targetName = targetType === 'DEPARTMENT'
          ? (role.department_name || '')
          : targetType === 'TEAM'
            ? (role.team_name || role.person)
            : '';
        const deptColor = targetType === 'DEPARTMENT'
          ? (role.department_color || '')
          : '';
        const note = (role.notes ?? '').trim();
        const people = rolePeople(role);
        const hasBelow = people.length > 0 || Boolean(note);

        return (
          <div
            key={role.id}
            role="listitem"
            data-testid="service-role-row"
            className={`sched-role-row${
              isPersonTarget ? ' sched-role-row--person' : ''
            }`}
          >
            <div className="sched-role-main">
              {typeof role.presentation_order === 'number' ? (
                <OrderBadge
                  order={role.presentation_order}
                  name={role.name}
                  size="sm"
                />
              ) : null}
              <span className="sched-role-icon" aria-hidden="true">
                {icon}
              </span>
              <span className="sched-role-name">{role.name}</span>
              {!isPersonTarget && targetName ? (
                <span
                  className={`sched-tag${
                    deptColor ? ' sched-dept-tag' : ''
                  }`}
                  style={deptColor
                    ? ({ '--dept-color': deptColor } as React.CSSProperties)
                    : undefined}
                >
                  {deptColor ? (
                    <span
                      className="sched-dot"
                      aria-hidden="true"
                      style={{ backgroundColor: deptColor }}
                    />
                  ) : null}
                  {targetName}
                </span>
              ) : null}
            </div>
            {hasBelow ? (
              <div className="sched-role-below">
                {people.map((person, index) => (
                  <span
                    key={person.key}
                    className="sched-role-person"
                    data-testid={`service-role-person-${role.id}-${index}`}
                  >
                    <Avatar
                      src={person.photoUrl ?? undefined}
                      name={person.name}
                      alt=""
                      size={40}
                      radius="xl"
                      aria-hidden="true"
                      data-testid={people.length === 1
                        ? `service-role-assigned-${role.id}`
                        : `service-role-avatar-${role.id}-${index}`}
                    />
                    <span>{person.name}</span>
                    {person.isVisitor ? (
                      <span className="sched-tag sched-tag--soft sched-role-visitor-tag">
                        {t.scheduling.visitorTag}
                      </span>
                    ) : null}
                  </span>
                ))}
                {note ? (
                  <span className="sched-role-note">{note}</span>
                ) : null}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}
