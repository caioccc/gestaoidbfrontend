import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  Alert,
  Anchor,
  Avatar,
  Badge,
  Box,
  Button,
  Card,
  Container,
  Group,
  Loader,
  Modal,
  Stack,
  Text,
  ThemeIcon,
} from '@mantine/core';
import {
  IconArrowLeft,
  IconBan,
  IconCheck,
  IconClock,
  IconEdit,
  IconRefresh,
  IconUserPlus,
  IconUsers,
  IconUserX,
} from '@tabler/icons-react';
import AuthGuard from '../../../components/AuthGuard';
import Layout from '../../../components/Layout';
import PageHeader from '../../../components/PageHeader';
import ActivityStatusBadge from '../../../components/scheduling/ActivityStatusBadge';
import AbsenceNoticeSheet from '../../../components/scheduling/AbsenceNoticeSheet';
import ScaleEditor from '../../../components/scheduling/ScaleEditor';
import SchedulingActionToast from '../../../components/scheduling/SchedulingActionToast';
import SchedulingModuleNav from '../../../components/scheduling/SchedulingModuleNav';
import ServiceRoleList from '../../../components/scheduling/ServiceRoleList';
import ServiceRolesEditor, {
  createEmptyServiceRole,
  serviceRoleDraftsFromView,
  serviceRolePayloads,
  type ServiceRoleDraft,
} from '../../../components/scheduling/ServiceRolesEditor';
import { schedulingApi, toSchedulingApiError } from '../../../api/scheduling';
import { useLanguage } from '../../../i18n';
import type {
  SchedulingActivityDetail,
  SchedulingAbsencePayload,
  SchedulingAbsenceResponse,
  SchedulingParticipationStatus,
} from '../../../types/scheduling';
import {
  formatActivityDate,
  formatVacancyCount,
} from '../../../utils/schedulingFormat';

const PARTICIPATION_BADGE: Record<
  SchedulingParticipationStatus,
  { color: string; icon: React.ReactNode }
> = {
  PENDING: {
    color: 'yellow',
    icon: <IconClock size={12} aria-hidden="true" />,
  },
  CONFIRMED: {
    color: 'green',
    icon: <IconCheck size={12} aria-hidden="true" />,
  },
  DECLINED: {
    color: 'red',
    icon: <IconBan size={12} aria-hidden="true" />,
  },
  ABSENCE_NOTICED: {
    color: 'orange',
    icon: <IconUserX size={12} aria-hidden="true" />,
  },
  SUBSTITUTED: {
    color: 'gray',
    icon: <IconArrowLeft size={12} aria-hidden="true" />,
  },
};

