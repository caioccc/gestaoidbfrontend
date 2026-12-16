import { useEffect, useMemo, useRef, useState } from 'react';
import { ActionIcon, Badge, Box, Button, Divider, Group, Menu, Modal, NumberInput, Paper, Progress, Select, SimpleGrid, Stack, Stepper, Switch, Table, Text, TextInput, Textarea } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { IconDots, IconPencil, IconPlus, IconTrash, IconUserPlus } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { gcMeetingReportsApi, growthGroupsApi } from '../../api/accounts';
import { formatDateBR } from '../../utils/formatDate';
import { useFeedback } from '../../hooks/useFeedback';
import { MonthYearPicker } from '../MonthYearPicker';
import { useIsCompactList } from '../../hooks/useListBreakpoint';
import MobileItemCard from '../MobileItemCard';
import type { GrowthGroup, GrowthGroupMeetingAttendance, GrowthGroupMeetingReport } from '../../types';

export default function GCCheckinPanel({ canManageAll, canDelete = false, isGcLeaderOnly = false, myMemberId, groups, openSignal }: { canManageAll: boolean; canDelete?: boolean; isGcLeaderOnly?: boolean; myMemberId: number | null; groups: GrowthGroup[]; openSignal?: number }) {
  const fb = useFeedback();
  const isCompact = useIsCompactList();
  const [reports, setReports] = useState<GrowthGroupMeetingReport[]>([]);
  const [loading, setLoading] = useState(false);
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const monthStr = `${year}-${String(month).padStart(2, '0')}`;
  const [groupFilter, setGroupFilter] = useState<string | null>(null);
  const [groupMembers, setGroupMembers] = useState<any[]>([]);
  const [summary, setSummary] = useState<any[]>([]);
  const [opened, setOpened] = useState(false);
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<GrowthGroupMeetingReport | null>(null);
  const [toDelete, setToDelete] = useState<GrowthGroupMeetingReport | null>(null);
  const [form, setForm] = useState<any>({ group: '', meeting_date: new Date(), status: 'REALIZADO', topic: '', notes: '', prayer_requests: '', visitors_count: 0, attendances: [] as GrowthGroupMeetingAttendance[] });

  const myGroups = useMemo(() => {
    if (canManageAll || isGcLeaderOnly) return groups;
    if (myMemberId) return groups.filter(g => g.leader === myMemberId);
    return groups;
  }, [groups, canManageAll, isGcLeaderOnly, myMemberId]);
  const myGroupsRef = useRef<GrowthGroup[]>([]);
  myGroupsRef.current = myGroups;
  const groupFilterRef = useRef<string | null>(null);
  groupFilterRef.current = groupFilter;

  const selectedGroupId = canManageAll
    ? (groupFilter ? Number(groupFilter) : (myGroups.length === 1 ? myGroups[0].id : null))
    : (isGcLeaderOnly ? (myGroups[0]?.id ?? reports[0]?.group ?? null) : (myGroups.length === 1 ? myGroups[0].id : null));

  const load = () => {
    setLoading(true);
    const params: any = { month: monthStr };
    if (groupFilter) params.group = groupFilter;
    Promise.all([
      gcMeetingReportsApi.list(params).catch(() => []),
      gcMeetingReportsApi.summary({ month: monthStr }).catch(() => ({ results: [] })),
      selectedGroupId ? growthGroupsApi.membersOfGroup(selectedGroupId).catch(() => []) : Promise.resolve([]),
    ]).then(([list, sum, members]) => {
      setReports(Array.isArray(list) ? list : ((list as any).results || []));
      setSummary((sum as any)?.results || []);
      setGroupMembers(Array.isArray(members) ? members : []);
    }).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [year, month, groupFilter, canManageAll, isGcLeaderOnly, myGroups.length, selectedGroupId]);
  const handledSignalRef = useRef<number | undefined>(undefined);
  useEffect(() => {
    if (!openSignal || handledSignalRef.current === openSignal) return;
    if (myGroupsRef.current.length > 0) {
      handledSignalRef.current = openSignal;
      openNew();
      return;
    }
    const t = setTimeout(() => {
      if (myGroupsRef.current.length > 0 && handledSignalRef.current !== openSignal) {
        handledSignalRef.current = openSignal;
        openNew();
      }
    }, 500);
    return () => clearTimeout(t);
  }, [openSignal, groups.length]);

  const loadMembers = async (groupId: number, existing?: GrowthGroupMeetingAttendance[]) => {
    try {
      const ms = await growthGroupsApi.membersOfGroup(groupId);
      const base = (ms || []).map((m: any) => {
        const name = m.member_name || m.display_name || m.guest_name || '';
        const isGuest = !!m.is_guest || !m.member;
        return { member: m.member ?? null, member_name: name, person_name: name, is_visitor: isGuest, present: false, _fromGroup: true } as any;
      });
      const merged = [...base];
      (existing || []).forEach((a: any) => {
        const idx = merged.findIndex((x: any) => (a.member && x.member === a.member) || (!a.member && (x.person_name || '').toLowerCase() === (a.person_name || '').toLowerCase()));
        if (idx >= 0) merged[idx] = { ...merged[idx], present: !!a.present, person_name: a.person_name || merged[idx].person_name, is_visitor: !!a.is_visitor || merged[idx].is_visitor };
        else merged.push({ member: a.member ?? null, member_name: a.member_name || a.person_name || '', person_name: a.person_name || a.member_name || '', is_visitor: !!a.is_visitor || !a.member, present: !!a.present, _fromGroup: false });
      });
      const finalRows = existing ? merged : merged.map((r: any) => ({ ...r, present: true }));
      setForm((f: any) => ({ ...f, attendances: finalRows }));
    } catch {
      setForm((f: any) => ({ ...f, attendances: existing || [] }));
    }
  };

  const openNew = async () => {
    const mg = myGroupsRef.current;
    const onlyGroup = mg.length === 1 ? mg[0] : (groups.length === 1 && (isGcLeaderOnly || canManageAll) ? groups[0] : null);
    const g = onlyGroup
      ? String(onlyGroup.id)
      : (groupFilterRef.current && mg.some(x => String(x.id) === groupFilterRef.current) ? groupFilterRef.current : '');
    setEditing(null);
    setStep(0);
    setForm({ group: g, meeting_date: new Date(), status: 'REALIZADO', topic: '', notes: '', prayer_requests: '', visitors_count: 0, attendances: [] });
    setOpened(true);
    if (g) await loadMembers(Number(g));
  };

  const onGroupChange = async (v: string | null) => {
    const mg = myGroupsRef.current;
    if (!canManageAll && !isGcLeaderOnly && v && !mg.some(x => String(x.id) === String(v))) return;
    setForm((f: any) => ({ ...f, group: v || '' }));
    if (v) await loadMembers(Number(v));
    else setForm((f: any) => ({ ...f, attendances: [] }));
  };

  const openEdit = async (r: GrowthGroupMeetingReport) => {
    setEditing(r);
    setStep(0);
    setForm({
      group: String(r.group),
      meeting_date: r.meeting_date ? new Date(`${r.meeting_date}T00:00:00`) : new Date(),
      status: r.status,
      topic: r.topic || '',
      notes: r.notes || '',
      prayer_requests: r.prayer_requests || '',
      visitors_count: r.visitors_count || 0,
      attendances: (r.attendances || []).map((a: any) => ({ ...a, present: !!a.present, _fromGroup: !!a.member })),
    });
    setOpened(true);
    await loadMembers(r.group, r.attendances || []);
  };

  const toggle = (idx: number, present: boolean) => {
    setForm((f: any) => { const a = [...f.attendances]; a[idx] = { ...a[idx], present }; return { ...f, attendances: a }; });
  };
  const markAll = (present: boolean) => setForm((f: any) => ({ ...f, attendances: f.attendances.map((a: any) => ({ ...a, present })) }));
  const addVisitor = () => setForm((f: any) => ({ ...f, attendances: [...f.attendances, { member: null, person_name: '', is_visitor: true, present: true, _fromGroup: false }] }));
  const updateVisitorName = (idx: number, name: string) => setForm((f: any) => { const a = [...f.attendances]; a[idx] = { ...a[idx], person_name: name }; return { ...f, attendances: a }; });
  const removeAttendance = (idx: number) => setForm((f: any) => ({ ...f, attendances: f.attendances.filter((_: any, i: number) => i !== idx) }));

  const save = async () => {
    if (!form.group) { fb.error('Selecione o GC.'); return; }
    if (!canManageAll && !isGcLeaderOnly && !myGroupsRef.current.some(x => String(x.id) === String(form.group))) { fb.error('Você só pode registrar encontros do seu próprio GC.'); return; }
    if (!form.meeting_date) { fb.error('Informe a data do encontro.'); return; }
    setSaving(true);
    try {
      const d = form.meeting_date instanceof Date ? dayjs(form.meeting_date).format('YYYY-MM-DD') : String(form.meeting_date);
      const clean = (form.attendances || []).filter((a: any) => a.member || (a.person_name || '').trim()).map((a: any) => ({ member: a.member, person_name: a.person_name || '', is_visitor: !!a.is_visitor || !a.member, present: !!a.present }));
      const payload: any = {
        group: Number(form.group),
        meeting_date: d,
        status: form.status,
        topic: form.topic || '',
        notes: form.notes || '',
        prayer_requests: form.prayer_requests || '',
        visitors_count: Number(form.visitors_count || 0),
        attendances: clean,
      };
      if (editing) await gcMeetingReportsApi.update(editing.id, payload);
      else await gcMeetingReportsApi.create(payload);
      fb.success(editing ? 'Encontro atualizado.' : 'Check-in registrado.');
      setOpened(false);
      setEditing(null);
      setStep(0);
      load();
    } catch (e: any) {
      const data = e?.response?.data;
      const msg = data?.detail || data?.group?.[0] || data?.meeting_date?.[0] || data?.non_field_errors?.[0] || 'Erro ao salvar encontro.';
      fb.error(typeof msg === 'string' && msg.includes('conjunto único') ? 'Já existe um encontro deste GC nesta data. Edite o registro existente.' : msg);
    } finally { setSaving(false); }
  };

  const remove = async () => {
    if (!toDelete) return;
    try {
      await gcMeetingReportsApi.remove(toDelete.id);
      fb.success('Encontro excluído.');
      setToDelete(null);
      load();
    } catch (e: any) {
      fb.error(e?.response?.data?.detail || 'Não foi possível excluir o encontro.');
    }
  };

  const canEditReport = (r: GrowthGroupMeetingReport) => canManageAll || isGcLeaderOnly || (!!myMemberId && groups.find(g => g.id === r.group)?.leader === myMemberId);
  const attendanceColor = (value?: 'P' | 'F' | '-') => value === 'P' ? 'green' : value === 'F' ? 'red' : 'gray';
  const stepTitles = ['Encontro', 'Detalhes', 'Presenças'];

  const memberReport = useMemo(() => {
    if (!selectedGroupId) return { rows: [] as any[], meetings: [] as GrowthGroupMeetingReport[], realizedCount: 0, avgRate: 0, atRisk: 0 };
    const sortedMeetings = [...reports].filter(r => String(r.group) === String(selectedGroupId)).sort((a, b) => (a.meeting_date || '').localeCompare(b.meeting_date || ''));
    const realized = sortedMeetings.filter(r => r.status === 'REALIZADO');
    const realizedCount = realized.length;
    const map = new Map<string, any>();
    const ensure = (key: string, name: string) => {
      if (!map.has(key)) map.set(key, { key, name, present: 0, total: realizedCount, rate: 0, byMeeting: {} as Record<number, 'P' | 'F' | '-'>, isGuest: key.startsWith('guest:') });
      return map.get(key);
    };
    groupMembers.forEach((m: any) => {
      const name = m.member_name || m.display_name || m.guest_name || 'Participante';
      const key = m.member ? `m:${m.member}` : `guest:${String(name).toLowerCase()}`;
      ensure(key, name);
    });
    realized.forEach((r) => {
      (r.attendances || []).forEach((a: any) => {
        const name = a.member_name || a.person_name || 'Participante';
        const key = a.member ? `m:${a.member}` : `guest:${String(name).toLowerCase()}`;
        const row = ensure(key, name);
        if (a.present) row.byMeeting[r.id] = 'P';
        else row.byMeeting[r.id] = 'F';
      });
    });
    map.forEach((row) => {
      realized.forEach((r) => { if (!row.byMeeting[r.id]) row.byMeeting[r.id] = '-'; });
      row.present = realized.filter((r) => row.byMeeting[r.id] === 'P').length;
      row.total = realizedCount;
      row.rate = realizedCount > 0 ? Math.round((row.present / realizedCount) * 100) : 0;
    });
    const rows = Array.from(map.values()).sort((a, b) => b.rate - a.rate || b.present - a.present || a.name.localeCompare(b.name));
    const avgRate = rows.length ? Math.round(rows.reduce((s: number, r: any) => s + r.rate, 0) / rows.length) : 0;
    const atRisk = rows.filter((r: any) => r.rate < 50).length;
    return { rows, meetings: realized, realizedCount, avgRate, atRisk };
  }, [selectedGroupId, reports, groupMembers]);

  const showMemberReport = isGcLeaderOnly || !!groupFilter;
  const singleGroupText = isGcLeaderOnly ? (myGroups[0]?.name || groups[0]?.name || '') : '';

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Group>
          <MonthYearPicker label="Mês/Ano" year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m); }} />
          {canManageAll && <Select label="GC" clearable data={groups.map(g => ({ value: String(g.id), label: g.name }))} value={groupFilter} onChange={setGroupFilter} w={240} />}
        </Group>
        {(canManageAll || myGroups.length > 0) && <Button leftSection={<IconPlus size={16} />} onClick={openNew}>Registrar encontro</Button>}
      </Group>

      <Paper withBorder p="md" radius="md">
        <Text fw={600} mb="sm">Acompanhamento do mês</Text>
        {showMemberReport ? (
          <Stack gap="sm">
            <Group gap="lg" wrap="wrap">
              <Text size="sm" c="dimmed">Encontros realizados: <Text span fw={700} c="dark">{memberReport.realizedCount}</Text></Text>
              <Text size="sm" c="dimmed">Frequência média: <Text span fw={700} c="dark">{memberReport.avgRate}%</Text></Text>
              <Text size="sm" c="dimmed">Abaixo de 50%: <Text span fw={700} c="dark">{memberReport.atRisk}</Text></Text>
            </Group>
            <Box visibleFrom="lg">
              <div style={{ overflowX: 'auto' }}>
                <Table striped>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Participante</Table.Th>
                      {memberReport.meetings.map((r) => <Table.Th key={r.id}>{formatDateBR(r.meeting_date).slice(0, 5)}</Table.Th>)}
                      <Table.Th>Frequência</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {memberReport.rows.map((row: any) => (
                      <Table.Tr key={row.key}>
                        <Table.Td>
                          <Group gap={6} wrap="nowrap">
                            <Text size="sm">{row.name}</Text>
                            {row.isGuest && <Badge size="xs" color="grape" variant="light">Avulso</Badge>}
                          </Group>
                        </Table.Td>
                        {memberReport.meetings.map((r) => (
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
                    {memberReport.rows.length === 0 && (
                      <Table.Tr><Table.Td colSpan={memberReport.meetings.length + 2}><Text c="dimmed" ta="center" size="sm">Sem dados de presença no período.</Text></Table.Td></Table.Tr>
                    )}
                  </Table.Tbody>
                </Table>
              </div>
            </Box>
            <Stack hiddenFrom="lg" gap="xs">
              {memberReport.rows.map((row: any) => (
                <MobileItemCard key={row.key}>
                  <Stack gap={4}>
                    <Group justify="space-between" gap="xs" wrap="wrap">
                      <Group gap={6} wrap="nowrap">
                        <Text size="sm" fw={600}>{row.name}</Text>
                        {row.isGuest && <Badge size="xs" color="grape" variant="light">Avulso</Badge>}
                      </Group>
                      <Badge size="sm" variant="light" color={row.rate >= 75 ? 'green' : row.rate >= 50 ? 'yellow' : 'red'}>{row.present}/{row.total} ({row.rate}%)</Badge>
                    </Group>
                    <Progress value={row.rate} color={row.rate >= 75 ? 'teal' : row.rate >= 50 ? 'yellow' : 'red'} size="sm" radius="xl" />
                    <Group gap={4} wrap="wrap">
                      {memberReport.meetings.map((r) => (
                        <Badge key={r.id} size="xs" variant="light" color={attendanceColor(row.byMeeting[r.id])}>
                          {formatDateBR(r.meeting_date).slice(0, 5)} {row.byMeeting[r.id]}
                        </Badge>
                      ))}
                      {memberReport.meetings.length === 0 && <Text size="xs" c="dimmed">Sem encontros no período.</Text>}
                    </Group>
                  </Stack>
                </MobileItemCard>
              ))}
              {memberReport.rows.length === 0 && <Text c="dimmed" ta="center" size="sm">Sem dados de presença no período.</Text>}
            </Stack>
            <Text size="xs" c="dimmed">Legenda: P = presente, F = falta, - = sem registro.</Text>
          </Stack>
        ) : (
          <Stack gap="sm">
            <Box visibleFrom="lg">
              <Table striped>
                <Table.Thead><Table.Tr><Table.Th>GC</Table.Th><Table.Th>Líder</Table.Th><Table.Th>Enviou?</Table.Th><Table.Th>Relatos</Table.Th><Table.Th>Média de presentes/encontro</Table.Th><Table.Th>Visitantes</Table.Th><Table.Th>Último</Table.Th></Table.Tr></Table.Thead>
                <Table.Tbody>
                  {summary.map((r: any) => (
                    <Table.Tr key={r.group_id}>
                      <Table.Td>{r.group_name}</Table.Td>
                      <Table.Td>{r.leader_name}</Table.Td>
                      <Table.Td>{r.sent ? <Badge color="green">Enviado</Badge> : <Badge color="gray">Pendente</Badge>}</Table.Td>
                      <Table.Td>{r.reports_count}</Table.Td>
                      <Table.Td>{Number(r.present_average || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</Table.Td>
                      <Table.Td>{r.visitors_total}</Table.Td>
                      <Table.Td>{formatDateBR(r.last_report_date)}</Table.Td>
                    </Table.Tr>
                  ))}
                  {summary.length === 0 && <Table.Tr><Table.Td colSpan={7}><Text c="dimmed" ta="center">Sem dados.</Text></Table.Td></Table.Tr>}
                </Table.Tbody>
              </Table>
            </Box>
            <Stack hiddenFrom="lg" gap="xs">
              {summary.map((r: any) => (
                <MobileItemCard key={r.group_id}>
                  <Stack gap={4}>
                    <Group justify="space-between" gap="xs" wrap="wrap">
                      <Text size="sm" fw={600}>{r.group_name}</Text>
                      {r.sent ? <Badge color="green">Enviado</Badge> : <Badge color="gray">Pendente</Badge>}
                    </Group>
                    <Text size="xs" c="dimmed">Líder: {r.leader_name || '-'}</Text>
                    <SimpleGrid cols={{ base: 2, sm: 3 }} spacing="xs">
                      <div><Text size="xs" c="dimmed">Relatos</Text><Text size="sm" fw={600}>{r.reports_count}</Text></div>
                      <div><Text size="xs" c="dimmed">Média/encontro</Text><Text size="sm" fw={600}>{Number(r.present_average || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</Text></div>
                      <div><Text size="xs" c="dimmed">Visitantes</Text><Text size="sm" fw={600}>{r.visitors_total}</Text></div>
                    </SimpleGrid>
                    <Text size="xs" c="dimmed">Último: {formatDateBR(r.last_report_date)}</Text>
                  </Stack>
                </MobileItemCard>
              ))}
              {summary.length === 0 && <Text c="dimmed" ta="center" size="sm">Sem dados.</Text>}
            </Stack>
          </Stack>
        )}
      </Paper>

      <Paper withBorder p="md" radius="md">
        <Text fw={600} mb="sm">Check-ins registrados</Text>
        {loading ? (
          <Text c="dimmed" ta="center" size="sm">Carregando...</Text>
        ) : (
          <>
            <Box visibleFrom="lg">
              <div style={{ overflowX: 'auto' }}>
                <Table striped>
                  <Table.Thead><Table.Tr><Table.Th>Data</Table.Th><Table.Th>GC</Table.Th><Table.Th>Status</Table.Th><Table.Th>Presentes</Table.Th><Table.Th>Visitantes</Table.Th><Table.Th>Líder</Table.Th><Table.Th>Ações</Table.Th></Table.Tr></Table.Thead>
                  <Table.Tbody>
                    {reports.map((r) => (
                      <Table.Tr key={r.id}>
                        <Table.Td>{formatDateBR(r.meeting_date)}</Table.Td>
                        <Table.Td>{r.group_name}</Table.Td>
                        <Table.Td><Badge color={r.status === 'REALIZADO' ? 'green' : 'orange'} variant="light">{r.status === 'REALIZADO' ? 'Realizado' : 'Cancelado/Adiado'}</Badge></Table.Td>
                        <Table.Td>{r.present_count}</Table.Td>
                        <Table.Td>{r.visitors_count}</Table.Td>
                        <Table.Td>{r.leader_name}</Table.Td>
                        <Table.Td>
                          {canEditReport(r) || canDelete ? (
                            <Menu position="bottom-end" withArrow>
                              <Menu.Target><ActionIcon component="button" variant="subtle" color="gray" aria-label="Ações do check-in"><IconDots size={16} /></ActionIcon></Menu.Target>
                              <Menu.Dropdown>
                                {canEditReport(r) && <Menu.Item leftSection={<IconPencil size={14} />} onClick={() => openEdit(r)}>Editar</Menu.Item>}
                                {canDelete && <Menu.Item color="red" leftSection={<IconTrash size={14} />} onClick={() => setToDelete(r)}>Excluir</Menu.Item>}
                              </Menu.Dropdown>
                            </Menu>
                          ) : (
                            <Text c="dimmed" size="sm">-</Text>
                          )}
                        </Table.Td>
                      </Table.Tr>
                    ))}
                    {reports.length === 0 && <Table.Tr><Table.Td colSpan={7}><Text c="dimmed" ta="center">Nenhum check-in no período.</Text></Table.Td></Table.Tr>}
                  </Table.Tbody>
                </Table>
              </div>
            </Box>
            <Stack hiddenFrom="lg" gap="xs">
              {reports.map((r) => (
                <MobileItemCard key={r.id} actions={canEditReport(r) || canDelete ? (
                  <>
                    {canEditReport(r) && <Menu.Item leftSection={<IconPencil size={14} />} onClick={() => openEdit(r)}>Editar</Menu.Item>}
                    {canDelete && <Menu.Item color="red" leftSection={<IconTrash size={14} />} onClick={() => setToDelete(r)}>Excluir</Menu.Item>}
                  </>
                ) : undefined}>
                  <Stack gap={4}>
                    <Group justify="space-between" gap="xs" wrap="wrap">
                      <Text size="sm" fw={600}>{formatDateBR(r.meeting_date)}</Text>
                      <Badge color={r.status === 'REALIZADO' ? 'green' : 'orange'} variant="light">{r.status === 'REALIZADO' ? 'Realizado' : 'Cancelado/Adiado'}</Badge>
                    </Group>
                    <Text size="sm">{r.group_name}</Text>
                    <Text size="xs" c="dimmed">Líder: {r.leader_name || '-'}</Text>
                    <SimpleGrid cols={{ base: 2 }} spacing="xs">
                      <div><Text size="xs" c="dimmed">Presentes</Text><Text size="sm" fw={600}>{r.present_count}</Text></div>
                      <div><Text size="xs" c="dimmed">Visitantes</Text><Text size="sm" fw={600}>{r.visitors_count}</Text></div>
                    </SimpleGrid>
                  </Stack>
                </MobileItemCard>
              ))}
              {reports.length === 0 && <Text c="dimmed" ta="center">Nenhum check-in no período.</Text>}
            </Stack>
          </>
        )}
      </Paper>

      <Modal opened={opened} onClose={() => { setOpened(false); setEditing(null); setStep(0); }} title={editing ? 'Editar encontro' : 'Registrar encontro'} fullScreen={isCompact} centered={!isCompact} size="lg">
        <Stack style={{ height: isCompact ? '100dvh' : 'auto' }} gap="md">
          {isCompact && (
            <Stack gap={4} mb="xs">
              <Text size="sm" fw={600}>Passo {step + 1} de {stepTitles.length}: {stepTitles[step]}</Text>
              <Progress value={((step + 1) / stepTitles.length) * 100} size="xs" />
            </Stack>
          )}
          <Stepper active={step} onStepClick={setStep} allowNextStepsSelect color="teal" size={isCompact ? 'sm' : 'md'} iconSize={isCompact ? 26 : 32} styles={isCompact ? { steps: { display: 'none' } } : undefined}>
            <Stepper.Step label="Encontro" description={isCompact ? undefined : 'Data e status'}>
              <Stack gap="sm" mt={isCompact ? 0 : 'xl'} maw={isCompact ? undefined : 620}>
                {isGcLeaderOnly || (!canManageAll && myGroups.length <= 1) ? (
                  <TextInput label="GC" value={singleGroupText || myGroups[0]?.name || groups[0]?.name || ''} readOnly />
                ) : (
                  <Select label="GC" data={myGroups.map(g => ({ value: String(g.id), label: g.name }))} value={form.group} onChange={onGroupChange} required disabled={!!editing && !canManageAll} />
                )}
                <DateInput label="Data do encontro" value={form.meeting_date} onChange={(v) => setForm({ ...form, meeting_date: v })} valueFormat="DD/MM/YYYY" required />
                <Select label="Status do encontro" data={[{ value: 'REALIZADO', label: 'Realizado' }, { value: 'CANCELADO', label: 'Cancelado / Adiado' }]} value={form.status} onChange={(v) => setForm({ ...form, status: v || 'REALIZADO' })} />
              </Stack>
            </Stepper.Step>
            <Stepper.Step label="Detalhes" description={isCompact ? undefined : 'Tema e observações'}>
              <Stack gap="sm" mt={isCompact ? 0 : 'xl'} maw={isCompact ? undefined : 620}>
                <NumberInput label="Visitantes" min={0} value={form.visitors_count} onChange={(v) => setForm({ ...form, visitors_count: Number(v || 0) })} />
                <TextInput label="Tema / palavra (opcional)" value={form.topic} onChange={(e) => setForm({ ...form, topic: e.currentTarget.value })} />
                <Textarea label="Pedidos de oração" value={form.prayer_requests} onChange={(e) => setForm({ ...form, prayer_requests: e.currentTarget.value })} minRows={3} />
                <Textarea label="Observações / resumo" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.currentTarget.value })} minRows={3} />
              </Stack>
            </Stepper.Step>
            <Stepper.Step label="Presenças" description={isCompact ? undefined : 'Integrantes do GC'}>
              <Stack gap="sm" mt={isCompact ? 0 : 'xl'}>
                <Group gap="xs" wrap="wrap">
                  <Button size="xs" variant="light" fullWidth={isCompact} onClick={() => markAll(true)}>Marcar todos presentes</Button>
                  <Button size="xs" variant="subtle" fullWidth={isCompact} onClick={() => markAll(false)}>Limpar</Button>
                  <Button size="xs" variant="light" fullWidth={isCompact} leftSection={<IconUserPlus size={14} />} onClick={addVisitor}>Adicionar visitante</Button>
                </Group>
                <Divider label="Presença dos integrantes" />
                <Stack gap={6}>
                  {form.attendances.map((a: any, idx: number) => (
                    <Paper key={idx} withBorder p="xs" radius="md">
                      <Group justify="space-between" gap="xs" wrap="wrap">
                        <Switch checked={!!a.present} onChange={(e) => toggle(idx, e.currentTarget.checked)} label={(a.member || a._fromGroup) ? (a.member_name || a.person_name || 'Participante') : undefined} aria-label="Presença" style={{ flex: 1, minWidth: 180 }} />
                        {a.is_visitor && <Badge size="xs" color="grape">Visitante</Badge>}
                        {!a.member && !a._fromGroup && (
                          <Group gap="xs" wrap="nowrap" w="100%">
                            <TextInput placeholder="Nome do visitante" value={a.person_name} onChange={(e) => updateVisitorName(idx, e.currentTarget.value)} style={{ flex: 1 }} />
                            <ActionIcon variant="subtle" color="red" aria-label="Remover visitante" onClick={() => removeAttendance(idx)}><IconTrash size={16} /></ActionIcon>
                          </Group>
                        )}
                      </Group>
                    </Paper>
                  ))}
                  {form.attendances.length === 0 && <Text size="sm" c="dimmed">Selecione um GC para carregar integrantes.</Text>}
                </Stack>
              </Stack>
            </Stepper.Step>
          </Stepper>
          <Group justify="flex-end" mt="auto" pt="xl" gap="sm" wrap="wrap" style={{ position: isCompact ? 'sticky' : undefined, bottom: isCompact ? 0 : undefined, backgroundColor: isCompact ? 'var(--mantine-color-body)' : undefined, zIndex: 1 }}>
            {step > 0 && <Button variant="default" fullWidth={isCompact} onClick={() => setStep((s) => s - 1)}>Voltar</Button>}
            {step < 2 ? (
              <Button fullWidth={isCompact} onClick={() => setStep((s) => s + 1)}>Próximo</Button>
            ) : (
              <Button fullWidth={isCompact} loading={saving} onClick={save}>Salvar</Button>
            )}
          </Group>
        </Stack>
      </Modal>

      <Modal opened={!!toDelete} onClose={() => setToDelete(null)} title="Excluir encontro" centered>
        <Stack>
          <Text>Deseja excluir o encontro de <b>{toDelete?.group_name}</b> em <b>{formatDateBR(toDelete?.meeting_date || null)}</b>?</Text>
          <Text size="sm" c="dimmed">Essa ação não pode ser desfeita.</Text>
          <Group justify="flex-end"><Button variant="default" onClick={() => setToDelete(null)}>Cancelar</Button><Button color="red" onClick={remove}>Excluir</Button></Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
