import React, { useEffect, useMemo, useState } from 'react';
import { Button, Group, Select } from '@mantine/core';
import { IconCalendarEvent } from '@tabler/icons-react';
import { useRouter } from 'next/router';
import PageHeader from '../components/PageHeader';
import { MonthYearPicker } from '../components/MonthYearPicker';
import SecretaryDashboard from '../components/SecretaryDashboard';
import MemberHome from '../components/MemberHome';
import AdminView from '../components/dashboard/AdminView';
import PastorView from '../components/dashboard/PastorView';
import TreasurerView from '../components/dashboard/TreasurerView';
import GCDashboard from '../components/dashboard/GCDashboard';
import { useAuth, useRoleHelpers } from '../contexts/AuthContext';
import { useIsMobile } from '../hooks/useIsMobile';
import { useLanguage } from '../i18n';
import { isCfoLeaderRestricted, isCfoProfessorRestricted } from '../utils/cfoRoleScope';

const FIRST_YEAR = 2022;

type DashboardView = 'ADMIN' | 'TESOUREIRO' | 'PASTOR';

function buildYears(): number[] {
  const current = new Date().getFullYear();
  const first = Math.min(FIRST_YEAR, current - 4);
  const last = current + 2;
  return Array.from({ length: last - first + 1 }, (_, index) => first + index);
}

function buildMonths() {
  return Array.from({ length: 12 }, (_, index) => ({
    value: String(index + 1),
    label: `${index + 1}`,
  }));
}

function resolveView(isAdmin: boolean, role: string | null): DashboardView | null {
  if (isAdmin) return 'ADMIN';
  if (role === 'TESOUREIRO') return 'TESOUREIRO';
  if (role === 'PASTOR' || role === 'ADMIN_TECNICO') return 'PASTOR';
  return null;
}

export default function DashboardPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const { user, isLoading } = useAuth();
  const { isAdmin, role, cfoOnly } = useRoleHelpers(user);
  const isMobile = useIsMobile();

  const [year, setYear] = useState<number>(() => new Date().getFullYear());
  const [month, setMonth] = useState<number>(() => new Date().getMonth() + 1);
  const [hour, setHour] = useState<number | null>(null);

  const years = useMemo(buildYears, []);
  const months = useMemo(buildMonths, []);
  const view = useMemo(() => resolveView(isAdmin, role ?? null), [isAdmin, role]);

  const staffWithoutChurch = !!user?.is_staff && !user.church;
  const redirectToCfo =
    cfoOnly || isCfoProfessorRestricted(user) || isCfoLeaderRestricted(user);

  useEffect(() => {
    if (isLoading) return;
    if (staffWithoutChurch) {
      router.replace('/admin/churches');
    } else if (user?.role === 'PROFESSOR_CFO' || redirectToCfo) {
      router.replace('/cfo');
    } else if (
      user?.role === 'MUSICO' ||
      user?.role === 'LOUVOR' ||
      user?.role === 'INTERCESSAO' ||
      user?.role === 'PROFESSOR_EBD'
    ) {
      router.replace('/calendar');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoading, user, staffWithoutChurch, redirectToCfo]);

  useEffect(() => {
    setHour(new Date().getHours());
  }, []);

  if (
    staffWithoutChurch ||
    isLoading ||
    user?.role === 'PROFESSOR_CFO' ||
    redirectToCfo
  ) {
    return null;
  }

  // O MEMBRO não é operação da secretaria: `secretary-actions` responde só a
  // PASTOR/SECRETARIA (403), então ele recebe um resumo dos próprios visitantes.
  // O MEMBRO nǜo Ǹ opera��ǜo da secretaria: `secretary-actions` responde s�� a
  // PASTOR/SECRETARIA (403), entǜo ele recebe um resumo dos pr��prios visitantes.
  if (!isAdmin && role === 'MEMBRO') return <MemberHome />;

  const isGcOnly = !isAdmin && (role === 'LIDER_GC' || role === 'LIDER_GERAL_GC');
  if (isGcOnly) {
    const firstName = user?.name?.split(' ')[0] ?? '';
    const greeting = hour === null
      ? t.dashboard.greeting.replace('{name}', firstName)
      : hour < 12
        ? t.dashboardViews.greetingMorning.replace('{name}', firstName)
        : hour < 18
          ? t.dashboardViews.greetingAfternoon.replace('{name}', firstName)
          : t.dashboardViews.greetingEvening.replace('{name}', firstName);
    const competence = `${t.months[month - 1]} ${year}`;
    return (
      <>
        <PageHeader
          title={greeting || t.dashboard.title}
          description={role === 'LIDER_GC' ? 'Seu Grupo de Crescimento' : `Acompanhamento dos Grupos de Crescimento • ${competence}`}
        >
          {role === 'LIDER_GC' ? (
            <Button
              leftSection={<IconCalendarEvent size={16} />}
              onClick={() => router.push('/growth-groups?tab=checkin&open=new')}
            >
              Registrar Encontro
            </Button>
          ) : (
            <MonthYearPicker
              data-testid="dashboard-period"
              label={isMobile ? undefined : `${t.common.month}/${t.dashboard.yearLabel}`}
              year={year}
              month={month}
              onChange={(nextYear, nextMonth) => { setYear(nextYear); setMonth(nextMonth); }}
              size={isMobile ? 'sm' : 'md'}
              w={isMobile ? 170 : 210}
            />
          )}
        </PageHeader>
        <GCDashboard year={year} month={month} />
      </>
    );
  }

  if (!view) return <SecretaryDashboard />;

  const firstName = user?.name?.split(' ')[0] ?? '';
  const greeting = !hour
    ? t.dashboard.greeting.replace('{name}', firstName)
    : hour < 12
      ? t.dashboardViews.greetingMorning.replace('{name}', firstName)
      : hour < 18
        ? t.dashboardViews.greetingAfternoon.replace('{name}', firstName)
        : t.dashboardViews.greetingEvening.replace('{name}', firstName);

  const description =
    view === 'ADMIN'
      ? t.dashboardViews.subtitleAdmin
      : view === 'PASTOR'
        ? t.dashboardViews.subtitlePastor
        : t.dashboardViews.subtitleTreasurer;

  const competence = hour === null ? null : `${t.months[month - 1]} ${year}`;

  return (
    <>
      <PageHeader
        title={greeting || t.dashboard.title}
        description={competence ? `${description} · ${competence}` : description}
      >
        <MonthYearPicker
          data-testid="dashboard-period"
          label={isMobile ? undefined : `${t.common.month}/${t.dashboard.yearLabel}`}
          year={year}
          month={month}
          onChange={(nextYear, nextMonth) => {
            setYear(nextYear);
            setMonth(nextMonth);
          }}
          size={isMobile ? 'sm' : 'md'}
          w={isMobile ? 170 : 210}
        />
      </PageHeader>

      {view === 'ADMIN' ? <AdminView year={year} month={month} /> : null}
      {view === 'TESOUREIRO' ? <TreasurerView year={year} month={month} /> : null}
      {view === 'PASTOR' ? <PastorView year={year} month={month} /> : null}
    </>
  );
}
