import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Badge,
  Button,
  Card,
  Container,
  Group,
  Loader,
  Modal,
  Stack,
  Text,
} from '@mantine/core';
import {
  IconArchive,
  IconArrowRight,
  IconChevronDown,
  IconChevronRight,
  IconPlus,
  IconRefresh,
  IconUsers,
} from '@tabler/icons-react';
import AuthGuard from '../../components/AuthGuard';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import CreateDepartmentModal from '../../components/scheduling/CreateDepartmentModal';
import DepartmentStructurePreview from '../../components/scheduling/DepartmentStructurePreview';
import SchedulingEmptyState from '../../components/scheduling/SchedulingEmptyState';
import SchedulingModuleNav from '../../components/scheduling/SchedulingModuleNav';
import {
  schedulingApi,
  schedulingListItems,
  toSchedulingApiError,
} from '../../api/scheduling';
import { useAuth, useRoleHelpers } from '../../contexts/AuthContext';
import { useLanguage } from '../../i18n';
import type { SchedulingDepartment } from '../../types/scheduling';

const MODAL_CLASS_NAMES = {
  content: 'scheduling-surface sched-modal-content',
  header: 'sched-modal-header',
  title: 'sched-modal-title',
  body: 'sched-modal-body',
  close: 'sched-modal-close',
};

