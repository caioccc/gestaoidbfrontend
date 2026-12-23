import React, { useEffect, useMemo, useState } from 'react';
import {
  ActionIcon,
  Badge,
  Box,
  Button,
  Divider,
  Group,
  Modal,
  Paper,
  SimpleGrid,
  Stack,
  Switch,
  Text,
  Textarea,
  TextInput,
  UnstyledButton,
} from '@mantine/core';
import {
  IconBrandWhatsapp,
  IconChecks,
  IconDeviceFloppy,
  IconMinus,
  IconPlus,
} from '@tabler/icons-react';
import { useIsCompactList } from '../hooks/useListBreakpoint';
import { accountsApi } from '../api/accounts';
import { useLanguage } from '../i18n';
import type { SundaySchoolAttendance, SundaySchoolSession } from '../types';
import { formatBRL, toSentenceCase, toUpperCamelWords } from '../utils/format';
import { SkeletonActionRows, SkeletonFormFields } from './LoadingSkeleton';
import { useFeedback } from '../hooks/useFeedback';

interface SundaySchoolSessionModalProps {
  opened: boolean;
  onClose: () => void;
  classId: number;
  className: string;
  date: string;
  onSaved: () => void;
}

function formatDate(value: string): string {
  if (!value) return value;
  const [year, month, day] = value.split('-');
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

function Stepper({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <TextInput
      label={label}
      inputMode="numeric"
      value={String(value)}
      onChange={(e) => onChange(Number(e.currentTarget.value.replace(/\D/g, '')))}
      onFocus={(e) => e.currentTarget.select()}
      size="md"
      styles={{ input: { textAlign: 'center' } }}
      leftSectionWidth={44}
      leftSectionPointerEvents="all"
      leftSection={
        <ActionIcon
          variant="light"
          size="lg"
          disabled={value <= 0}
          onClick={() => onChange(Math.max(0, value - 1))}
          aria-label={`${label} -1`}
        >
          <IconMinus size={18} />
        </ActionIcon>
      }
      rightSectionWidth={44}
      rightSection={
        <ActionIcon
          variant="light"
          size="lg"
          onClick={() => onChange(value + 1)}
          aria-label={`${label} +1`}
        >
          <IconPlus size={18} />
        </ActionIcon>
      }
    />
  );
}

export default function SundaySchoolSessionModal({
  opened,
  onClose,
  classId,
  className,
  date,
  onSaved,
}: SundaySchoolSessionModalProps) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const [session, setSession] = useState<SundaySchoolSession | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [topic, setTopic] = useState('');
  const [bibles, setBibles] = useState<number>(0);
  const [magazines, setMagazines] = useState<number>(0);
  const [visitors, setVisitors] = useState<number>(0);
  const [offering, setOffering] = useState<string>('');
  const [notes, setNotes] = useState('');
  const [attendance, setAttendance] = useState<SundaySchoolAttendance[]>([]);

  useEffect(() => {
    if (!opened) return;
    setLoading(true);
    setSession(null);
    setTopic('');
    setBibles(0);
    setMagazines(0);
    setVisitors(0);
    setOffering('');
    setNotes('');
    setAttendance([]);
    accountsApi
      .sundaySchoolSession(classId, date)
      .then((data) => {
        setSession(data);
        setTopic(data.topic);
        setBibles(data.bibles_count);
        setMagazines(data.magazines_count);
        setVisitors(data.visitors_count);
        setOffering(data.offering_amount === '0.00' ? '' : String(data.offering_amount));
        setNotes(data.notes);
        setAttendance(data.attendances);
      })
      .catch(() => {
        fb.error(t.sundaySchool.noReportData);
      })
      .finally(() => setLoading(false));
  }, [opened, classId, date, t.sundaySchool.noReportData]);

  const presentCount = useMemo(
    () => attendance.filter((a) => a.is_present).length,
    [attendance]
  );

  const syncCounts = (next: SundaySchoolAttendance[]) => {
    setBibles(next.filter((a) => a.is_present && a.brought_bible).length);
    setMagazines(next.filter((a) => a.is_present && a.brought_magazine).length);
  };

  const toggle = (id: number, field: 'is_present' | 'brought_bible' | 'brought_magazine') => {
    setAttendance((prev) => {
      const next = prev.map((a) => (a.id === id ? { ...a, [field]: !a[field] } : a));
      if (field === 'is_present' || field === 'brought_bible' || field === 'brought_magazine') {
        syncCounts(next);
      }
      return next;
    });
  };

  const save = async () => {
    setSaving(true);
    try {
      await accountsApi.saveSundaySchoolSession({
        sunday_school_class: classId,
        date,
        topic: toUpperCamelWords(topic),
        bibles_count: bibles,
        magazines_count: magazines,
        visitors_count: visitors,
        offering_amount: offering || '0.00',
        notes: toSentenceCase(notes),
        attendance: attendance.map((a) => ({
          enrollment_id: a.enrollment,
          is_present: a.is_present,
          brought_bible: a.brought_bible,
          brought_magazine: a.brought_magazine,
        })),
      });
      fb.success(t.sundaySchool.attendanceSaved);
      onSaved();
      onClose();
    } catch {
      fb.error(t.sundaySchool.noReportData);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      size="xl"
      centered
      fullScreen={isCompact}
      styles={{ header: { background: 'var(--mantine-color-body)', zIndex: 10 } }}
      title={
        <Stack gap={2}>
          <Text fw={700}>{t.sundaySchool.tabClasses}</Text>
          <Text size="xs" c="dimmed">
            {className} - {formatDate(date)}
          </Text>
          {session ? (
            <Badge color="teal" variant="light" size="lg" aria-live="polite">
              {t.sundaySchool.present}: {presentCount}/{attendance.length}
            </Badge>
          ) : null}
        </Stack>
      }
    >
        {loading ? (
          <Stack gap="md" mt="xs">
            <SkeletonFormFields count={1} cols={{ base: 1 }} />
            <SkeletonFormFields count={4} cols={{ base: 2, md: 4 }} labelWidth="55%" />
            <Stack gap="xs">
              {Array.from({ length: 6 }).map((_, i) => (
                <SkeletonActionRows
                  key={i}
                  count={1}
                  titleWidth={`${40 + ((i * 19) % 35)}%`}
                  badges={0}
                  actions={1}
                  bordered
                />
              ))}
            </Stack>
          </Stack>
        ) : (
        <Stack gap="md">
          <Divider />
          <TextInput
            label={t.sundaySchool.topicLabel}
            placeholder={t.sundaySchool.topicPlaceholder}
            value={topic}
            onChange={(e) => setTopic(e.currentTarget.value)}
          />

          <SimpleGrid cols={{ base: 2, sm: 2, md: 4 }}>
            <Stepper label={t.sundaySchool.bibles} value={bibles} onChange={setBibles} />
            <Stepper label={t.sundaySchool.magazines} value={magazines} onChange={setMagazines} />
            <Stepper label={t.sundaySchool.visitors} value={visitors} onChange={setVisitors} />
            <TextInput
              label={t.sundaySchool.offering}
              inputMode="decimal"
              size="md"
              placeholder={formatBRL(0)}
              value={offering ? formatBRL(Number(offering)) : ''}
              onChange={(e) => {
                const cents = Number(e.currentTarget.value.replace(/\D/g, ''));
                setOffering(cents ? (cents / 100).toFixed(2) : '');
              }}
            />
          </SimpleGrid>

          {attendance.length > 0 ? (
            <Stack gap="sm" mt="sm">
              <Group justify="space-between" align="center" wrap="wrap" gap="xs">
                <Text fw={600} size="sm">{t.sundaySchool.attendanceList}</Text>
                <Badge color="teal" variant="light">{presentCount}/{attendance.length}</Badge>
              </Group>
              <Button
                variant="light"
                color="teal"
                size="md"
                leftSection={<IconChecks size={18} />}
                disabled={presentCount === attendance.length}
                onClick={() =>
                  setAttendance((prev) => {
                    const next = prev.map((a) => ({ ...a, is_present: true }));
                    syncCounts(next);
                    return next;
                  })
                }
              >
                {t.sundaySchool.markAllPresent}
              </Button>
              {attendance.map((a) => (
                <Paper
                  key={a.id}
                  withBorder
                  radius="md"
                  bg={`var(--mantine-color-${a.is_present ? 'teal' : 'yellow'}-light)`}
                >
                  <Group gap="xs" wrap="nowrap" pr="xs">
                    <UnstyledButton
                      onClick={() => toggle(a.id, 'is_present')}
                      aria-pressed={a.is_present}
                      p="sm"
                      mih={52}
                      style={{ flex: 1, minWidth: 0 }}
                    >
                      <Group justify="space-between" wrap="nowrap" gap="xs">
                        <Text fw={600} size="sm">
                          {a.student_name}
                        </Text>
                        <Badge color={a.is_present ? 'teal' : 'yellow'} variant="filled">
                          {a.is_present ? t.sundaySchool.present : t.sundaySchool.absent}
                        </Badge>
                      </Group>
                    </UnstyledButton>
                    {!a.is_present && a.whatsapp_url ? (
                      <ActionIcon
                        component="a"
                        href={a.whatsapp_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        variant="subtle"
                        color="green"
                        size="xl"
                        aria-label={t.sundaySchool.absentWhatsAppTooltip}
                      >
                        <IconBrandWhatsapp size={20} />
                      </ActionIcon>
                    ) : null}
                  </Group>
                  {a.is_present ? (
                    <Group gap="lg" px="sm" pb="sm">
                      <Switch
                        label={t.sundaySchool.broughtBible}
                        checked={a.brought_bible}
                        onChange={() => toggle(a.id, 'brought_bible')}
                      />
                      <Switch
                        label={t.sundaySchool.broughtMagazine}
                        checked={a.brought_magazine}
                        onChange={() => toggle(a.id, 'brought_magazine')}
                      />
                    </Group>
                  ) : null}
                </Paper>
              ))}
            </Stack>
          ) : (
            <Text size="sm" c="dimmed">
              {t.sundaySchool.noStudents}
            </Text>
          )}

          <Textarea
            label={t.sundaySchool.notes}
            value={notes}
            onChange={(e) => setNotes(e.currentTarget.value)}
            minRows={2}
            maxRows={4}
          />

          <Box
            pos="sticky"
            bottom={0}
            mx="calc(var(--mantine-spacing-md) * -1)"
            mb="calc(var(--mantine-spacing-md) * -1)"
            p="md"
            bg="var(--mantine-color-body)"
            style={{ zIndex: 10, borderTop: '1px solid var(--mantine-color-default-border)' }}
          >
            <Button
              leftSection={<IconDeviceFloppy size={16} />}
              loading={saving}
              disabled={!session}
              onClick={save}
              size="md"
              fullWidth
            >
              {t.sundaySchool.saveAttendance}
            </Button>
          </Box>
        </Stack>
      )}
    </Modal>
  );
}

