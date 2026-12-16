import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActionIcon, Badge, Box, Button, Group, Modal, MultiSelect, Paper, Progress, SimpleGrid, Stack, Table, Text, TextInput, ThemeIcon } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { IconBell, IconChartBar, IconCheck, IconDownload, IconEdit, IconExternalLink, IconFileText, IconHomeHeart, IconTrash, IconUserPlus, IconUsers } from '@tabler/icons-react';
import { useRouter } from 'next/router';
import { accountsApi, gcMaterialsApi, gcMeetingReportsApi, gcNoticesApi, growthGroupsApi } from '../../api/accounts';
import { useAuth } from '../../contexts/AuthContext';
import { useFeedback } from '../../hooks/useFeedback';
import { useIsCompactList } from '../../hooks/useListBreakpoint';
import { formatDateBR, formatDateTimeBR } from '../../utils/formatDate';
import { MonthYearPicker } from '../MonthYearPicker';
import MobileItemCard from '../MobileItemCard';
import { SectionCard, SkeletonCards, EmptyState } from './primitives';
import type { GCNotice, GrowthGroup, GrowthGroupMeetingReport, GrowthGroupMembership, Member } from '../../types';

type SummaryRow = { group_id: number; group_name: string; leader_name: string; reports_count: number; present_total: number; visitors_total: number; last_report_date: string | null; sent: boolean; };

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = rows.map((r) => r.map(escape).join(';')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

function toIsoDate(v: Date | string | null) {
  if (!v) return '';
  if (typeof v === 'string') return v.slice(0, 10);
  return `${v.getFullYear()}-${String(v.getMonth() + 1).padStart(2, '0')}-${String(v.getDate()).padStart(2, '0')}`;
}

function attendanceColor(value?: 'P' | 'F' | '-') {
  return value === 'P' ? 'green' : value === 'F' ? 'red' : 'gray';
}


function GeneralGCDashboard({ year, month }: { year: number; month: number }) {
  const router = useRouter();
  const { user } = useAuth();
  const fb = useFeedback();
  const isAdmin = !!user?.is_staff;
  const role = (user?.role || '') as string;
  const isGeneral = isAdmin || ['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'LIDER_GERAL_GC'].includes(role);
  const monthStr = `${year}-${String(month).padStart(2, '0')}`;
  const [loading, setLoading] = useState(true);
  const [groups, setGroups] = useState<GrowthGroup[]>([]);
  const [summary, setSummary] = useState<SummaryRow[]>([]);
  const [notices, setNotices] = useState<GCNotice[]>([]);
  const [materialsCount, setMaterialsCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [g, sum, n, mats] = await Promise.all([
        growthGroupsApi.list().catch(() => [] as GrowthGroup[]),
        gcMeetingReportsApi.summary({ month: monthStr }).catch(() => ({ results: [] })),
        gcNoticesApi.list({ active: '1' }).catch(() => []),
        gcMaterialsApi.list({ active: '1' }).catch(() => ({ results: [], count: 0 })),
      ]);
      setGroups(g || []);
      setSummary((sum?.results || []) as SummaryRow[]);
      const nList = Array.isArray(n) ? n : ((n as any)?.results || []);
      setNotices(nList);
      const mList = Array.isArray(mats) ? mats : ((mats as any)?.results || []);
      setMaterialsCount(Array.isArray(mats) ? mats.length : ((mats as any)?.count ?? mList.length));
    } finally { setLoading(false); }
  }, [monthStr]);
  useEffect(() => { load(); }, [load]);

  const kpis = useMemo(() => {
    const activeGroups = summary.length || groups.filter((g) => g.is_active).length;
    const sent = summary.filter((r) => r.sent).length;
    const pending = Math.max(activeGroups - sent, 0);
    const meetings = summary.reduce((a, r) => a + (r.reports_count || 0), 0);
    const present = summary.reduce((a, r) => a + (r.present_total || 0), 0);
    const visitors = summary.reduce((a, r) => a + (r.visitors_total || 0), 0);
    const avg = meetings > 0 ? (present / meetings).toFixed(1) : '0';
    const rate = activeGroups > 0 ? Math.round((sent / activeGroups) * 100) : 0;
    const unread = notices.filter((n) => (n.my_read === false || (n as any).is_read === false)).length;
    return { activeGroups, sent, pending, meetings, present, visitors, avg, rate, unread };
  }, [summary, groups, notices]);

  const exportCsv = () => {
    const rows: (string | number)[][] = [
      ['GC', 'Líder', 'Status', 'Encontros', 'Presentes', 'Visitantes', 'Último check-in'],
      ...summary.map((r) => [r.group_name, r.leader_name || '-', r.sent ? 'Enviado' : 'Pendente', r.reports_count, r.present_total, r.visitors_total, formatDateBR(r.last_report_date)]),
      ['TOTAL', '', '', kpis.meetings, kpis.present, kpis.visitors, ''],
    ];
    downloadCsv(`relatorio-gcs-${monthStr}.csv`, rows);
  };
  const markRead = async (id: number) => { try { await gcNoticesApi.ack(id); load(); } catch { fb.error('Não foi possível confirmar a leitura.'); } };
  if (loading) return <Stack gap="md"><SkeletonCards count={4} /><SkeletonCards count={4} /></Stack>;

  return (
    <Stack gap="md">
      <SimpleGrid cols={{ base: 2, sm: 3, lg: 5 }} spacing="md">
        <Kpi title="GCs ativos" value={kpis.activeGroups} icon={<IconHomeHeart size={18} />} color="teal" />
        <Kpi title="Check-ins enviados" value={kpis.sent} icon={<IconCheck size={18} />} color="green" hint={`${kpis.rate}% no mês`} />
        <Kpi title="Pendentes no mês" value={kpis.pending} icon={<IconChartBar size={18} />} color={kpis.pending ? 'orange' : 'gray'} />
        <Kpi title="Presentes (mês)" value={kpis.present} icon={<IconUsers size={18} />} color="blue" hint={`Média ${kpis.avg} por encontro`} />
        <Kpi title="Visitantes (mês)" value={kpis.visitors} icon={<IconUsers size={18} />} color="grape" hint={`${kpis.meetings} encontro(s)`} />
      </SimpleGrid>
      <SectionCard title={isGeneral ? 'Relatório mensal dos GCs' : 'Meus GCs - relatório do mês'} description={`Competência ${monthStr}`} color="teal" icon={<IconChartBar size={18} />}
        action={<Group gap="xs"><Button size="xs" variant="light" leftSection={<IconDownload size={14} />} onClick={exportCsv}>Exportar CSV</Button><Button size="xs" variant="light" leftSection={<IconExternalLink size={14} />} onClick={() => router.push('/growth-groups')}>Abrir GCs</Button></Group>}>
        <Table striped highlightOnHover>
          <Table.Thead><Table.Tr><Table.Th>GC</Table.Th><Table.Th>Líder</Table.Th><Table.Th>Status</Table.Th><Table.Th>Encontros</Table.Th><Table.Th>Presentes</Table.Th><Table.Th>Visitantes</Table.Th><Table.Th>Último check-in</Table.Th></Table.Tr></Table.Thead>
          <Table.Tbody>
            {summary.map((r) => (
              <Table.Tr key={r.group_id} style={{ cursor: 'pointer' }} onClick={() => router.push('/growth-groups')}>
                <Table.Td>{r.group_name}</Table.Td><Table.Td>{r.leader_name || '-'}</Table.Td>
                <Table.Td>{r.sent ? <Badge color="green" variant="light">Enviado</Badge> : <Badge color="gray" variant="light">Pendente</Badge>}</Table.Td>
                <Table.Td>{r.reports_count}</Table.Td><Table.Td>{r.present_total}</Table.Td><Table.Td>{r.visitors_total}</Table.Td><Table.Td>{formatDateBR(r.last_report_date)}</Table.Td>
              </Table.Tr>
            ))}
            {summary.length === 0 && <Table.Tr><Table.Td colSpan={7}><Text c="dimmed" ta="center">Sem dados no mês.</Text></Table.Td></Table.Tr>}
          </Table.Tbody>
          {summary.length > 0 && (<Table.Tfoot><Table.Tr><Table.Th>Total</Table.Th><Table.Th /><Table.Th>{kpis.sent}/{kpis.activeGroups} enviados</Table.Th><Table.Th>{kpis.meetings}</Table.Th><Table.Th>{kpis.present}</Table.Th><Table.Th>{kpis.visitors}</Table.Th><Table.Th /></Table.Tr></Table.Tfoot>)}
        </Table>
      </SectionCard>
      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        <SectionCard title="Avisos" description={`${kpis.unread} não lido(s)`} color="orange" icon={<IconBell size={18} />} action={<Button size="xs" variant="subtle" onClick={() => router.push('/growth-groups?tab=notices')}>Ver mural</Button>}>
          <Stack gap="sm">
            {notices.slice(0, 5).map((n) => (
              <Paper key={n.id} withBorder p="sm" radius="md"><Group justify="space-between" align="flex-start" wrap="nowrap"><div><Group gap="xs"><Text fw={600} size="sm">{n.title}</Text>{n.pinned && <Badge size="xs" color="orange">Fixado</Badge>}</Group><Text size="xs" c="dimmed" lineClamp={2}>{n.message}</Text><Text size="xs" c="dimmed">{formatDateTimeBR(n.created_at)}</Text></div>{(n.my_read === false || (n as any).is_read === false) && <Button size="xs" variant="light" onClick={() => markRead(n.id)}>Li</Button>}</Group></Paper>
            ))}
            {notices.length === 0 && <EmptyState title="Nenhum aviso" />}
          </Stack>
        </SectionCard>
        <SectionCard title="Materiais & atalhos" description={`${materialsCount} material(is) disponível(is)`} color="blue" icon={<IconFileText size={18} />} action={<Button size="xs" variant="subtle" onClick={() => router.push('/growth-groups?tab=materials')}>Ver materiais</Button>}>
          <Stack gap="sm">
            <Text size="sm" c="dimmed">Acesse a Central de Materiais para baixar, compartilhar no WhatsApp ou abrir o QR Code.</Text>
            <Group>
              <Button variant="light" leftSection={<IconFileText size={16} />} onClick={() => router.push('/growth-groups?tab=materials')}>Central de Materiais</Button>
              <Button variant="light" color="teal" leftSection={<IconHomeHeart size={16} />} onClick={() => router.push('/growth-groups?tab=checkin&open=new')}>Registrar Encontro</Button>
            </Group>
          </Stack>
        </SectionCard>
      </SimpleGrid>
    </Stack>
  );
}

