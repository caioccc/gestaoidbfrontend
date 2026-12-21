import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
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
import { IconDownload, IconSearch } from '@tabler/icons-react';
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

  const normalizedSearch = search.trim().toLowerCase();
  const visibleSuggested = (preview?.suggested ?? []).filter((member) => (
    !normalizedSearch || member.name.toLowerCase().includes(normalizedSearch)
  ));

  const toggleMember = (memberId: number) => {
    setSelected((current) => (
      current.includes(memberId)
        ? current.filter((id) => id !== memberId)
        : [...current, memberId]
    ));
  };

  const allSelected = Boolean(
    visibleSuggested.length > 0
    && visibleSuggested.every((member) => selected.includes(member.member_id)),
  );

  const toggleAll = () => {
    if (allSelected) {
      setSelected((current) => current.filter(
        (id) => !visibleSuggested.some((member) => member.member_id === id),
      ));
    } else {
      setSelected((current) => Array.from(new Set([
        ...current,
        ...visibleSuggested.map((member) => member.member_id),
      ])));
    }
  };

  const commit = () => {
    if (selected.length === 0) return;
    setCommitting(true);
    setError('');
    const effectiveTeam = fixedTeamId != null
      ? fixedTeamId
      : (teamId ? Number(teamId) : null);
    const functionsByMember: Record<string, number[]> = {};
    selected.forEach((memberId) => {
      const suggestion = preview?.suggested.find(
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
              {t.scheduling.importSummary
                .replace('{active}', String(preview.active_members))
                .replace('{linked}', String(preview.already_linked))}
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
                <TextInput
                  leftSection={<IconSearch size={16} aria-hidden="true" />}
                  placeholder={t.scheduling.importSearchPlaceholder}
                  aria-label={t.scheduling.importSearchPlaceholder}
                  value={search}
                  onChange={(event) => setSearch(event.currentTarget.value)}
                  size="md"
                  styles={{ input: { minHeight: 48 } }}
                />

                <Checkbox
                  checked={allSelected}
                  indeterminate={
                    visibleSuggested.some((member) => (
                      selected.includes(member.member_id)
                    )) && !allSelected
                  }
                  onChange={toggleAll}
                  label={t.scheduling.importSelectAll}
                  size="md"
                />

                <Stack gap={6}>
                  {visibleSuggested.map((member) => (
                    <Checkbox
                      key={member.member_id}
                      checked={selected.includes(member.member_id)}
                      onChange={() => toggleMember(member.member_id)}
                      size="md"
                      label={
                        <Group gap={6} wrap="wrap" align="center">
                          <Text size="sm">{member.name}</Text>
                          {member.suggested_function ? (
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
                  {visibleSuggested.length === 0 ? (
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
                {t.scheduling.importSelectedCount.replace(
                  '{count}', String(selected.length),
                )}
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
                  {t.scheduling.importCommitAction}
                </Button>
              </Group>
            </Group>
          </>
        ) : null}
      </Stack>
    </Modal>
  );
}
