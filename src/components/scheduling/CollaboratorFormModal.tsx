import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Group,
  Modal,
  SegmentedControl,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import FunctionChips from './FunctionChips';
import LiveSearchField from './LiveSearchField';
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
  const editingName = collaborator
    ? (collaborator.name || collaborator.manual_name || '')
    : '';
  const [mode, setMode] = useState<'member' | 'manual'>('member');
  const [search, setSearch] = useState('');
  const [searching, setSearching] = useState(false);
  const [searched, setSearched] = useState(false);
  const [results, setResults] = useState<SchedulingCandidateMember[]>([]);
  const [selectedMember, setSelectedMember] = useState<
    {
      id: number;
      name: string;
      has_account: boolean;
      photo_url?: string | null;
    } | null
  >(null);
  const searchRef = useRef(search);
  searchRef.current = search;
  const debouncedSearch = useDebouncedValue(search);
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
    setSearching(false);
    setSearched(false);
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
            photo_url: collaborator.photo_url ?? null,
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

  useEffect(() => {
    if (!search.trim()) {
      setResults([]);
      setSearching(false);
      setSearched(false);
    }
  }, [search]);

  useEffect(() => {
    if (!opened || editing || mode !== 'member') return undefined;
    const term = debouncedSearch.trim();
    if (!term) return undefined;
    // Descarta o termo intermediário se a pessoa continuou digitando.
    if (searchRef.current.trim() !== term) return undefined;
    let active = true;
    setSearching(true);
    setError('');
    schedulingApi
      .searchCandidates(department.id, term)
      .then((data) => {
        if (!active || searchRef.current.trim() !== term) return;
        setResults(data.directory);
        setSearched(true);
      })
      .catch(() => {
        if (!active || searchRef.current.trim() !== term) return;
        setError(t.scheduling.collaboratorSaveError);
      })
      .finally(() => {
        if (active) setSearching(false);
      });
    return () => {
      active = false;
    };
  }, [
    opened,
    editing,
    mode,
    debouncedSearch,
    department.id,
    t.scheduling.collaboratorSaveError,
  ]);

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
  const selectedTeamLabel = selectedTeamId != null
    ? (teamOptions.find(
      (option) => option.value === String(selectedTeamId),
    )?.label ?? teamNameById.get(selectedTeamId) ?? '')
    : '';
  const targetGroupPhrase = selectedTeamLabel
    ? (mode === 'manual'
      ? t.scheduling.pickerWillRegisterInGroup
      : t.scheduling.pickerWillAddToGroup
    ).replace('{group}', selectedTeamLabel)
    : '';

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={editing
        ? t.scheduling.editPersonAction
        : t.scheduling.addCollaborator}
      size="lg"
      classNames={{ content: 'scheduling-surface' }}
      closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
    >
      <Stack gap="md">
        {editing && collaborator ? (
          <Group
            gap="sm"
            align="center"
            wrap="nowrap"
            data-testid="collaborator-edit-identity"
          >
            <Avatar
              size={50}
              radius="xl"
              src={collaborator.photo_url || undefined}
              name={editingName}
              alt=""
              aria-hidden="true"
              data-testid="collaborator-edit-avatar"
            />
            <Stack gap={2} style={{ minWidth: 0 }}>
              <Group gap={6} wrap="wrap" align="center">
                <Text fw={600} size="md">
                  {editingName}
                </Text>
                {collaborator.source === 'MANUAL' ? (
                  <Badge size="xs" variant="light" color="orange">
                    {t.scheduling.manualRegistration}
                  </Badge>
                ) : null}
              </Group>
            </Stack>
          </Group>
        ) : null}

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
            <LiveSearchField
              label={t.scheduling.searchPersonChurch}
              placeholder={t.scheduling.searchPersonPlaceholder}
              value={search}
              onChange={setSearch}
              resultCount={
                searched && search.trim() ? results.length : undefined
              }
              busy={searching}
              results={(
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
                      leftSection={(
                        <Avatar
                          size={40}
                          radius="xl"
                          src={member.photo_url || undefined}
                          name={member.name}
                          alt=""
                          aria-hidden="true"
                        />
                      )}
                      onClick={() => setSelectedMember({
                        id: member.member_id,
                        name: member.name,
                        has_account: member.has_account,
                        photo_url: member.photo_url ?? null,
                      })}
                      style={{ minHeight: 48 }}
                    >
                      <Stack gap={0} align="flex-start">
                        <Text size="sm">{member.name}</Text>
                        {member.area ? (
                          <Text size="xs" c="dimmed">
                            {t.scheduling.personAreaPrefix.replace(
                              '{area}', member.area,
                            )}
                          </Text>
                        ) : null}
                      </Stack>
                    </Button>
                  ))}
                </Stack>
              )}
            />
            {selectedMember ? (
              <Group
                gap="xs"
                align="center"
                wrap="nowrap"
                data-testid="collaborator-selected-member"
                style={{
                  borderTop: '1px solid var(--mantine-color-default-border)',
                  paddingTop: 8,
                }}
              >
                <Avatar
                  size={40}
                  radius="xl"
                  src={selectedMember.photo_url || undefined}
                  name={selectedMember.name}
                  alt=""
                  aria-hidden="true"
                />
                <Text size="sm">
                  {t.scheduling.collaboratorName}: {selectedMember.name}
                </Text>
              </Group>
            ) : null}
          </Stack>
        ) : null}

        {!editing && mode === 'manual' ? (
          <Stack gap="sm">
            <Text size="sm" c="dimmed">{t.scheduling.cadastroManualHint}</Text>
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
          <Text size="sm" c="dimmed">
            {t.scheduling.collaboratorPhone}: {collaborator.manual_phone}
          </Text>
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

        {!editing && targetGroupPhrase ? (
          <Text size="sm" c="dimmed" data-testid="collaborator-target-group">
            {targetGroupPhrase}
          </Text>
        ) : null}

        <Stack gap={4}>
          <Text size="sm" fw={600} style={{ fontSize: 12.5 }}>
            {t.scheduling.functionsThisGroup}
          </Text>
          {functionOptions.length > 0 ? (
            <>
              <FunctionChips
                options={functionOptions.map((option) => ({
                  id: option.value,
                  label: option.label,
                }))}
                mode="toggle"
                selectedIds={functionIds}
                onSelect={(selectedId) => {
                  const id = String(selectedId);
                  const next = functionIds.includes(id)
                    ? functionIds.filter((item) => item !== id)
                    : [...functionIds, id];
                  handleFunctionsChange(next);
                }}
                ariaLabel={t.scheduling.functionsThisGroup}
              />
              <Text size="xs" c="dimmed">
                Toque para marcar. Pode ficar em branco e ser definido depois.
              </Text>
            </>
          ) : (
            <Text size="xs" c="dimmed">
              {t.scheduling.groupHasNoFunctionsHint}
            </Text>
          )}
        </Stack>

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

        {!canSave && !editing && mode === 'manual' ? (
          <Text size="xs" c="dimmed" data-testid="collaborator-name-hint">
            {t.scheduling.pickerRequireNameHint}
          </Text>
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
