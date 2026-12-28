import React, { useEffect, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Group,
  Modal,
  Paper,
  Select,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { IconAlertCircle, IconEdit, IconTrash, IconUserPlus } from '@tabler/icons-react';
import { accountsApi, growthGroupsApi } from '../api/accounts';
import { useLanguage } from '../i18n';
import { useFeedback } from '../hooks/useFeedback';
import { formatDateBR } from '../utils/formatDate';
import { useIsCompactList } from '../hooks/useListBreakpoint';
import MemberFormModal from './MemberFormModal';
import type { GrowthGroup, GrowthGroupMembership, Member } from '../types';

interface Props {
  opened: boolean;
  group: GrowthGroup | null;
  onClose: () => void;
  onSaved: () => void;
  canRemove?: boolean;
}

export default function GrowthGroupMembersModal({ opened, group, onClose, onSaved, canRemove = true }: Props) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const [members, setMembers] = useState<Member[]>([]);
  const [activeMemberships, setActiveMemberships] = useState<GrowthGroupMembership[]>([]);
  const [pending, setPending] = useState<number[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const [guestModalOpen, setGuestModalOpen] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestBirth, setGuestBirth] = useState<Date | string | null>(null);
  const [guestSaving, setGuestSaving] = useState(false);
  const [editingGuest, setEditingGuest] = useState<GrowthGroupMembership | null>(null);

  const [editingMember, setEditingMember] = useState<Member | null>(null);
  const [memberFormOpen, setMemberFormOpen] = useState(false);
  const [areas, setAreas] = useState<any[]>([]);
  const [cardConfig, setCardConfig] = useState<any>(null);
  const [churchContact, setChurchContact] = useState<any>(null);
  const [churchName, setChurchName] = useState<string>('');

  const load = async (gid: number) => {
    setLoading(true);
    setError('');
    try {
      const [memberList, memberships] = await Promise.all([
        accountsApi.members(),
        growthGroupsApi.membersOfGroup(gid),
      ]);
      setMembers(memberList);
      const active = memberships.filter((m) => m.status === 'ACTIVE');
      setActiveMemberships(active);
    } catch {
      setError('Erro ao carregar membros.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!opened || !group) return;
    setPending([]);
    load(group.id);
    // lazy load aux data for member edit
    accountsApi.ministryAreas().then(setAreas).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, group?.id]);

  const savedIds = activeMemberships
    .filter((m) => !m.is_guest && m.member != null)
    .map((m) => m.member as number);
  const options = members
    .filter((m) => !savedIds.includes(m.id) && !pending.includes(m.id))
    .map((m) => ({ value: String(m.id), label: m.name }));

  const handleSaveMembers = async () => {
    if (!group) return;
    setSaving(true);
    setError('');
    try {
      await growthGroupsApi.syncGroupMembers(group.id, Array.from(new Set([...savedIds, ...pending])));
      setPending([]);
      fb.success('Membros do GC atualizados.');
      await load(group.id);
      onSaved();
    } catch {
      setError('Erro ao salvar membros.');
    } finally {
      setSaving(false);
    }
  };

  const toIsoDate = (v: Date | string | null) => {
    if (!v) return '';
    if (typeof v === 'string') return v.slice(0, 10);
    const d = v;
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const openAddGuest = () => { setEditingGuest(null); setGuestName(''); setGuestBirth(null); setGuestModalOpen(true); };

  const handleSaveGuest = async () => {
    if (!group) return;
    const name = guestName.trim();
    const birth = toIsoDate(guestBirth);
    if (!name) { fb.error('Informe o nome.'); return; }
    setGuestSaving(true);
    try {
      if (editingGuest) {
        await growthGroupsApi.updateGuest(group.id, editingGuest.id, { guest_name: name, guest_birth_date: birth || null as any });
        fb.success('Participante avulso atualizado.');
      } else {
        await growthGroupsApi.addGuest(group.id, { guest_name: name, guest_birth_date: (birth || null) as any });
        fb.success('Participante avulso adicionado.');
      }
      setGuestModalOpen(false);
      setEditingGuest(null);
      setGuestName('');
      setGuestBirth(null);
      await load(group.id);
      onSaved();
    } catch (e: any) {
      fb.error(e?.response?.data?.detail || 'Erro ao salvar participante avulso.');
    } finally { setGuestSaving(false); }
  };

  const handleRemoveGuest = async (m: GrowthGroupMembership) => {
    if (!group) return;
    if (!confirm(`Remover ${m.display_name || m.guest_name || 'participante'} do GC?`)) return;
    try {
      await growthGroupsApi.removeGuest(group.id, m.id);
      fb.success('Participante avulso removido do GC.');
      await load(group.id);
      onSaved();
    } catch { fb.error('Erro ao remover participante avulso.'); }
  };

  const openEditGuest = (m: GrowthGroupMembership) => {
    setEditingGuest(m);
    setGuestName(m.guest_name || '');
    setGuestBirth(m.guest_birth_date ? new Date(m.guest_birth_date + 'T00:00:00') : null);
    setGuestModalOpen(true);
  };

  const handleRemoveMember = async (m: GrowthGroupMembership) => {
    if (!group || !m.member) return;
    if (!confirm(`Remover ${m.member_name || 'membro'} deste GC? (o cadastro do membro não será excluído)`)) return;
    try {
      await growthGroupsApi.removeMemberFromGroup(group.id, m.member);
      fb.success('Membro removido do GC.');
      await load(group.id);
      onSaved();
    } catch { fb.error('Erro ao remover membro do GC.'); }
  };

  const handleEditMember = (m: GrowthGroupMembership) => {
    const found = members.find((x) => x.id === m.member);
    if (found) { setEditingMember(found); setMemberFormOpen(true); }
    else fb.error('Membro não encontrado.');
  };

  const handleSaveMember = async (payload: Partial<Member>, isEdit: boolean) => {
    if (isEdit && editingMember) {
      const saved = await accountsApi.updateMember(editingMember.id, payload);
      fb.success('Membro atualizado.');
      setMemberFormOpen(false);
      setEditingMember(null);
      if (group) await load(group.id);
      onSaved();
      return saved as Member;
    }
    const created = await accountsApi.createMember(payload);
    return created as Member;
  };

  const guestRows = activeMemberships.filter((m) => m.is_guest);
  const memberRows = activeMemberships.filter((m) => !m.is_guest);

  return (
    <>
      <Modal opened={opened} onClose={onClose} title={group ? `Gerenciar membros: ${group.name}` : 'Gerenciar membros'} centered={!isCompact} fullScreen={isCompact} size="lg" styles={{ header: { background: 'var(--mantine-color-body)', zIndex: 10 }, body: { paddingBottom: 0 } }}>
        <Stack gap="md">
          {error && <Alert color="red" icon={<IconAlertCircle size={16} />}>{error}</Alert>}

          <Select
            aria-label="Adicionar membro"
            placeholder="Adicionar membro cadastrado..."
            size="md"
            searchable
            data={options}
            value={null}
            onChange={(v) => v && setPending((prev) => [...prev, Number(v)])}
            disabled={loading || saving}
            nothingFoundMessage="Nenhum membro"
          />
          <Button variant="light" leftSection={<IconUserPlus size={16} />} onClick={openAddGuest}>Pessoa avulsa</Button>

          <Text fw={700} size="sm">Participantes no GC ({activeMemberships.length + pending.length})</Text>
          <SimpleGrid cols={1} spacing="xs">
            {pending.map((id) => {
              const member = members.find((x) => x.id === id);
              return (
                <ParticipantCard key={`p-${id}`} name={member?.name || ''} badge="A salvar" color="orange" birth={member?.birth_date}
                  onRemove={() => setPending((prev) => prev.filter((x) => x !== id))} />
              );
            })}
            {memberRows.map((m) => (
              <ParticipantCard key={`m-${m.id}`} name={m.member_name || m.display_name || ''} badge="Membro" color="blue"
                birth={members.find((x) => x.id === m.member)?.birth_date}
                onEdit={() => handleEditMember(m)} onRemove={canRemove ? () => handleRemoveMember(m) : undefined} />
            ))}
            {guestRows.map((m) => (
              <ParticipantCard key={`g-${m.id}`} name={m.guest_name || m.display_name || ''} badge="Avulso" color="grape" birth={m.guest_birth_date}
                onEdit={() => openEditGuest(m)} onRemove={canRemove ? () => handleRemoveGuest(m) : undefined} />
            ))}
          </SimpleGrid>
          {activeMemberships.length + pending.length === 0 && <Text c="dimmed" ta="center" size="sm">Nenhum participante ativo.</Text>}

          <Box pos="sticky" bottom={0} bg="var(--mantine-color-body)" py="md" style={{ zIndex: 5, borderTop: '1px solid var(--mantine-color-default-border)' }}>
            <Group grow>
              <Button variant="default" onClick={onClose} disabled={saving}>Fechar</Button>
              <Button loading={saving} disabled={loading} onClick={handleSaveMembers}>Salvar membros</Button>
            </Group>
          </Box>
        </Stack>
      </Modal>

      <Modal opened={guestModalOpen} onClose={() => { setGuestModalOpen(false); setEditingGuest(null); }} title={editingGuest ? 'Editar participante avulso' : 'Adicionar participante avulso'} centered>
        <Stack>
          <TextInput label="Nome" placeholder="Nome do participante" value={guestName} onChange={(e) => setGuestName(e.currentTarget.value)} required />
          <DateInput label="Data de nascimento (opcional)" placeholder="DD-MM-AAAA" value={guestBirth} onChange={setGuestBirth} valueFormat="DD/MM/YYYY" clearable />
          <Group justify="flex-end">
            <Button variant="default" onClick={() => { setGuestModalOpen(false); setEditingGuest(null); }}>Cancelar</Button>
            <Button loading={guestSaving} onClick={handleSaveGuest}>Salvar</Button>
          </Group>
        </Stack>
      </Modal>

      <MemberFormModal
        opened={memberFormOpen}
        onClose={() => { setMemberFormOpen(false); setEditingMember(null); }}
        member={editingMember}
        areas={areas}
        churchName={churchName}
        members={members}
        cardConfig={cardConfig}
        churchContact={churchContact}
        onSave={handleSaveMember}
      />
    </>
  );
}

function ParticipantCard({ name, badge, color, birth, onEdit, onRemove }: {
  name: string;
  badge: string;
  color: string;
  birth?: string | null;
  onEdit?: () => void;
  onRemove?: () => void;
}) {
  return (
    <Paper withBorder radius="md" p="sm">
      <Group justify="space-between" wrap="nowrap" gap="xs">
        <Box style={{ minWidth: 0 }}>
          <Text fw={600} size="sm">{name}</Text>
          <Badge variant="light" color={color} size="sm">{badge}</Badge>
          <Text size="xs" c="dimmed">Nasc.: {formatDateBR(birth || null)}</Text>
        </Box>
        <Group gap={4} wrap="nowrap">
          {onEdit && <ActionIcon variant="light" color="blue" size="xl" onClick={onEdit} aria-label={`Editar ${name}`}><IconEdit size={18} /></ActionIcon>}
          {onRemove && <ActionIcon variant="light" color="red" size="xl" onClick={onRemove} aria-label={`Remover ${name}`}><IconTrash size={18} /></ActionIcon>}
        </Group>
      </Group>
    </Paper>
  );
}