export default function EscalasDepartamentosPage() {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { hasRole } = useRoleHelpers(user);
  const canManageDepartments = hasRole(
    'SECRETARIA', 'ADMIN_TECNICO', 'PASTOR',
  );
  const [departments, setDepartments] = useState<SchedulingDepartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});
  const [createOpen, setCreateOpen] = useState(false);
  const [createdDepartment, setCreatedDepartment] =
    useState<SchedulingDepartment | null>(null);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [inactiveExpanded, setInactiveExpanded] = useState(false);
  const [deactivateTarget, setDeactivateTarget] =
    useState<SchedulingDepartment | null>(null);
  const [permanentDeleteTarget, setPermanentDeleteTarget] =
    useState<SchedulingDepartment | null>(null);
  const [actionSaving, setActionSaving] = useState(false);

  const reloadList = () => setReloadKey((value) => value + 1);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    setDenied(false);
    schedulingApi
      .listDepartments({ scope: 'church' })
      .then(async (data) => {
        const items = schedulingListItems(data)
          .slice()
          .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR', {
            sensitivity: 'base',
          }));
        if (!active) return;
        setDepartments(items);
        const detailed = await Promise.all(
          items.map((department) =>
            schedulingApi
              .getDepartment(department.id)
              .catch(() => department),
          ),
        );
        if (active) {
          setDepartments(
            detailed.slice().sort((a, b) => a.name.localeCompare(
              b.name, 'pt-BR', { sensitivity: 'base' },
            )),
          );
        }
      })
      .catch((loadError) => {
        if (!active) return;
        if (toSchedulingApiError(loadError).status === 403) {
          setDenied(true);
        } else {
          setError(true);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reloadKey]);

  const handleCreated = (department: SchedulingDepartment) => {
    setNotice('');
    setActionError('');
    setCreatedDepartment(department);
    reloadList();
  };

  const confirmDeactivate = () => {
    if (!deactivateTarget) return;
    const target = deactivateTarget;
    setActionSaving(true);
    setActionError('');
    schedulingApi
      .deleteDepartment(target.id)
      .then(() => {
        setDeactivateTarget(null);
        setCreatedDepartment(null);
        setNotice(
          t.scheduling.departmentDeactivated.replace('{name}', target.name),
        );
        reloadList();
      })
      .catch((requestError) => {
        const normalized = toSchedulingApiError(requestError);
        setActionError(
          normalized.detail || t.scheduling.createDepartmentError,
        );
      })
      .finally(() => setActionSaving(false));
  };

  const reactivateDepartment = (department: SchedulingDepartment) => {
    setActionError('');
    schedulingApi
      .updateDepartment(department.id, { is_active: true })
      .then(() => {
        setCreatedDepartment(null);
        setNotice(
          t.scheduling.departmentReactivated.replace(
            '{name}', department.name,
          ),
        );
        reloadList();
      })
      .catch((requestError) => {
        const normalized = toSchedulingApiError(requestError);
        setActionError(
          normalized.detail || t.scheduling.createDepartmentError,
        );
      });
  };

  const confirmPermanentDelete = () => {
    if (!permanentDeleteTarget) return;
    const target = permanentDeleteTarget;
    setActionSaving(true);
    setActionError('');
    schedulingApi
      .deleteDepartmentPermanently(target.id)
      .then(() => {
        setPermanentDeleteTarget(null);
        setCreatedDepartment(null);
        setNotice(
          t.scheduling.departmentDeletedPermanently.replace(
            '{name}', target.name,
          ),
        );
        reloadList();
      })
      .catch((requestError) => {
        const normalized = toSchedulingApiError(requestError);
        setActionError(
          normalized.detail || t.scheduling.createDepartmentError,
        );
      })
      .finally(() => setActionSaving(false));
  };

  const activeDepartments = departments.filter(
    (department) => department.active !== false,
  );
  const inactiveDepartments = departments.filter(
    (department) => department.active === false,
  );

  return (
    <AuthGuard>
      <Layout>
        <Container size="lg" py="md" className="scheduling-surface">
          <style>{`
            .scheduling-department-open:hover {
              background-color: var(--mantine-primary-color-light-hover);
            }
            .scheduling-department-open:focus-visible {
              outline: 2px solid var(--mantine-primary-color-filled);
              outline-offset: 2px;
            }
          `}</style>
          <PageHeader
            hideDescriptionOnMobile
            title={t.scheduling.departmentsTitle}
            description={t.scheduling.departmentsDescription}
          >
            {canManageDepartments ? (
              <Button
                leftSection={<IconPlus size={16} aria-hidden="true" />}
                onClick={() => setCreateOpen(true)}
                style={{ minHeight: 48 }}
              >
                {t.scheduling.newDepartmentAction}
              </Button>
            ) : null}
          </PageHeader>

          <SchedulingModuleNav />

          <Stack gap="md" mt="md">
            {createdDepartment ? (
              <Alert
                color="teal"
                title={t.scheduling.departmentCreated.replace(
                  '{name}', createdDepartment.name,
                )}
              >
                <Button
                  component={Link}
                  href={`/escalas/departamento/${createdDepartment.id}`}
                  variant="light"
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.departmentOpenAction}
                </Button>
              </Alert>
            ) : null}

            {notice ? <Alert color="teal">{notice}</Alert> : null}
            {actionError && !deactivateTarget && !permanentDeleteTarget ? (
              <Alert color="red">{actionError}</Alert>
            ) : null}

            {loading ? (
              <Stack align="center" py="xl" gap="sm" role="status">
                <Loader size="lg" />
                <Text size="sm" c="dimmed">
                  {t.scheduling.departmentsLoading}
                </Text>
              </Stack>
            ) : null}

            {!loading && denied ? (
              <Alert
                color="yellow"
                title={t.scheduling.departmentsDeniedTitle}
              >
                <Stack gap="sm" align="flex-start">
                  <Text size="sm">
                    {t.scheduling.departmentsDeniedDescription}
                  </Text>
                  <Button
                    component={Link}
                    href="/escalas/minhas"
                    variant="light"
                    style={{ minHeight: 48 }}
                  >
                    {t.scheduling.mySchedules}
                  </Button>
                </Stack>
              </Alert>
            ) : null}

            {!loading && !denied && error ? (
              <Alert color="red" title={t.scheduling.departmentsLoadError}>
                <Button
                  variant="light"
                  leftSection={
                    <IconRefresh size={16} aria-hidden="true" />
                  }
                  onClick={reloadList}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.retry}
                </Button>
              </Alert>
            ) : null}

            {!loading && !denied && !error
              && departments.length === 0 ? (
              <SchedulingEmptyState
                title={t.scheduling.departmentsEmptyTitle}
                description={t.scheduling.departmentsEmptyDescription}
                icon={<IconUsers size={26} aria-hidden="true" />}
              />
            ) : null}

            {!loading && !denied && !error
              && activeDepartments.length > 0 ? (
              <Stack gap="sm">
                {activeDepartments.map((department) => {
                  const openLabel = t.scheduling.departmentOpenAction;
                  const activeTeams = (department.teams ?? [])
                    .filter((team) => team.is_active).length;
                  const activeFunctions = (department.functions ?? [])
                    .filter((item) => item.is_active).length;
                  const activePeople = (department.collaborators ?? [])
                    .filter((person) => person.is_active).length;
                  const summary = [
                    t.scheduling[
                      activeTeams === 1
                        ? 'departmentTeamsOne'
                        : 'departmentTeamsMany'
                    ].replace('{count}', String(activeTeams)),
                    t.scheduling[
                      activeFunctions === 1
                        ? 'departmentFunctionsOne'
                        : 'departmentFunctionsMany'
                    ].replace('{count}', String(activeFunctions)),
                    t.scheduling[
                      activePeople === 1
                        ? 'departmentPeopleOne'
                        : 'departmentPeopleMany'
                    ].replace('{count}', String(activePeople)),
                  ].join(' · ');
                  const expanded = Boolean(expandedIds[department.id]);
                  const structureId = `department-structure-${department.id}`;
                  const structureLabel = expanded
                    ? t.scheduling.departmentHideStructureAction
                    : t.scheduling.departmentViewStructureAction;
                  return (
                    <Card
                      key={department.id}
                      component="article"
                      withBorder
                      radius="md"
                      padding="md"
                      aria-label={department.name}
                    >
                      <Stack gap="sm">
                        <Group
                          justify="space-between"
                          align="center"
                          wrap="wrap"
                          gap="sm"
                        >
                          <Stack gap={4} style={{ minWidth: 0 }}>
                            <Group gap="xs" wrap="wrap" align="center">
                              <span
                                className="sched-dot"
                                aria-hidden="true"
                                style={{
                                  backgroundColor:
                                    department.color || 'var(--primary)',
                                }}
                              />
                              <Text component="h3" fw={600} size="md">
                                {department.name}
                              </Text>
                            </Group>
                            <Text size="sm" c="dimmed">
                              {summary}
                            </Text>
                          </Stack>

                          <Group gap="xs" wrap="wrap">
                            <Button
                              type="button"
                              variant="default"
                              size="sm"
                              leftSection={expanded
                                ? (
                                  <IconChevronDown
                                    size={16}
                                    aria-hidden="true"
                                  />
                                )
                                : (
                                  <IconChevronRight
                                    size={16}
                                    aria-hidden="true"
                                  />
                                )}
                              aria-expanded={expanded}
                              aria-controls={structureId}
                              aria-label={`${structureLabel}: ${department.name}`}
                              onClick={() => setExpandedIds((current) => ({
                                ...current,
                                [department.id]: !current[department.id],
                              }))}
                              style={{ minHeight: 48 }}
                            >
                              {structureLabel}
                            </Button>
                            <Link
                              href={`/escalas/departamento/${department.id}`}
                              aria-label={`${openLabel}: ${department.name}`}
                              className="scheduling-department-open"
                              style={{
                                minHeight: 48,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 8,
                                padding: '10px 16px',
                                borderRadius: 'var(--mantine-radius-md)',
                                backgroundColor:
                                  'var(--mantine-primary-color-light)',
                                color:
                                  'var(--mantine-primary-color-filled)',
                                textDecoration: 'none',
                                fontWeight: 600,
                                flexShrink: 0,
                                transition: 'background-color 150ms ease',
                              }}
                            >
                              {openLabel}
                              <IconArrowRight size={16} aria-hidden="true" />
                            </Link>
                            {canManageDepartments ? (
                              <button
                                type="button"
                                className="sched-btn sched-btn--danger-ghost sched-btn--icon"
                                aria-label={`${t.scheduling.deactivateDepartmentAction}: ${department.name}`}
                                title={t.scheduling.deactivateDepartmentAction}
                                onClick={() => {
                                  setActionError('');
                                  setDeactivateTarget(department);
                                }}
                                style={{
                                  minHeight: 48,
                                  minWidth: 48,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <IconArchive
                                  size={18}
                                  aria-hidden="true"
                                />
                              </button>
                            ) : null}
                          </Group>
                        </Group>

                        {expanded ? (
                          <div id={structureId}>
                            <DepartmentStructurePreview
                              department={department}
                            />
                          </div>
                        ) : null}
                      </Stack>
                    </Card>
                  );
                })}
              </Stack>
            ) : null}

            {!loading && !denied && !error
              && inactiveDepartments.length > 0 ? (
              <Card withBorder radius="md" padding="md">
                <Button
                  type="button"
                  variant="subtle"
                  color="gray"
                  aria-expanded={inactiveExpanded}
                  aria-controls="inactive-departments-list"
                  leftSection={inactiveExpanded
                    ? (
                      <IconChevronDown size={16} aria-hidden="true" />
                    )
                    : (
                      <IconChevronRight size={16} aria-hidden="true" />
                    )}
                  onClick={() => setInactiveExpanded((value) => !value)}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.inactiveDepartmentsSection.replace(
                    '{count}', String(inactiveDepartments.length),
                  )}
                </Button>
                {inactiveExpanded ? (
                  <Stack gap="sm" mt="sm" id="inactive-departments-list">
                    <Text size="sm" c="dimmed">
                      {t.scheduling.inactiveDepartmentsHint}
                    </Text>
                    {inactiveDepartments.map((department) => (
                      <Group
                        key={department.id}
                        justify="space-between"
                        align="center"
                        wrap="wrap"
                        gap="sm"
                      >
                        <Group gap="xs" wrap="wrap" align="center">
                          <span
                            className="sched-dot"
                            aria-hidden="true"
                            style={{
                              backgroundColor:
                                department.color || 'var(--primary)',
                            }}
                          />
                          <Text fw={600} size="md">
                            {department.name}
                          </Text>
                          <Badge variant="light" color="gray">
                            {t.scheduling.departmentInactiveBadge}
                          </Badge>
                        </Group>
                        {canManageDepartments ? (
                          <Group gap="xs" wrap="wrap">
                            <Button
                              type="button"
                              variant="default"
                              size="sm"
                              aria-label={`${t.scheduling.reactivateDepartmentAction}: ${department.name}`}
                              onClick={() => reactivateDepartment(department)}
                              style={{ minHeight: 48 }}
                            >
                              {t.scheduling.reactivateAction}
                            </Button>
                            <Button
                              type="button"
                              variant="subtle"
                              color="red"
                              size="sm"
                              aria-label={`${t.scheduling.deleteDepartmentPermanentlyAction}: ${department.name}`}
                              onClick={() => {
                                setActionError('');
                                setPermanentDeleteTarget(department);
                              }}
                              style={{ minHeight: 48 }}
                            >
                              {t.scheduling.deletePermanentlyAction}
                            </Button>
                          </Group>
                        ) : null}
                      </Group>
                    ))}
                  </Stack>
                ) : null}
              </Card>
            ) : null}
          </Stack>

          <CreateDepartmentModal
            opened={createOpen}
            onClose={() => setCreateOpen(false)}
            onCreated={handleCreated}
          />

          <Modal
            opened={deactivateTarget !== null}
            onClose={() => {
              setDeactivateTarget(null);
              setActionError('');
            }}
            title={(
              <span className="sched-modal-title-text">
                {deactivateTarget
                  ? t.scheduling.confirmDeactivateDepartmentTitle.replace(
                    '{name}', deactivateTarget.name,
                  )
                  : ''}
              </span>
            )}
            size="md"
            centered
            classNames={MODAL_CLASS_NAMES}
            closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
          >
            <div className="sched-modal-stack">
              <p className="sched-modal-text">
                {t.scheduling.confirmDeactivateDepartmentDescription}
              </p>
              {actionError ? (
                <div className="sched-modal-warning" role="alert">
                  <strong>{t.scheduling.deleteBlockedTitle}</strong>
                  <span>{actionError}</span>
                </div>
              ) : null}
              <div className="sched-modal-foot">
                <button
                  type="button"
                  className="sched-btn sched-btn--secondary"
                  onClick={() => setDeactivateTarget(null)}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.cancelAction}
                </button>
                <button
                  type="button"
                  className="sched-btn sched-btn--danger"
                  disabled={actionSaving}
                  onClick={confirmDeactivate}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.deactivateAction}
                </button>
              </div>
            </div>
          </Modal>

          <Modal
            opened={permanentDeleteTarget !== null}
            onClose={() => {
              setPermanentDeleteTarget(null);
              setActionError('');
            }}
            title={(
              <span className="sched-modal-title-text">
                {permanentDeleteTarget
                  ? t.scheduling.confirmDeleteDepartmentTitle.replace(
                    '{name}', permanentDeleteTarget.name,
                  )
                  : ''}
              </span>
            )}
            size="md"
            centered
            classNames={MODAL_CLASS_NAMES}
            closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
          >
            <div className="sched-modal-stack">
              <p className="sched-modal-text">
                {t.scheduling.confirmDeleteDepartmentDescription}
              </p>
              {actionError ? (
                <div className="sched-modal-warning" role="alert">
                  <strong>{t.scheduling.deleteBlockedTitle}</strong>
                  <span>{actionError}</span>
                </div>
              ) : null}
              <div className="sched-modal-foot">
                <button
                  type="button"
                  className="sched-btn sched-btn--secondary"
                  onClick={() => setPermanentDeleteTarget(null)}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.cancelAction}
                </button>
                <button
                  type="button"
                  className="sched-btn sched-btn--danger"
                  disabled={actionSaving}
                  onClick={confirmPermanentDelete}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.deletePermanentlyAction}
                </button>
              </div>
            </div>
          </Modal>
        </Container>
      </Layout>
    </AuthGuard>
  );
}
