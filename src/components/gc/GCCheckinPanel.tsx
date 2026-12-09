import { useEffect, useMemo, useRef, useState } from 'react';
import { ActionIcon, Badge, Button, Checkbox, Divider, Group, Menu, Modal, NumberInput, Paper, Select, SimpleGrid, Stack, Table, Text, TextInput, Textarea } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import { IconDots, IconPencil, IconPlus, IconTrash, IconUserPlus } from '@tabler/icons-react';
import dayjs from 'dayjs';
import { gcMeetingReportsApi, growthGroupsApi } from '../../api/accounts';
import { formatDateBR } from '../../utils/formatDate';
import { useFeedback } from '../../hooks/useFeedback';
import { MonthYearPicker } from '../MonthYearPicker';
import { useIsMobile } from '../../hooks/useIsMobile';
import MobileItemCard from '../MobileItemCard';
import type { GrowthGroup, GrowthGroupMeetingAttendance, GrowthGroupMeetingReport } from '../../types';

export default function GCCheckinPanel({ canManageAll, canDelete = false, myMemberId, groups, openSignal }: { canManageAll: boolean; canDelete?: boolean; myMemberId: number | null; groups: GrowthGroup[]; openSignal?: number }) {
  const fb = useFeedback();
  const isMobile = useIsMobile();
  const [reports, setReports] = useState<GrowthGroupMeetingReport[]>([]);
  const [loading, setLoading] = useState(false);
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const monthStr = `${year}-${String(month).padStart(2, '0')}`;
  const [groupFilter, setGroupFilter] = useState<string | null>(null);
  const [summary, setSummary] = useState<any[]>([]);
  const [opened, setOpened] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<GrowthGroupMeetingReport | null>(null);
  const [toDelete, setToDelete] = useState<GrowthGroupMeetingReport | null>(null);
  const [form, setForm] = useState<any>({ group: '', meeting_date: new Date(), status: 'REALIZADO', topic: '', notes: '', prayer_requests: '', visitors_count: 0, attendances: [] as GrowthGroupMeetingAttendance[] });

  const myGroups = useMemo(() => {
    if (canManageAll) return groups;
    if (myMemberId) return groups.filter(g => g.leader === myMemberId);
    return groups;
  }, [groups, canManageAll, myMemberId]);
  const myGroupsRef = useRef<GrowthGroup[]>([]);
  myGroupsRef.current = myGroups;
  const groupFilterRef = useRef<string | null>(null);
  groupFilterRef.current = groupFilter;

  const load = () => {
    setLoading(true);
    const params: any = { month: monthStr };
    if (groupFilter) params.group = groupFilter;
    Promise.all([
      gcMeetingReportsApi.list(params).catch(() => []),
      gcMeetingReportsApi.summary({ month: monthStr }).catch(() => ({ results: [] })),
    ]).then(([list, sum]) => {
      setReports(Array.isArray(list) ? list : ((list as any).results || []));
      setSummary((sum as any)?.results || []);
    }).finally(() => setLoading(false));
  };
  useEffect(() => { load(); }, [year, month, groupFilter, canManageAll]);
  useEffect(() => { if (openSignal) openNew(); }, [openSignal]);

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
      const finalRows = existing ? merged : merged.map((r:any)=>({ ...r, present: true }));
      setForm((f: any) => ({ ...f, attendances: finalRows }));
    } catch { setForm((f: any) => ({ ...f, attendances: existing || [] })); }
  };

  const openNew = async () => {
    const mg = myGroupsRef.current;
    const g = mg.length === 1 ? String(mg[0].id) : (groupFilterRef.current && mg.some(x=>String(x.id)===groupFilterRef.current) ? groupFilterRef.current : '');
    setEditing(null);
    setForm({ group: g, meeting_date: new Date(), status: 'REALIZADO', topic: '', notes: '', prayer_requests: '', visitors_count: 0, attendances: [] });
    setOpened(true);
    if (g) await loadMembers(Number(g));
  };

  const onGroupChange = async (v: string | null) => {
    const mg = myGroupsRef.current;
    if (!canManageAll && v && !mg.some(x=>String(x.id)===String(v))) return;
    setForm((f: any) => ({ ...f, group: v || '' }));
    if (v) await loadMembers(Number(v));
    else setForm((f: any) => ({ ...f, attendances: [] }));
  };

  const openEdit = async (r: GrowthGroupMeetingReport) => {
    setEditing(r);
    setForm({
      group: String(r.group),
      meeting_date: r.meeting_date ? new Date(r.meeting_date + 'T00:00:00') : new Date(),
      status: r.status,
      topic: r.topic || '',
      notes: r.notes || '',
      prayer_requests: r.prayer_requests || '',
      visitors_count: r.visitors_count || 0,
      attendances: (r.attendances || []).map((a:any)=>({ ...a, present: !!a.present, _fromGroup: !!a.member })),
    });
    setOpened(true);
    await loadMembers(r.group, r.attendances || []);
  };

  const toggle = (idx: number, present: boolean) => {
    setForm((f: any) => { const a = [...f.attendances]; a[idx] = { ...a[idx], present }; return { ...f, attendances: a }; });
  };
  const markAll = (present: boolean) => setForm((f: any) => ({ ...f, attendances: f.attendances.map((a:any)=>({ ...a, present })) }));
  const addVisitor = () => setForm((f: any) => ({ ...f, attendances: [...f.attendances, { member: null, person_name: '', is_visitor: true, present: true, _fromGroup: false }] }));
  const updateVisitorName = (idx:number, name:string) => setForm((f:any)=>{ const a=[...f.attendances]; a[idx]={...a[idx], person_name:name}; return {...f, attendances:a}; });
  const removeAttendance = (idx:number) => setForm((f:any)=>({ ...f, attendances: f.attendances.filter((_:any,i:number)=>i!==idx) }));

  const save = async () => {
    if (!form.group) { fb.error('Selecione o GC.'); return; }
    if (!canManageAll && !myGroupsRef.current.some(x=>String(x.id)===String(form.group))) { fb.error('Você só pode registrar encontros do seu próprio GC.'); return; }
    if (!form.meeting_date) { fb.error('Informe a data do encontro.'); return; }
    setSaving(true);
    try {
      const d = form.meeting_date instanceof Date ? dayjs(form.meeting_date).format('YYYY-MM-DD') : String(form.meeting_date);
      const clean = (form.attendances || []).filter((a:any)=>a.member || (a.person_name||'').trim()).map((a:any)=>({ member:a.member, person_name:a.person_name||'', is_visitor:!!a.is_visitor || !a.member, present:!!a.present }));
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
      load();
    } catch (e:any) {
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
    } catch (e:any) {
      fb.error(e?.response?.data?.detail || 'Não foi possível excluir o encontro.');
    }
  };

  const canEditReport = (r: GrowthGroupMeetingReport) => canManageAll || (!!myMemberId && groups.find(g=>g.id===r.group)?.leader === myMemberId);

  return (
    <Stack gap="md">
      <Group justify="space-between">
        <Group>
          <MonthYearPicker label="Mês/Ano" year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m); }} />
          <Select label="GC" clearable data={groups.map(g=>({value:String(g.id),label:g.name}))} value={groupFilter} onChange={setGroupFilter} w={240} />
        </Group>
        {(canManageAll || myGroups.length > 0) && <Button leftSection={<IconPlus size={16}/>} onClick={openNew}>Registrar encontro</Button>}
      </Group>

      <Paper withBorder p="md" radius="md">
        <Text fw={600} mb="sm">Acompanhamento do mês</Text>
        {isMobile ? (
          <Stack gap="xs">
            {summary.map((r:any)=>(
              <MobileItemCard key={r.group_id}>
                <Group justify="space-between" mb={4}><Text fw={600} lineClamp={1}>{r.group_name}</Text>{r.sent ? <Badge color="green">Enviado</Badge> : <Badge color="gray">Pendente</Badge>}</Group>
                <Text size="xs" c="dimmed">Líder: {r.leader_name || '-'}</Text>
                <SimpleGrid cols={3} mt={6}>
                  <div><Text size="xs" c="dimmed">Relatos</Text><Text size="sm" fw={600}>{r.reports_count}</Text></div>
                  <div><Text size="xs" c="dimmed">Presentes</Text><Text size="sm" fw={600}>{r.present_total}</Text></div>
                  <div><Text size="xs" c="dimmed">Visitantes</Text><Text size="sm" fw={600}>{r.visitors_total}</Text></div>
                </SimpleGrid>
                <Text size="xs" c="dimmed" mt={4}>Último: {formatDateBR(r.last_report_date)}</Text>
              </MobileItemCard>
            ))}
            {summary.length===0 && <Text c="dimmed" ta="center">Sem dados.</Text>}
          </Stack>
        ) : (
          <Table striped>
            <Table.Thead><Table.Tr><Table.Th>GC</Table.Th><Table.Th>Líder</Table.Th><Table.Th>Enviou?</Table.Th><Table.Th>Relatos</Table.Th><Table.Th>Presentes</Table.Th><Table.Th>Visitantes</Table.Th><Table.Th>Último</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              {summary.map((r:any)=>(
                <Table.Tr key={r.group_id}>
                  <Table.Td>{r.group_name}</Table.Td>
                  <Table.Td>{r.leader_name}</Table.Td>
                  <Table.Td>{r.sent ? <Badge color="green">Enviado</Badge> : <Badge color="gray">Pendente</Badge>}</Table.Td>
                  <Table.Td>{r.reports_count}</Table.Td>
                  <Table.Td>{r.present_total}</Table.Td>
                  <Table.Td>{r.visitors_total}</Table.Td>
                  <Table.Td>{formatDateBR(r.last_report_date)}</Table.Td>
                </Table.Tr>
              ))}
              {summary.length===0 && <Table.Tr><Table.Td colSpan={7}><Text c="dimmed" ta="center">Sem dados.</Text></Table.Td></Table.Tr>}
            </Table.Tbody>
          </Table>
        )}
      </Paper>

      <Paper withBorder p="md" radius="md">
        <Text fw={600} mb="sm">Check-ins registrados</Text>
        {isMobile ? (
          <Stack gap="xs">
            {reports.map((r)=>(
              <MobileItemCard key={r.id} actions={<>
                {canEditReport(r) && <Menu.Item leftSection={<IconPencil size={14}/>} onClick={()=>openEdit(r)}>Editar</Menu.Item>}
                {canDelete && <Menu.Item color="red" leftSection={<IconTrash size={14}/>} onClick={()=>setToDelete(r)}>Excluir</Menu.Item>}
              </>}>
                <Group justify="space-between" mb={4}><Text fw={600}>{formatDateBR(r.meeting_date)}</Text><Badge color={r.status==='REALIZADO'?'green':'orange'} variant="light">{r.status==='REALIZADO'?'Realizado':'Cancelado/Adiado'}</Badge></Group>
                <Text size="sm">{r.group_name}</Text>
                <Text size="xs" c="dimmed">Líder: {r.leader_name || '-'}</Text>
                <Group gap="md" mt={4}>
                  <Text size="xs" c="dimmed">Presentes: <Text span fw={600} c="dark">{r.present_count}</Text></Text>
                  <Text size="xs" c="dimmed">Visitantes: <Text span fw={600} c="dark">{r.visitors_count}</Text></Text>
                </Group>
              </MobileItemCard>
            ))}
            {reports.length===0 && <Text c="dimmed" ta="center">Nenhum check-in no período.</Text>}
          </Stack>
        ) : (
          <Table striped>
            <Table.Thead><Table.Tr><Table.Th>Data</Table.Th><Table.Th>GC</Table.Th><Table.Th>Status</Table.Th><Table.Th>Presentes</Table.Th><Table.Th>Visitantes</Table.Th><Table.Th>Líder</Table.Th><Table.Th>Ações</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              {reports.map((r)=>(
                <Table.Tr key={r.id}>
                  <Table.Td>{formatDateBR(r.meeting_date)}</Table.Td>
                  <Table.Td>{r.group_name}</Table.Td>
                  <Table.Td><Badge color={r.status==='REALIZADO'?'green':'orange'} variant="light">{r.status==='REALIZADO'?'Realizado':'Cancelado/Adiado'}</Badge></Table.Td>
                  <Table.Td>{r.present_count}</Table.Td>
                  <Table.Td>{r.visitors_count}</Table.Td>
                  <Table.Td>{r.leader_name}</Table.Td>
                  <Table.Td>
                    <Menu position="bottom-end" withArrow>
                      <Menu.Target><ActionIcon component="button" variant="subtle" color="gray"><IconDots size={16}/></ActionIcon></Menu.Target>
                      <Menu.Dropdown>
                        {canEditReport(r) && <Menu.Item leftSection={<IconPencil size={14}/>} onClick={()=>openEdit(r)}>Editar</Menu.Item>}
                        {canDelete && <Menu.Item color="red" leftSection={<IconTrash size={14}/>} onClick={()=>setToDelete(r)}>Excluir</Menu.Item>}
                      </Menu.Dropdown>
                    </Menu>
                  </Table.Td>
                </Table.Tr>
              ))}
              {reports.length===0 && <Table.Tr><Table.Td colSpan={7}><Text c="dimmed" ta="center">Nenhum check-in no período.</Text></Table.Td></Table.Tr>}
            </Table.Tbody>
          </Table>
        )}
      </Paper>

      <Modal opened={opened} onClose={()=>{setOpened(false); setEditing(null);}} title={editing ? 'Editar encontro' : 'Registrar encontro'} size="lg" centered>
        <Stack>
          <Select label="GC" data={myGroups.map(g=>({value:String(g.id),label:g.name}))} value={form.group} onChange={onGroupChange} required disabled={(!canManageAll && myGroups.length<=1) || (!!editing && !canManageAll)} />
          <DateInput label="Data do encontro" value={form.meeting_date} onChange={(v)=>setForm({...form,meeting_date:v})} valueFormat="DD/MM/YYYY" required />
          <Select label="Status do encontro" data={[{value:'REALIZADO',label:'Realizado'},{value:'CANCELADO',label:'Cancelado / Adiado'}]} value={form.status} onChange={(v)=>setForm({...form,status:v||'REALIZADO'})} />

          <Divider label="Presença dos integrantes" />
          <Group gap="xs">
            <Button size="xs" variant="light" onClick={()=>markAll(true)}>Marcar todos presentes</Button>
            <Button size="xs" variant="subtle" onClick={()=>markAll(false)}>Limpar</Button>
            <Button size="xs" variant="light" leftSection={<IconUserPlus size={14}/>} onClick={addVisitor}>Adicionar visitante</Button>
          </Group>
          <Stack gap={6}>
            {form.attendances.map((a:any, idx:number) => (
              <Group key={idx} justify="space-between" wrap="nowrap">
                <Checkbox checked={!!a.present} onChange={(e)=>toggle(idx, e.currentTarget.checked)} label={(a.member || a._fromGroup) ? (a.member_name || a.person_name || 'Participante') : undefined} />
                {!a.member && !a._fromGroup && <TextInput placeholder="Nome do visitante" value={a.person_name} onChange={(e)=>updateVisitorName(idx, e.currentTarget.value)} style={{flex:1}} />}
                {a.is_visitor && <Badge size="xs" color="grape">Visitante</Badge>}
                {!a.member && !a._fromGroup && <ActionIcon variant="subtle" color="red" aria-label="Remover visitante" onClick={()=>removeAttendance(idx)}><IconTrash size={16} /></ActionIcon>}
              </Group>
            ))}
            {form.attendances.length===0 && <Text size="sm" c="dimmed">Selecione um GC para carregar integrantes.</Text>}
          </Stack>

          <NumberInput label="Quantidade de visitantes" min={0} value={form.visitors_count} onChange={(v)=>setForm({...form,visitors_count:Number(v||0)})} />
          <TextInput label="Tema / palavra (opcional)" value={form.topic} onChange={(e)=>setForm({...form,topic:e.currentTarget.value})} />
          <Textarea label="Observações / resumo" value={form.notes} onChange={(e)=>setForm({...form,notes:e.currentTarget.value})} minRows={2} />
          <Textarea label="Pedidos de oração" value={form.prayer_requests} onChange={(e)=>setForm({...form,prayer_requests:e.currentTarget.value})} minRows={2} />
          <Group justify="flex-end"><Button variant="default" onClick={()=>{setOpened(false); setEditing(null);}}>Cancelar</Button><Button loading={saving} onClick={save}>Salvar</Button></Group>
        </Stack>
      </Modal>

      <Modal opened={!!toDelete} onClose={()=>setToDelete(null)} title="Excluir encontro" centered>
        <Stack>
          <Text>Deseja excluir o encontro de <b>{toDelete?.group_name}</b> em <b>{formatDateBR(toDelete?.meeting_date || null)}</b>?</Text>
          <Text size="sm" c="dimmed">Essa ação não pode ser desfeita.</Text>
          <Group justify="flex-end"><Button variant="default" onClick={()=>setToDelete(null)}>Cancelar</Button><Button color="red" onClick={remove}>Excluir</Button></Group>
        </Stack>
      </Modal>
    </Stack>
  );
}
