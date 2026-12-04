'use client';

import React, { useEffect, useState } from 'react';
import {
  Alert,
  Button,
  Group,
  Modal,
  MultiSelect,
  Stack,
  Text,
} from '@mantine/core';
import { IconAlertCircle } from '@tabler/icons-react';
import { accountsApi, growthGroupsApi } from '../api/accounts';
import { useLanguage } from '../i18n';
import { useFeedback } from '../hooks/useFeedback';
import type { GrowthGroup, Member } from '../types';

interface GrowthGroupMembersModalProps {
  opened: boolean;
  group: GrowthGroup | null;
  onClose: () => void;
  onSaved: () => void;
}

export default function GrowthGroupMembersModal({
  opened,
  group,
  onClose,
  onSaved,
}: GrowthGroupMembersModalProps) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const [members, setMembers] = useState<Member[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!opened || !group) return;
    let active = true;
    setLoading(true);
    setError('');
    Promise.all([
      accountsApi.members(),
      growthGroupsApi.membersOfGroup(group.id),
    ])
      .then(([memberList, memberships]) => {
        if (!active) return;
        setMembers(memberList);
        setSelected(
          memberships
            .filter((item) => item.status === 'ACTIVE')
            .map((item) => String(item.member))
        );
      })
      .catch(() => {
        if (active) setError(t.growthGroups.membersLoadError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, group?.id]);

  const options = members.map((member) => ({
    value: String(member.id),
    label: member.name,
  }));

  const handleSave = async () => {
    if (!group) return;
    setSaving(true);
    setError('');
    try {
      await growthGroupsApi.syncGroupMembers(
        group.id,
        selected.map(Number)
      );
      fb.success(t.growthGroups.membersSaved);
      onSaved();
      onClose();
    } catch {
      setError(t.growthGroups.membersSaveError);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={
        group
          ? `${t.growthGroups.manageMembers}: ${group.name}`
          : t.growthGroups.manageMembers
      }
      centered
      size="lg"
      data-testid="gc-members-modal"
    >
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          {t.growthGroups.membersModalHint}
        </Text>

        {error && (
          <Alert color="red" icon={<IconAlertCircle size={16} />}>
            {error}
          </Alert>
        )}

        <MultiSelect
          label={t.growthGroups.membersLabel}
          placeholder={t.growthGroups.membersSelectPlaceholder}
          data={options}
          value={selected}
          onChange={setSelected}
          searchable
          clearable
          disabled={loading || saving}
          nothingFoundMessage={t.common.noData}
          data-testid="gc-members-select"
        />

        <Group justify="flex-end">
          <Button variant="default" onClick={onClose} disabled={saving}>
            {t.common.cancel}
          </Button>
          <Button
            loading={saving}
            disabled={loading}
            onClick={handleSave}
            data-testid="gc-members-save"
          >
            {t.common.save}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
