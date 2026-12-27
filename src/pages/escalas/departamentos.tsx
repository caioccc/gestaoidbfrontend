import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Alert,
  Button,
  Card,
  Container,
  Group,
  Loader,
  Stack,
  Text,
} from '@mantine/core';
import {
  IconArrowRight,
  IconChevronDown,
  IconChevronRight,
  IconRefresh,
  IconUsers,
} from '@tabler/icons-react';
import AuthGuard from '../../components/AuthGuard';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import DepartmentStructurePreview from '../../components/scheduling/DepartmentStructurePreview';
import SchedulingEmptyState from '../../components/scheduling/SchedulingEmptyState';
import SchedulingModuleNav from '../../components/scheduling/SchedulingModuleNav';
import {
  schedulingApi,
  schedulingListItems,
  toSchedulingApiError,
} from '../../api/scheduling';
import { useLanguage } from '../../i18n';
import type { SchedulingDepartment } from '../../types/scheduling';

export default function EscalasDepartamentosPage() {
  const { t } = useLanguage();
  const [departments, setDepartments] = useState<SchedulingDepartment[]>([]);
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState(false);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({});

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
          />

          <SchedulingModuleNav />

          <Stack gap="md" mt="md">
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
                  onClick={() => setReloadKey((value) => value + 1)}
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

            {!loading && !denied && !error && departments.length > 0 ? (
              <Stack gap="sm">
                {departments.map((department) => {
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
          </Stack>
        </Container>
      </Layout>
    </AuthGuard>
  );
}
