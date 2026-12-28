import { useEffect, useState, type ReactNode } from 'react';
import {
  ActionIcon, Alert, Avatar, Button, Checkbox, Group, Paper,
  Select, SimpleGrid, Stack, Text, TextInput, ThemeIcon, Tooltip,
  CopyButton,
} from '@mantine/core';
import {
  IconBuildingBank, IconCheck, IconCopy, IconExternalLink, IconShieldCheck, IconTrash, IconWorld,
} from '@tabler/icons-react';
import {
  memberVerificationApi as api,
  type ConsultationLink,
  type LinkCategory,
} from '../api/memberVerification';
import { useFeedback } from '../hooks/useFeedback';
import { useLanguage } from '../i18n';
import type { Member } from '../types';
import { ageFrom, verificationData } from '../utils/memberVerification';

const CATEGORY_ICON = { CPF: IconBuildingBank, ANTECEDENTES: IconShieldCheck, OUTRO: IconWorld };

function CopyRow({ label, value, hint }: { label: string; value: string; hint?: string }) {
  const { t } = useLanguage();
  if (!value) return null;
  return (
    <Paper withBorder radius="md" px="sm" py={6}>
      <Group justify="space-between" wrap="nowrap" gap={4}>
        <div style={{ minWidth: 0 }}>
          <Text fz={11} c="dimmed">{label}</Text>
          <Text fz="sm" fw={500} style={{ overflowWrap: 'anywhere' }}>{value}</Text>
          {hint && <Text fz={11} c="dimmed">{hint}</Text>}
        </div>
        <CopyButton value={value}>
          {({ copied, copy }) => (
            <Tooltip label={t.verification.copied} opened={copied} withArrow>
              <ActionIcon
                variant="subtle"
                color={copied ? 'teal' : 'gray'}
                onClick={copy}
                aria-label={`${t.verification.copy}: ${label}`}
              >
                {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
              </ActionIcon>
            </Tooltip>
          )}
        </CopyButton>
      </Group>
    </Paper>
  );
}

export default function MemberVerificationPanel({
  member,
  onEdit,
  notices,
}: {
  member: Member;
  onEdit?: () => void;
  /** Pendências do cadastro, exibidas no cartão de identificação. */
  notices?: ReactNode;
}) {
  const { t } = useLanguage();
  const v = t.verification;
  const fb = useFeedback();
  const data = verificationData(member);
  const [links, setLinks] = useState<ConsultationLink[]>([]);
  const [failed, setFailed] = useState(false);
  const [managing, setManaging] = useState(false);
  const [draft, setDraft] = useState({ title: '', url: '', description: '', category: 'OUTRO' as LinkCategory });

  useEffect(() => {
    let active = true;
    setFailed(false);
    api.links()
      .then((list) => active && setLinks(list))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, []);

  const age = ageFrom(member.birth_date);

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const changeLinks = (action: () => Promise<unknown>) =>
    run(async () => {
      await action();
      setLinks(await api.links());
    });

  return (
    <Stack
      gap="md"
      p="sm"
      data-testid="member-verification"
      bg="light-dark(var(--mantine-color-gray-0), var(--mantine-color-dark-8))"
      style={{ borderRadius: 'var(--mantine-radius-md)' }}
    >
      <Paper withBorder radius="md" p="md">
        <Group justify="space-between" align="flex-start">
          <Group gap="sm" wrap="nowrap">
            <Avatar src={member.photo || undefined} name={member.name} color="initials" size={64} radius="xl" />
            <div>
              <Text fw={700} fz="lg">{member.name}</Text>
              <Text fz="xs" c="dimmed" tt="uppercase">{v.registration}: {member.card_number || '—'}</Text>
            </div>
          </Group>
        </Group>
        <Stack gap="xs" mt="sm">
          {data.cpfInvalid && <Alert color="red" py={6} title={v.cpfInvalid} />}
          {data.missing.length > 0 && (
            <Alert color="orange" py={6} title={v.missingTitle}>
              <Text size="xs">{data.missing.map((key) => v.fields[key]).join(', ')}</Text>
            </Alert>
          )}
          {notices}
          {onEdit && (data.cpfInvalid || data.missing.length > 0) && (
            <Button size="xs" variant="light" onClick={onEdit} style={{ alignSelf: 'flex-start' }}>
              {v.editMember}
            </Button>
          )}
        </Stack>
      </Paper>

      <Stack gap="xs">
        <Text fw={700} fz="sm">{v.copyTitle}</Text>
        <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }} spacing="xs">
          <CopyRow label={v.fields.name} value={data.name} />
          <CopyRow label={v.fields.cpf} value={data.cpf} />
          <CopyRow label={v.fields.cpfDigits} value={data.cpfDigits} />
          <CopyRow label={v.fields.birth} value={data.birth} hint={age === null ? undefined : v.age.replace('{n}', String(age))} />
        </SimpleGrid>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
          <CopyRow label={v.fields.mother} value={data.mother} />
          <CopyRow label={v.summaryBlock} value={data.summary} />
        </SimpleGrid>
        <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="xs">
          <CopyRow label={v.fields.upperName} value={data.upperName} />
          <CopyRow label={v.fields.father} value={data.father} />
          <CopyRow label={v.filiationBlock} value={data.filiation} />
        </SimpleGrid>
      </Stack>

      <Stack gap="xs">
        <Group justify="space-between">
          <Text fw={600}>{v.linksTitle}</Text>
          <Button size="xs" variant="subtle" onClick={() => setManaging((m) => !m)}>
            {managing ? v.done : v.manageLinks}
          </Button>
        </Group>
        {failed && <Alert color="red">{v.loadError}</Alert>}
        <SimpleGrid cols={{ base: 1, sm: 2, md: 3 }} spacing="xs">
          {links.filter((link) => managing || link.is_active).map((link) => {
            const Icon = CATEGORY_ICON[link.category];
            return (
              <Paper key={link.id} withBorder radius="md" p="sm">
                <Stack gap="xs" h="100%">
                  <Group gap="xs" wrap="nowrap">
                    <ThemeIcon variant="light" size="lg" radius="md"><Icon size={18} /></ThemeIcon>
                    <Text fz="sm" fw={600}>{link.title}</Text>
                  </Group>
                  <Text fz="xs" c="dimmed" style={{ flex: 1 }}>{link.description}</Text>
                  <Button
                    component="a"
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    size="xs"
                    rightSection={<IconExternalLink size={14} />}
                    aria-label={`${v.openPortal}: ${link.title}`}
                  >
                    {v.openPortal}
                  </Button>
                  {managing && (
                    <Group justify="space-between">
                      <Checkbox
                        label={v.active}
                        checked={link.is_active}
                        onChange={() => changeLinks(() => api.updateLink(link.id, { is_active: !link.is_active }))}
                      />
                      <ActionIcon
                        variant="subtle"
                        color="red"
                        size="lg"
                        aria-label={`${t.common.delete}: ${link.title}`}
                        onClick={() => changeLinks(() => api.removeLink(link.id))}
                      >
                        <IconTrash size={16} />
                      </ActionIcon>
                    </Group>
                  )}
                </Stack>
              </Paper>
            );
          })}
        </SimpleGrid>
        {managing && (
          <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
            <TextInput label={v.linkTitle} value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.currentTarget.value })} />
            <TextInput label="URL" placeholder="https://" value={draft.url} onChange={(e) => setDraft({ ...draft, url: e.currentTarget.value })} />
            <TextInput label={v.linkDescription} value={draft.description} onChange={(e) => setDraft({ ...draft, description: e.currentTarget.value })} />
            <Select
              label={v.category}
              data={[{ value: 'CPF', label: 'CPF' }, { value: 'ANTECEDENTES', label: v.records }, { value: 'OUTRO', label: v.other }]}
              value={draft.category}
              onChange={(c) => setDraft({ ...draft, category: (c || 'OUTRO') as LinkCategory })}
              allowDeselect={false}
            />
            <Button
              variant="light"
              disabled={!draft.title.trim() || !draft.url.trim()}
              onClick={() =>
                changeLinks(async () => {
                  await api.addLink(draft);
                  setDraft({ title: '', url: '', description: '', category: 'OUTRO' });
                })
              }
            >
              {v.addLink}
            </Button>
          </SimpleGrid>
        )}
      </Stack>

    </Stack>
  );
}
