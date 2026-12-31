import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Avatar,
  Badge,
  Button,
  Loader,
  Modal,
  Select,
  Stack,
  Text,
} from '@mantine/core';
import {
  IconArrowRight,
  IconHeartHandshake,
  IconRefresh,
  IconTrash,
  IconUserPlus,
  IconUsers,
} from '@tabler/icons-react';
import {
  schedulingApi,
  schedulingListItems,
  toSchedulingApiError,
} from '../../api/scheduling';
import { useAuth } from '../../contexts/AuthContext';
import { useDebouncedValue } from '../../hooks/useDebouncedValue';
import { useLanguage } from '../../i18n';
import type {
  SchedulingDepartment,
  SchedulingDepartmentRoleEntry,
  SchedulingScopeRole,
  SchedulingScopeUser,
  SchedulingSector,
  SchedulingSectorRoleEntry,
} from '../../types/scheduling';
import LiveSearchField from './LiveSearchField';

type ScopeType = 'department' | 'sector';

interface RemoveTarget {
  type: ScopeType;
  id: number;
  userName: string;
  targetName: string;
  roleLabel: string;
}

interface Feedback {
  tone: 'success' | 'error';
  message: string;
}

const ROLE_OPTIONS: SchedulingScopeRole[] = [
  'LEADER',
  'COORDINATOR',
  'SECRETARIAT',
];

/**
 * Concede e remove escopos de departamento/setor para pessoas cadastradas
 * da igreja. Todos os campos são pesquisáveis ao digitar: o alvo
 * (departamento ou setor), a pessoa (busca no cadastro, com foto, sem nome
 * manual) e o papel. A gestão e a autorização são do backend; a tela impede
 * alterar o próprio escopo e nunca exibe dados de outra igreja.
 */
