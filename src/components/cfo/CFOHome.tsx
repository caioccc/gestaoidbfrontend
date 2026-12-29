import { useEffect, useState } from 'react';
import { Alert, Badge, Button, Card, Group, Loader, Progress, SimpleGrid, Stack, Table, Text, Title } from '@mantine/core';
import Link from 'next/link';
import { cfoApi } from '../../api/cfo';
import { cfoAccessApi, type CFOHomeData } from '../../api/cfoAccess';
import { useCFOTranslation } from '../../i18n/cfo';
import { useLanguage } from '../../i18n';
import { formatDate } from '../../utils/format';
import type { CFONotice } from '../../types';
import PageHeader from '../PageHeader';

export default function CFOHome({ teaching, studying }: { teaching: boolean; studying: boolean }) {
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);
  const [data, setData] = useState<CFOHomeData | null>(null);
  const [notices, setNotices] = useState<CFONotice[]>([]);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    cfoAccessApi.home()
      .then((result) => active && setData(result))
      .catch(() => active && setFailed(true));
    cfoApi.avisos.list({ page_size: 5 })
      .then((result) => active && setNotices(result.results ?? []))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  return (
    <Stack gap="md">
      <PageHeader title={cfo.dashboard} description={cfo.subtitle} />
      {failed && <Alert color="red">{cfo.homeError}</Alert>}
      {!data && !failed && <Loader />}

      {data && teaching && (
        <SimpleGrid cols={{ base: 1, md: 2 }}>
          <Card withBorder radius="md">
            <Group justify="space-between" mb="sm">
              <Title order={5}>{cfo.pendingCalls}</Title>
              <Button component={Link} href="/cfo/chamada" size="xs" variant="light">{cfo.doCall}</Button>
            </Group>
            {data.professor.pending_calls.length === 0 && <Text size="sm" c="dimmed">{cfo.nothingPending}</Text>}
            {data.professor.pending_calls.map((x) => (
              <Text key={x.id} size="sm">{formatDate(x.date)} • {x.turma_name} • {x.title}</Text>
            ))}
          </Card>
          <Card withBorder radius="md">
            <Group justify="space-between" mb="sm">
              <Title order={5}>{cfo.pendingGrades}</Title>
              <Button component={Link} href="/cfo/avaliacoes" size="xs" variant="light">{cfo.doGrades}</Button>
            </Group>
            {data.professor.pending_grades.length === 0 && <Text size="sm" c="dimmed">{cfo.nothingPending}</Text>}
            {data.professor.pending_grades.map((x) => (
              <Group key={x.id} gap="xs" mb={4}>
                <Text size="sm">{x.disciplina} • {x.title} • {x.turma_name}</Text>
                {x.missing > 0 && <Badge color="orange" variant="light">{cfo.missingGrades}: {x.missing}</Badge>}
                {x.unpublished && <Badge color="gray" variant="light">{cfo.unpublished}</Badge>}
              </Group>
            ))}
          </Card>
        </SimpleGrid>
      )}

      {data && studying && data.student.map((item) => (
        <Card key={item.id} withBorder radius="md">
          <Title order={5} mb="sm">{item.turma_name}</Title>
          <Text size="sm">
            {cfo.frequency}: {item.attendance_rate === null ? cfo.noCalls : `${item.attendance_rate}%`}
          </Text>
          {item.attendance_rate !== null && <Progress value={item.attendance_rate} my="xs" />}
          <Table>
            <Table.Tbody>
              {item.grades.map((grade) => (
                <Table.Tr key={grade.disciplina}>
                  <Table.Td>{grade.disciplina}</Table.Td>
                  <Table.Td>{grade.average ?? '—'}</Table.Td>
                  <Table.Td>{grade.status}</Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>
        </Card>
      ))}

      {data && studying && (
        <Card withBorder radius="md">
          <Group justify="space-between" mb="sm">
            <Title order={5}>{cfo.notices}</Title>
            <Button component={Link} href="/cfo/aluno" size="xs" variant="light">{cfo.studentArea}</Button>
          </Group>
          {notices.length === 0 && <Text size="sm" c="dimmed">{cfo.noNotices}</Text>}
          {notices.map((notice) => (
            <Stack key={notice.id} gap={0} mb="xs">
              <Text size="sm" fw={600}>{notice.title}</Text>
              <Text size="xs" c="dimmed" lineClamp={2}>{notice.body}</Text>
            </Stack>
          ))}
        </Card>
      )}
    </Stack>
  );
}
