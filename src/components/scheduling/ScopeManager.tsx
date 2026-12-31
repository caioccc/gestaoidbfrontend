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
} from '../../types/scheduling';
import LiveSearchField from './LiveSearchField';

interface RemoveTarget {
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
 * Concede e remove escopos de departamento para pessoas cadastradas da igreja.
 * Todos os campos são pesquisáveis ao digitar: o departamento, a pessoa (busca
 * no cadastro, com foto, sem nome manual) e o papel. A gestão e a autorização
 * são do backend; a tela impede alterar o próprio escopo e nunca exibe dados
 * de outra igreja.
 */
export default function ScopeManager() {
  const { t } = useLanguage();
  const { user } = useAuth() as { user?: { id?: number } | null };
  const currentUserId = user?.id ?? null;

  const [departments, setDepartments] = useState<SchedulingDepartment[]>([]);
  const [departmentRoles, setDepartmentRoles] = useState<
    SchedulingDepartmentRoleEntry[]
  >([]);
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

  const [addOpen, setAddOpen] = useState(false);
  const [granting, setGranting] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [formFeedback, setFormFeedback] = useState<Feedback | null>(null);
  const [removeTarget, setRemoveTarget] = useState<RemoveTarget | null>(null);
  const [removing, setRemoving] = useState(false);

  const resetForm = useCallback(() => {
    setTargetValue(null);
    setRole('LEADER');
    setSelectedUser(null);
    setPersonQuery('');
    setPersonResults([]);
    setPersonSearched(false);
    setPersonLoading(false);
    setFormFeedback(null);
  }, []);

  const openAddModal = () => {
    resetForm();
    setFeedback(null);
    setAddOpen(true);
  };

  const closeAddModal = () => {
    if (granting) return;
    setAddOpen(false);
    resetForm();
  };

  const loadRoles = useCallback(async () => {
    const deptRoles = await schedulingApi.listDepartmentRoles();
    setDepartmentRoles(schedulingListItems(deptRoles) ?? []);
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    Promise.all([
      schedulingApi.listDepartments({ scope: 'church' }),
      schedulingApi.listDepartmentRoles(),
    ])
      .then(async ([deptList, deptRoles]) => {
        if (!active) return;
        const summaryDepartments = schedulingListItems(deptList) ?? [];
        setDepartmentRoles(schedulingListItems(deptRoles) ?? []);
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
    if (!addOpen || selectedUser) return undefined;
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
  }, [addOpen, debouncedQuery, selectedUser]);

  const roleLabels: Record<SchedulingScopeRole, string> = useMemo(() => ({
    LEADER: t.scheduling.scopesRoleLeader,
    COORDINATOR: t.scheduling.scopesRoleCoordinator,
    SECRETARIAT: t.scheduling.scopesRoleSecretariat,
  }), [t]);

  const targetData = useMemo(
    () => departments.map((department) => ({
      value: `department:${department.id}`,
      label: department.name,
    })),
    [departments],
  );

  const roleData = useMemo(
    () => ROLE_OPTIONS.map((option) => ({
      value: option,
      label: roleLabels[option],
    })),
    [roleLabels],
  );

  const parsedTarget = useMemo(() => {
    if (!targetValue || !targetValue.startsWith('department:')) return null;
    const id = Number(targetValue.slice('department:'.length));
    return Number.isFinite(id) ? { id } : null;
  }, [targetValue]);

  const isSelf = Boolean(
    selectedUser !== null
    && currentUserId !== null
    && selectedUser.id === currentUserId,
  );

  const duplicateRole = useMemo(() => {
    if (!selectedUser || !parsedTarget) return false;
    return departmentRoles.some((entry) => (
      entry.department === parsedTarget.id
      && entry.user === selectedUser.id
      && entry.role === role
    ));
  }, [departmentRoles, parsedTarget, role, selectedUser]);

  const duplicateMessage = duplicateRole
    ? t.scheduling.scopesDuplicateDepartment
    : '';

  const pickPerson = (person: SchedulingScopeUser) => {
    setSelectedUser(person);
    setPersonQuery('');
    setPersonResults([]);
    setPersonSearched(false);
    setPersonLoading(false);
    setFormFeedback(null);
  };

  const handleGrant = async () => {
    if (granting) return;
    setFormFeedback(null);
    if (!parsedTarget || !selectedUser) {
      setFormFeedback({
        tone: 'error',
        message: t.scheduling.scopesValidationError,
      });
      return;
    }
    if (isSelf) {
      setFormFeedback({
        tone: 'error',
        message: t.scheduling.scopesSelfError,
      });
      return;
    }
    if (duplicateRole) {
      setFormFeedback({ tone: 'error', message: duplicateMessage });
      return;
    }
    setGranting(true);
    try {
      await schedulingApi.createDepartmentRole({
        department: parsedTarget.id,
        user: selectedUser.id,
        role,
      });
      await loadRoles();
      setFeedback({ tone: 'success', message: t.scheduling.scopesGranted });
      setAddOpen(false);
      resetForm();
    } catch (error) {
      const detail = toSchedulingApiError(error).detail;
      setFormFeedback({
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
      await schedulingApi.deleteDepartmentRole(removeTarget.id);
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

  const renderRoleList = (entries: SchedulingDepartmentRoleEntry[]) => {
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
          const targetName = entry.department_name;
          return (
            <li key={entry.id} className="sched-scope-role-row">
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
    if (activeDepartments.length === 0) {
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
                  {renderRoleList(entries)}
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
                            {team.name}
                          </span>
                          <span className="sched-org-team-leaders">
                            {(team.leaders ?? []).map((leader) => (
                              <span
                                key={leader.id}
                                className="sched-org-leader"
                              >
                                <Avatar
                                  size={24}
                                  radius="xl"
                                  name={leader.name}
                                  alt=""
                                  aria-hidden="true"
                                />
                                <span className="sched-org-leader-name">
                                  {leader.name}
                                </span>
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
          <div className="sched-scope-head">
            <div>
              <h2 className="sched-card-title">{t.scheduling.scopesSection}</h2>
              <p className="sched-meta">{t.scheduling.scopesHint}</p>
            </div>
            {!loading && !loadError ? (
              <Button
                className="sched-scope-add"
                leftSection={<IconUserPlus size={16} aria-hidden="true" />}
                onClick={openAddModal}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.scopesGrantAction}
              </Button>
            ) : null}
          </div>

          {feedback ? (
            <Alert
              color={feedback.tone === 'success' ? 'teal' : 'red'}
              role={feedback.tone === 'success' ? 'status' : 'alert'}
            >
              {feedback.message}
            </Alert>
          ) : null}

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

          {!loading && !loadError ? renderLeadershipMap() : null}
        </Stack>
      </div>

      <Modal
        opened={addOpen}
        onClose={closeAddModal}
        title={(
          <span className="sched-modal-title-text">
            {t.scheduling.scopesGrantAction}
          </span>
        )}
        size="lg"
        centered
        closeOnClickOutside={!granting}
        closeOnEscape={!granting}
        classNames={{
          content: 'scheduling-surface sched-modal-content',
          header: 'sched-modal-header',
          title: 'sched-modal-title',
          body: 'sched-modal-body',
          close: 'sched-modal-close',
        }}
        closeButtonProps={{ 'aria-label': t.scheduling.scopesRemoveCancel }}
      >
        <div className="sched-modal-stack">
          <div className="sched-field-row">
            <Select
              label={t.scheduling.scopesTargetLabel}
              data={targetData}
              value={targetValue}
              onChange={(value) => {
                setTargetValue(value);
                setFormFeedback(null);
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
                  setFormFeedback(null);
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
                    setFormFeedback(null);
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
                  setFormFeedback(null);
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

          {formFeedback ? (
            <Alert color="red" role="alert">
              {formFeedback.message}
            </Alert>
          ) : null}

          <div className="sched-modal-foot">
            <button
              type="button"
              className="sched-btn sched-btn--secondary"
              onClick={closeAddModal}
              disabled={granting}
              style={{ minHeight: 48 }}
            >
              {t.scheduling.scopesRemoveCancel}
            </button>
            <button
              type="button"
              className="sched-btn sched-btn--primary"
              onClick={handleGrant}
              disabled={isSelf || duplicateRole || granting}
              style={{
                minHeight: 48,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
              }}
            >
              <IconUserPlus size={16} aria-hidden="true" />
              {granting
                ? t.scheduling.scopesGranting
                : t.scheduling.scopesGrantAction}
            </button>
          </div>
        </div>
      </Modal>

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