export default function ScopeManager() {
  const { t } = useLanguage();
  const { user } = useAuth() as { user?: { id?: number } | null };
  const currentUserId = user?.id ?? null;

  const [departments, setDepartments] = useState<SchedulingDepartment[]>([]);
  const [sectors, setSectors] = useState<SchedulingSector[]>([]);
  const [departmentRoles, setDepartmentRoles] = useState<
    SchedulingDepartmentRoleEntry[]
  >([]);
  const [sectorRoles, setSectorRoles] = useState<SchedulingSectorRoleEntry[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [targetValue, setTargetValue] = useState<string | null>(null);
  const [role, setRole] = useState<SchedulingScopeRole>('LEADER');
  const [selectedUser, setSelectedUser] = useState<SchedulingScopeUser | null>(
    null,
  );
  const [personQuery, setPersonQuery] = useState('');
  const [personResults, setPersonResults] = useState<SchedulingScopeUser[]>([]);
  const [personSearched, setPersonSearched] = useState(false);
  const [personLoading, setPersonLoading] = useState(false);
  const personQueryRef = useRef(personQuery);
  personQueryRef.current = personQuery;
  const debouncedQuery = useDebouncedValue(personQuery);

  const [granting, setGranting] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [removeTarget, setRemoveTarget] = useState<RemoveTarget | null>(null);
  const [removing, setRemoving] = useState(false);

  const loadRoles = useCallback(async () => {
    const [deptRoles, sectorRolesResult] = await Promise.all([
      schedulingApi.listDepartmentRoles(),
      schedulingApi.listSectorRoles(),
    ]);
    setDepartmentRoles(schedulingListItems(deptRoles) ?? []);
    setSectorRoles(schedulingListItems(sectorRolesResult) ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    Promise.all([
      schedulingApi.listDepartments({ scope: 'church' }),
      schedulingApi.listSectors(),
      schedulingApi.listDepartmentRoles(),
      schedulingApi.listSectorRoles(),
    ])
      .then(async ([deptList, sectorList, deptRoles, sectorRolesData]) => {
        if (!active) return;
        const summaryDepartments = schedulingListItems(deptList) ?? [];
        setSectors(schedulingListItems(sectorList) ?? []);
        setDepartmentRoles(schedulingListItems(deptRoles) ?? []);
        setSectorRoles(schedulingListItems(sectorRolesData) ?? []);
        const details = await Promise.all(
          summaryDepartments.map(async (department) => {
            try {
              return await schedulingApi.getDepartment(department.id);
            } catch {
              return department;
            }
          }),
        );
        if (!active) return;
        setDepartments(details);
      })
      .catch(() => {
        if (active) setLoadError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!personQuery.trim()) {
      setPersonResults([]);
      setPersonSearched(false);
      setPersonLoading(false);
    }
  }, [personQuery]);

  useEffect(() => {
    if (selectedUser) return undefined;
    const term = debouncedQuery.trim();
    if (!term) return undefined;
    // Descarta o termo intermediário se a pessoa continuou digitando.
    if (personQueryRef.current.trim() !== term) return undefined;
    let active = true;
    setPersonLoading(true);
    schedulingApi
      .searchScopeUsers(term)
      .then((data) => {
        if (!active || personQueryRef.current.trim() !== term) return;
        setPersonResults(Array.isArray(data) ? data : []);
        setPersonSearched(true);
      })
      .catch(() => {
        if (!active || personQueryRef.current.trim() !== term) return;
        setPersonResults([]);
        setPersonSearched(true);
      })
      .finally(() => {
        if (active) setPersonLoading(false);
      });
    return () => {
      active = false;
    };
  }, [debouncedQuery, selectedUser]);

  const roleLabels: Record<SchedulingScopeRole, string> = useMemo(() => ({
    LEADER: t.scheduling.scopesRoleLeader,
    COORDINATOR: t.scheduling.scopesRoleCoordinator,
    SECRETARIAT: t.scheduling.scopesRoleSecretariat,
  }), [t]);

  const targetData = useMemo(() => {
    const groups: Array<{
      group: string;
      items: Array<{ value: string; label: string }>;
    }> = [];
    if (departments.length > 0) {
      groups.push({
        group: t.scheduling.scopesTargetGroupDepartments,
        items: departments.map((department) => ({
          value: `department:${department.id}`,
          label: department.name,
        })),
      });
    }
    if (sectors.length > 0) {
      groups.push({
        group: t.scheduling.scopesTargetGroupSectors,
        items: sectors.map((sector) => ({
          value: `sector:${sector.id}`,
          label: sector.name,
        })),
      });
    }
    return groups;
  }, [departments, sectors, t]);

  const roleData = useMemo(
    () => ROLE_OPTIONS.map((option) => ({
      value: option,
      label: roleLabels[option],
    })),
    [roleLabels],
  );

  const parsedTarget = useMemo(() => {
    if (!targetValue || !targetValue.includes(':')) return null;
    const [kind, rawId] = targetValue.split(':');
    const id = Number(rawId);
    if ((kind !== 'department' && kind !== 'sector') || !Number.isFinite(id)) {
      return null;
    }
    return { type: kind as ScopeType, id };
  }, [targetValue]);

  const isSelf = Boolean(
    selectedUser !== null
    && currentUserId !== null
    && selectedUser.id === currentUserId,
  );

  const duplicateRole = useMemo(() => {
    if (!selectedUser || !parsedTarget) return false;
    if (parsedTarget.type === 'department') {
      return departmentRoles.some((entry) => (
        entry.department === parsedTarget.id
        && entry.user === selectedUser.id
        && entry.role === role
      ));
    }
    return sectorRoles.some((entry) => (
      entry.sector === parsedTarget.id
      && entry.user === selectedUser.id
      && entry.role === role
    ));
  }, [departmentRoles, parsedTarget, role, sectorRoles, selectedUser]);

  const duplicateMessage = duplicateRole && parsedTarget
    ? (parsedTarget.type === 'department'
      ? t.scheduling.scopesDuplicateDepartment
      : t.scheduling.scopesDuplicateSector)
    : '';

  const pickPerson = (person: SchedulingScopeUser) => {
    setSelectedUser(person);
    setPersonQuery('');
    setPersonResults([]);
    setPersonSearched(false);
    setPersonLoading(false);
    setFeedback(null);
  };

  const handleGrant = async () => {
    if (granting) return;
    setFeedback(null);
    if (!parsedTarget || !selectedUser) {
      setFeedback({
        tone: 'error',
        message: t.scheduling.scopesValidationError,
      });
      return;
    }
    if (isSelf) {
      setFeedback({ tone: 'error', message: t.scheduling.scopesSelfError });
      return;
    }
    if (duplicateRole) {
      setFeedback({ tone: 'error', message: duplicateMessage });
      return;
    }
    setGranting(true);
    try {
      if (parsedTarget.type === 'department') {
        await schedulingApi.createDepartmentRole({
          department: parsedTarget.id,
          user: selectedUser.id,
          role,
        });
      } else {
        await schedulingApi.createSectorRole({
          sector: parsedTarget.id,
          user: selectedUser.id,
          role,
        });
      }
      await loadRoles();
      setFeedback({ tone: 'success', message: t.scheduling.scopesGranted });
      setTargetValue(null);
      setSelectedUser(null);
    } catch (error) {
      const detail = toSchedulingApiError(error).detail;
      setFeedback({
        tone: 'error',
        message: detail || t.scheduling.errorGeneric,
      });
    } finally {
      setGranting(false);
    }
  };

  const handleRemove = async () => {
    if (!removeTarget || removing) return;
    setRemoving(true);
    try {
      if (removeTarget.type === 'department') {
        await schedulingApi.deleteDepartmentRole(removeTarget.id);
      } else {
        await schedulingApi.deleteSectorRole(removeTarget.id);
      }
      await loadRoles();
      setFeedback({ tone: 'success', message: t.scheduling.scopesRemoved });
      setRemoveTarget(null);
    } catch (error) {
      const detail = toSchedulingApiError(error).detail;
      setFeedback({
        tone: 'error',
        message: detail || t.scheduling.scopesRemoveError,
      });
      setRemoveTarget(null);
    } finally {
      setRemoving(false);
    }
  };

  const renderRoleList = (
    type: ScopeType,
    entries: Array<SchedulingDepartmentRoleEntry | SchedulingSectorRoleEntry>,
  ) => {
    if (entries.length === 0) {
      return (
        <Text size="xs" c="dimmed">
          {t.scheduling.groupLeadershipNone}
        </Text>
      );
    }
    const sorted = [...entries].sort((first, second) => (
      first.user_name.localeCompare(second.user_name)
      || first.role.localeCompare(second.role)
    ));
    return (
      <ul className="sched-scope-role-list">
        {sorted.map((entry) => {
          const roleLabel = entry.role_label || roleLabels[entry.role];
          const targetName = type === 'department'
            ? (entry as SchedulingDepartmentRoleEntry).department_name
            : (entry as SchedulingSectorRoleEntry).sector_name;
          return (
            <li key={`${type}-${entry.id}`} className="sched-scope-role-row">
              <Avatar
                size={28}
                radius="xl"
                src={entry.user_photo_url || undefined}
                name={entry.user_name}
                alt=""
                aria-hidden="true"
              />
              <div className="sched-scope-role-main">
                <span className="sched-scope-role-name">{entry.user_name}</span>
                <span className="sched-scope-role-tag">{roleLabel}</span>
                {!entry.is_active ? (
                  <Badge size="xs" color="gray" variant="light">
                    {t.scheduling.scopesInactive}
                  </Badge>
                ) : null}
              </div>
              <button
                type="button"
                className="sched-btn sched-btn--danger-ghost sched-btn--sm sched-scope-remove"
                title={t.scheduling.scopesRemoveAction}
                aria-label={t.scheduling.scopesRemoveRoleAria
                  .replace('{role}', roleLabel)
                  .replace('{user}', entry.user_name)
                  .replace('{target}', targetName)}
                onClick={() => setRemoveTarget({
                  type,
                  id: entry.id,
                  userName: entry.user_name,
                  targetName,
                  roleLabel,
                })}
                style={{
                  minHeight: 48,
                  minWidth: 48,
                  padding: 0,
                  justifyContent: 'center',
                }}
              >
                <IconTrash size={16} aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>
    );
  };

  const activeDepartments = useMemo(
    () => departments.filter((department) => department.active !== false),
    [departments],
  );

  const renderLeadershipMap = () => {
    if (activeDepartments.length === 0 && sectors.length === 0) {
      return (
        <Text size="sm" c="dimmed">{t.scheduling.scopesEmpty}</Text>
      );
    }
    return (
      <div className="sched-org-dept-grid">
        {activeDepartments.map((department) => {
          const entries = departmentRoles.filter(
            (entry) => entry.department === department.id,
          );
          const teamsWithLeaders = (department.teams ?? [])
            .filter((team) => team.is_active !== false)
            .filter((team) => (team.leaders ?? []).length > 0);
          return (
            <article
              key={`department-${department.id}`}
              className="sched-org-dept-card"
              aria-label={department.name}
              style={{
                borderTopColor: department.color || 'var(--line)',
              }}
            >
              <Link
                href={`/escalas/departamento/${department.id}?tab=structure`}
                className="sched-org-dept-link"
                aria-label={
                  `${t.scheduling.departmentOpenAction}: ${department.name}`
                }
              >
                <span
                  className="sched-org-dot"
                  style={{
                    backgroundColor: department.color || 'var(--primary)',
                  }}
                  aria-hidden="true"
                />
                <span className="sched-org-dept-title">
                  {department.name}
                </span>
                <IconArrowRight size={15} aria-hidden="true" />
              </Link>

              <div className="sched-org-dept-body">
                <div className="sched-org-col">
                  <span className="sched-org-section-label">
                    <IconHeartHandshake size={15} aria-hidden="true" />
                    {t.scheduling.departmentLeadershipLabel}
                  </span>
                  {renderRoleList('department', entries)}
                </div>
                {teamsWithLeaders.length > 0 ? (
                  <div className="sched-org-col">
                    <span className="sched-org-section-label">
                      <IconUsers size={15} aria-hidden="true" />
                      {t.scheduling.orgChartGroupsLabel}
                    </span>
                    <ul className="sched-org-teams">
                      {teamsWithLeaders.map((team) => (
                        <li key={team.id} className="sched-org-team">
                          <span className="sched-org-team-name">
                            <IconUsers size={14} aria-hidden="true" />
                            {team.name}
                          </span>
                          <span className="sched-org-leaders">
                            {(team.leaders ?? []).map((leader) => (
                              <span
                                key={leader.id}
                                className="sched-org-leader"
                              >
                                <Avatar
                                  size={22}
                                  radius="xl"
                                  name={leader.name}
                                  alt=""
                                  aria-hidden="true"
                                />
                                {leader.name}
                              </span>
                            ))}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </article>
          );
        })}
        {sectors.map((sector) => (
          <article
            key={`sector-${sector.id}`}
            className="sched-org-dept-card"
            aria-label={`${t.scheduling.scopesTypeSector}: ${sector.name}`}
            style={{ borderTopColor: 'var(--primary)' }}
          >
            <div className="sched-org-sector-head">
              <span className="sched-org-dept-title">
                <Badge size="xs" variant="light" color="indigo">
                  {t.scheduling.scopesTypeSector}
                </Badge>
                {sector.name}
              </span>
            </div>
            <div className="sched-org-dept-body">
              <div className="sched-org-col">
                <span className="sched-org-section-label">
                  <IconHeartHandshake size={15} aria-hidden="true" />
                  {t.scheduling.departmentLeadershipLabel}
                </span>
                {renderRoleList(
                  'sector',
                  sectorRoles.filter((entry) => entry.sector === sector.id),
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
    );
  };

  return (
    <section
      className="sched-card sched-settings-card"
      aria-label={t.scheduling.scopesSection}
    >
      <div className="sched-card-body">
        <Stack gap="sm">
          <div>
            <h2 className="sched-card-title">{t.scheduling.scopesSection}</h2>
            <p className="sched-meta">{t.scheduling.scopesHint}</p>
          </div>

          {loading ? (
            <Stack align="center" py="md" gap="sm" role="status">
              <Loader size="md" aria-hidden="true" />
              <Text size="sm" c="dimmed">
                {t.scheduling.scopesLoading}
              </Text>
            </Stack>
          ) : null}

          {!loading && loadError ? (
            <Alert color="red" role="alert">
              {t.scheduling.scopesLoadError}
              <div style={{ marginTop: 8 }}>
                <Button
                  variant="light"
                  leftSection={<IconRefresh size={16} aria-hidden="true" />}
                  onClick={() => setReloadKey((value) => value + 1)}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.retry}
                </Button>
              </div>
            </Alert>
          ) : null}

          {!loading && !loadError ? (
            <>
              <div className="sched-field-row">
                <Select
                  label={t.scheduling.scopesTargetLabel}
                  data={targetData}
                  value={targetValue}
                  onChange={(value) => {
                    setTargetValue(value);
                    setFeedback(null);
                  }}
                  placeholder={t.scheduling.scopesTargetPlaceholder}
                  searchable
                  clearable
                  nothingFoundMessage={t.scheduling.searchNoResults}
                  size="md"
                  classNames={{
                    label: 'sched-field-label',
                    input: 'sched-input',
                  }}
                  comboboxProps={{ withinPortal: true }}
                />
                <Select
                  label={t.scheduling.scopesRoleLabel}
                  data={roleData}
                  value={role}
                  onChange={(value) => {
                    if (value) {
                      setRole(value as SchedulingScopeRole);
                      setFeedback(null);
                    }
                  }}
                  searchable
                  allowDeselect={false}
                  nothingFoundMessage={t.scheduling.searchNoResults}
                  size="md"
                  classNames={{
                    label: 'sched-field-label',
                    input: 'sched-input',
                  }}
                  comboboxProps={{ withinPortal: true }}
                />
              </div>

              {selectedUser ? (
                <div className="sched-scope-person">
                  <span className="sched-field-label">
                    {t.scheduling.scopesUserLabel}
                  </span>
                  <div className="sched-person-selected">
                    <Avatar
                      size={40}
                      radius="xl"
                      src={selectedUser.photo_url || undefined}
                      name={selectedUser.name}
                      alt=""
                      aria-hidden="true"
                    />
                    <span>{selectedUser.name}</span>
                    <button
                      type="button"
                      className="sched-picker-link"
                      onClick={() => {
                        setSelectedUser(null);
                        setFeedback(null);
                      }}
                      style={{ minHeight: 48 }}
                    >
                      {t.scheduling.scopesChangePersonAction}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="sched-scope-person">
                  <LiveSearchField
                    label={t.scheduling.scopesUserLabel}
                    value={personQuery}
                    onChange={(value) => {
                      setPersonQuery(value);
                      setFeedback(null);
                    }}
                    placeholder={t.scheduling.searchDirectoryPlaceholder}
                    resultCount={personSearched
                      ? personResults.length
                      : undefined}
                    emptyText={t.scheduling.searchNoResults}
                    busy={personLoading}
                    results={personResults.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        className="sched-pick-chip sched-scope-pick"
                        onClick={() => pickPerson(person)}
                        style={{ minHeight: 48 }}
                      >
                        <Avatar
                          size={40}
                          radius="xl"
                          src={person.photo_url || undefined}
                          name={person.name}
                          alt=""
                          aria-hidden="true"
                        />
                        <span>{person.name}</span>
                      </button>
                    ))}
                  />
                  <p className="sched-meta" style={{ margin: 0 }}>
                    {t.scheduling.scopesUserHint}
                  </p>
                </div>
              )}

              {isSelf ? (
                <Alert color="yellow" role="alert">
                  {t.scheduling.scopesSelfError}
                </Alert>
              ) : null}
              {!isSelf && duplicateRole ? (
                <Alert color="yellow" role="alert">
                  {duplicateMessage}
                </Alert>
              ) : null}

              {feedback ? (
                <Alert
                  color={feedback.tone === 'success' ? 'teal' : 'red'}
                  role={feedback.tone === 'success' ? 'status' : 'alert'}
                >
                  {feedback.message}
                </Alert>
              ) : null}

              <div>
                <Button
                  leftSection={<IconUserPlus size={16} aria-hidden="true" />}
                  loading={granting}
                  disabled={isSelf || duplicateRole}
                  onClick={handleGrant}
                  style={{ minHeight: 48 }}
                >
                  {granting
                    ? t.scheduling.scopesGranting
                    : t.scheduling.scopesGrantAction}
                </Button>
              </div>

              {renderLeadershipMap()}
            </>
          ) : null}
        </Stack>
      </div>

      <Modal
        opened={removeTarget !== null}
        onClose={() => setRemoveTarget(null)}
        title={(
          <span className="sched-modal-title-text">
            {removeTarget
              ? t.scheduling.scopesRemoveTitleNamed.replace(
                '{user}', removeTarget.userName,
              )
              : t.scheduling.scopesRemoveTitle}
          </span>
        )}
        size="md"
        centered
        classNames={{
          content: 'scheduling-surface sched-modal-content',
          header: 'sched-modal-header',
          title: 'sched-modal-title',
          body: 'sched-modal-body',
          close: 'sched-modal-close',
        }}
        closeButtonProps={{ 'aria-label': t.scheduling.scopesRemoveCancel }}
      >
        {removeTarget ? (
          <div className="sched-modal-stack">
            <p className="sched-modal-text">
              {t.scheduling.scopesRemoveDescription
                .replace('{role}', removeTarget.roleLabel)
                .replace('{target}', removeTarget.targetName)}
            </p>
            <div className="sched-modal-foot">
              <button
                type="button"
                className="sched-btn sched-btn--secondary"
                onClick={() => setRemoveTarget(null)}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.scopesRemoveCancel}
              </button>
              <button
                type="button"
                className="sched-btn sched-btn--danger"
                onClick={handleRemove}
                disabled={removing}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.scopesRemoveConfirm}
              </button>
            </div>
          </div>
        ) : null}
      </Modal>
    </section>
  );
}
