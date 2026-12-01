import React, { useMemo, useState } from 'react';
import {
  Alert,
  Button,
  Container,
  NativeSelect,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { IconAlertCircle, IconCalendar } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';

interface CardLinkConfirmationProps {
  onConfirm: (birthDate: string) => Promise<void> | void;
  loading?: boolean;
  error?: string;
}

function twoDigits(value: number): string {
  return String(value).padStart(2, '0');
}

export default function CardLinkConfirmation({
  onConfirm,
  loading = false,
  error = '',
}: CardLinkConfirmationProps) {
  const { t } = useLanguage();
  const [day, setDay] = useState('');
  const [month, setMonth] = useState('');
  const [year, setYear] = useState('');
  const [localError, setLocalError] = useState('');

  const dayOptions = useMemo(
    () => [
      { value: '', label: t.cardLink.day, disabled: true },
      ...Array.from({ length: 31 }, (_, index) => ({
        value: String(index + 1),
        label: String(index + 1),
      })),
    ],
    [t.cardLink.day],
  );
  const monthOptions = useMemo(
    () => [
      { value: '', label: t.cardLink.month, disabled: true },
      ...t.months.map((label, index) => ({
        value: String(index + 1),
        label,
      })),
    ],
    [t.months, t.cardLink.month],
  );
  const yearOptions = useMemo(() => {
    const current = new Date().getFullYear();
    return [
      { value: '', label: t.cardLink.year, disabled: true },
      ...Array.from({ length: 121 }, (_, index) => ({
        value: String(current - index),
        label: String(current - index),
      })),
    ];
  }, [t.cardLink.year]);

  const complete = Boolean(day && month && year);
  const isRealDate = () => {
    const d = Number(day);
    const m = Number(month);
    const y = Number(year);
    const parsed = new Date(y, m - 1, d);
    return (
      parsed.getFullYear() === y &&
      parsed.getMonth() === m - 1 &&
      parsed.getDate() === d
    );
  };
  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!complete || loading) return;
    if (!isRealDate()) {
      setLocalError(t.cardLink.confirmInvalidDate);
      return;
    }
    setLocalError('');
    void onConfirm(`${year}-${twoDigits(Number(month))}-${twoDigits(Number(day))}`);
  };

  return (
    <Container size="xs" py={{ base: 'xl', sm: 64 }}>
      <Paper withBorder radius="lg" p={{ base: 'lg', sm: 'xl' }}>
        <form onSubmit={handleSubmit}>
          <Stack gap="lg">
            <Stack gap="xs" align="center" ta="center">
              <IconCalendar size={36} color="var(--mantine-color-blue-6)" />
              <Title order={2}>{t.cardLink.confirmTitle}</Title>
              <Text c="gray.7" size="md" maw={420} mx="auto" lh={1.5}>
                {t.cardLink.confirmIntro}
              </Text>
            </Stack>

            <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
              <NativeSelect
                label={t.cardLink.day}
                aria-label={t.cardLink.day}
                value={day}
                onChange={(event) => setDay(event.currentTarget.value)}
                data={dayOptions}
                size="lg"
                required
                data-testid="card-link-day"
                styles={{ input: { minHeight: 48, fontSize: 18 } }}
              />
              <NativeSelect
                label={t.cardLink.month}
                aria-label={t.cardLink.month}
                value={month}
                onChange={(event) => setMonth(event.currentTarget.value)}
                data={monthOptions}
                size="lg"
                required
                data-testid="card-link-month"
                styles={{ input: { minHeight: 48, fontSize: 18 } }}
              />
              <NativeSelect
                label={t.cardLink.year}
                aria-label={t.cardLink.year}
                value={year}
                onChange={(event) => setYear(event.currentTarget.value)}
                data={yearOptions}
                size="lg"
                required
                data-testid="card-link-year"
                styles={{ input: { minHeight: 48, fontSize: 18 } }}
              />
            </SimpleGrid>

            {!complete && (
              <Text size="sm" c="gray.7" data-testid="card-link-form-hint">
                {t.cardLink.confirmFormHint}
              </Text>
            )}

            {(error || localError) && (
              <Alert
                color="red"
                icon={<IconAlertCircle size={18} />}
                data-testid="card-link-confirm-error"
                role="alert"
              >
                {error || localError}
              </Alert>
            )}

            <Button
              type="submit"
              size="lg"
              fullWidth
              loading={loading}
              disabled={!complete}
              data-testid="card-link-confirm-submit"
              styles={{ root: { minHeight: 48 } }}
            >
              {loading ? t.cardLink.confirming : t.cardLink.confirm}
            </Button>

          </Stack>
        </form>
      </Paper>
    </Container>
  );
}
