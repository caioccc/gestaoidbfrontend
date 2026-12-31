import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, Badge, Button, Loader, Modal, Stack, Text } from '@mantine/core';
import { IconRefresh, IconTrash, IconUserPlus } from '@tabler/icons-react';
import {
  schedulingApi,
  schedulingListItems,
  toSchedulingApiError,
} from '../../api/scheduling';
import { useAuth } from '../../contexts/AuthContext';
import { useLanguage } from '../../i18n';
import type {
  SchedulingDepartment,
  SchedulingDepartmentRoleEntry,
  SchedulingScopeRole,
  SchedulingScopeUser,
  SchedulingSector,
  SchedulingSectorRoleEntry,
} from '../../types/scheduling';

type ScopeType = 'department' | 'sector';

interface RemoveTarget {
  type: ScopeType;
  id: number;
  userName: string;
  targetName: string;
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
 * Concede e remove escopos de departamento/setor para pessoas da igreja.
 * A autorização é do backend; a tela impede alterar o próprio escopo e
 * nunca exibe dados de outra igreja (as listas vêm do escopo ativo).
 */
export default function ScopeManager() {
  const { t } = useLanguage();
  const { user } = useAuth() as { user?: { id?: number } | null };
  const currentUserId = user?.id ?? null;

  const [departments, setDepartments] = useState<SchedulingDepartment[]>([]);
  const [sectors, setSectors] = useState<SchedulingSector[]>([]);
  const [users, setUsers] = useState<SchedulingScopeUser[]>([]);
  const [departmentRoles, setDepartmentRoles] = useState<
    SchedulingDepartmentRoleEntry[]
  >([]);
  const [sectorRoles, setSectorRoles] = useState<SchedulingSectorRoleEntry[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [scopeType, setScopeType] = useState<ScopeType>('department');
  const [targetId, setTargetId] = useState('');
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState<SchedulingScopeRole>('LEADER');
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
      schedulingApi.listScopeUsers(),
    ])
      .then(([deptList, sectorList, deptRoles, sectorRolesData, userList]) => {
        if (!active) return;
        setDepartments(schedulingListItems(deptList) ?? []);
        setSectors(schedulingListItems(sectorList) ?? []);
        setDepartmentRoles(schedulingListItems(deptRoles) ?? []);
        setSectorRoles(schedulingListItems(sectorRolesData) ?? []);
        setUsers(userList ?? []);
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

  const roleLabels: Record<SchedulingScopeRole, string> = useMemo(() => ({
    LEADER: t.scheduling.scopesRoleLeader,
    COORDINATOR: t.scheduling.scopesRoleCoordinator,
    SECRETARIAT: t.scheduling.scopesRoleSecretariat,
  }), [t]);

  const isSelf = Boolean(
    currentUserId !== null && userId !== ''
    && Number(userId) === currentUserId,
  );

  const handleGrant = async () => {
    if (granting) return;
    setFeedback(null);
    if (!targetId || !userId) {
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
    setGranting(true);
    try {
      if (scopeType === 'department') {
        await schedulingApi.createDepartmentRole({
          department: Number(targetId),
          user: Number(userId),
          role,
        });
      } else {
        await schedulingApi.createSectorRole({
          sector: Number(targetId),
          user: Number(userId),
          role,
        });
      }
      await loadRoles();
      setFeedback({ tone: 'success', message: t.scheduling.scopesGranted });
      setTargetId('');
      setUserId('');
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

  const targetLabel = scopeType === 'department'
    ? t.scheduling.scopesDepartmentLabel
    : t.scheduling.scopesSectorLabel;
  const targetOptions = scopeType === 'department' ? departments : sectors;

  const renderRoles = () => {
    const rows = [
      ...departmentRoles.map((entry) => ({
        key: `department-${entry.id}`,
        type: 'department' as const,
        id: entry.id,
        targetName: entry.department_name,
        userName: entry.user_name,
        roleLabel: entry.role_label || roleLabels[entry.role],
        isActive: entry.is_active,
      })),
      ...sectorRoles.map((entry) => ({
        key: `sector-${entry.id}`,
        type: 'sector' as const,
        id: entry.id,
        targetName: entry.sector_name,
        userName: entry.user_name,
        roleLabel: entry.role_label || roleLabels[entry.role],
        isActive: entry.is_active,
      })),
    ];
    if (rows.length === 0) {
      return (
        <Text size="sm" c="dimmed">{t.scheduling.scopesEmpty}</Text>
      );
    }
    return (
      <ul className="sched-notices-list" style={{ listStyle: 'none', padding: 0, margin: 0 }}>
        {rows.map((row) => (
          <li key={row.key}>
            <div className="sched-card">
              <div className="sched-card-body">
                <div className="sched-card-head">
                  <div className="sched-ac-titles">
                    <h3 className="sched-card-title">{row.userName}</h3>
                    <p className="sched-meta" style={{ marginTop: 0 }}>
                      {row.type === 'department'
                        ? t.scheduling.scopesTypeDepartment
                        : t.scheduling.scopesTypeSector}
                      {' · '}
                      {row.targetName}
                      {' · '}
                      {row.roleLabel}
                    </p>
                  </div>
                </div>
                <div
                  className="sched-head-actions"
                  style={{ marginTop: 8 }}
                >
                  <Badge
                    color={row.isActive ? 'teal' : 'gray'}
                    variant="light"
                  >
                    {row.isActive
                      ? t.scheduling.scopesActive
                      : t.scheduling.scopesInactive}
                  </Badge>
                  <Button
                    size="xs"
                    variant="subtle"
                    className="sched-action-ghost sched-action-ghost--bad"
                    color="red"
                    leftSection={<IconTrash size={14} aria-hidden="true" />}
                    aria-label={t.scheduling.scopesRemoveAria
                      .replace('{user}', row.userName)
                      .replace('{target}', row.targetName)}
                    onClick={() => setRemoveTarget({
                      type: row.type,
                      id: row.id,
                      userName: row.userName,
                      targetName: row.targetName,
                    })}
                    style={{ minHeight: 48 }}
                  >
                    {t.scheduling.scopesRemoveAction}
                  </Button>
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
    );
  };

  return (
    <section
      className="sched-card"
      aria-label={t.scheduling.scopesSection}
      style={{ marginTop: 16 }}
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
                <div>
                  <label
                    className="sched-field-label"
                    htmlFor="scope-type"
                  >
                    {t.scheduling.scopesTypeLabel}
                  </label>
                  <select
                    id="scope-type"
                    className="sched-input"
                    value={scopeType}
                    onChange={(event) => {
                      setScopeType(event.target.value as ScopeType);
                      setTargetId('');
                      setFeedback(null);
                    }}
                    style={{ minHeight: 48, width: '100%' }}
                  >
                    <option value="department">
                      {t.scheduling.scopesTypeDepartment}
                    </option>
                    <option value="sector">
                      {t.scheduling.scopesTypeSector}
                    </option>
                  </select>
                </div>
                <div>
                  <label
                    className="sched-field-label"
                    htmlFor="scope-target"
                  >
                    {targetLabel}
                  </label>
                  <select
                    id="scope-target"
                    className="sched-input"
                    value={targetId}
                    onChange={(event) => {
                      setTargetId(event.target.value);
                      setFeedback(null);
                    }}
                    style={{ minHeight: 48, width: '100%' }}
                  >
                    <option value="">—</option>
                    {targetOptions.map((option) => (
                      <option key={option.id} value={String(option.id)}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="sched-field-row">
                <div>
                  <label
                    className="sched-field-label"
                    htmlFor="scope-user"
                  >
                    {t.scheduling.scopesUserLabel}
                  </label>
                  <select
                    id="scope-user"
                    className="sched-input"
                    value={userId}
                    onChange={(event) => {
                      setUserId(event.target.value);
                      setFeedback(null);
                    }}
                    style={{ minHeight: 48, width: '100%' }}
                  >
                    <option value="">—</option>
                    {users.map((option) => (
                      <option key={option.id} value={String(option.id)}>
                        {option.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    className="sched-field-label"
                    htmlFor="scope-role"
                  >
                    {t.scheduling.scopesRoleLabel}
                  </label>
                  <select
                    id="scope-role"
                    className="sched-input"
                    value={role}
                    onChange={(event) => {
                      setRole(event.target.value as SchedulingScopeRole);
                      setFeedback(null);
                    }}
                    style={{ minHeight: 48, width: '100%' }}
                  >
                    {ROLE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {roleLabels[option]}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {isSelf ? (
                <Alert color="yellow" role="alert">
                  {t.scheduling.scopesSelfError}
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
                  disabled={isSelf}
                  onClick={handleGrant}
                  style={{ minHeight: 48 }}
                >
                  {granting
                    ? t.scheduling.scopesGranting
                    : t.scheduling.scopesGrantAction}
                </Button>
              </div>

              {renderRoles()}
            </>
          ) : null}
        </Stack>
      </div>

      <Modal
        opened={removeTarget !== null}
        onClose={() => setRemoveTarget(null)}
        title={(
          <span className="sched-modal-title-text">
            {t.scheduling.scopesRemoveTitle}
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
              {t.scheduling.scopesRemoveDescription.replace(
                '{target}', removeTarget.targetName,
              )}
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
