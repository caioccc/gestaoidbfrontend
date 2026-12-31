import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  Group,
  Progress,
  SimpleGrid,
  Stack,
  Tabs,
  Text,
  Title,
} from '@mantine/core';
import {
  IconCertificate,
  IconChartBar,
  IconDownload,
  IconEye,
  IconFileText,
  IconSchool,
  IconSpeakerphone,
} from '@tabler/icons-react';
import PageHeader from '../../components/PageHeader';
import EmptyState from '../../components/EmptyState';
import { ListPagination } from '../../components/ListPagination';
import { useCFOList } from '../../components/cfo/useCFOList';
import { cfoApi } from '../../api/cfo';
import { useFeedback } from '../../hooks/useFeedback';
import { useCFOTranslation } from '../../i18n/cfo';
import { useLanguage } from '../../i18n';
import { absoluteUrl } from '../../utils/share';
import type { CFOEnrollment, CFOMaterial, CFONotice, CFOCertificate, CFOStudentBulletin } from '../../types';

export default function CFOStudentPage() {
  const fb = useFeedback();
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);

  const [enrollments, setEnrollments] = useState<CFOEnrollment[]>([]);
  const [loading, setLoading] = useState(true);
  const [bulletins, setBulletins] = useState<CFOStudentBulletin[]>([]);
  const [bulletinsLoading, setBulletinsLoading] = useState(true);

  const materials = useCFOList<CFOMaterial>((p) => cfoApi.materiais.list(p));
  const notices = useCFOList<CFONotice>((p) => cfoApi.avisos.list(p));
  const certificates = useCFOList<CFOCertificate>((p) => cfoApi.certificados.list(p));

  useEffect(() => {
    cfoApi.matriculas
      .mine()
      .then((data) => {
        setEnrollments(data);
        return Promise.all(
          data.map((item) =>
            cfoApi.matriculas
              .boletim(item.id)
              .catch(() => null),
          ),
        );
      })
      .then((data) => {
        setBulletins(data.filter((item): item is CFOStudentBulletin => item !== null));
      })
      .catch((err) => fb.fromError(err))
      .finally(() => {
        setLoading(false);
        setBulletinsLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const markRead = async (id: number) => {
    try {
      await cfoApi.avisos.markRead(id);
      notices.reload();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const pagination = (state: {
    page: number;
    setPage: (next: number) => void;
    pageSize: number;
    changePageSize: (next: number) => void;
    total: number;
    totalPages: number;
    rangeStart: number;
    rangeEnd: number;
  }) => (
    <ListPagination
      page={state.page}
      onPageChange={state.setPage}
      pageSize={state.pageSize}
      onPageSizeChange={state.changePageSize}
      total={state.total}
      totalPages={state.totalPages}
      rangeStart={state.rangeStart}
      rangeEnd={state.rangeEnd}
    />
  );

  return (
    <>
      <PageHeader title={cfo.studentArea} description={cfo.subtitle} />

      <Card withBorder radius="md" padding="md" mb="md">
        <Group gap="xs" mb="sm">
          <IconSchool size={18} />
          <Title order={5}>{cfo.myCourses}</Title>
        </Group>
        {loading ? (
          <Text size="sm" c="dimmed">{cfo.loading}</Text>
        ) : enrollments.length === 0 ? (
          <EmptyState variant="center" icon={<IconSchool size={24} />} title={cfo.noStudentEnrollment} />
        ) : (
          <SimpleGrid cols={{ base: 1, md: 2 }} spacing="sm">
            {enrollments.map((item) => (
              <Card key={item.id} withBorder padding="sm" radius="sm">
                <Group justify="space-between" wrap="nowrap">
                  <Text fw={600} size="sm" lineClamp={1}>{item.curso_name}</Text>
                  <Badge variant="light">{item.status_display ?? item.status}</Badge>
                </Group>
                <Text size="xs" c="dimmed">{item.turma_name} · {item.polo_name}</Text>
                <Text size="xs" mt="xs">{cfo.myFrequency}: {item.attendance_percent}%</Text>
                <Progress value={item.attendance_percent} mt={4} />
                {item.is_eligible_for_certificate && (
                  <Badge mt="xs" color="green" variant="light">{cfo.certificateValid}</Badge>
                )}
              </Card>
            ))}
          </SimpleGrid>
        )}
      </Card>

      <Tabs defaultValue="bulletin">
        <Tabs.List mb="md">
          <Tabs.Tab value="bulletin" leftSection={<IconChartBar size={16} />}>{cfo.bulletin}</Tabs.Tab>
          <Tabs.Tab value="materials" leftSection={<IconFileText size={16} />}>{cfo.materials}</Tabs.Tab>
          <Tabs.Tab value="notices" leftSection={<IconSpeakerphone size={16} />}>{cfo.notices}</Tabs.Tab>
          <Tabs.Tab value="certificates" leftSection={<IconCertificate size={16} />}>{cfo.certificates}</Tabs.Tab>
        </Tabs.List>

        <Tabs.Panel value="bulletin">
          <Stack gap="sm">
            {bulletinsLoading ? (
              <Text size="sm" c="dimmed">{cfo.loading}</Text>
            ) : bulletins.length === 0 ? (
              <EmptyState icon={<IconChartBar size={24} />} title={cfo.noResults} />
            ) : (
              bulletins.map((bulletin) => {
                const item = bulletin.enrollment;
                return (
                  <Card key={item.id} withBorder padding="md" radius="md">
                    <Group justify="space-between" wrap="nowrap" mb="sm">
                      <Stack gap={0}>
                        <Text fw={600}>{item.curso_name}</Text>
                        <Text size="xs" c="dimmed">{item.turma_name} · {item.polo_name}</Text>
                      </Stack>
                      <Stack gap={0} align="flex-end">
                        <Text size="xs" c="dimmed">{cfo.cra}</Text>
                        <Text fw={700} size="lg">
                          {bulletin.summary.cra == null ? '-' : Number(bulletin.summary.cra).toFixed(2)}
                        </Text>
                      </Stack>
                    </Group>
                    <Group gap="xs" mb="sm">
                      <Badge variant="light">
                        {cfo.disciplinesWithGrades}: {bulletin.summary.disciplines_with_grades}
                      </Badge>
                      <Badge variant="light" color={bulletin.summary.pending_disciplines ? 'orange' : 'gray'}>
                        {cfo.pendingDisciplines}: {bulletin.summary.pending_disciplines}
                      </Badge>
                    </Group>
                    <Stack gap="xs">
                      {bulletin.disciplines.length === 0 ? (
                        <Text size="sm" c="dimmed">{cfo.noDisciplines}</Text>
                      ) : (
                        bulletin.disciplines.map((discipline) => (
                          <Card key={discipline.offering_id} withBorder padding="sm" radius="sm">
                            <Group justify="space-between" wrap="nowrap">
                              <Stack gap={0} style={{ minWidth: 0 }}>
                                <Text fw={500} size="sm" lineClamp={1}>{discipline.disciplina_name}</Text>
                                <Text size="xs" c="dimmed" lineClamp={1}>
                                  {discipline.professor_name || cfo.none} · {discipline.assessments_count} {cfo.assessments}
                                </Text>
                              </Stack>
                              <Group gap="xs" wrap="nowrap">
                                <Text fw={600} size="sm">
                                  {discipline.average == null ? '-' : Number(discipline.average).toFixed(2)}
                                </Text>
                                <Badge size="xs" color={disciplineStatusColor(discipline.status)} variant="light">
                                  {discipline.status_display}
                                </Badge>
                              </Group>
                            </Group>
                            {discipline.assessments.length > 0 && (
                              <Stack gap={4} mt="xs">
                                {discipline.assessments.map((assessment) => (
                                  <Group key={assessment.id} justify="space-between" wrap="nowrap">
                                    <Text size="xs" c="dimmed" lineClamp={1} style={{ flex: 1 }}>
                                      {assessment.title}
                                    </Text>
                                    <Text size="xs" fw={500}>
                                      {assessment.value == null ? '-' : Number(assessment.value).toFixed(2)}
                                    </Text>
                                  </Group>
                                ))}
                              </Stack>
                            )}
                          </Card>
                        ))
                      )}
                    </Stack>
                  </Card>
                );
              })
            )}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="materials">
          <Stack gap="xs">
            {materials.loading ? (
              <Text size="sm" c="dimmed">{cfo.loading}</Text>
            ) : materials.items.length === 0 ? (
              <EmptyState icon={<IconFileText size={24} />} title={cfo.noResults} />
            ) : (
              materials.items.map((item) => (
                <Card key={item.id} withBorder padding="sm" radius="md">
                  <Group justify="space-between" wrap="nowrap">
                    <Stack gap={0} style={{ minWidth: 0 }}>
                      <Text fw={500} size="sm" lineClamp={1}>{item.title}</Text>
                      <Text size="xs" c="dimmed" lineClamp={1}>{item.curso_name || cfo.all} · {item.turma_name || cfo.all}</Text>
                    </Stack>
                    {item.file_url && (
                      <Button component="a" href={item.file_url} target="_blank" rel="noopener noreferrer" variant="light" size="xs" leftSection={<IconDownload size={14} />}>
                        {cfo.download}
                      </Button>
                    )}
                  </Group>
                </Card>
              ))
            )}
            {pagination(materials.pagination)}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="notices">
          <Stack gap="xs">
            {notices.loading ? (
              <Text size="sm" c="dimmed">{cfo.loading}</Text>
            ) : notices.items.length === 0 ? (
              <EmptyState icon={<IconSpeakerphone size={24} />} title={cfo.noResults} />
            ) : (
              notices.items.map((item) => (
                <Card key={item.id} withBorder padding="sm" radius="md">
                  <Group justify="space-between" wrap="nowrap">
                    <Text fw={item.is_read ? 500 : 700} size="sm" lineClamp={1}>{item.title}</Text>
                    <Group gap="xs">
                      <Badge size="xs" variant="light">{item.priority}</Badge>
                      {!item.is_read && (
                        <Button size="compact-xs" variant="subtle" leftSection={<IconEye size={12} />} onClick={() => markRead(item.id)}>
                          {cfo.markRead}
                        </Button>
                      )}
                    </Group>
                  </Group>
                  <Text size="xs" c="dimmed" mt={4}>{item.body}</Text>
                  <Text size="xs" c="dimmed" mt={4}>{new Date(item.published_at).toLocaleDateString()} · {item.audience_display ?? item.audience}</Text>
                </Card>
              ))
            )}
            {pagination(notices.pagination)}
          </Stack>
        </Tabs.Panel>

        <Tabs.Panel value="certificates">
          <Stack gap="xs">
            {certificates.loading ? (
              <Text size="sm" c="dimmed">{cfo.loading}</Text>
            ) : certificates.items.length === 0 ? (
              <EmptyState icon={<IconCertificate size={24} />} title={cfo.noResults} />
            ) : (
              certificates.items.map((item) => (
                <Card key={item.id} withBorder padding="sm" radius="md">
                  <Group justify="space-between" wrap="nowrap">
                    <Stack gap={0}>
                      <Text fw={600} size="sm" lineClamp={1}>{item.course_name}</Text>
                      <Text size="xs" c="dimmed">{cfo.validationCode}: {item.validation_code}</Text>
                    </Stack>
                    <Button component="a" href={absoluteUrl(`/validar-cfo/${item.validation_code}`)} target="_blank" rel="noopener noreferrer" size="xs" variant="light">
                      {cfo.validateCertificate}
                    </Button>
                  </Group>
                </Card>
              ))
            )}
            {pagination(certificates.pagination)}
          </Stack>
        </Tabs.Panel>
      </Tabs>
    </>
  );
}

function disciplineStatusColor(status: string) {
  if (status === 'APROVADO') return 'green';
  if (status === 'REPROVADO') return 'red';
  if (status === 'EM_ANDAMENTO') return 'blue';
  return 'gray';
}


