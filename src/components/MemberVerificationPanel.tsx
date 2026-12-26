import { useEffect, useState } from 'react';
import {
  ActionIcon, Alert, Anchor, Badge, Button, Checkbox, CopyButton, Group, Loader, Paper,
  Select, SimpleGrid, Stack, Text, TextInput, Textarea,
} from '@mantine/core';
import { IconCheck, IconCopy, IconExternalLink, IconTrash } from '@tabler/icons-react';
import {
  memberVerificationApi as api,
  type ConsultationLink,
  type LinkCategory,
  type Verification,
  type VerificationResponse,
  type VerificationStatus,
} from '../api/memberVerification';
import { useFeedback } from '../hooks/useFeedback';
import { useLanguage } from '../i18n';
import type { Member } from '../types';
import { verificationData } from '../utils/memberVerification';

const STATUS_COLOR: Record<VerificationStatus, string> = {
  PENDENTE: 'gray', EM_ANALISE: 'blue', VERIFICADO: 'teal', RESSALVA: 'orange',
};

function CopyRow({ label, value }: { label: string; value: string }) {
  const { t } = useLanguage();
  if (!value) return null;
  return (
    <Paper withBorder radius="md" p="xs">
      <Group justify="space-between" wrap="nowrap" gap="xs">
        <div style={{ minWidth: 0 }}>
          <Text size="xs" c="dimmed">{label}</Text>
          <Text size="sm" style={{ overflowWrap: 'anywhere' }}>{value}</Text>
        </div>
        <CopyButton value={value}>
          {({ copied, copy }) => (
            <Button
              size="xs"
              variant="light"
              color={copied ? 'teal' : 'blue'}
              leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
              onClick={copy}
              aria-label={`${t.verification.copy}: ${label}`}
              style={{ flexShrink: 0 }}
            >
              {copied ? t.verification.copied : t.verification.copy}
            </Button>
          )}
        </CopyButton>
      </Group>
    </Paper>
  );
}

