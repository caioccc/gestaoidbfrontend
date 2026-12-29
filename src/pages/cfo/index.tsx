import React, { useEffect, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import {
  IconAlertTriangle,
  IconBooks,
  IconCalendarEvent,
  IconCertificate,
  IconClipboardList,
  IconFileText,
  IconMapPin,
  IconSchool,
  IconSpeakerphone,
  IconUsersGroup,
} from '@tabler/icons-react';
import Link from 'next/link';
import CFOHome from '../../components/cfo/CFOHome';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';
import { YearPicker } from '../../components/MonthYearPicker';
import { SkeletonKpiRow } from '../../components/LoadingSkeleton';
import { cfoApi } from '../../api/cfo';
import { useAuth, useRoleHelpers } from '../../contexts/AuthContext';
import { useCFOTranslation } from '../../i18n/cfo';
import { useLanguage } from '../../i18n';
import { useFeedback } from '../../hooks/useFeedback';
import type { CFODashboard } from '../../types';

function StatCard({
  label,
  value,
  icon,
  href,
}: {
  label: string;
  value: number;
  icon: React.ReactNode;
  href?: string;
}) {
  const content = (
    <Paper withBorder p="md" radius="md" h="100%">
      <Group gap="sm" wrap="nowrap">
        <ThemeIcon size="lg" variant="light" color="blue">
          {icon}
        </ThemeIcon>
        <Stack gap={0} style={{ minWidth: 0 }}>
          <Text size="xs" c="dimmed" fw={600} tt="uppercase" lineClamp={1}>
            {label}
          </Text>
          <Text fw={700} size="xl">
            {value}
          </Text>
        </Stack>
      </Group>
    </Paper>
  );
  if (!href) return content;
  return <Link href={href} style={{ textDecoration: 'none', color: 'inherit' }}>{content}</Link>;
}

export default function CFOHomePage() {
  const { user } = useAuth();
  const { canManageCfo, isCfoStaff, isCfoStudent } = useRoleHelpers(user);
  // Direção e liderança seguem no painel geral; professor e aluno veem o que é deles
  if (user && !canManageCfo) {
    return <CFOHome teaching={isCfoStaff} studying={isCfoStudent} />;
  }
  return <CFODashboardPage />;
}

function CFODashboardPage() {
  const { user } = useAuth();
  const { canManageCfo, isCfoStudent } = useRoleHelpers(user);
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);
  const fb = useFeedback();
  const [data, setData] = useState<CFODashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(currentYear);

  useEffect(() => {
    let active = true;
    setLoading(true);
    cfoApi
      .dashboard({ year })
      .then((result) => {
        if (active) setData(result);
      })
      .catch((err) => {
        if (active) fb.fromError(err);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  const stats = data?.stats;

  return (
    <>
      <PageHeader title={cfo.dashboard} description={cfo.subtitle}>
        <Group gap="xs" align="flex-end">
          <YearPicker year={year} onChange={setYear} label={cfo.year} />
          {isCfoStudent && (
            <Button component={Link} href="/cfo/aluno" variant="light">
              {cfo.studentArea}
            </Button>
          )}
        </Group>
      </PageHeader>

      {loading && <SkeletonKpiRow count={6} />}

      {!loading && stats && (
        <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing="sm" mb="lg">
          <StatCard label={cfo.statsAlunos} value={stats.alunos} icon={<IconUsersGroup size={20} />} href={canManageCfo ? '/cfo/matriculas' : undefined} />
          <StatCard label={cfo.statsTurmas} value={stats.turmas} icon={<IconSchool size={20} />} href="/cfo/academico" />
          <StatCard label={cfo.statsPolos} value={stats.polos} icon={<IconMapPin size={20} />} href="/cfo/academico" />
          <StatCard label={cfo.statsPending} value={stats.matriculas_pendentes} icon={<IconClipboardList size={20} />} href={canManageCfo ? '/cfo/matriculas?status=PENDENTE' : undefined} />
          <StatCard label={cfo.statsLessons} value={stats.aulas} icon={<IconCalendarEvent size={20} />} href={canManageCfo ? '/cfo/chamada' : undefined} />
          <StatCard label={cfo.statsMaterials} value={stats.materiais} icon={<IconFileText size={20} />} href="/cfo/materiais" />
          <StatCard label={cfo.statsNotices} value={stats.avisos} icon={<IconSpeakerphone size={20} />} href="/cfo/avisos" />
          <StatCard label={cfo.statsCertificates} value={stats.certificados} icon={<IconCertificate size={20} />} href="/cfo/certificados" />
          <StatCard label={cfo.statsTurmas} value={stats.turmas_abertas} icon={<IconBooks size={20} />} href="/cfo/academico" />
        </SimpleGrid>
      )}

      <SimpleGrid cols={{ base: 1, lg: 2 }} spacing="md">
        <Card withBorder radius="md" padding="md">
          <Group justify="space-between" mb="sm">
            <Title order={5}>{cfo.upcomingLessons}</Title>
            {canManageCfo && (
              <Button component={Link} href="/cfo/chamada" size="xs" variant="subtle">
                {cfo.attendance}
              </Button>
            )}
          </Group>
          {!data || data.upcoming_lessons.length === 0 ? (
            <EmptyState variant="center" icon={<IconCalendarEvent size={24} />} title={cfo.noUpcoming} />
          ) : (
            <Stack gap="xs">
              {data.upcoming_lessons.map((lesson) => (
                <Paper key={lesson.id} withBorder p="sm" radius="sm">
                  <Group justify="space-between" wrap="nowrap" align="flex-start">
                    <Stack gap={2} style={{ minWidth: 0 }}>
                      <Text fw={600} size="sm" lineClamp={1}>{lesson.title}</Text>
                      <Text size="xs" c="dimmed" lineClamp={1}>
                        {lesson.turma} · {lesson.polo} · {lesson.curso}
                      </Text>
                    </Stack>
                    <Badge variant="light">{new Date(`${lesson.date}T00:00:00`).toLocaleDateString()}</Badge>
                  </Group>
                </Paper>
              ))}
            </Stack>
          )}
        </Card>

        <Card withBorder radius="md" padding="md">
          <Group justify="space-between" mb="sm">
            <Title order={5}>{cfo.evasionAlerts}</Title>
            {canManageCfo && (
              <Button component={Link} href="/cfo/relatorios" size="xs" variant="subtle">
                {cfo.reports}
              </Button>
            )}
          </Group>
          {!data || data.alerts.length === 0 ? (
            <EmptyState variant="center" icon={<IconAlertTriangle size={24} />} title={cfo.noAlerts} color="green" />
          ) : (
            <Stack gap="xs">
              {data.alerts.map((alert) => (
                <Alert
                  key={alert.enrollment_id}
                  color="orange"
                  variant="light"
                  icon={<IconAlertTriangle size={18} />}
                  title={alert.student_name}
                >
                  <Text size="xs">
                    {alert.turma_name} · {cfo.frequency}: {alert.attendance_percent}% · {alert.consecutive_absences} {cfo.consecutiveAbsences}
                  </Text>
                </Alert>
              ))}
            </Stack>
          )}
        </Card>
      </SimpleGrid>
    </>
  );
}

