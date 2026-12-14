import { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Badge,
  Button,
  Card,
  Group,
  Progress,
  Select,
  SimpleGrid,
  Stack,
  Table,
  Tabs,
  Text,
  Title,
} from '@mantine/core';
import { BarChart, DonutChart } from '@mantine/charts';
import {
  IconAlertTriangle,
  IconCertificate,
  IconDownload,
  IconFileText,
  IconUser,
  IconUsersGroup,
} from '@tabler/icons-react';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';
import { YearPicker } from '../../components/MonthYearPicker';
import { enrollmentStatusColor, enrollmentStatusLabel } from '../../components/cfo/status';
import { cfoApi } from '../../api/cfo';
import { useFeedback } from '../../hooks/useFeedback';
import { useIsCompactList } from '../../hooks/useListBreakpoint';
import { useCFOTranslation } from '../../i18n/cfo';
import { useLanguage } from '../../i18n';
import { formatDate } from '../../utils/format';
import type { CFOEnrollment, CFOStudentReport, CFOTurma } from '../../types';

interface ReportRow {
  id: number;
  name: string;
  polo: string;
  curso: string;
  status: string;
  status_display: string;
  students: number;
  lessons: number;
  certificates: number;
}

interface ReportData {
  rows: ReportRow[];
  totals: { students: number; certificates: number; materials: number; notices: number };
  enrollments_by_status: Array<{ status: string; total: number }>;
  alerts: Array<{ enrollment_id: number; student_name: string; turma_name: string; attendance_percent: number; consecutive_absences: number }>;
  certificates: { total: number; by_course?: Array<{ course_name: string; total: number }> };
}

const REPORTABLE_STATUSES = new Set(['DEFERIDO', 'CONCLUIDO']);

function attendanceStatusColor(status?: string | null): string {
  if (status === 'PRESENTE') return 'teal';
  if (status === 'ATRASO') return 'orange';
  if (status === 'FALTA_JUSTIFICADA') return 'yellow';
  if (status === 'FALTA') return 'red';
  return 'gray';
}

