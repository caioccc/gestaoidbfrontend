import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import {
  Badge,
  Button,
  Card,
  Center,
  Container,
  Group,
  Loader,
  Stack,
  Text,
  ThemeIcon,
  Title,
} from '@mantine/core';
import { IconCertificate, IconCheck, IconX } from '@tabler/icons-react';
import { cfoApi } from '../../api/cfo';
import { useCFOTranslation } from '../../i18n/cfo';
import { useLanguage } from '../../i18n';
import type { CFOCertificate } from '../../types';

type PublicCertificate = Partial<CFOCertificate> & { is_valid?: boolean };

export default function ValidateCFOCertificatePage() {
  const router = useRouter();
  const { locale } = useLanguage();
  const cfo = useCFOTranslation(locale);
  const [data, setData] = useState<PublicCertificate | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const code = router.query.code && !Array.isArray(router.query.code) ? router.query.code : null;

  useEffect(() => {
    if (!code) return;
    setLoading(true);
    setNotFound(false);
    cfoApi.certificados
      .validate(code)
      .then(setData)
      .catch((err) => {
        setData(null);
        if (err?.response?.status === 404) setNotFound(true);
      })
      .finally(() => setLoading(false));
  }, [code]);

  const valid = !!data && data.is_valid !== false && data.status !== 'CANCELADO';

  return (
    <Container size="sm" py="xl">
      <Stack align="center" gap="lg">
        <ThemeIcon size={64} radius="xl" variant="light" color="blue">
          <IconCertificate size={36} />
        </ThemeIcon>
        <Stack gap={4} align="center">
          <Title order={2} ta="center">{cfo.validateCertificate}</Title>
          <Text c="dimmed" size="sm" ta="center">{cfo.subtitle}</Text>
        </Stack>

        {loading ? (
          <Center h={160}><Loader /></Center>
        ) : notFound ? (
          <Card withBorder radius="md" padding="xl" w="100%">
            <Stack align="center" gap="sm">
              <ThemeIcon size={48} radius="xl" color="red" variant="light"><IconX size={26} /></ThemeIcon>
              <Text fw={600}>{cfo.notFound}</Text>
              <Text size="sm" c="dimmed">{cfo.invalidCode}</Text>
            </Stack>
          </Card>
        ) : data ? (
          <Card withBorder radius="md" padding="xl" w="100%">
            <Stack gap="sm">
              <Group justify="space-between">
                <Badge color={valid ? 'green' : 'red'} variant="light" leftSection={valid ? <IconCheck size={12} /> : <IconX size={12} />}>
                  {valid ? cfo.certificateValid : cfo.certificateInvalid}
                </Badge>
                <Text size="xs" c="dimmed" ff="monospace">{data.validation_code}</Text>
              </Group>
              <Text fw={700} size="lg">{data.student_name}</Text>
              <Text size="sm">{data.course_name}</Text>
              <Stack gap={4}>
                <Group justify="space-between"><Text size="sm" c="dimmed">{cfo.filterPolo}</Text><Text size="sm">{data.polo_name}</Text></Group>
                <Group justify="space-between"><Text size="sm" c="dimmed">{cfo.hours}</Text><Text size="sm">{data.workload_hours ?? '-'}h</Text></Group>
                <Group justify="space-between"><Text size="sm" c="dimmed">{cfo.period}</Text><Text size="sm">{data.period || '-'}</Text></Group>
                <Group justify="space-between"><Text size="sm" c="dimmed">{cfo.frequency}</Text><Text size="sm">{data.attendance_percent ?? 0}%</Text></Group>
                <Group justify="space-between"><Text size="sm" c="dimmed">{cfo.completionDate}</Text><Text size="sm">{data.completion_date ? new Date(`${data.completion_date}T00:00:00`).toLocaleDateString() : '-'}</Text></Group>
              </Stack>
            </Stack>
          </Card>
        ) : null}

        <Button variant="subtle" onClick={() => router.push('/login')}>{cfo.back}</Button>
      </Stack>
    </Container>
  );
}
