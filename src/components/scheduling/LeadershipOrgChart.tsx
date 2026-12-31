import React from 'react';
import Link from 'next/link';
import { Avatar, Stack, Text } from '@mantine/core';
import { IconHeartHandshake, IconUsers } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';
import type { SchedulingDepartment } from '../../types/scheduling';

interface LeadershipOrgChartProps {
  departments: SchedulingDepartment[];
}

/**
 * Visão geral das lideranças da igreja por departamento: liderança do
 * departamento e lideranças de cada grupo em cartões iguais, no mesmo
 * padrão visual da prévia da lista de departamentos. O atalho leva à
 * Estrutura do departamento, onde os grupos e suas lideranças são geridos.
 */
export default function LeadershipOrgChart({
  departments,
}: LeadershipOrgChartProps) {
  const { t } = useLanguage();
  const activeDepartments = departments.filter(
    (department) => department.active !== false,
  );

  return (
    <section
      className="sched-card sched-settings-card"
      aria-label={t.scheduling.orgChartTitle}
    >
      <div className="sched-card-body">
        <Stack gap="sm">
          <div className="sched-org-heading">
            <span className="sched-org-heading-icon" aria-hidden="true">
              <IconHeartHandshake size={18} />
            </span>
            <h2 className="sched-card-title">{t.scheduling.orgChartTitle}</h2>
          </div>

          {activeDepartments.length === 0 ? (
            <Text size="sm" c="dimmed">
              {t.scheduling.departmentsEmptyTitle}
            </Text>
          ) : (
            <div className="sched-org-dept-grid">
              {activeDepartments.map((department) => {
                const leaders = department.leaders ?? [];
                const teams = (department.teams ?? []).filter(
                  (team) => team.is_active !== false,
                );
                return (
                  <article
                    key={department.id}
                    className="sched-org-dept-card"
                    aria-label={department.name}
                    style={{
                      borderTopColor: department.color || 'var(--line)',
                    }}
                  >
                    <div className="sched-org-dept-head">
                      <span className="sched-org-dept-title">
                        <span
                          className="sched-org-dot"
                          style={{
                            backgroundColor: department.color || 'var(--primary)',
                          }}
                          aria-hidden="true"
                        />
                        {department.name}
                      </span>
                      <Link
                        href={`/escalas/departamento/${department.id}?tab=structure`}
                        className="sched-btn sched-btn--ghost sched-btn--sm"
                        aria-label={
                          `${t.scheduling.departmentOpenAction}: ${department.name}`
                        }
                        style={{ minHeight: 48, textDecoration: 'none' }}
                      >
                        {t.scheduling.departmentOpenAction}
                      </Link>
                    </div>

                    <div className="sched-org-leadership-box">
                      <span className="sched-org-leadership-label">
                        <IconHeartHandshake size={15} aria-hidden="true" />
                        {t.scheduling.departmentLeadershipLabel}
                      </span>
                      {leaders.length > 0 ? (
                        <div className="sched-org-leaders">
                          {leaders.map((leader) => (
                            <span key={leader.id} className="sched-org-leader">
                              <Avatar
                                size={28}
                                radius="xl"
                                src={leader.photo_url || undefined}
                                name={leader.name}
                                alt=""
                                aria-hidden="true"
                              />
                              {leader.name}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <Text size="xs" c="dimmed">
                          {t.scheduling.groupLeadershipNone}
                        </Text>
                      )}
                    </div>

                    {teams.length > 0 ? (
                      <ul className="sched-org-teams">
                        {teams.map((team) => {
                          const teamLeaders = team.leaders ?? [];
                          return (
                            <li key={team.id} className="sched-org-team">
                              <span className="sched-org-team-name">
                                <IconUsers size={14} aria-hidden="true" />
                                {team.name}
                              </span>
                              {teamLeaders.length > 0 ? (
                                <span className="sched-org-leaders">
                                  {teamLeaders.map((leader) => (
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
                              ) : (
                                <Text size="xs" c="dimmed">
                                  {t.scheduling.groupLeadershipNone}
                                </Text>
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </Stack>
      </div>
    </section>
  );
}
