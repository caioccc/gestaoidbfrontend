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

const TARGET_ICONS: Record<SchedulingServiceRoleTargetType, React.ReactNode> = {
  DEPARTMENT: <IconBuilding size={15} aria-hidden="true" />,
  TEAM: <IconUsers size={15} aria-hidden="true" />,
  MEMBER: <IconUser size={15} aria-hidden="true" />,
  MANUAL: <IconUser size={15} aria-hidden="true" />,
};


/**
 * Funções de culto com a mesma gramática no cartão, no detalhe e na
 * exportação: ícone do tipo, nome, alvo (tag neutra ou colorida do
 * departamento) e pessoa. Quando o alvo é pessoa (membro ou nome manual),
 * a pessoa aparece abaixo do nome da função, com foto quando houver.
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
        const personLabel = isPersonTarget
          ? role.person
          : role.assigned_member_name;
        const photoUrl = targetType === 'MEMBER'
          ? role.member_photo_url
          : role.assigned_member_photo_url;
        const deptColor = targetType === 'DEPARTMENT'
          ? (role.department_color || '')
          : '';
        const note = (role.notes ?? '').trim();

        const personRow = personLabel ? (
          <span
            className={`sched-role-person${
              isPersonTarget ? ' sched-role-person--below' : ''
            }`}
          >
            <Avatar
              src={photoUrl ?? undefined}
              name={personLabel}
              alt=""
              size={28}
              radius="xl"
              aria-hidden="true"
              data-testid={`service-role-assigned-${role.id}`}
            />
            <span>{personLabel}</span>
            {role.is_visitor ? (
              <span className="sched-tag sched-tag--soft sched-role-visitor-tag">
                {t.scheduling.visitorTag}
              </span>
            ) : null}
          </span>
        ) : null;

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
              {!isPersonTarget && (personRow || note) ? (
                <span className="sched-role-assignee">
                  {personRow}
                  {note ? (
                    <span className="sched-role-note">{note}</span>
                  ) : null}
                </span>
              ) : null}
            </div>
            {isPersonTarget && (personRow || note) ? (
              <div className="sched-role-below">
                {personRow}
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