function LeaderGCDashboard() {
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const [loading, setLoading] = useState(true);
  const [group, setGroup] = useState<GrowthGroup | null>(null);
  const [memberships, setMemberships] = useState<GrowthGroupMembership[]>([]);
  const [allMembers, setAllMembers] = useState<Member[]>([]);
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [savingMembers, setSavingMembers] = useState(false);
  const [guestOpen, setGuestOpen] = useState(false);
  const [editingGuest, setEditingGuest] = useState<GrowthGroupMembership | null>(null);
  const [guestName, setGuestName] = useState('');
  const [guestBirth, setGuestBirth] = useState<Date | string | null>(null);
  const [guestSaving, setGuestSaving] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<{ kind: 'member' | 'guest'; id: number; memberId?: number; name: string } | null>(null);
  const [removing, setRemoving] = useState(false);
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [reports, setReports] = useState<GrowthGroupMeetingReport[]>([]);
  const monthStr = `${year}-${String(month).padStart(2, '0')}`;

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const groups = await growthGroupsApi.list().catch(() => [] as GrowthGroup[]);
      const g = (groups || [])[0] || null;
      setGroup(g);
      if (g) {
        const [ms, all] = await Promise.all([
          growthGroupsApi.membersOfGroup(g.id).catch(() => [] as GrowthGroupMembership[]),
          accountsApi.members().catch(() => [] as Member[]),
        ]);
        setMemberships((ms || []).filter((m) => m.status === 'ACTIVE'));
        setAllMembers(all || []);
      } else {
        setMemberships([]);
      }
    } finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!group) { setReports([]); return; }
    let active = true;
    gcMeetingReportsApi.list({ group: String(group.id), month: monthStr })
      .then((list: any) => {
        if (!active) return;
        setReports(Array.isArray(list) ? list : (list?.results || []));
      })
      .catch(() => { if (active) setReports([]); });
    return () => { active = false; };
  }, [group?.id, monthStr]);

  const memberRows = memberships.filter((m) => !m.is_guest);
  const guestRows = memberships.filter((m) => m.is_guest);
  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return memberRows;
    return memberRows.filter((m) => (m.member_name || m.display_name || '').toLowerCase().includes(q));
  }, [memberRows, search]);
  const filteredGuests = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return guestRows;
    return guestRows.filter((m) => (m.guest_name || m.display_name || '').toLowerCase().includes(q));
  }, [guestRows, search]);

  const participation = useMemo(() => {
    const meetings = reports
      .filter((r) => r.status === 'REALIZADO')
      .sort((a, b) => (a.meeting_date || '').localeCompare(b.meeting_date || ''));
    const map = new Map<string, any>();
    const ensure = (key: string, name: string) => {
      if (!map.has(key)) map.set(key, { key, name, present: 0, total: meetings.length, rate: 0, byMeeting: {} as Record<number, 'P' | 'F' | '-'> });
      return map.get(key);
    };
    memberships.forEach((m) => {
      const name = m.member_name || m.display_name || m.guest_name || 'Participante';
      const key = m.member ? `m:${m.member}` : `guest:${String(name).toLowerCase()}`;
      ensure(key, name);
    });
    meetings.forEach((r) => {
      (r.attendances || []).forEach((a) => {
        const name = a.member_name || a.person_name || 'Participante';
        const key = a.member ? `m:${a.member}` : `guest:${String(name).toLowerCase()}`;
        const row = ensure(key, name);
        row.byMeeting[r.id] = a.present ? 'P' : 'F';
      });
    });
    map.forEach((row) => {
      meetings.forEach((r) => { if (!row.byMeeting[r.id]) row.byMeeting[r.id] = '-'; });
      row.present = meetings.filter((r) => row.byMeeting[r.id] === 'P').length;
      row.total = meetings.length;
      row.rate = meetings.length > 0 ? Math.round((row.present / meetings.length) * 100) : 0;
    });
    const rows = Array.from(map.values()).sort((a, b) => b.rate - a.rate || a.name.localeCompare(b.name));
    const avgRate = rows.length ? Math.round(rows.reduce((s: number, r: any) => s + r.rate, 0) / rows.length) : 0;
    return { meetings, rows, avgRate };
  }, [reports, memberships]);

  const memberOptions = allMembers
    .filter((m) => !memberRows.some((x) => x.member === m.id))
    .map((m) => ({ value: String(m.id), label: m.name }));

  const saveMembers = async () => {
    if (!group) return;
    setSavingMembers(true);
    try {
      const existing = memberRows.map((m) => m.member as number).filter(Boolean);
      const toAdd = selected.map(Number);
      await growthGroupsApi.syncGroupMembers(group.id, Array.from(new Set([...existing, ...toAdd])));
      fb.success('Membros adicionados ao GC.');
      setAddOpen(false); setSelected([]);
      await load();
    } catch (e: any) { fb.error(e?.response?.data?.detail || 'Erro ao adicionar membros.'); }
    finally { setSavingMembers(false); }
  };

  const confirmRemove = async () => {
    if (!group || !removeTarget) return;
    setRemoving(true);
    try {
      if (removeTarget.kind === 'member' && removeTarget.memberId) {
        await growthGroupsApi.removeMemberFromGroup(group.id, removeTarget.memberId);
        fb.success('Membro removido do GC.');
      } else {
        await growthGroupsApi.removeGuest(group.id, removeTarget.id);
        fb.success('Participante removido do GC.');
      }
      setRemoveTarget(null);
      await load();
    } catch (e: any) { fb.error(e?.response?.data?.detail || 'Erro ao remover participante do GC.'); }
    finally { setRemoving(false); }
  };

  const openAddGuest = () => { setEditingGuest(null); setGuestName(''); setGuestBirth(null); setGuestOpen(true); };
  const openEditGuest = (m: GrowthGroupMembership) => { setEditingGuest(m); setGuestName(m.guest_name || ''); setGuestBirth(m.guest_birth_date ? new Date(m.guest_birth_date + 'T00:00:00') : null); setGuestOpen(true); };
  const saveGuest = async () => {
    if (!group) return;
    const name = guestName.trim();
    if (!name) { fb.error('Informe o nome.'); return; }
    const birth = toIsoDate(guestBirth) || null;
    setGuestSaving(true);
    try {
      if (editingGuest) {
        await growthGroupsApi.updateGuest(group.id, editingGuest.id, { guest_name: name, guest_birth_date: birth as any });
        fb.success('Participante atualizado.');
      } else {
        await growthGroupsApi.addGuest(group.id, { guest_name: name, guest_birth_date: birth as any });
        fb.success('Participante adicionado.');
      }
      setGuestOpen(false); setEditingGuest(null);
      await load();
    } catch (e: any) { fb.error(e?.response?.data?.detail || 'Erro ao salvar participante.'); }
    finally { setGuestSaving(false); }
  };

  if (loading) return <Stack gap="md"><SkeletonCards count={2} /></Stack>;
  if (!group) return <Paper withBorder p="lg" radius="md"><Text c="dimmed">Nenhum GC vinculado à sua liderança.</Text></Paper>;

  return (
    <Stack gap="md">
      <Paper withBorder p="md" radius="md">
        <Group justify="space-between" align="flex-start" wrap="wrap">
          <div>
            <Text fw={700} size="lg">{group.name}</Text>
            <Text size="sm" c="dimmed">{(group as any).weekday_display || ''}{group.time ? ` • ${String(group.time).slice(0,5)}` : ''}{group.leader_name ? ` • Líder: ${group.leader_name}` : ''}</Text>
            <Group gap="xs" mt={6}>
              <Badge variant="light" color="teal">{memberRows.length} membro(s)</Badge>
              <Badge variant="light" color="grape">{guestRows.length} visitante(s)/avulso(s)</Badge>
            </Group>
          </div>
          <MonthYearPicker label="Mês/Ano" year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m); }} w={isCompact ? 160 : 180} />
        </Group>
      </Paper>

      <SectionCard title="Participantes do GC" description="Membros e visitantes do seu grupo" color="teal" icon={<IconUsers size={18} />}
        action={<Group gap="xs"><Button size="xs" variant="light" leftSection={<IconUserPlus size={14} />} onClick={() => setAddOpen(true)}>Adicionar membro</Button><Button size="xs" variant="light" color="grape" leftSection={<IconUserPlus size={14} />} onClick={openAddGuest}>Adicionar visitante/avulso</Button></Group>}>
        <Stack gap="sm">
          <TextInput placeholder="Buscar participante..." value={search} onChange={(e) => setSearch(e.currentTarget.value)} />
          <Table striped highlightOnHover>
            <Table.Thead><Table.Tr><Table.Th>Nome</Table.Th><Table.Th>Tipo</Table.Th><Table.Th>Nascimento</Table.Th><Table.Th>Ação</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              {filteredMembers.map((m) => (
                <Table.Tr key={`m-${m.id}`}>
                  <Table.Td>{m.member_name || m.display_name}</Table.Td>
                  <Table.Td><Badge size="sm" variant="light">Membro</Badge></Table.Td>
                  <Table.Td>{formatDateBR((allMembers.find(x=>x.id===m.member)?.birth_date) || null)}</Table.Td>
                  <Table.Td>
                    <ActionIcon variant="subtle" color="red" onClick={() => setRemoveTarget({ kind: 'member', id: m.id, memberId: m.member ?? undefined, name: m.member_name || m.display_name || 'membro' })} title="Remover do GC"><IconTrash size={16} /></ActionIcon>
                  </Table.Td>
                </Table.Tr>
              ))}
              {filteredGuests.map((m) => (
                <Table.Tr key={`g-${m.id}`}>
                  <Table.Td>{m.guest_name || m.display_name}</Table.Td>
                  <Table.Td><Badge size="sm" variant="light" color="grape">Avulso</Badge></Table.Td>
                  <Table.Td>{formatDateBR(m.guest_birth_date || null)}</Table.Td>
                  <Table.Td>
                    <Group gap="xs">
                      <ActionIcon variant="subtle" color="blue" onClick={() => openEditGuest(m)} title="Editar avulso"><IconEdit size={16} /></ActionIcon>
                      <ActionIcon variant="subtle" color="red" onClick={() => setRemoveTarget({ kind: 'guest', id: m.id, name: m.guest_name || m.display_name || 'participante' })} title="Remover avulso"><IconTrash size={16} /></ActionIcon>
                    </Group>
                  </Table.Td>
                </Table.Tr>
              ))}
              {filteredMembers.length === 0 && filteredGuests.length === 0 && (
                <Table.Tr><Table.Td colSpan={4}><Text c="dimmed" ta="center" size="sm">Nenhum participante encontrado.</Text></Table.Td></Table.Tr>
              )}
            </Table.Tbody>
          </Table>
        </Stack>
      </SectionCard>

      <SectionCard title="Participação por membro (GC selecionado)" description={`${participation.meetings.length} encontro(s) realizado(s) no período`} color="blue" icon={<IconChartBar size={18} />}>
        <Stack gap="sm">
          <Text size="sm" c="dimmed">Frequência média: <Text span fw={700} c="dark">{participation.avgRate}%</Text></Text>
          <Box visibleFrom="lg">
            <div style={{ overflowX: 'auto' }}>
              <Table striped>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Participante</Table.Th>
                    {participation.meetings.map((r) => <Table.Th key={r.id}>{formatDateBR(r.meeting_date).slice(0, 5)}</Table.Th>)}
                    <Table.Th>Frequência</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {participation.rows.map((row: any) => (
                    <Table.Tr key={row.key}>
                      <Table.Td><Text size="sm">{row.name}</Text></Table.Td>
                      {participation.meetings.map((r) => (
                        <Table.Td key={r.id}>
                          <Badge size="sm" variant="light" color={attendanceColor(row.byMeeting[r.id])}>{row.byMeeting[r.id]}</Badge>
                        </Table.Td>
                      ))}
                      <Table.Td style={{ minWidth: 140 }}>
                        <Text size="xs" c="dimmed" mb={4}>{row.present}/{row.total} ({row.rate}%)</Text>
                        <Progress value={row.rate} color={row.rate >= 75 ? 'teal' : row.rate >= 50 ? 'yellow' : 'red'} size="sm" radius="xl" />
                      </Table.Td>
                    </Table.Tr>
                  ))}
                  {participation.rows.length === 0 && (
                    <Table.Tr><Table.Td colSpan={participation.meetings.length + 2}><Text c="dimmed" ta="center" size="sm">Sem check-ins no período.</Text></Table.Td></Table.Tr>
                  )}
                </Table.Tbody>
              </Table>
            </div>
          </Box>
          <Stack hiddenFrom="lg" gap="xs">
            {participation.rows.map((row: any) => (
              <MobileItemCard key={row.key}>
                <Stack gap={4}>
                  <Group justify="space-between" gap="xs" wrap="wrap">
                    <Text size="sm" fw={600}>{row.name}</Text>
                    <Badge size="sm" variant="light" color={row.rate >= 75 ? 'green' : row.rate >= 50 ? 'yellow' : 'red'}>{row.present}/{row.total} ({row.rate}%)</Badge>
                  </Group>
                  <Progress value={row.rate} color={row.rate >= 75 ? 'teal' : row.rate >= 50 ? 'yellow' : 'red'} size="sm" radius="xl" />
                  <Group gap={4} wrap="wrap">
                    {participation.meetings.map((r) => (
                      <Badge key={r.id} size="xs" variant="light" color={attendanceColor(row.byMeeting[r.id])}>
                        {formatDateBR(r.meeting_date).slice(0, 5)} {row.byMeeting[r.id]}
                      </Badge>
                    ))}
                    {participation.meetings.length === 0 && <Text size="xs" c="dimmed">Sem encontros no período.</Text>}
                  </Group>
                </Stack>
              </MobileItemCard>
            ))}
            {participation.rows.length === 0 && <Text c="dimmed" ta="center" size="sm">Sem check-ins no período.</Text>}
          </Stack>
          <Text size="xs" c="dimmed">Legenda: P = presente, F = falta, - = sem registro.</Text>
        </Stack>
      </SectionCard>

      <Modal opened={addOpen} onClose={() => setAddOpen(false)} title="Adicionar membro ao GC" centered>
        <Stack>
          <MultiSelect label="Membros cadastrados" placeholder="Selecione membros" data={memberOptions} value={selected} onChange={setSelected} searchable clearable nothingFoundMessage="Nenhum membro disponível" />
          <Text size="xs" c="dimmed">Você pode adicionar ou remover membros do GC (o cadastro do membro não é excluído).</Text>
          <Group justify="flex-end"><Button variant="default" onClick={() => setAddOpen(false)}>Cancelar</Button><Button loading={savingMembers} onClick={saveMembers} disabled={selected.length===0}>Adicionar</Button></Group>
        </Stack>
      </Modal>

      <Modal opened={guestOpen} onClose={() => { setGuestOpen(false); setEditingGuest(null); }} title={editingGuest ? 'Editar participante avulso' : 'Adicionar participante avulso'} centered>
        <Stack>
          <TextInput label="Nome" placeholder="Nome do participante" value={guestName} onChange={(e) => setGuestName(e.currentTarget.value)} required />
          <DateInput label="Data de nascimento (opcional)" placeholder="DD/MM/AAAA" value={guestBirth} onChange={setGuestBirth} valueFormat="DD/MM/YYYY" clearable />
          <Group justify="flex-end"><Button variant="default" onClick={() => { setGuestOpen(false); setEditingGuest(null); }}>Cancelar</Button><Button loading={guestSaving} onClick={saveGuest}>Salvar</Button></Group>
        </Stack>
      </Modal>

      <Modal opened={!!removeTarget} onClose={() => setRemoveTarget(null)} title="Remover do GC" centered>
        <Stack>
          <Text>Remover <b>{removeTarget?.name}</b> do GC?</Text>
          <Text size="sm" c="dimmed">{removeTarget?.kind === 'member' ? 'O cadastro do membro não será excluído, apenas o vínculo com este GC.' : 'O participante avulso será removido deste GC.'}</Text>
          <Group justify="flex-end"><Button variant="default" onClick={() => setRemoveTarget(null)}>Cancelar</Button><Button color="red" loading={removing} onClick={confirmRemove}>Remover</Button></Group>
        </Stack>
      </Modal>
    </Stack>
  );
}

function Kpi({ title, value, icon, color, hint }: { title: string; value: number | string; icon: React.ReactNode; color: string; hint?: string }) {
  return (
    <Paper withBorder p="md" radius="md">
      <Group justify="space-between" align="flex-start">
        <div>
          <Text size="xs" c="dimmed" tt="uppercase" fw={700}>{title}</Text>
          <Text fw={700} size="xl">{value}</Text>
          {hint && <Text size="xs" c="dimmed">{hint}</Text>}
        </div>
        <ThemeIcon variant="light" color={color} size="lg" radius="md">{icon}</ThemeIcon>
      </Group>
    </Paper>
  );
}

export default function GCDashboard({ year, month }: { year: number; month: number }) {
  const { user } = useAuth();
  const isAdmin = !!user?.is_staff;
  const role = (user?.role || '') as string;
  const isGcLeaderOnly = !isAdmin && role === 'LIDER_GC';
  if (isGcLeaderOnly) return <LeaderGCDashboard />;
  return <GeneralGCDashboard year={year} month={month} />;
}
