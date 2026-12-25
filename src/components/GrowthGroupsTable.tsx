'use client';

import React from 'react';
import {
  ActionIcon,
  Badge,
  Box,
  Flex,
  Button,
  Group,
  Input,
  Menu,
  Paper,
  Select,
  Stack,
  Table,
  Text,
} from '@mantine/core';
import {
  IconCalendarEvent,
  IconDots,
  IconEdit,
  IconLogout,
  IconMapPin,
  IconSearch,
  IconTrash,
  IconUserPlus,
  IconUsersGroup,
} from '@tabler/icons-react';
import EmptyState from './EmptyState';
import MobileItemCard from './MobileItemCard';
import { SkeletonMobileCards, SkeletonTableCells } from './LoadingSkeleton';
import { useLanguage } from '../i18n';
import type { GrowthGroup, GrowthGroupWeekday } from '../types';
interface GrowthGroupsTableProps {
  groups: GrowthGroup[];
  loading: boolean;
  canEdit: boolean;
  canDelete: boolean;
  search: string;
  onSearchChange: (v: string) => void;
  weekdayFilter: string;
  onWeekdayFilterChange: (v: string | null) => void;
  onView: (group: GrowthGroup) => void;
  onEdit: (group: GrowthGroup) => void;
  onDelete: (group: GrowthGroup) => void;
  onManageMembers?: (group: GrowthGroup) => void;
  onRegisterMeeting?: (group: GrowthGroup) => void;
  canJoin?: boolean;
  isJoined?: (group: GrowthGroup) => boolean;
  joiningId?: number | null;
  onJoin?: (group: GrowthGroup) => void;
  onLeave?: (group: GrowthGroup) => void;
}
const WEEKDAY_VALUES: GrowthGroupWeekday[] = [0, 1, 2, 4];
const WEEKDAY_LABELS: Record<GrowthGroupWeekday, 'monday' | 'tuesday' | 'wednesday' | 'friday'> = {
  0: 'monday',
  1: 'tuesday',
  2: 'wednesday',
  4: 'friday',
};
export default function GrowthGroupsTable({
  groups,
  loading,
  canEdit,
  canDelete,
  search,
  onSearchChange,
  weekdayFilter,
  onWeekdayFilterChange,
  onView,
  onEdit,
  onDelete,
  onManageMembers,
  onRegisterMeeting,
  canJoin = false,
  isJoined,
  joiningId,
  onJoin,
  onLeave,
}: GrowthGroupsTableProps) {
  const { t } = useLanguage();
  const weekdayName = (w: GrowthGroupWeekday | number) =>
    t.growthGroups[WEEKDAY_LABELS[w as GrowthGroupWeekday]];
  const weekdayOptions = WEEKDAY_VALUES.map((w) => ({
    value: String(w),
    label: weekdayName(w),
  }));
  // O anfitrião só aparece quando é outra pessoa que não o líder
  const otherHost = (g: GrowthGroup) => {
    const host = (g.host_name || '').trim();
    return host && host.toLowerCase() !== (g.leader_name || '').trim().toLowerCase() ? host : '';
  };
  const hhmm = (time: string | null) => (time || '').slice(0, 5) || '—';
  const groupActions = (g: GrowthGroup) => (
    <>
      <Menu.Item
        leftSection={<IconMapPin size={16} />}
        onClick={() => onView(g)}
      >
        {t.growthGroups.viewOnMap}
      </Menu.Item>
      {canEdit && onManageMembers && (
        <Menu.Item
          leftSection={<IconUsersGroup size={16} />}
          onClick={() => onManageMembers(g)}
          data-testid={`gc-manage-members-${g.id}`}
        >
          {t.growthGroups.manageMembers}
        </Menu.Item>
      )}
      {canEdit && (
        <Menu.Item
          leftSection={<IconEdit size={16} />}
          onClick={() => onEdit(g)}
        >
          {t.common.edit}
        </Menu.Item>
      )}
      {canDelete && (
        <Menu.Item
          leftSection={<IconTrash size={16} />}
          color="red"
          onClick={() => onDelete(g)}
        >
          {t.common.delete}
        </Menu.Item>
      )}
      {canJoin && onJoin && onLeave && (
        isJoined?.(g) ? (
          <Menu.Item
            color="red"
            leftSection={<IconLogout size={16} />}
            onClick={() => onLeave(g)}
            data-testid={`gc-leave-${g.id}`}
          >
            {t.growthGroups.leave}
          </Menu.Item>
        ) : (
          <Menu.Item
            leftSection={<IconUserPlus size={16} />}
            disabled={g.is_full || joiningId === g.id}
            onClick={() => onJoin(g)}
            data-testid={`gc-join-${g.id}`}
          >
            {t.growthGroups.join}
          </Menu.Item>
        )
      )}
    </>
  );
  if (loading) {
    return (
      <Paper withBorder>
        <Box visibleFrom="sm">
          <SkeletonTableCells rows={6} columns={10} rowHeight={44} />
        </Box>
        <Stack hiddenFrom="sm" gap="xs" p="sm">
          <SkeletonMobileCards count={6} avatarSize={40} />
        </Stack>
      </Paper>
    );
  }
  const rows = groups.map((g) => (
    <Table.Tr key={g.id} data-testid={`gc-row-${g.id}`}>
      <Table.Td>
        <Group gap={6} wrap="nowrap">
          <Text fw={600} lineClamp={1}>
            {g.name}
          </Text>
          {isJoined?.(g) && (
            <Badge
              size="sm"
              variant="light"
              color="green"
              style={{ flexShrink: 0 }}
              data-testid={`gc-joined-badge-${g.id}`}
            >
              {t.growthGroups.subscribedBadge}
            </Badge>
          )}
        </Group>
      </Table.Td>
      <Table.Td>
        <Group gap={4} wrap="nowrap">
          <Badge variant="light" data-testid={`gc-category-badge-${g.id}`}>
            {g.category_display}
          </Badge>
          {g.is_full && (
            <Badge
              variant="light"
              color="red"
              data-testid={`gc-full-badge-${g.id}`}
            >
              {t.growthGroups.isFullBadge}
            </Badge>
          )}
        </Group>
      </Table.Td>
      <Table.Td>{g.leader_name}</Table.Td>
      <Table.Td>{otherHost(g) || '—'}</Table.Td>
      <Table.Td>
        <Text size="sm" data-testid={`gc-members-count-${g.id}`}>
          {g.member_count}
        </Text>
      </Table.Td>
      <Table.Td>{weekdayName(g.weekday)}</Table.Td>
      <Table.Td>{hhmm(g.time)}</Table.Td>
      <Table.Td style={{ maxWidth: 260 }}>
        <Text size="xs" lineClamp={2}>
          {g.address}
        </Text>
        {g.latitude != null && g.longitude != null && (
          <Group gap={4}>
            <IconMapPin size={12} style={{ color: 'var(--mantine-color-dimmed)' }} />
            <Text size="xs" c="dimmed">
              {g.radius_meters}m
            </Text>
          </Group>
        )}
      </Table.Td>
      <Table.Td>
        <Badge color={g.is_active ? 'teal' : 'gray'} variant="light">
          {g.is_active ? t.growthGroups.statusActive : t.growthGroups.statusInactive}
        </Badge>
      </Table.Td>
      <Table.Td>
        <Menu position="bottom-end" withArrow>
          <Menu.Target>
            <ActionIcon variant="subtle" data-testid={`gc-actions-${g.id}`}>
              <IconDots size={18} />
            </ActionIcon>
          </Menu.Target>
          <Menu.Dropdown>{groupActions(g)}</Menu.Dropdown>
        </Menu>
      </Table.Td>
    </Table.Tr>
  ));
  return (
    <Paper withBorder>
      <Flex px="md" pt="md" pb="sm" gap="sm" direction={{ base: 'column', sm: 'row' }}>
        <Input
          placeholder={t.growthGroups.searchPlaceholder}
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(e) => onSearchChange(e.currentTarget.value)}
          style={{ flex: 1 }}
          data-testid="gc-search"
        />
        <Select
          placeholder={t.growthGroups.allDays}
          clearable
          data={weekdayOptions}
          value={weekdayFilter || null}
          onChange={(v) => onWeekdayFilterChange(v)}
          w={{ base: '100%', sm: 180 }}
          data-testid="gc-weekday-filter"
        />
      </Flex>
      {rows.length === 0 ? (
        <EmptyState
          variant="center"
          icon={<IconUsersGroup size={24} />}
          title={t.growthGroups.noGroups}
        />
      ) : (
        <>
          <Box visibleFrom="sm">
            <Table striped highlightOnHover>
              <Table.Thead>
                <Table.Tr>
                  <Table.Th>{t.growthGroups.nameLabel}</Table.Th>
                  <Table.Th>{t.growthGroups.category}</Table.Th>
                  <Table.Th>{t.growthGroups.leaderLabel}</Table.Th>
                  <Table.Th>{t.growthGroups.hostLabel}</Table.Th>
                  <Table.Th>{t.growthGroups.membersLabel}</Table.Th>
                  <Table.Th>{t.growthGroups.weekdayLabel}</Table.Th>
                  <Table.Th>{t.growthGroups.timeLabel}</Table.Th>
                  <Table.Th>{t.growthGroups.addressLabel}</Table.Th>
                  <Table.Th>{t.growthGroups.activeLabel}</Table.Th>
                  <Table.Th>{t.common.actions}</Table.Th>
                </Table.Tr>
              </Table.Thead>
              <Table.Tbody>{rows}</Table.Tbody>
            </Table>
          </Box>
          <Stack hiddenFrom="sm" gap="xs" p="sm">
            {groups.map((g) => (
              <MobileItemCard
                key={g.id}
                testId={`gc-mobile-${g.id}`}
                actions={groupActions(g)}
              >
                <Stack gap={4}>
                  <Text fw={600}>
                    {g.name}
                  </Text>
                  <Text size="xs" c="dimmed">
                    {t.growthGroups.leaderLabel}: {g.leader_name}
                    {otherHost(g) ? ` • ${t.growthGroups.hostLabel}: ${otherHost(g)}` : ''}
                  </Text>
                  <Group gap={4} wrap="nowrap" align="center">
                    <IconUsersGroup
                      size={14}
                      style={{ color: 'var(--mantine-color-dimmed)' }}
                    />
                    <Text
                      size="xs"
                      c="dimmed"
                      data-testid={`gc-mobile-members-${g.id}`}
                    >
                      {t.growthGroups.memberCount.replace(
                        '{count}',
                        String(g.member_count)
                      )}
                    </Text>
                  </Group>
                  <Group gap={4} wrap="nowrap" align="center">
                    <Badge
                      variant="light"
                      size="sm"
                      data-testid={`gc-mobile-category-${g.id}`}
                    >
                      {g.category_display}
                    </Badge>
                    {g.is_full && (
                      <Badge
                        variant="light"
                        size="sm"
                        color="red"
                        data-testid={`gc-mobile-full-${g.id}`}
                      >
                        {t.growthGroups.isFullBadge}
                      </Badge>
                    )}
                  </Group>
                  <Group gap={4} wrap="nowrap" align="center">
                    <Badge variant="filled" size="lg" leftSection={<IconCalendarEvent size={14} />}>
                      {weekdayName(g.weekday)} • {hhmm(g.time)}
                    </Badge>
                  </Group>
                  <Text size="sm" c="dimmed">
                    {g.address}
                  </Text>
                  {g.latitude != null && g.longitude != null && (
                    <Group gap={4} wrap="nowrap">
                      <IconMapPin
                        size={12}
                        style={{ color: 'var(--mantine-color-dimmed)' }}
                      />
                      <Text size="xs" c="dimmed">
                        {g.radius_meters}m
                      </Text>
                    </Group>
                  )}
                  {canEdit && (
                    <Group gap="xs" grow mt="xs">
                      {onManageMembers && (
                        <Button variant="default" size="xs" onClick={() => onManageMembers(g)}>
                          {t.growthGroups.manageMembers}
                        </Button>
                      )}
                      {onRegisterMeeting && (
                        <Button variant="light" size="xs" onClick={() => onRegisterMeeting(g)}>
                          Registrar encontro
                        </Button>
                      )}
                    </Group>
                  )}
                </Stack>
              </MobileItemCard>
            ))}
          </Stack>
        </>
      )}
    </Paper>
  );
}