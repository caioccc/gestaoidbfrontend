import React, { useEffect, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Button,
  Divider,
  Group,
  Modal,
  MultiSelect,
  Stack,
  Table,
  Text,
  TextInput,
} from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { IconAlertCircle, IconEdit, IconTrash, IconUserPlus } from '@tabler/icons-react';
import { accountsApi, growthGroupsApi } from '../api/accounts';
import { useLanguage } from '../i18n';
import { useFeedback } from '../hooks/useFeedback';
import { formatDateBR } from '../utils/formatDate';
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
  const [members, setMembers] = useState<Member[]>([]);
  const [activeMemberships, setActiveMemberships] = useState<GrowthGroupMembership[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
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
      setSelected(active.filter((m) => !m.is_guest && m.member != null).map((m) => String(m.member)));
    } catch {
      setError('Erro ao carregar membros.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!opened || !group) return;
    load(group.id);
    // lazy load aux data for member edit
    accountsApi.ministryAreas().then(setAreas).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [opened, group?.id]);

  const options = members.map((member) => ({ value: String(member.id), label: member.name }));

  const handleSaveMembers = async () => {
    if (!group) return;
    setSaving(true);
    setError('');
    try {
      const ids = selected.map(Number);
      const payload = canRemove
        ? ids
        : Array.from(new Set([...activeMemberships.filter((m) => !m.is_guest && m.member != null).map((m) => m.member as number), ...ids]));
      await growthGroupsApi.syncGroupMembers(group.id, payload);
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
      <Modal opened={opened} onClose={onClose} title={group ? `Gerenciar membros: ${group.name}` : 'Gerenciar membros'} centered size="100%">
        <Stack gap="md">
          <Text size="sm" c="dimmed">Selecione membros cadastrados para o GC. Participantes avulsos (sem cadastro no módulo de Membros) podem ser adicionados abaixo.</Text>
          {error && <Alert color="red" icon={<IconAlertCircle size={16} />}>{error}</Alert>}

          <MultiSelect label="Membros cadastrados" placeholder="Selecione membros" data={options} value={selected} onChange={setSelected} searchable clearable disabled={loading || saving} nothingFoundMessage="Nenhum membro" />
          <Group justify="space-between">
            <Button variant="light" leftSection={<IconUserPlus size={16} />} onClick={openAddGuest}>Adicionar pessoa avulsa</Button>
            <Group>
              <Button variant="default" onClick={onClose} disabled={saving}>Fechar</Button>
              <Button loading={saving} disabled={loading} onClick={handleSaveMembers}>Salvar membros</Button>
            </Group>
          </Group>

          <Divider label="Participantes no GC" labelPosition="center" />
          <Table striped withTableBorder>
            <Table.Thead><Table.Tr><Table.Th>Nome</Table.Th><Table.Th>Tipo</Table.Th><Table.Th>Nascimento</Table.Th><Table.Th>Ações</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              {memberRows.map((m) => (
                <Table.Tr key={`m-${m.id}`}>
                  <Table.Td>{m.member_name || m.display_name}</Table.Td>
                  <Table.Td><Text size="sm">Membro</Text></Table.Td>
                  <Table.Td>{formatDateBR((members.find(x=>x.id===m.member)?.birth_date) || null)}</Table.Td>
                  <Table.Td>
                    <Group gap="xs">
                      <ActionIcon variant="subtle" color="blue" onClick={() => handleEditMember(m)} title="Editar membro"><IconEdit size={16} /></ActionIcon>
                      {canRemove && <ActionIcon variant="subtle" color="red" onClick={() => handleRemoveMember(m)} title="Remover do GC"><IconTrash size={16} /></ActionIcon>}
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
              {guestRows.map((m) => (
                <Table.Tr key={`g-${m.id}`}>
                  <Table.Td>{m.guest_name || m.display_name}</Table.Td>
                  <Table.Td><Text size="sm">Avulso</Text></Table.Td>
                  <Table.Td>{formatDateBR(m.guest_birth_date || null)}</Table.Td>
                  <Table.Td>
                    <Group gap="xs">
                      <ActionIcon variant="subtle" color="blue" onClick={() => openEditGuest(m)} title="Editar avulso"><IconEdit size={16} /></ActionIcon>
                      {canRemove && <ActionIcon variant="subtle" color="red" onClick={() => handleRemoveGuest(m)} title="Remover avulso"><IconTrash size={16} /></ActionIcon>}
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
              {memberRows.length === 0 && guestRows.length === 0 && (
                <Table.Tr><Table.Td colSpan={4}><Text c="dimmed" ta="center" size="sm">Nenhum participante ativo.</Text></Table.Td></Table.Tr>
              )}
            </Table.Tbody>
          </Table>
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