export default function MemberVerificationPanel({
  member,
  onEdit,
}: {
  member: Member;
  onEdit?: () => void;
}) {
  const { t } = useLanguage();
  const v = t.verification;
  const fb = useFeedback();
  const data = verificationData(member);
  const [record, setRecord] = useState<VerificationResponse | null>(null);
  const [links, setLinks] = useState<ConsultationLink[]>([]);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [managing, setManaging] = useState(false);
  const [draft, setDraft] = useState({ title: '', url: '', description: '', category: 'OUTRO' as LinkCategory });

  useEffect(() => {
    let active = true;
    setRecord(null);
    setFailed(false);
    Promise.all([api.get(member.id), api.links()])
      .then(([verification, list]) => {
        if (!active) return;
        setRecord(verification);
        setLinks(list);
      })
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [member.id]);

  if (failed) return <Alert color="red">{v.loadError}</Alert>;
  if (!record) return <Loader size="sm" />;

  const set = (patch: Partial<Verification>) =>
    setRecord((current) => (current ? { ...current, ...patch } : current));

  const run = async (action: () => Promise<unknown>) => {
    try {
      await action();
    } catch (err) {
      fb.fromError(err);
    }
  };

  const save = async () => {
    setSaving(true);
    await run(async () => {
      const { history: _history, ...values } = record;
      setRecord(await api.save(member.id, values));
      fb.success(v.saved);
    });
    setSaving(false);
  };

  const changeLinks = (action: () => Promise<unknown>) =>
    run(async () => {
      await action();
      setLinks(await api.links());
    });

  const statusOptions = (Object.keys(STATUS_COLOR) as VerificationStatus[]).map((value) => ({
    value,
    label: v.status[value],
  }));

  return (
    <Stack gap="lg" data-testid="member-verification">
      <Stack gap="xs">
        <Group justify="space-between">
          <Text fw={700}>{v.title}</Text>
          <Badge color={STATUS_COLOR[record.status]} variant="light">{v.status[record.status]}</Badge>
        </Group>
        {data.cpfInvalid && (
          <Alert color="red" title={v.cpfInvalid}>
            {onEdit && (
              <Button size="xs" variant="light" color="red" onClick={onEdit}>{v.editMember}</Button>
            )}
          </Alert>
        )}
        {data.missing.length > 0 && (
          <Alert color="orange" title={v.missingTitle}>
            <Text size="sm">{data.missing.map((key) => v.fields[key]).join(', ')}</Text>
            {onEdit && (
              <Button size="xs" variant="light" mt="xs" onClick={onEdit}>{v.editMember}</Button>
            )}
          </Alert>
        )}
      </Stack>

      <Stack gap="xs">
        <Text fw={600}>{v.copyTitle}</Text>
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
          <CopyRow label={v.fields.name} value={data.name} />
          <CopyRow label={v.fields.upperName} value={data.upperName} />
          <CopyRow label={v.fields.cpf} value={data.cpf} />
          <CopyRow label={v.fields.cpfDigits} value={data.cpfDigits} />
          <CopyRow label={v.fields.birth} value={data.birth} />
          <CopyRow label={v.fields.mother} value={data.mother} />
          <CopyRow label={v.fields.father} value={data.father} />
        </SimpleGrid>
        <CopyRow label={v.summaryBlock} value={data.summary} />
        <CopyRow label={v.filiationBlock} value={data.filiation} />
      </Stack>

      <Stack gap="xs">
        <Group justify="space-between">
          <Text fw={600}>{v.linksTitle}</Text>
          <Button size="xs" variant="subtle" onClick={() => setManaging((m) => !m)}>
            {managing ? v.done : v.manageLinks}
          </Button>
        </Group>
        {links.filter((link) => managing || link.is_active).map((link) => (
          <Paper key={link.id} withBorder radius="md" p="xs">
            <Group justify="space-between" wrap="nowrap" gap="xs">
              <div style={{ minWidth: 0 }}>
                <Anchor href={link.url} target="_blank" rel="noopener noreferrer" size="sm" fw={600}>
                  {link.title} <IconExternalLink size={12} />
                </Anchor>
                <Text size="xs" c="dimmed">{link.description}</Text>
              </div>
              {managing && (
                <Group gap={4} wrap="nowrap">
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
            </Group>
          </Paper>
        ))}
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

      <Stack gap="xs">
        <Text fw={600}>{v.recordTitle}</Text>
        <Checkbox label={v.basicChecked} checked={record.basic_data_checked} onChange={(e) => set({ basic_data_checked: e.currentTarget.checked })} />
        <Checkbox label={v.cpfChecked} checked={record.cpf_checked} onChange={(e) => set({ cpf_checked: e.currentTarget.checked })} />
        <Checkbox label={v.recordsChecked} checked={record.records_checked} onChange={(e) => set({ records_checked: e.currentTarget.checked })} />
        <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="xs">
          <TextInput type="date" label={v.recordsDate} value={record.records_checked_on || ''} onChange={(e) => set({ records_checked_on: e.currentTarget.value || null })} />
          <Select label="Status" data={statusOptions} value={record.status} allowDeselect={false} onChange={(s) => s && set({ status: s as VerificationStatus })} />
        </SimpleGrid>
        <Textarea label={v.notes} autosize minRows={2} maxLength={2000} value={record.notes} onChange={(e) => set({ notes: e.currentTarget.value })} />
        <Button loading={saving} onClick={save} data-testid="save-verification">{v.save}</Button>
      </Stack>

      <Stack gap={4}>
        <Text fw={600}>{v.historyTitle}</Text>
        {record.history.map((entry) => (
          <Text key={entry.id} size="xs" c="dimmed">
            {new Date(entry.created_at).toLocaleString('pt-BR')} • {entry.actor_name || '—'} •{' '}
            {entry.action === 'VIEW' ? v.viewed : entry.summary}
          </Text>
        ))}
      </Stack>
    </Stack>
  );
}
