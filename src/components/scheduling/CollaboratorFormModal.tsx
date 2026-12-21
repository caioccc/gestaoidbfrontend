import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Divider,
  Group,
  Modal,
  MultiSelect,
  SegmentedControl,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { IconSearch, IconUserPlus } from '@tabler/icons-react';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingCandidateMember,
  SchedulingCollaborator,
  SchedulingDepartment,
} from '../../types/scheduling';

interface CollaboratorFormModalProps {
  opened: boolean;
  onClose: () => void;
  department: SchedulingDepartment;
  collaborator?: SchedulingCollaborator | null;
  /** Grupo fixo para liderança de grupo (o vínculo entra no próprio grupo). */
  fixedTeamId?: number | null;
  onSaved?: () => void;
}

/**
 * Cadastro de vínculo: membro do diretório ou cadastro manual excepcional.
 * O telefone manual só aparece no cadastro manual e nunca vai para a escala.
 */
export default function CollaboratorFormModal({
  opened,
  onClose,
  department,
  collaborator = null,
  fixedTeamId = null,
  onSaved,
}: CollaboratorFormModalProps) {
  const { t } = useLanguage();
  const editing = collaborator !== null;
  const [mode, setMode] = useState<'member' | 'manual'>('member');
  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SchedulingCandidateMember[]>([]);
  const [selectedMember, setSelectedMember] = useState<
    { id: number; name: string; has_account: boolean } | null
  >(null);
  const [manualName, setManualName] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [teamId, setTeamId] = useState<string | null>(null);
  const [functionIds, setFunctionIds] = useState<string[]>([]);
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);

  const teamNameById = useMemo(() => {
    const map = new Map<number, string>();
    (department.teams ?? []).forEach((team) => map.set(team.id, team.name));
    return map;
  }, [department.teams]);

  const teamOptions = useMemo(
    () => (department.teams ?? [])
      .filter((team) => (
        fixedTeamId != null
          ? team.id === fixedTeamId
          : team.is_active || team.id === collaborator?.team
      ))
      .map((team) => ({ value: String(team.id), label: team.name })),
    [department.teams, collaborator, fixedTeamId],
  );

  const selectedTeamId = fixedTeamId != null
    ? fixedTeamId
    : (teamId ? Number(teamId) : null);

  const functionTeamById = useMemo(() => {
    const map = new Map<number, number | null>();
    (department.functions ?? []).forEach((item) => {
      map.set(item.id, item.team);
    });
    return map;
  }, [department.functions]);

  const functionOptions = useMemo(
    () => (department.functions ?? [])
      .filter((item) => item.is_active || (collaborator
        && collaborator.functions?.some(
          (link) => link.function === item.id,
        )))
      .filter((item) => {
        if (fixedTeamId != null) return item.team === fixedTeamId;
        if (selectedTeamId != null) {
          return item.team === selectedTeamId || item.team == null;
        }
        return true;
      })
      .map((item) => {
        const teamName = item.team ? teamNameById.get(item.team) : null;
        return {
          value: String(item.id),
          label: teamName ? `${item.name} · ${teamName}` : item.name,
        };
      }),
    [department.functions, teamNameById, collaborator, fixedTeamId, selectedTeamId],
  );

  useEffect(() => {
    if (!opened) return;
    setError('');
    setSaved(false);
    setResults([]);
    setSearch('');
    setManualName('');
    setManualPhone('');
    setIsActive(collaborator?.is_active ?? true);
    let initialTeam = fixedTeamId != null
      ? String(fixedTeamId)
      : collaborator?.team ? String(collaborator.team) : null;
    if (initialTeam == null && collaborator) {
      const groups = new Set<number>();
      (collaborator.functions ?? []).forEach((link) => {
        const team = functionTeamById.get(link.function);
        if (team != null) groups.add(team);
      });
      if (groups.size === 1) initialTeam = String(Array.from(groups)[0]);
    }
    setTeamId(initialTeam);
    setFunctionIds(
      (collaborator?.functions ?? []).map(
        (link) => String(link.function),
      ),
    );
    if (collaborator) {
      setMode(collaborator.source === 'MANUAL' ? 'manual' : 'member');
      setSelectedMember(
        collaborator.member
          ? {
            id: collaborator.member,
            name: collaborator.name ?? '',
            has_account: Boolean(collaborator.has_account),
          }
          : null,
      );
      setManualName(collaborator.manual_name ?? '');
      setManualPhone(collaborator.manual_phone ?? '');
    } else {
      setMode('member');
      setSelectedMember(null);
    }
  }, [opened, collaborator, fixedTeamId, functionTeamById]);

  const handleFunctionsChange = (values: string[]) => {
    setFunctionIds(values);
    if (fixedTeamId != null || teamId) return;
    const groups = new Set<number>();
    values.forEach((value) => {
      const team = functionTeamById.get(Number(value));
      if (team != null) groups.add(team);
    });
    if (groups.size === 1) {
      setTeamId(String(Array.from(groups)[0]));
    }
  };

  const handleSearch = () => {
    const term = search.trim();
    if (!term) {
      setResults([]);
      return;
    }
    setSearching(true);
    setError('');
    schedulingApi
      .searchCandidates(department.id, term)
      .then((data) => setResults(data.directory))
      .catch(() => setError(t.scheduling.collaboratorSaveError))
      .finally(() => setSearching(false));
  };

  const save = () => {
    setSaving(true);
    setError('');
    const functions = functionIds.map((value, index) => ({
      function: Number(value),
      is_primary: index === 0,
    }));
    const team = fixedTeamId != null
      ? fixedTeamId
      : teamId ? Number(teamId) : null;
    const request = editing
      ? schedulingApi.updateCollaborator(collaborator.id, {
        team,
        functions,
        is_active: isActive,
      })
      : schedulingApi.createCollaborator(
        department.id,
        mode === 'member'
          ? {
            member: selectedMember?.id,
            team,
            functions,
          }
          : {
            manual_name: manualName.trim(),
            manual_phone: manualPhone.trim(),
            team,
            functions,
          },
      );
    request
      .then(() => {
        setSaved(true);
        onSaved?.();
      })
      .catch((saveError) => {
        setError(toSchedulingApiError(saveError).detail);
      })
      .finally(() => setSaving(false));
  };

  const canSave = editing
    ? true
    : mode === 'member'
      ? Boolean(selectedMember)
      : manualName.trim().length > 0;

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={editing
        ? t.scheduling.editPersonAction
        : t.scheduling.addCollaborator}
      size="lg"
      closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
    >
      <Stack gap="md">
        {!editing ? (
          <SegmentedControl
            value={mode}
            onChange={(value) => setMode(value as 'member' | 'manual')}
            data={[
              {
                value: 'member',
                label: t.scheduling.memberFromDirectory,
              },
              {
                value: 'manual',
                label: t.scheduling.manualRegistration,
              },
            ]}
            fullWidth
            size="md"
            styles={{ root: { minHeight: 48 } }}
            aria-label={t.scheduling.addCollaborator}
          />
        ) : null}

        {!editing && mode === 'member' ? (
          <Stack gap="xs">
            <Group gap="xs" align="flex-end" wrap="nowrap">
              <TextInput
                label={t.scheduling.searchDirectory}
                placeholder={t.scheduling.searchDirectoryPlaceholder}
                value={search}
                onChange={(event) => setSearch(event.currentTarget.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') handleSearch();
                }}
                style={{ flex: 1 }}
                size="md"
                styles={{ input: { minHeight: 48 } }}
              />
              <Button
                leftSection={<IconSearch size={16} aria-hidden="true" />}
                onClick={handleSearch}
                loading={searching}
                variant="light"
                style={{ minHeight: 48 }}
              >
                {t.scheduling.searchDirectory}
              </Button>
            </Group>
            {results.length === 0 ? (
              <Text size="sm" c="dimmed">
                {search
                  ? t.scheduling.addFromDirectoryEmpty
                  : t.scheduling.searchDirectoryPlaceholder}
              </Text>
            ) : (
              <Stack gap="xs">
                {results.map((member) => (
                  <Button
                    key={member.member_id}
                    variant={
                      selectedMember?.id === member.member_id
                        ? 'filled'
                        : 'default'
                    }
                    justify="space-between"
                    leftSection={<IconUserPlus size={16} aria-hidden="true" />}
                    onClick={() => setSelectedMember({
                      id: member.member_id,
                      name: member.name,
                      has_account: member.has_account,
                    })}
                    style={{ minHeight: 48 }}
                  >
                    <Group gap="xs" wrap="wrap">
                      <Text size="sm">{member.name}</Text>
                    </Group>
                  </Button>
                ))}
              </Stack>
            )}
            {selectedMember ? (
              <Divider
                label={`${t.scheduling.collaboratorName}: ${
                  selectedMember.name
                }`}
              />
            ) : null}
          </Stack>
        ) : null}

        {!editing && mode === 'manual' ? (
          <Stack gap="sm">
            <TextInput
              label={t.scheduling.collaboratorName}
              aria-label={t.scheduling.collaboratorName}
              value={manualName}
              onChange={(event) => setManualName(event.currentTarget.value)}
              required
              size="md"
              styles={{ input: { minHeight: 48 } }}
            />
            <TextInput
              label={t.scheduling.collaboratorPhone}
              aria-label={t.scheduling.collaboratorPhone}
              value={manualPhone}
              onChange={(event) => setManualPhone(event.currentTarget.value)}
              size="md"
              styles={{ input: { minHeight: 48 } }}
            />
          </Stack>
        ) : null}

        {editing && collaborator?.source === 'MANUAL' ? (
          <Stack gap="sm">
            <TextInput
              label={t.scheduling.collaboratorName}
              value={manualName}
              onChange={(event) => setManualName(event.currentTarget.value)}
              required
              size="md"
              styles={{ input: { minHeight: 48 } }}
              disabled
            />
            <Text size="xs" c="dimmed">
              {t.scheduling.collaboratorPhone}: {collaborator.manual_phone}
            </Text>
          </Stack>
        ) : null}

        {fixedTeamId != null ? (
          <Group gap={6} align="center">
            <Text size="sm" fw={500}>
              {t.scheduling.collaboratorTeam}:
            </Text>
            <Badge variant="light" color="blue">
              {teamOptions[0]?.label
                ?? teamNameById.get(fixedTeamId)
                ?? ''}
            </Badge>
          </Group>
        ) : (
          <Select
            label={t.scheduling.collaboratorTeam}
            placeholder={t.scheduling.collaboratorTeamPlaceholder}
            data={teamOptions}
            value={selectedTeamId != null ? String(selectedTeamId) : null}
            onChange={(value) => {
              setTeamId(value);
              setFunctionIds((current) => current.filter((id) => (
                (department.functions ?? []).some((item) => (
                  String(item.id) === id
                  && (value == null
                    ? true
                    : item.team == null || item.team === Number(value))
                ))
              )));
            }}
            clearable
            clearButtonProps={{
              'aria-label': t.scheduling.collaboratorTeamNone,
            }}
            size="md"
            styles={{ input: { minHeight: 48 } }}
          />
        )}

        <MultiSelect
          label={t.scheduling.collaboratorFunctions}
          data={functionOptions}
          value={functionIds}
          onChange={handleFunctionsChange}
          searchable
          clearable
          size="md"
          styles={{ input: { minHeight: 48 } }}
        />

        {editing ? (
          <SegmentedControl
            value={isActive ? 'active' : 'inactive'}
            onChange={(value) => setIsActive(value === 'active')}
            data={[
              { value: 'active', label: t.scheduling.activeLabel },
              { value: 'inactive', label: t.scheduling.inactiveLabel },
            ]}
            fullWidth
            size="md"
            styles={{ root: { minHeight: 48 } }}
            aria-label={t.scheduling.activeLabel}
          />
        ) : null}

        {error ? (
          <Alert color="red" title={t.scheduling.collaboratorSaveError}>
            {error}
          </Alert>
        ) : null}
        {saved ? (
          <Alert color="teal">{t.scheduling.collaboratorSaved}</Alert>
        ) : null}

        <Group justify="flex-end" gap="sm">
          <Button
            variant="default"
            onClick={onClose}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.cancelAction}
          </Button>
          <Button
            onClick={save}
            loading={saving}
            disabled={!canSave}
            style={{ minHeight: 48 }}
          >
            {t.scheduling.saveCollaborator}
          </Button>
        </Group>
      </Stack>
    </Modal>
  );
}
