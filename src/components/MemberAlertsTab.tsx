import React, { useCallback, useEffect, useState } from 'react';
import { Avatar, Card, Group, SimpleGrid, Stack, Text, TextInput } from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconSearch, IconUserCheck } from '@tabler/icons-react';
import { accountsApi } from '../api/accounts';
import EmptyState from './EmptyState';
import { ListPagination, useServerPagination } from './ListPagination';
import MemberFormModal from './MemberFormModal';
import RegistrationAnalysisBadges from './RegistrationAnalysisBadges';
import { SkeletonEntityCards } from './LoadingSkeleton';
import { useLanguage } from '../i18n';
import { useFeedback } from '../hooks/useFeedback';
import type { ChurchContact } from '../hooks/useChurchCardConfig';
import { maskCpf } from '../utils/format';
import type { CardConfig, Member, MinistryArea } from '../types';

export const MEMBER_ALERT_PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

interface MemberAlertsTabProps {
  churchName: string;
  cardConfig?: CardConfig;
  churchContact?: ChurchContact;
}

function AlertMemberCard({
  member,
  onOpen,
}: {
  member: Member;
  onOpen: (member: Member) => void;
}) {
  const { t } = useLanguage();
  const issues = member.analysis?.issues ?? [];
  const pendingFields = issues
    .filter((issue) => issue.code === 'missing_fields')
    .flatMap((issue) => issue.fields ?? [])
    .filter((field) => field !== 'father_name')
    .map((field) => (t.analysis.label as Record<string, string>)[field] ?? field);
  const initials = member.name.trim().charAt(0).toUpperCase() || '?';

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onOpen(member);
    }
  };

  return (
    <Card
      withBorder
      shadow="sm"
      radius="md"
      p="md"
      data-testid={`member-alert-${member.id}`}
      role="button"
      tabIndex={0}
      aria-label={`${t.common.edit}: ${member.name}`}
      onClick={() => onOpen(member)}
      onKeyDown={handleKeyDown}
      style={{ cursor: 'pointer' }}
    >
      <Group gap="sm" wrap="nowrap" align="flex-start">
        <Avatar
          src={member.photo || undefined}
          radius="xl"
          size="xl"
          color="orange"
          styles={{
            image: {
              objectPosition: `${member.photo_position_x ?? 50}% ${member.photo_position_y ?? 50}%`,
            },
          }}
        >
          {initials}
        </Avatar>
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          <Text fw={700} truncate>
            {member.name}
          </Text>
          <Text size="xs" c="dimmed">
            {member.cpf ? maskCpf(member.cpf) : '—'}
          </Text>
          <RegistrationAnalysisBadges analysis={member.analysis} showAll size="xs" />
          {pendingFields.length > 0 && (
            <Text size="xs" c="dimmed">
              {t.memberAlerts.pendingFields}: {pendingFields.join(', ')}
            </Text>
          )}
        </Stack>
      </Group>
    </Card>
  );
}

export default function MemberAlertsTab({
  churchName,
  cardConfig,
  churchContact,
}: MemberAlertsTabProps) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const [items, setItems] = useState<Member[]>([]);
  const [areas, setAreas] = useState<MinistryArea[]>([]);
  const [editing, setEditing] = useState<Member | null>(null);
  const [search, setSearch] = useState('');
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const [loading, setLoading] = useState(true);
  const {
    page,
    setPage,
    pageSize,
    changePageSize,
    total,
    setTotal,
    totalPages,
    rangeStart,
    rangeEnd,
    reset,
  } = useServerPagination({ pageSizeOptions: MEMBER_ALERT_PAGE_SIZE_OPTIONS });

  useEffect(() => {
    accountsApi
      .ministryAreas()
      .then(setAreas)
      .catch(() => setAreas([]));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const data = await accountsApi.memberAlerts({
        page,
        page_size: pageSize,
        search: debouncedSearch.trim() || undefined,
      });
      setItems(data.results);
      setTotal(data.count);
      if (data.results.length === 0 && data.count > 0 && page > 1) {
        setPage(page - 1);
      }
    } catch (err) {
      setItems([]);
      setTotal(0);
      fb.fromError(err, t.common.toast.loadFailed);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, fb, t, setPage, setTotal]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = useCallback(
    async (payload: Record<string, unknown>, isEdit: boolean): Promise<Member> => {
      if (!isEdit || !editing) {
        throw new Error('member-required');
      }
      const saved = await accountsApi.updateMember(
        editing.id,
        payload as Partial<Member>
      );
      await load();
      return saved;
    },
    [editing, load]
  );

  return (
    <Stack gap="md">
      <Group justify="space-between" align="center" gap="sm" wrap="wrap">
        <Stack gap={2}>
          <Text fw={700}>{t.memberAlerts.subtitle}</Text>
          <Text size="xs" c="dimmed">
            {t.memberAlerts.count.replace('{count}', String(total))}
          </Text>
        </Stack>
        <TextInput
          aria-label={t.memberAlerts.searchPlaceholder}
          placeholder={t.memberAlerts.searchPlaceholder}
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(event) => {
            setSearch(event.currentTarget.value);
            reset();
          }}
          style={{ width: 320, maxWidth: '100%' }}
          data-testid="member-alerts-search"
        />
      </Group>

      {loading ? (
        <SkeletonEntityCards
          count={Math.min(pageSize, 6)}
          cols={{ base: 1, sm: 2, lg: 3 }}
          withAction={false}
        />
      ) : items.length === 0 ? (
        <EmptyState
          variant="panel"
          icon={<IconUserCheck size={28} />}
          title={t.memberAlerts.emptyTitle}
          hint={t.memberAlerts.emptyHint}
        />
      ) : (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
          {items.map((member) => (
            <AlertMemberCard
              key={member.id}
              member={member}
              onOpen={setEditing}
            />
          ))}
        </SimpleGrid>
      )}

      <ListPagination
        page={page}
        onPageChange={setPage}
        pageSize={pageSize}
        onPageSizeChange={changePageSize}
        total={total}
        totalPages={totalPages}
        rangeStart={rangeStart}
        rangeEnd={rangeEnd}
        pageSizeOptions={MEMBER_ALERT_PAGE_SIZE_OPTIONS}
        testId="member-alerts-pagination"
      />

      <MemberFormModal
        opened={!!editing}
        onClose={() => setEditing(null)}
        member={editing}
        areas={areas}
        churchName={churchName}
        cardConfig={cardConfig}
        churchContact={churchContact}
        onSave={handleSave}
      />
    </Stack>
  );
}