export default function CFOReportsPage() {
  const fb = useFeedback();
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);
  const isCompact = useIsCompactList();
  const currentYear = new Date().getFullYear();
  const [turmas, setTurmas] = useState<CFOTurma[]>([]);
  const [turma, setTurma] = useState<string | null>(null);
  const [year, setYear] = useState(currentYear);
  const [data, setData] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [activeTab, setActiveTab] = useState<string | null>('general');
  const [students, setStudents] = useState<CFOEnrollment[]>([]);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [studentData, setStudentData] = useState<CFOStudentReport | null>(null);
  const [studentsLoading, setStudentsLoading] = useState(false);
  const [studentLoading, setStudentLoading] = useState(false);

  useEffect(() => {
    setTurma(null);
    cfoApi.turmas.all({ year }).then(setTurmas).catch((err) => fb.fromError(err));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [year]);

  useEffect(() => {
    setLoading(true);
    cfoApi
      .relatorios.get({ turma: turma || undefined, year })
      .then((res) => setData(res as ReportData))
      .catch((err) => fb.fromError(err))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turma, year]);

  useEffect(() => {
    setStudentId(null);
    setStudentData(null);
    if (!turma) {
      setStudents([]);
      return;
    }
    setStudentsLoading(true);
    cfoApi.matriculas
      .all({ turma })
      .then((rows) => setStudents(rows.filter((item) => REPORTABLE_STATUSES.has(item.status))))
      .catch((err) => fb.fromError(err))
      .finally(() => setStudentsLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turma]);

  useEffect(() => {
    if (!studentId) {
      setStudentData(null);
      return;
    }
    setStudentLoading(true);
    setStudentData(null);
    cfoApi.relatorios
      .student(Number(studentId))
      .then(setStudentData)
      .catch((err) => fb.fromError(err))
      .finally(() => setStudentLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studentId]);

  const turmaOptions = useMemo(() => turmas.map((t) => ({ value: String(t.id), label: `${t.name} · ${t.polo_name}` })), [turmas]);
  const studentOptions = useMemo(
    () => students.map((item) => ({ value: String(item.id), label: `${item.full_name} · ${item.status_display ?? item.status}` })),
    [students],
  );

  const exportPdf = async () => {
    if (activeTab === 'student' && !studentId) return;
    setExporting(true);
    try {
      const blob = activeTab === 'student'
        ? (await cfoApi.relatorios.studentPdf(Number(studentId))) as unknown as Blob
        : (await cfoApi.relatorios.pdf({ turma: turma || undefined, year, type: 'geral' })) as unknown as Blob;
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = activeTab === 'student' ? `relatorio-aluno-${studentId}.pdf` : 'relatorio-cfo.pdf';
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      fb.fromError(err);
    } finally {
      setExporting(false);
    }
  };

  const statusTotal = data?.enrollments_by_status.reduce((acc, item) => acc + item.total, 0) ?? 0;
  const statusChartData = (data?.enrollments_by_status ?? []).map((item) => ({
    name: enrollmentStatusLabel(item.status),
    value: item.total,
    color: enrollmentStatusColor(item.status),
  }));
  const courseChartData = data?.certificates.by_course ?? [];

  return (
    <>
      <PageHeader title={cfo.reports} description={cfo.subtitle}>
        <Group gap="xs" align="flex-end">
          <YearPicker year={year} onChange={setYear} label={cfo.year} />
          <Select
            placeholder={cfo.filterTurma}
            data={turmaOptions}
            clearable
            searchable
            value={turma}
            onChange={setTurma}
            w={240}
          />
          <Button
            px={isCompact ? 'xs' : undefined}
            leftSection={isCompact ? undefined : <IconDownload size={16} />}
            loading={exporting}
            onClick={exportPdf}
            disabled={activeTab === 'student' && !studentId}
            aria-label={activeTab === 'student' ? cfo.reportStudentPdf : cfo.exportPdf}
          >
            {isCompact ? <IconDownload size={16} /> : activeTab === 'student' ? cfo.reportStudentPdf : cfo.exportPdf}
          </Button>
        </Group>
      </PageHeader>

      <Tabs value={activeTab} onChange={setActiveTab} keepMounted={false}>
        <Tabs.List mb="md">
          <Tabs.Tab value="general" leftSection={<IconFileText size={16} />}>
            {cfo.reportTabGeneral}
          </Tabs.Tab>
          <Tabs.Tab value="student" leftSection={<IconUser size={16} />}>
            {cfo.reportTabStudent}
          </Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="general">
      {loading ? (
        <Text size="sm" c="dimmed">{cfo.loading}</Text>
      ) : !data ? (
        <EmptyState icon={<IconFileText size={24} />} title={cfo.noResults} />
      ) : (
        <Stack gap="md">
          <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
            <Card withBorder padding="md" radius="md">
              <Group gap="sm" wrap="nowrap">
                <IconUsersGroup size={20} />
                <Stack gap={0}>
                  <Text size="xs" c="dimmed" tt="uppercase" fw={600}>{cfo.statsAlunos}</Text>
                  <Text fw={700} size="xl">{data.totals.students}</Text>
                </Stack>
              </Group>
            </Card>
            <Card withBorder padding="md" radius="md">
              <Group gap="sm" wrap="nowrap">
                <IconCertificate size={20} />
                <Stack gap={0}>
                  <Text size="xs" c="dimmed" tt="uppercase" fw={600}>{cfo.statsCertificates}</Text>
                  <Text fw={700} size="xl">{data.totals.certificates}</Text>
                </Stack>
              </Group>
            </Card>
            <Card withBorder padding="md" radius="md">
              <Group gap="sm" wrap="nowrap">
                <IconFileText size={20} />
                <Stack gap={0}>
                  <Text size="xs" c="dimmed" tt="uppercase" fw={600}>{cfo.statsMaterials}</Text>
                  <Text fw={700} size="xl">{data.totals.materials}</Text>
                </Stack>
              </Group>
            </Card>
            <Card withBorder padding="md" radius="md">
              <Group gap="sm" wrap="nowrap">
                <IconFileText size={20} />
                <Stack gap={0}>
                  <Text size="xs" c="dimmed" tt="uppercase" fw={600}>{cfo.statsNotices}</Text>
                  <Text fw={700} size="xl">{data.totals.notices}</Text>
                </Stack>
              </Group>
            </Card>
          </SimpleGrid>

          <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
            <Card withBorder padding="md" radius="md">
              <Title order={5} mb="sm">{cfo.byStatus}</Title>
              {statusChartData.length === 0 ? (
                <Text size="sm" c="dimmed">{cfo.noResults}</Text>
              ) : (
                <DonutChart
                  data={statusChartData}
                  size={180}
                  thickness={24}
                  withLabels
                  chartLabel={`${cfo.statsAlunos}: ${statusTotal}`}
                />
              )}
            </Card>

            <Card withBorder padding="md" radius="md">
              <Title order={5} mb="sm">{cfo.statsCertificates}</Title>
              {courseChartData.length === 0 ? (
                <Text size="sm" c="dimmed">{cfo.noResults}</Text>
              ) : (
                <BarChart
                  h={200}
                  data={courseChartData}
                  dataKey="course_name"
                  series={[{ name: 'total', color: 'blue.6' }]}
                  tickLine="y"
                />
              )}
            </Card>
          </SimpleGrid>

          <Card withBorder padding="md" radius="md">
            <Title order={5} mb="sm">{cfo.byStatus}</Title>
            {statusTotal === 0 ? (
              <Text size="sm" c="dimmed">{cfo.noResults}</Text>
            ) : (
              <Stack gap="xs">
                {data.enrollments_by_status.map((item) => (
                  <Group key={item.status} justify="space-between">
                    <Badge color={enrollmentStatusColor(item.status)} variant="light">
                      {enrollmentStatusLabel(item.status)}
                    </Badge>
                    <Group gap="sm" style={{ flex: 1, maxWidth: 320 }}>
                      <Progress
                        value={(item.total / statusTotal) * 100}
                        color={enrollmentStatusColor(item.status)}
                        animated
                        style={{ flex: 1 }}
                      />
                      <Text size="sm" w={40} ta="right">{item.total}</Text>
                    </Group>
                  </Group>
                ))}
              </Stack>
            )}
          </Card>

          <Card withBorder padding="md" radius="md">
            <Title order={5} mb="sm">{cfo.turmas}</Title>
            {data.rows.length === 0 ? (
              <EmptyState variant="center" icon={<IconFileText size={24} />} title={cfo.noResults} />
            ) : (
              <Table striped highlightOnHover>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>{cfo.turmaName}</Table.Th>
                    <Table.Th>{cfo.filterPolo}</Table.Th>
                    <Table.Th>{cfo.filterCurso}</Table.Th>
                    <Table.Th>{cfo.filterStatus}</Table.Th>
                    <Table.Th>{cfo.statsAlunos}</Table.Th>
                    <Table.Th>{cfo.statsLessons}</Table.Th>
                    <Table.Th>{cfo.statsCertificates}</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {data.rows.map((row) => (
                    <Table.Tr key={row.id}>
                      <Table.Td><Text fw={500} size="sm">{row.name}</Text></Table.Td>
                      <Table.Td>{row.polo}</Table.Td>
                      <Table.Td>{row.curso}</Table.Td>
                      <Table.Td>
                        <Badge color={enrollmentStatusColor(row.status)} variant="light">
                          {row.status_display}
                        </Badge>
                      </Table.Td>
                      <Table.Td>{row.students}</Table.Td>
                      <Table.Td>{row.lessons}</Table.Td>
                      <Table.Td>{row.certificates}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
            )}
          </Card>

          <Card withBorder padding="md" radius="md">
            <Group gap="xs" mb="sm">
              <IconAlertTriangle size={18} />
              <Title order={5}>{cfo.evasionAlerts}</Title>
            </Group>
            {data.alerts.length === 0 ? (
              <Text size="sm" c="dimmed">{cfo.noAlerts}</Text>
            ) : (
              <Stack gap="xs">
                {data.alerts.map((alert) => (
                  <Group key={alert.enrollment_id} justify="space-between" wrap="wrap">
                    <Text size="sm" fw={500}>{alert.student_name}</Text>
                    <Text size="xs" c="dimmed">
                      {alert.turma_name} · {cfo.frequency}: {alert.attendance_percent}% · {alert.consecutive_absences} {cfo.consecutiveAbsences}
                    </Text>
                  </Group>
                ))}
              </Stack>
            )}
          </Card>
        </Stack>
      )}
        </Tabs.Panel>

        <Tabs.Panel value="student">
          <Stack gap="md">
            <Card withBorder padding="md" radius="md">
              <Title order={5} mb="sm">{cfo.reportStudentTitle}</Title>
              {!turma ? (
                <Text size="sm" c="dimmed">{cfo.selectTurmaForReport}</Text>
              ) : (
                <>
                  <Select
                    label={cfo.student}
                    placeholder={cfo.selectStudent}
                    data={studentOptions}
                    searchable
                    clearable
                    nothingFoundMessage={cfo.noResults}
                    value={studentId}
                    onChange={setStudentId}
                    disabled={studentsLoading}
                  />
                  {studentsLoading && (
                    <Text size="xs" c="dimmed" mt={4}>{cfo.loading}</Text>
                  )}
                </>
              )}
            </Card>

            {!turma ? null : studentLoading ? (
              <Text size="sm" c="dimmed">{cfo.loading}</Text>
            ) : !studentId ? (
              <EmptyState icon={<IconUser size={24} />} title={cfo.selectStudent} />
            ) : !studentData ? (
              <EmptyState icon={<IconUser size={24} />} title={cfo.noResults} />
            ) : (
              <Stack gap="md">
                <Card withBorder padding="md" radius="md">
                  <Group justify="space-between" align="flex-start" wrap="wrap">
                    <Stack gap={4}>
                      <Group gap="sm">
                        <IconUser size={22} />
                        <Title order={4}>{studentData.enrollment.full_name}</Title>
                      </Group>
                      <Text size="sm" c="dimmed">
                        {studentData.enrollment.turma_name} · {studentData.enrollment.curso_name} · {studentData.enrollment.polo_name}
                      </Text>
                      <Group gap="xs">
                        <Badge color={enrollmentStatusColor(studentData.enrollment.status)} variant="light">
                          {studentData.enrollment.status_display}
                        </Badge>
                        {studentData.enrollment.phone && (
                          <Text size="sm">{studentData.enrollment.phone}</Text>
                        )}
                        {studentData.enrollment.email && (
                          <Text size="sm">{studentData.enrollment.email}</Text>
                        )}
                      </Group>
                    </Stack>
                    <Stack gap={2} align="flex-end">
                      <Text size="xs" c="dimmed">{cfo.reportEnrolledAt}</Text>
                      <Text size="sm" fw={500}>
                        {formatDate(studentData.enrollment.enrolled_at)}
                      </Text>
                    </Stack>
                  </Group>
                </Card>

                <Card withBorder padding="md" radius="md">
                  <Group justify="space-between" mb="sm" wrap="wrap">
                    <Title order={5}>{cfo.reportAttendanceSummary}</Title>
                    <Badge
                      color={studentData.report.summary.is_below_minimum ? 'red' : 'teal'}
                      variant="light"
                    >
                      {studentData.report.summary.attendance_percent}% · {cfo.reportMinimum} {studentData.report.summary.min_attendance_percent}%
                    </Badge>
                  </Group>
                  <SimpleGrid cols={{ base: 2, sm: 4 }} spacing="sm">
                    <Card withBorder padding="sm" radius="md">
                      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>{cfo.statsLessons}</Text>
                      <Text fw={700} size="xl">{studentData.report.summary.total_lessons}</Text>
                    </Card>
                    <Card withBorder padding="sm" radius="md">
                      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>{cfo.attendanceCount}</Text>
                      <Text fw={700} size="xl">{studentData.report.summary.presence_count}</Text>
                    </Card>
                    <Card withBorder padding="sm" radius="md">
                      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>{cfo.reportAbsences}</Text>
                      <Text fw={700} size="xl">{studentData.report.summary.absence_count}</Text>
                    </Card>
                    <Card withBorder padding="sm" radius="md">
                      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>{cfo.frequency}</Text>
                      <Text fw={700} size="xl">{studentData.report.summary.attendance_percent}%</Text>
                    </Card>
                  </SimpleGrid>
                  <Text size="sm" c="dimmed" mt="sm">
                    {studentData.report.summary.late_count} {cfo.reportLate} · {studentData.report.summary.justified_count} {cfo.reportJustified} · {studentData.report.summary.unrecorded_count} {cfo.reportUnrecorded}
                  </Text>
                  {(studentData.report.summary.is_below_minimum || studentData.report.summary.consecutive_absences >= 2) && (
                    <Alert color="yellow" variant="light" mt="sm" icon={<IconAlertTriangle size={16} />}>
                      <Stack gap={2}>
                        {studentData.report.summary.is_below_minimum && (
                          <Text size="sm">{cfo.reportBelowMinimum}</Text>
                        )}
                        {studentData.report.summary.consecutive_absences >= 2 && (
                          <Text size="sm">
                            {studentData.report.summary.consecutive_absences} {cfo.consecutiveAbsences}
                          </Text>
                        )}
                      </Stack>
                    </Alert>
                  )}
                </Card>

                <Card withBorder padding="md" radius="md">
                  <Title order={5} mb="sm">{cfo.reportStudentData}</Title>
                  <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="sm">
                    <Stack gap={0}>
                      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>{cfo.cpf}</Text>
                      <Text size="sm" fw={500}>{studentData.enrollment.cpf || '—'}</Text>
                    </Stack>
                    <Stack gap={0}>
                      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>{cfo.phone}</Text>
                      <Text size="sm" fw={500}>{studentData.enrollment.phone || '—'}</Text>
                    </Stack>
                    <Stack gap={0}>
                      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>{cfo.email}</Text>
                      <Text size="sm" fw={500}>{studentData.enrollment.email || '—'}</Text>
                    </Stack>
                    <Stack gap={0}>
                      <Text size="xs" c="dimmed" tt="uppercase" fw={600}>{cfo.birthDate}</Text>
                      <Text size="sm" fw={500}>
                        {studentData.enrollment.birth_date ? formatDate(studentData.enrollment.birth_date) : '—'}
                      </Text>
                    </Stack>
                  </SimpleGrid>
                </Card>

                <Card withBorder padding="md" radius="md">
                  <Title order={5} mb="sm">{cfo.reportLessonHistory}</Title>
                  {studentData.report.lessons.length === 0 ? (
                    <Text size="sm" c="dimmed">{cfo.reportNoLessons}</Text>
                  ) : isCompact ? (
                    <Stack gap="sm">
                      {studentData.report.lessons.map((lesson) => (
                        <Stack key={lesson.id} gap={2}>
                          <Group justify="space-between" wrap="nowrap">
                            <Text size="sm" fw={500}>{lesson.title}</Text>
                            <Badge color={attendanceStatusColor(lesson.status)} variant="light">
                              {lesson.status_display || cfo.reportUnrecorded}
                            </Badge>
                          </Group>
                          <Text size="xs" c="dimmed">
                            {formatDate(lesson.date)}{lesson.topic ? ` · ${lesson.topic}` : ''}
                          </Text>
                          {lesson.justification && (
                            <Text size="xs">{lesson.justification}</Text>
                          )}
                        </Stack>
                      ))}
                    </Stack>
                  ) : (
                    <Table striped highlightOnHover>
                      <Table.Thead>
                        <Table.Tr>
                          <Table.Th>{cfo.lessonDate}</Table.Th>
                          <Table.Th>{cfo.lessonTitle}</Table.Th>
                          <Table.Th>{cfo.status}</Table.Th>
                          <Table.Th>{cfo.justification}</Table.Th>
                        </Table.Tr>
                      </Table.Thead>
                      <Table.Tbody>
                        {studentData.report.lessons.map((lesson) => (
                          <Table.Tr key={lesson.id}>
                            <Table.Td>{formatDate(lesson.date)}</Table.Td>
                            <Table.Td>
                              <Text size="sm" fw={500}>{lesson.title}</Text>
                              {lesson.topic && (
                                <Text size="xs" c="dimmed">{lesson.topic}</Text>
                              )}
                            </Table.Td>
                            <Table.Td>
                              <Badge color={attendanceStatusColor(lesson.status)} variant="light">
                                {lesson.status_display || cfo.reportUnrecorded}
                              </Badge>
                            </Table.Td>
                            <Table.Td>{lesson.justification || '—'}</Table.Td>
                          </Table.Tr>
                        ))}
                      </Table.Tbody>
                    </Table>
                  )}
                </Card>

                <Card withBorder padding="md" radius="md">
                  <Group gap="xs" mb="sm">
                    <IconCertificate size={18} />
                    <Title order={5}>{cfo.certificates}</Title>
                  </Group>
                  {studentData.certificates.length === 0 ? (
                    <Text size="sm" c="dimmed">{cfo.reportNoCertificates}</Text>
                  ) : (
                    <Stack gap="xs">
                      {studentData.certificates.map((certificate) => (
                        <Group key={certificate.id} justify="space-between" wrap="wrap">
                          <Stack gap={0}>
                            <Text size="sm" fw={500}>{certificate.course_name}</Text>
                            <Text size="xs" c="dimmed">
                              {formatDate(certificate.completion_date)} · {cfo.validationCode}: {certificate.validation_code}
                            </Text>
                          </Stack>
                          <Badge
                            color={certificate.status === 'EMITIDO' ? 'teal' : 'gray'}
                            variant="light"
                          >
                            {certificate.status_display}
                          </Badge>
                        </Group>
                      ))}
                    </Stack>
                  )}
                </Card>
              </Stack>
            )}
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </>
  );
}