export default function EscalaAtividadePage() {
  const { t } = useLanguage();
  const router = useRouter();
  const [activity, setActivity] = useState<SchedulingActivityDetail | null>(
    null,
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyParticipation, setBusyParticipation] = useState<number | null>(
    null,
  );
  const [busyGroupAssignment, setBusyGroupAssignment] = useState<
    number | null
  >(null);
  const [actionNotice, setActionNotice] = useState('');
  const [undoTarget, setUndoTarget] = useState<{
    kind: 'participation' | 'group';
    id: number;
    name: string;
  } | null>(null);
  const [undoing, setUndoing] = useState(false);
  const [actionError, setActionError] = useState('');
  const [absenceTarget, setAbsenceTarget] = useState<
    { kind: 'participation' | 'group'; id: number; name: string } | null
  >(null);
  const [serviceRolesOpen, setServiceRolesOpen] = useState(false);
  const [serviceRoleDrafts, setServiceRoleDrafts] = useState<
    ServiceRoleDraft[]
  >([]);
  const [serviceRoleError, setServiceRoleError] = useState('');
  const [savingServiceRoles, setSavingServiceRoles] = useState(false);
  const id = Number(router.query.id);
  const editing = router.query.edit === '1';
  const fromQuery = typeof router.query.from === 'string'
    ? router.query.from
    : '';
  const fromDepartmentId = fromQuery.startsWith('department:')
    ? Number(fromQuery.split(':')[1])
    : NaN;

  useEffect(() => {
    if (!Number.isFinite(id) || id <= 0) {
      setLoading(false);
      setError(true);
      return undefined;
    }
    let active = true;
    setLoading(true);
    setError(false);
    schedulingApi
      .getActivity(id)
      .then((data) => {
        if (active) setActivity(data);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id, reloadKey]);

  const confirmPresence = (participationId: number, name: string) => {
    setBusyParticipation(participationId);
    setActionError('');
    setActionNotice('');
    setUndoTarget(null);
    schedulingApi
      .confirmOnBehalf(participationId)
      .then(() => {
        setActionNotice(t.scheduling.confirmSaved);
        setUndoTarget({ kind: 'participation', id: participationId, name });
        setReloadKey((value) => value + 1);
      })
      .catch((confirmError) => {
        setActionError(toSchedulingApiError(confirmError).detail);
      })
      .finally(() => setBusyParticipation(null));
  };

  const confirmGroupPresence = (assignmentId: number, name: string) => {
    setBusyGroupAssignment(assignmentId);
    setActionError('');
    setActionNotice('');
    setUndoTarget(null);
    schedulingApi
      .confirmGroupAssignment(assignmentId)
      .then(() => {
        setActionNotice(t.scheduling.confirmSaved);
        setUndoTarget({ kind: 'group', id: assignmentId, name });
        setReloadKey((value) => value + 1);
      })
      .catch((confirmError) => {
        setActionError(toSchedulingApiError(confirmError).detail);
      })
      .finally(() => setBusyGroupAssignment(null));
  };

  const performUndo = (
    kind: 'participation' | 'group',
    id: number,
  ) => {
    setActionError('');
    const undoRequest = kind === 'group'
      ? schedulingApi.confirmGroupAssignment(id, true)
      : schedulingApi.undoConfirmOnBehalf(id);
    return undoRequest
      .then(() => {
        setActionNotice(t.scheduling.confirmUndone);
        setUndoTarget(null);
        setReloadKey((value) => value + 1);
      })
      .catch((undoError) => {
        setActionError(toSchedulingApiError(undoError).detail);
      });
  };

  const undoConfirm = () => {
    if (!undoTarget) return;
    setUndoing(true);
    performUndo(undoTarget.kind, undoTarget.id)
      .finally(() => setUndoing(false));
  };

  const undoParticipation = (participationId: number) => {
    setBusyParticipation(participationId);
    performUndo('participation', participationId)
      .finally(() => setBusyParticipation(null));
  };

  const undoGroupAssignment = (assignmentId: number) => {
    setBusyGroupAssignment(assignmentId);
    performUndo('group', assignmentId)
      .finally(() => setBusyGroupAssignment(null));
  };

  const openAbsence = (
    kind: 'participation' | 'group',
    id: number,
    name: string,
  ) => {
    setAbsenceTarget({ kind, id, name });
    setActionError('');
    setUndoTarget(null);
  };

  const submitAbsence = (
    target: { kind: 'participation' | 'group'; id: number; name: string },
    payload: SchedulingAbsencePayload,
  ): Promise<SchedulingAbsenceResponse> => {
    const absenceRequest = target.kind === 'group'
      ? schedulingApi.noticeGroupAssignmentAbsence(target.id, payload)
      : schedulingApi.noticeAbsence(target.id, payload);
    return absenceRequest.then((response) => {
      setUndoTarget(null);
      setActionNotice(t.scheduling.absenceSaved);
      setReloadKey((value) => value + 1);
      return response;
    });
  };

  const openServiceRoles = () => {
    if (!activity) return;
    const drafts = serviceRoleDraftsFromView(activity.service_roles);
    setServiceRoleDrafts(
      drafts.length > 0
        ? drafts
        : [createEmptyServiceRole(t.scheduling.defaultServiceRoleName)],
    );
    setServiceRoleError('');
    setServiceRolesOpen(true);
  };

  const saveServiceRoles = () => {
    if (!activity) return;
    setSavingServiceRoles(true);
    setServiceRoleError('');
    schedulingApi
      .updateActivity(activity.id, {
        service_roles: serviceRolePayloads(serviceRoleDrafts),
      })
      .then((data) => {
        setActivity(data);
        setServiceRolesOpen(false);
        setActionError('');
        setActionNotice(t.scheduling.serviceRolesSaved);
      })
      .catch((rolesError) => {
        setServiceRoleError(
          toSchedulingApiError(rolesError).detail
          || t.scheduling.serviceRolesSaveError,
        );
      })
      .finally(() => setSavingServiceRoles(false));
  };

  const description = activity
    ? formatActivityDate(
        activity.date,
        activity.start_time,
        t.scheduling.weekdayShort,
        { withYear: true },
      )
    : t.scheduling.activityDescription;
  const fromDepartment = activity && Number.isFinite(fromDepartmentId)
    ? activity.departments.find((department) => department.id === fromDepartmentId)
    : undefined;
  const backHref = fromDepartment
    ? `/escalas/departamento/${fromDepartment.id}`
    : '/escalas';
  const backLabel = fromDepartment
    ? t.scheduling.backToDepartment.replace(
      '{department}', fromDepartment.name,
    )
    : t.scheduling.backToMonth;
  const orderedDepartments = activity
    ? [
        ...activity.departments.filter(
          (department) =>
            department.status === 'OPEN_SLOTS'
            || department.status === 'PENDING_CONFIRMATION',
        ),
        ...activity.departments.filter(
          (department) =>
            department.status !== 'OPEN_SLOTS'
            && department.status !== 'PENDING_CONFIRMATION',
        ),
      ]
    : [];

  return (
    <AuthGuard>
      <Layout>
        <Container size="lg" py="md" className="scheduling-surface">
          <PageHeader
            hideDescriptionOnMobile
            title={activity?.title ?? t.scheduling.activityTitle}
            description={description}
          >
            {!editing ? (
              <Group gap="sm" wrap="wrap">
                <Anchor
                  component={Link}
                  href={backHref}
                  style={{
                    minHeight: 48,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <IconArrowLeft size={16} aria-hidden="true" />
                  {backLabel}
                </Anchor>
                {activity?.can_manage_scale ? (
                  <Button
                    component={Link}
                    href={`/escalas/atividade/${activity.id}?edit=1${
                      fromQuery
                        ? `&from=${encodeURIComponent(fromQuery)}`
                        : ''
                    }`}
                    leftSection={<IconEdit size={16} aria-hidden="true" />}
                    variant="light"
                    style={{ minHeight: 48 }}
                  >
                    {t.scheduling.editScaleAction}
                  </Button>
                ) : null}
              </Group>
            ) : null}
          </PageHeader>

          <SchedulingModuleNav />

          <Stack gap="md" mt="md">
            {loading && !activity ? (
              <Stack align="center" py="xl" gap="sm" role="status">
                <Loader size="lg" />
                <Text size="sm" c="dimmed">
                  {t.scheduling.activityLoading}
                </Text>
              </Stack>
            ) : null}

            {!loading && error ? (
              <Alert color="red" title={t.scheduling.activityLoadError}>
                <Button
                  variant="light"
                  leftSection={<IconRefresh size={16} aria-hidden="true" />}
                  onClick={() => setReloadKey((value) => value + 1)}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.retry}
                </Button>
              </Alert>
            ) : null}

            {!error && activity ? (
              editing ? (
                <ScaleEditor
                  activity={activity}
                  backHref={fromQuery
                    ? `/escalas/atividade/${activity.id}?from=${
                      encodeURIComponent(fromQuery)
                    }`
                    : undefined}
                  onSaved={() => setReloadKey((value) => value + 1)}
                />
              ) : (
              <>
                <Group gap="xs">
                  <ActivityStatusBadge status={activity.status} />
                </Group>

                {activity.attention.length > 0 ? (
                  <Alert
                    color="orange"
                    variant="light"
                    title={t.scheduling.activityAttentionTitle}
                  >
                    <Stack gap={4} component="ul" style={{ margin: 0, paddingLeft: 18 }}>
                      {activity.attention.map((item, index) => {
                        const matchedDepartment = activity.departments.find(
                          (department) => item.startsWith(`${department.name}:`),
                        );
                        const targetId = matchedDepartment
                          ? `department-${matchedDepartment.id}`
                          : item.startsWith('Função de culto')
                            ? 'activity-service-roles'
                            : '';
                        return (
                          <Text
                            key={`${item}-${index}`}
                            component="li"
                            size="sm"
                          >
                            {targetId ? (
                              <Anchor
                                href={`#${targetId}`}
                                onClick={(event) => {
                                  event.preventDefault();
                                  const element = typeof document !== 'undefined'
                                    ? document.getElementById(targetId)
                                    : null;
                                  if (
                                    element
                                    && typeof element.scrollIntoView === 'function'
                                  ) {
                                    element.scrollIntoView({
                                      behavior: 'smooth',
                                      block: 'start',
                                    });
                                  }
                                }}
                                style={{
                                  minHeight: 48,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                }}
                              >
                                {item}
                              </Anchor>
                            ) : item}
                          </Text>
                        );
                      })}
                    </Stack>
                  </Alert>
                ) : null}

                {(activity.category
                  || activity.location
                  || activity.description) ? (
                  <Card withBorder radius="md" padding="md">
                    <Stack gap={4}>
                      {activity.category || activity.location ? (
                        <Group gap="xs" wrap="wrap">
                          {activity.category ? (
                            <Text size="sm" fw={600}>
                              {activity.category}
                            </Text>
                          ) : null}
                          {activity.location ? (
                            <Text size="sm">{activity.location}</Text>
                          ) : null}
                        </Group>
                      ) : null}
                      {activity.description ? (
                        <Text size="sm" c="dimmed">
                          {activity.description}
                        </Text>
                      ) : null}
                    </Stack>
                  </Card>
                ) : null}

                {orderedDepartments.map((department) => (
                  <Card
                    key={department.id}
                    id={`department-${department.id}`}
                    withBorder
                    radius="md"
                    padding="md"
                  >
                    <Stack gap="sm">
                      <Text size="md" fw={700} component="h3">
                        {department.name}
                      </Text>

                      {department.positions.length === 0
                      && (department.group_assignments ?? []).length === 0 ? (
                        <Text size="sm" c="dimmed">
                          {t.scheduling.noPositions}
                        </Text>
                      ) : department.positions.length > 0 ? (
                        department.positions.map((position) => (
                          <Stack key={position.id} gap={4}>
                            <Group gap={6} align="baseline">
                              <Text size="sm" fw={600}>
                                {position.function}
                              </Text>
                              <Text size="xs" c="dimmed">
                                {formatVacancyCount(position.required, {
                                  one: t.scheduling.positionVacancyOne,
                                  many: t.scheduling.positionVacancyMany,
                                })}
                              </Text>
                            </Group>
                            {position.team ? (
                              <Text size="xs" c="dimmed">
                                {position.team}
                              </Text>
                            ) : null}
                            {position.people.map((person) => {
                              const config =
                                PARTICIPATION_BADGE[person.status];
                              const canAct = Boolean(
                                person.can_update_status
                                && activity.scale?.status === 'PUBLISHED',
                              );
                              return (
                                <Stack
                                  key={person.participation}
                                  gap={6}
                                  style={{ minWidth: 0 }}
                                >
                                  <Group
                                    justify="space-between"
                                    wrap="wrap"
                                    gap="xs"
                                  >
                                    <Group gap="xs" wrap="nowrap">
                                      <Avatar
                                        src={person.photo_url ?? undefined}
                                        name={person.name}
                                        alt=""
                                        size={36}
                                        radius="xl"
                                        aria-hidden="true"
                                        data-testid={`avatar-${person.participation}`}
                                      />
                                      <Stack gap={2} style={{ minWidth: 0 }}>
                                        <Text size="sm">{person.name}</Text>
                                        {person.source === 'LEADER'
                                          && person.status === 'CONFIRMED' ? (
                                          <Badge
                                            color="teal"
                                            variant="light"
                                            size="xs"
                                          >
                                            {t.scheduling.confirmedByLeader}
                                          </Badge>
                                        ) : null}
                                      </Stack>
                                    </Group>
                                    <Badge
                                      color={config.color}
                                      variant="light"
                                      size="sm"
                                      leftSection={config.icon}
                                    >
                                      {person.status_label}
                                    </Badge>
                                  </Group>
                                  {canAct
                                  && (person.status === 'PENDING'
                                    || person.status === 'CONFIRMED') ? (
                                    <Box
                                      role="group"
                                      aria-label={t.scheduling
                                        .personActionsLabel.replace(
                                          '{name}', person.name,
                                        )}
                                      style={{
                                        marginLeft: 44,
                                        paddingLeft: 12,
                                        borderLeft:
                                          '2px solid var(--mantine-color-default-border)',
                                      }}
                                    >
                                      <Group gap="xs" wrap="wrap">
                                        {person.status === 'PENDING' ? (
                                          <Button
                                            size="xs"
                                            variant="light"
                                            color="green"
                                            leftSection={
                                              <IconCheck
                                                size={14}
                                                aria-hidden="true"
                                              />
                                            }
                                            loading={
                                              busyParticipation
                                              === person.participation
                                            }
                                            aria-label={t.scheduling
                                              .confirmPresenceAria.replace(
                                                '{name}', person.name,
                                              )}
                                            onClick={() => confirmPresence(
                                              person.participation,
                                              person.name,
                                            )}
                                            style={{ minHeight: 48 }}
                                          >
                                            {t.scheduling.confirmPresenceAction}
                                          </Button>
                                        ) : (
                                          <Button
                                            size="xs"
                                            variant="light"
                                            color="gray"
                                            leftSection={
                                              <IconRefresh
                                                size={14}
                                                aria-hidden="true"
                                              />
                                            }
                                            loading={
                                              busyParticipation
                                              === person.participation
                                            }
                                            aria-label={t.scheduling
                                              .undoConfirmationAria.replace(
                                                '{name}', person.name,
                                              )}
                                            onClick={() => undoParticipation(
                                              person.participation,
                                            )}
                                            style={{ minHeight: 48 }}
                                          >
                                            {t.scheduling.undoAction}
                                          </Button>
                                        )}
                                        <Button
                                          size="xs"
                                          variant="subtle"
                                          color="orange"
                                          leftSection={
                                            <IconUserX
                                              size={14}
                                              aria-hidden="true"
                                            />
                                          }
                                          aria-label={t.scheduling
                                            .registerAbsenceAria.replace(
                                              '{name}', person.name,
                                            )}
                                          onClick={() => openAbsence(
                                            'participation',
                                            person.participation,
                                            person.name,
                                          )}
                                          style={{ minHeight: 48 }}
                                        >
                                          {t.scheduling.registerAbsenceAction}
                                        </Button>
                                      </Group>
                                    </Box>
                                  ) : null}
                                </Stack>
                              );
                            })}
                            {Array.from({
                              length: Math.max(
                                position.required - position.filled,
                                0,
                              ),
                            }).map((_, index) => (
                              <Group
                                key={`open-${position.id}-${index}`}
                                gap="xs"
                                wrap="nowrap"
                              >
                                <Box
                                  style={{
                                    width: 36,
                                    height: 36,
                                    borderRadius: '50%',
                                    border:
                                      '1px dashed '
                                      + 'var(--mantine-color-default-border)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: 'var(--mantine-color-dimmed)',
                                    flexShrink: 0,
                                  }}
                                >
                                  <IconUserPlus
                                    size={16}
                                    aria-hidden="true"
                                  />
                                </Box>
                                <Text size="sm" c="dimmed">
                                  {t.scheduling.positionOpenSlot}
                                </Text>
                              </Group>
                            ))}
                          </Stack>
                        ))
                      ) : null}
                      {(department.group_assignments ?? []).map((group) => {
                        const groupName = t.scheduling.groupUnitName.replace(
                          '{name}', group.team_name,
                        );
                        const config = PARTICIPATION_BADGE[group.status];
                        const canAct = Boolean(
                          group.can_update_status
                          && activity.scale?.status === 'PUBLISHED',
                        );
                        return (
                          <Stack key={`group-${group.id}`} gap={6}>
                            <Group
                              justify="space-between"
                              wrap="wrap"
                              gap="xs"
                            >
                              <Group gap="xs" wrap="nowrap">
                                <ThemeIcon
                                  variant="light"
                                  color="grape"
                                  size={36}
                                  radius="xl"
                                >
                                  <IconUsers size={18} aria-hidden="true" />
                                </ThemeIcon>
                                <Stack gap={2} style={{ minWidth: 0 }}>
                                  <Text size="sm" fw={600}>
                                    {groupName}
                                  </Text>
                                  {group.source === 'LEADER'
                                    && group.status === 'CONFIRMED' ? (
                                    <Badge
                                      color="teal"
                                      variant="light"
                                      size="xs"
                                    >
                                      {t.scheduling.confirmedByLeader}
                                    </Badge>
                                  ) : null}
                                </Stack>
                              </Group>
                              <Badge
                                color={config.color}
                                variant="light"
                                size="sm"
                                leftSection={config.icon}
                              >
                                {group.status_label}
                              </Badge>
                            </Group>
                            {canAct
                            && (group.status === 'PENDING'
                              || group.status === 'CONFIRMED') ? (
                              <Box
                                role="group"
                                aria-label={t.scheduling
                                  .personActionsLabel.replace(
                                    '{name}', groupName,
                                  )}
                                style={{
                                  marginLeft: 44,
                                  paddingLeft: 12,
                                  borderLeft:
                                    '2px solid var(--mantine-color-default-border)',
                                }}
                              >
                                <Group gap="xs" wrap="wrap">
                                  {group.status === 'PENDING' ? (
                                    <Button
                                      size="xs"
                                      variant="light"
                                      color="green"
                                      leftSection={
                                        <IconCheck
                                          size={14}
                                          aria-hidden="true"
                                        />
                                      }
                                      loading={busyGroupAssignment === group.id}
                                      aria-label={t.scheduling
                                        .confirmPresenceAria.replace(
                                          '{name}', groupName,
                                        )}
                                      onClick={() => confirmGroupPresence(
                                        group.id,
                                        groupName,
                                      )}
                                      style={{ minHeight: 48 }}
                                    >
                                      {t.scheduling.confirmPresenceAction}
                                    </Button>
                                  ) : (
                                    <Button
                                      size="xs"
                                      variant="light"
                                      color="gray"
                                      leftSection={
                                        <IconRefresh
                                          size={14}
                                          aria-hidden="true"
                                        />
                                      }
                                      loading={busyGroupAssignment === group.id}
                                      aria-label={t.scheduling
                                        .undoConfirmationAria.replace(
                                          '{name}', groupName,
                                        )}
                                      onClick={() => undoGroupAssignment(
                                        group.id,
                                      )}
                                      style={{ minHeight: 48 }}
                                    >
                                      {t.scheduling.undoAction}
                                    </Button>
                                  )}
                                  <Button
                                    size="xs"
                                    variant="subtle"
                                    color="orange"
                                    leftSection={
                                      <IconUserX
                                        size={14}
                                        aria-hidden="true"
                                      />
                                    }
                                    aria-label={t.scheduling
                                      .registerAbsenceAria.replace(
                                        '{name}', groupName,
                                      )}
                                    onClick={() => openAbsence(
                                      'group',
                                      group.id,
                                      groupName,
                                    )}
                                    style={{ minHeight: 48 }}
                                  >
                                    {t.scheduling.registerAbsenceAction}
                                  </Button>
                                </Group>
                              </Box>
                            ) : null}
                          </Stack>
                        );
                      })}
                    </Stack>
                  </Card>
                ))}

                {activity.service_roles.length > 0
                  || activity.can_manage_service_roles ? (
                  <Card
                    id="activity-service-roles"
                    withBorder
                    radius="md"
                    padding="md"
                  >
                    <Stack gap="sm">
                      <Group justify="space-between" align="center" wrap="wrap">
                        <Text fw={600} component="h3">
                          {t.scheduling.serviceRolesLabel}
                        </Text>
                        {activity.can_manage_service_roles ? (
                          <Button
                            variant="light"
                            size="xs"
                            leftSection={
                              <IconEdit size={14} aria-hidden="true" />
                            }
                            onClick={openServiceRoles}
                            style={{ minHeight: 48 }}
                          >
                            {t.scheduling.editServiceRolesAction}
                          </Button>
                        ) : null}
                      </Group>
                      {activity.service_roles.length > 0 ? (
                        <ServiceRoleList
                          roles={activity.service_roles}
                          withBorder={false}
                        />
                      ) : (
                        <Text size="sm" c="dimmed">
                          {t.scheduling.serviceRolesEmpty}
                        </Text>
                      )}
                    </Stack>
                  </Card>
                ) : null}

                {activity.scale ? (
                  <Group gap="xs">
                    <Badge variant="light" color="gray" size="lg">
                      {t.scheduling.scaleLabel}: {t.scheduling.exportVersion}{' '}
                      {activity.scale.version} · {activity.scale.status_label}
                    </Badge>
                  </Group>
                ) : null}
              </>
              )
            ) : null}
          </Stack>

          {actionNotice ? (
            <SchedulingActionToast
              message={actionNotice}
              actionLabel={undoTarget
                && actionNotice === t.scheduling.confirmSaved
                ? t.scheduling.undoAction
                : undefined}
              actionAriaLabel={undoTarget
                ? `${t.scheduling.undoAction}: ${undoTarget.name}`
                : undefined}
              onAction={undoTarget
                && actionNotice === t.scheduling.confirmSaved
                ? undoConfirm
                : undefined}
              actionLoading={undoing}
              onClose={() => {
                setActionNotice('');
                setUndoTarget(null);
              }}
            />
          ) : null}
          {actionError ? (
            <SchedulingActionToast
              message={actionError}
              tone="error"
              onClose={() => setActionError('')}
            />
          ) : null}

          <Modal
            opened={serviceRolesOpen}
            onClose={() => setServiceRolesOpen(false)}
            title={t.scheduling.serviceRolesEditTitle}
            size="lg"
            closeButtonProps={{ 'aria-label': t.scheduling.exportClose }}
          >
            <Stack gap="md">
              <ServiceRolesEditor
                roles={serviceRoleDrafts}
                onChange={setServiceRoleDrafts}
              />
              {serviceRoleError ? (
                <Alert color="red">{serviceRoleError}</Alert>
              ) : null}
              <Group justify="flex-end" gap="sm">
                <Button
                  variant="default"
                  onClick={() => setServiceRolesOpen(false)}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.cancelAction}
                </Button>
                <Button
                  onClick={saveServiceRoles}
                  loading={savingServiceRoles}
                  style={{ minHeight: 48 }}
                >
                  {t.scheduling.serviceRolesSaveAction}
                </Button>
              </Group>
            </Stack>
          </Modal>

          <AbsenceNoticeSheet
            opened={absenceTarget !== null}
            target={absenceTarget}
            onClose={() => setAbsenceTarget(null)}
            onSubmit={submitAbsence}
          />
        </Container>
      </Layout>
    </AuthGuard>
  );
}
