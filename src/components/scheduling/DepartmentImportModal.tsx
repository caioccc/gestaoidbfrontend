import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Checkbox,
  Group,
  Loader,
  Modal,
  Select,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { IconDownload } from '@tabler/icons-react';
import LiveSearchField from './LiveSearchField';
import { schedulingApi, toSchedulingApiError } from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type {
  SchedulingDepartmentFunction,
  SchedulingImportPreview,
  SchedulingTeam,
} from '../../types/scheduling';

interface DepartmentImportModalProps {
  opened: boolean;
  onClose: () => void;
  departmentId: number;
  functions?: SchedulingDepartmentFunction[];
  teams?: SchedulingTeam[];
  /** Quando definido (liderança de grupo), o vínculo vai direto ao grupo. */
  fixedTeamId?: number | null;
  onImported?: () => void;
}

/**
 * Importação simples do diretório: sugestões por área de atuação, busca por
 * nome, seleção em uma lista e um único botão para adicionar. Nenhum telefone
 * ou dado além do necessário é exibido; o commit só envia a seleção revisada.
 */
export default function DepartmentImportModal({
  opened,
  onClose,
  departmentId,
  functions = [],
  teams = [],
  fixedTeamId = null,
  onImported,
}: DepartmentImportModalProps) {
  const { t } = useLanguage();
  const [preview, setPreview] = useState<SchedulingImportPreview | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [search, setSearch] = useState('');
  const [teamId, setTeamId] = useState<string | null>(
    fixedTeamId != null ? String(fixedTeamId) : null,
  );
  const [loading, setLoading] = useState(false);
  const [committing, setCommitting] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ created: number; skipped: number } | null>(
    null,
  );

  const activeTeams = teams.filter((team) => team.is_active);
  const fixedTeam = fixedTeamId != null
    ? activeTeams.find((team) => team.id === fixedTeamId)
    : null;

  const functionNames = useMemo(() => {
    const map = new Map<number, string>();
    functions.forEach((item) => map.set(item.id, item.name));
    return map;
  }, [functions]);
  const teamNames = useMemo(() => {
    const map = new Map<number, string>();
    teams.forEach((team) => map.set(team.id, team.name));
    return map;
  }, [teams]);
  const suggestionLabel = (functionId: number | null) => {
    if (functionId == null) return null;
    const name = functionNames.get(functionId);
    if (!name) return null;
    const functionItem = functions.find((item) => item.id === functionId);
    const teamName = functionItem?.team != null
      ? teamNames.get(functionItem.team)
      : null;
    return teamName ? `${name} · ${teamName}` : name;
  };

  useEffect(() => {
    if (!opened) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    setPreview(null);
    setSelected([]);
    setSearch('');
    setResult(null);
    setTeamId(fixedTeamId != null ? String(fixedTeamId) : null);
    schedulingApi
      .previewImport(departmentId, {})
      .then((data) => {
        if (active) setPreview(data);
      })
      .catch(() => {
        if (active) setError(t.scheduling.importError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [opened, departmentId, fixedTeamId, t.scheduling.importError]);

  const candidateRows = useMemo(() => {
    if (!preview) return [];
    const source = preview.rows ?? preview.suggested.map((row) => ({
      ...row,
      already_linked: false,
    }));
    return source.map((row) => ({
      ...row,
      already_linked: Boolean(row.already_linked),
    }));
  }, [preview]);
  const normalizedSearch = search.trim().toLowerCase();
  const visibleRows = candidateRows.filter((member) => (
    !normalizedSearch
    || member.name.toLowerCase().includes(normalizedSearch)
    || (member.area ?? '').toLowerCase().includes(normalizedSearch)
  ));
  const availableVisible = visibleRows.filter((member) => (
    !member.already_linked
  ));

  const toggleMember = (memberId: number) => {
    setSelected((current) => (
      current.includes(memberId)
        ? current.filter((id) => id !== memberId)
        : [...current, memberId]
    ));
  };

  const allSelected = Boolean(
    availableVisible.length > 0
    && availableVisible.every((member) => selected.includes(member.member_id)),
  );

  const toggleAll = () => {
    if (allSelected) {
      setSelected((current) => current.filter(
        (id) => !availableVisible.some((member) => member.member_id === id),
      ));
    } else {
      setSelected((current) => Array.from(new Set([
        ...current,
        ...availableVisible.map((member) => member.member_id),
      ])));
    }
  };

  const selectedCountLabel = selected.length === 1
    ? t.scheduling.importSelectedCountOne
    : t.scheduling.importSelectedCount.replace(
      '{count}', String(selected.length),
    );
  const commitLabel = selected.length === 0
    ? t.scheduling.importCommitAction
    : selected.length === 1
      ? t.scheduling.importAddPersonAction
      : t.scheduling.importAddPeopleAction.replace(
        '{count}', String(selected.length),
      );

  const commit = () => {
    if (selected.length === 0) return;
    setCommitting(true);
    setError('');
    const effectiveTeam = fixedTeamId != null
      ? fixedTeamId
      : (teamId ? Number(teamId) : null);
    const functionsByMember: Record<string, number[]> = {};
    selected.forEach((memberId) => {
      const suggestion = candidateRows.find(
        (member) => member.member_id === memberId,
      );
      if (suggestion?.suggested_function != null) {
        functionsByMember[String(memberId)] = [suggestion.suggested_function];
      }
    });
    schedulingApi
      .commitImport(departmentId, {
        member_ids: selected,
        ...(Object.keys(functionsByMember).length > 0
          ? { functions_by_member: functionsByMember }
          : {}),
        ...(effectiveTeam != null ? { team: effectiveTeam } : {}),
      })
      .then((data) => {
        setResult(data);
        setSelected([]);
        onImported?.();
      })
      .catch((commitError) => {
        setError(toSchedulingApiError(commitError).detail);
      })
      .finally(() => setCommitting(false));
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t.scheduling.importTitle}
      size="lg"
      classNames={{ content: 'scheduling-surface' }}
      closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
    >
      <Stack gap="md">
        <Text size="sm" c="dimmed">
          {t.scheduling.importDescription}
        </Text>

        {loading ? (
          <Group gap="sm" role="status">
            <Loader size="sm" />
            <Text size="sm">{t.scheduling.loading}</Text>
          </Group>
        ) : null}

        {error ? (
          <Alert color="red" title={t.scheduling.importError}>
            {error}
          </Alert>
        ) : null}

        {preview ? (
          <>
            <Text size="sm" c="dimmed">
              {t.scheduling.importAvailableCount
                .replace(
                  '{count}',
                  String(Math.max(
                    preview.active_members - preview.already_linked, 0,
                  )),
                )
                .replace('{other}', String(preview.already_linked))}
            </Text>

            {fixedTeamId != null ? (
              <Text size="sm">
                {t.scheduling.importTeamLabel}:{' '}
                <Text span fw={600}>
                  {fixedTeam?.name ?? ''}
                </Text>
              </Text>
            ) : activeTeams.length > 0 ? (
              <Select
                label={t.scheduling.importTeamLabel}
                placeholder={t.scheduling.importTeamNone}
                data={activeTeams.map((team) => ({
                  value: String(team.id),
                  label: team.name,
                }))}
                value={teamId}
                onChange={setTeamId}
                clearable
                size="md"
                styles={{ input: { minHeight: 48 } }}
              />
            ) : null}

            {preview.suggested.length === 0 ? (
              <Text size="sm" c="dimmed">
                {t.scheduling.importNoResults}
              </Text>
            ) : (
              <>
                <LiveSearchField
                  label={t.scheduling.importSearchPlaceholder}
                  placeholder={t.scheduling.importSearchPlaceholder}
                  value={search}
                  onChange={setSearch}
                  resultCount={
                    search.trim() ? visibleRows.length : undefined
                  }
                  results={null}
                />

                <Checkbox
                  checked={allSelected}
                  indeterminate={
                    availableVisible.some((member) => (
                      selected.includes(member.member_id)
                    )) && !allSelected
                  }
                  onChange={toggleAll}
                  label={t.scheduling.importSelectAllAction}
                  size="md"
                />

                <Stack gap={6}>
                  {visibleRows.map((member) => (
                    <Checkbox
                      key={member.member_id}
                      checked={member.already_linked
                        ? false
                        : selected.includes(member.member_id)}
                      disabled={member.already_linked}
                      onChange={() => {
                        if (!member.already_linked) {
                          toggleMember(member.member_id);
                        }
                      }}
                      size="md"
                      label={
                        <Group gap={8} wrap="nowrap" align="center">
                          <Avatar
                            size={40}
                            radius="xl"
                            src={member.photo_url || undefined}
                            name={member.name}
                            alt=""
                            aria-hidden="true"
                          />
                          <Stack gap={0} style={{ minWidth: 0 }}>
                            <Text size="sm">{member.name}</Text>
                            {member.area ? (
                              <Text size="xs" c="dimmed">
                                {t.scheduling.personAreaPrefix.replace(
                                  '{area}', member.area,
                                )}
                              </Text>
                            ) : null}
                          </Stack>
                          {member.already_linked ? (
                            <Badge size="xs" variant="light" color="gray">
                              {t.scheduling.importAlreadyInGroup}
                            </Badge>
                          ) : member.suggested_function ? (
                            <Badge size="xs" variant="light" color="blue">
                              {t.scheduling.importSuggestedFunction.replace(
                                '{name}',
                                suggestionLabel(member.suggested_function)
                                  ?? t.scheduling.noFunctionSelected,
                              )}
                            </Badge>
                          ) : null}
                        </Group>
                      }
                    />
                  ))}
                  {visibleRows.length === 0 ? (
                    <Text size="sm" c="dimmed">
                      {t.scheduling.addFromDirectoryEmpty}
                    </Text>
                  ) : null}
                </Stack>
              </>
            )}

            {result ? (
              <Alert color="teal" title={t.scheduling.importResult}>
                {t.scheduling.importResultDetail
                  .replace('{created}', String(result.created))
                  .replace('{skipped}', String(result.skipped))}
              </Alert>
            ) : null}

            <Group justify="space-between" gap="sm" wrap="wrap">
              <Text size="xs" c="dimmed">
                {selectedCountLabel}
              </Text>
              <Group gap="sm">
                <Button
                  variant="default"
                  onClick={onClose}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.cancelAction}
                </Button>
                <Button
                  leftSection={<IconDownload size={18} aria-hidden="true" />}
                  onClick={commit}
                  loading={committing}
                  disabled={selected.length === 0}
                  style={{ minHeight: 48 }}
                >
                  {commitLabel}
                </Button>
              </Group>
            </Group>
          </>
        ) : null}
      </Stack>
    </Modal>
  );
}
