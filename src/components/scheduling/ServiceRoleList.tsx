import React from 'react';
import {
  Avatar,
  Badge,
  Box,
  Group,
  Stack,
  Text,
  ThemeIcon,
} from '@mantine/core';
import {
  IconBuilding,
  IconUser,
  IconUsers,
} from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import type {
  SchedulingServiceRoleTargetType,
  SchedulingServiceRoleView,
} from '../../types/scheduling';

interface ServiceRoleListProps {
  roles: SchedulingServiceRoleView[];
  withBorder?: boolean;
}

type TargetConfig = {
  icon: React.ReactNode;
  labelKey:
    | 'serviceRoleDepartment'
    | 'serviceRoleTeam'
    | 'serviceRolePerson';
  color: string;
};

const TARGET_CONFIG: Record<SchedulingServiceRoleTargetType, TargetConfig> = {
  DEPARTMENT: {
    icon: <IconBuilding size={16} aria-hidden="true" />,
    labelKey: 'serviceRoleDepartment',
    color: 'teal',
  },
  TEAM: {
    icon: <IconUsers size={16} aria-hidden="true" />,
    labelKey: 'serviceRoleTeam',
    color: 'blue',
  },
  MEMBER: {
    icon: <IconUser size={16} aria-hidden="true" />,
    labelKey: 'serviceRolePerson',
    color: 'gray',
  },
  MANUAL: {
    icon: <IconUser size={16} aria-hidden="true" />,
    labelKey: 'serviceRolePerson',
    color: 'gray',
  },
};

/**
 * Lista de funções de culto com a mesma gramática visual das posições:
 * ícone do tipo, nome, badge, alvo e, no departamento, a pessoa à frente.
 */
export default function ServiceRoleList({
  roles,
  withBorder = true,
}: ServiceRoleListProps) {
  const { t } = useLanguage();

  return (
    <Box
      role="list"
      data-testid="service-role-list"
      style={
        withBorder
          ? {
              border: '1px solid var(--mantine-color-default-border)',
              borderRadius: 'var(--mantine-radius-md)',
              overflow: 'hidden',
            }
          : undefined
      }
    >
      {roles.map((role, index) => {
        const targetType = role.target_type ?? 'MANUAL';
        const config = TARGET_CONFIG[targetType];
        const targetName = targetType === 'DEPARTMENT'
          ? (role.department_name || role.person)
          : targetType === 'TEAM'
            ? role.person
            : '';

        return (
          <Group
            key={role.id}
            role="listitem"
            data-testid="service-role-row"
            align="flex-start"
            wrap="nowrap"
            gap="sm"
            style={{
              padding: '10px 12px',
              borderTop:
                index === 0
                  ? undefined
                  : '1px solid var(--mantine-color-default-border)',
            }}
          >
            <ThemeIcon
              variant="light"
              color={config.color}
              size={32}
              radius="xl"
              aria-hidden="true"
              style={{ flexShrink: 0 }}
            >
              {config.icon}
            </ThemeIcon>

            <Stack gap={2} style={{ minWidth: 0 }}>
              <Group gap={6} align="center" wrap="wrap">
                <Text size="sm" fw={600}>
                  {role.name}
                </Text>
                <Badge
                  size="xs"
                  variant="light"
                  color={config.color}
                >
                  {t.scheduling[config.labelKey]}
                </Badge>
                {targetName ? (
                  <Badge size="xs" variant="light" color="gray">
                    {targetName}
                  </Badge>
                ) : null}
              </Group>
              {targetType === 'DEPARTMENT' ? (
                role.assigned_member_name ? (
                  <Group gap={6} align="center" wrap="nowrap">
                    <Avatar
                      size={40}
                      radius="xl"
                      name={role.assigned_member_name}
                      alt=""
                      aria-hidden="true"
                      data-testid={`service-role-assigned-${role.id}`}
                    />
                    <Text size="sm">{role.assigned_member_name}</Text>
                  </Group>
                ) : null
              ) : targetType === 'TEAM' ? null : (
                <Text size="sm" c="dimmed">
                  {role.person}
                </Text>
              )}
            </Stack>
          </Group>
        );
      })}
    </Box>
  );
}
