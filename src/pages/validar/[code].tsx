import React, { useCallback, useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  Alert,
  Badge,
  Box,
  Button,
  Container,
  Group,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import QrScannerModal from '../../components/QrScannerModal';
import { publicQrApi } from '../../api/accounts';
import { useLanguage } from '../../i18n';
import type { PublicQrValidation } from '../../types';
import { parseQrCode } from '../../utils/memberCard';

function displayValue(value: string | null | undefined, fallback: string): string {
  return value && value.trim() ? value : fallback;
}

export default function QrValidationResultPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const rawCode = typeof router.query.code === 'string' ? router.query.code : '';
  const code = parseQrCode(rawCode);
  const notFoundText = t.qrValidation.notFound;
  const [data, setData] = useState<PublicQrValidation | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);

  useEffect(() => {
    if (!router.isReady || !code) return;
    let active = true;
    setLoading(true);
    setError('');
    publicQrApi
      .validate(code)
      .then((result) => {
        if (active) setData(result);
      })
      .catch(() => {
        if (active) {
          setData(null);
          setError(notFoundText);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [router.isReady, code, notFoundText]);

  const handleDetected = useCallback(
    (value: string) => {
      setScannerOpen(false);
      const parsed = parseQrCode(value);
      if (parsed && parsed !== code) router.push(`/validar/${parsed}`);
    },
    [router, code]
  );

  const subject = data?.valid ? data.subject : null;

  return (
    <>
      <Head>
        <title>{t.qrValidation.title}</title>
        <meta name="robots" content="noindex,nofollow,noarchive,nosnippet" />
      </Head>
      <Container size="md" py="xl">
        <Stack gap="lg">
          <Group justify="space-between" wrap="wrap">
            <Stack gap={2}>
              <Title order={2}>{t.qrValidation.title}</Title>
              <Text size="sm" c="dimmed">
                {t.qrValidation.validBody}
              </Text>
            </Stack>
            <Group gap="xs">
              <Button component={Link} href="/validar" variant="default" size="xs">
                {t.qrValidation.other}
              </Button>
              <Button variant="default" size="xs" onClick={() => setScannerOpen(true)}>
                {t.qrValidation.scan}
              </Button>
            </Group>
          </Group>

          {loading && (
            <Paper withBorder radius="md" p="lg">
              <Text size="sm" c="dimmed">
                {t.qrValidation.loading}
              </Text>
            </Paper>
          )}

          {!loading && error && (
            <Alert color="red" title={t.qrValidation.title}>
              {error}
            </Alert>
          )}

          {!loading && data && subject && (
            <Stack gap="md">
              <Badge color="green" size="lg">
                {t.qrValidation.validTitle}
              </Badge>

              <Paper withBorder radius="md" p="lg">
                <Stack gap={4}>
                  <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
                    {t.qrValidation.name}
                  </Text>
                  <Title order={3}>
                    {displayValue(subject.display_name, t.qrValidation.notInformed)}
                  </Title>
                </Stack>
              </Paper>

              <Paper withBorder radius="md" p="lg">
                <Box component="dl" m={0}>
                  <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
                    <Box component="div">
                      <Text component="dt" size="xs" c="dimmed" tt="uppercase" fw={700}>
                        {t.qrValidation.status}
                      </Text>
                      <Text component="dd" size="sm" fw={600} m={0}>
                        {subject.status === 'ACTIVE'
                          ? t.qrValidation.statusActive
                          : t.qrValidation.notInformed}
                      </Text>
                    </Box>
                    <Box component="div">
                      <Text component="dt" size="xs" c="dimmed" tt="uppercase" fw={700}>
                        {t.qrValidation.registration}
                      </Text>
                      <Text component="dd" size="sm" fw={600} m={0}>
                        {displayValue(subject.card_number, t.qrValidation.notInformed)}
                      </Text>
                    </Box>
                    <Box component="div">
                      <Text component="dt" size="xs" c="dimmed" tt="uppercase" fw={700}>
                        {t.qrValidation.validUntil}
                      </Text>
                      <Text component="dd" size="sm" fw={600} m={0}>
                        {displayValue(subject.valid_until, t.qrValidation.notInformed)}
                      </Text>
                    </Box>
                    <Box component="div">
                      <Text component="dt" size="xs" c="dimmed" tt="uppercase" fw={700}>
                        {t.qrValidation.church}
                      </Text>
                      <Text component="dd" size="sm" fw={600} m={0}>
                        {displayValue(subject.church_name, t.qrValidation.notInformed)}
                      </Text>
                    </Box>
                  </SimpleGrid>
                </Box>
              </Paper>

              <Text size="xs" c="dimmed" ta="center">
                {t.qrValidation.privacy}
              </Text>
            </Stack>
          )}
        </Stack>
      </Container>

      <QrScannerModal
        opened={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onDetected={handleDetected}
      />
    </>
  );
}
