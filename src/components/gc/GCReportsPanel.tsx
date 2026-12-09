import { useEffect, useMemo, useState } from 'react';
import { Badge, Button, Group, Paper, Progress, Select, SimpleGrid, Stack, Table, Text, ThemeIcon } from '@mantine/core';
import { BarChart, DonutChart } from '@mantine/charts';
import { IconChartBar, IconDownload, IconUserCheck } from '@tabler/icons-react';
import { gcMeetingReportsApi, growthGroupsApi } from '../../api/accounts';
import { MonthYearPicker } from '../MonthYearPicker';
import { formatDateBR } from '../../utils/formatDate';
import { useIsMobile } from '../../hooks/useIsMobile';
import MobileItemCard from '../MobileItemCard';
import type { GrowthGroup, GrowthGroupMeetingReport } from '../../types';

type SummaryRow = { group_id: number; group_name: string; leader_name: string; reports_count: number; present_total: number; visitors_total: number; last_report_date: string | null; sent: boolean; };

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const escape = (v: string | number) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const csv = rows.map((r) => r.map(escape).join(';')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function GCReportsPanel({ groups }: { groups: GrowthGroup[]; canManageAll: boolean }) {
  const isMobile = useIsMobile();
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [groupFilter, setGroupFilter] = useState<string | null>(null);
  const [summary, setSummary] = useState<SummaryRow[]>([]);
  const [reports, setReports] = useState<GrowthGroupMeetingReport[]>([]);
  const [groupMembers, setGroupMembers] = useState<any[]>([]);
  const monthStr = `${year}-${String(month).padStart(2, '0')}`;

  const load = () => {
    const params: any = { month: monthStr };
    if (groupFilter) params.group = groupFilter;
    Promise.all([
      gcMeetingReportsApi.summary({ month: monthStr }).catch(() => ({ results: [] })),
      gcMeetingReportsApi.list(params).catch(() => []),
      groupFilter ? growthGroupsApi.membersOfGroup(Number(groupFilter)).catch(() => []) : Promise.resolve([]),
    ]).then(([sum, list, members]) => {
      setSummary(((sum as any)?.results || []) as SummaryRow[]);
      setReports(Array.isArray(list) ? list : (((list as any).results || []) as GrowthGroupMeetingReport[]));
      setGroupMembers(Array.isArray(members) ? members : []);
    });
  };

  useEffect(() => { load(); }, [monthStr, groupFilter]);

  const filteredSummary = useMemo(() => {
    if (!groupFilter) return summary;
    return summary.filter((r) => String(r.group_id) === String(groupFilter));
  }, [summary, groupFilter]);

  const kpis = useMemo(() => {
    const activeGroups = filteredSummary.length;
    const sent = filteredSummary.filter((r) => r.sent).length;
    const pending = Math.max(activeGroups - sent, 0);
    const meetings = filteredSummary.reduce((a, r) => a + (r.reports_count || 0), 0);
    const present = filteredSummary.reduce((a, r) => a + (r.present_total || 0), 0);
    const visitors = filteredSummary.reduce((a, r) => a + (r.visitors_total || 0), 0);
    const avg = meetings > 0 ? (present / meetings).toFixed(1) : '0';
    const rate = activeGroups > 0 ? Math.round((sent / activeGroups) * 100) : 0;
    return { activeGroups, sent, pending, meetings, present, visitors, avg, rate };
  }, [filteredSummary]);

  const byMeeting = useMemo(() => {
    const sorted = [...reports].sort((a, b) => (a.meeting_date || '').localeCompare(b.meeting_date || ''));
    return sorted.map((r) => ({ date: formatDateBR(r.meeting_date), Presentes: r.present_count || 0, Visitantes: r.visitors_count || 0 }));
  }, [reports]);

  const byGroup = useMemo(() => {
    return filteredSummary.map((r) => ({ group: r.group_name.length > 14 ? r.group_name.slice(0, 14) + '…' : r.group_name, Presentes: r.present_total, Visitantes: r.visitors_total }));
  }, [filteredSummary]);

  const donut = useMemo(() => ([
    { name: 'Enviados', value: kpis.sent, color: 'teal.6' },
    { name: 'Pendentes', value: kpis.pending, color: 'orange.5' },
  ]), [kpis.sent, kpis.pending]);

  const memberReport = useMemo(() => {
    if (!groupFilter) return { rows: [] as any[], meetings: [] as GrowthGroupMeetingReport[], realizedCount: 0, avgRate: 0, top: null as any, atRisk: 0 };
    const sortedMeetings = [...reports].sort((a,b)=>(a.meeting_date||'').localeCompare(b.meeting_date||''));
    const realized = sortedMeetings.filter(r=>r.status === 'REALIZADO');
    const realizedCount = realized.length;
    const map = new Map<string, any>();
    const ensure = (key:string, name:string) => {
      if (!map.has(key)) map.set(key, { key, name, present: 0, total: realizedCount, rate: 0, lastPresent: null as string | null, byMeeting: {} as Record<number, 'P'|'F'|'-'>, isGuest: key.startsWith('guest:') });
      return map.get(key);
    };
    groupMembers.forEach((m:any)=>{
      const name = m.member_name || m.display_name || m.guest_name || 'Participante';
      const key = m.member ? `m:${m.member}` : `guest:${String(name).toLowerCase()}`;
      ensure(key, name);
    });
    realized.forEach((r)=>{
      (r.attendances || []).forEach((a:any)=>{
        const name = a.member_name || a.person_name || 'Participante';
        const key = a.member ? `m:${a.member}` : `guest:${String(name).toLowerCase()}`;
        const row = ensure(key, name);
        if (a.present) {
          row.present += 1;
          row.lastPresent = r.meeting_date;
          row.byMeeting[r.id] = 'P';
        } else {
          row.byMeeting[r.id] = 'F';
        }
      });
      // mark absences for known members not listed? keep as '-'
    });
    // fill missing cells
    map.forEach((row)=>{
      realized.forEach((r)=>{ if (!row.byMeeting[r.id]) row.byMeeting[r.id] = '-'; });
      row.total = realizedCount;
      row.rate = realizedCount > 0 ? Math.round((row.present / realizedCount) * 100) : 0;
    });
    const rows = Array.from(map.values()).sort((a,b)=> b.rate - a.rate || b.present - a.present || a.name.localeCompare(b.name));
    const avgRate = rows.length ? Math.round(rows.reduce((s,r)=>s+r.rate,0)/rows.length) : 0;
    const top = rows[0] || null;
    const atRisk = rows.filter(r=>r.rate < 50).length;
    return { rows, meetings: realized, realizedCount, avgRate, top, atRisk };
  }, [groupFilter, reports, groupMembers]);

  const exportCsv = () => {
    if (groupFilter && memberReport.rows.length > 0) {
      const header = ['Membro', 'Presentes', 'Encontros (realizados)', '% Participação', 'Última presença', 'Nível', ...memberReport.meetings.map(m=>formatDateBR(m.meeting_date))];
      const rows = memberReport.rows.map((r:any)=>[
        r.name, r.present, r.total, `${r.rate}%`, formatDateBR(r.lastPresent), r.rate >= memberReport.avgRate ? 'Acima/na média' : 'Abaixo da média',
        ...memberReport.meetings.map((m:any)=> r.byMeeting[m.id] === 'P' ? 'Presente' : r.byMeeting[m.id] === 'F' ? 'Faltou' : '-')
      ]);
      downloadCsv(`relatorio-gc-membros-${monthStr}.csv`, [header, ...rows]);
      return;
    }
    const rows: (string | number)[][] = [
      ['GC', 'Lider', 'Status', 'Encontros', 'Presentes', 'Visitantes', 'Ultimo check-in'],
      ...filteredSummary.map((r) => [r.group_name, r.leader_name || '-', r.sent ? 'Enviado' : 'Pendente', r.reports_count, r.present_total, r.visitors_total, formatDateBR(r.last_report_date)]),
      ['TOTAL', '', '', kpis.meetings, kpis.present, kpis.visitors, ''],
    ];
    downloadCsv(`relatorio-gcs-${monthStr}.csv`, rows);
  };

  return (
    <Stack gap="md">
      <Group justify="space-between" align="end" wrap="wrap">
        <Group align="end">
          <MonthYearPicker label="Mês/Ano" year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m); }} />
          <Select label="GC" placeholder="Todos os GCs" clearable data={groups.map((g) => ({ value: String(g.id), label: g.name }))} value={groupFilter} onChange={setGroupFilter} w={260} />
        </Group>
        <Button variant="light" leftSection={<IconDownload size={16} />} onClick={exportCsv}>Exportar CSV</Button>
      </Group>

      <SimpleGrid cols={{ base: 2, sm: 3, lg: 6 }} spacing="md">
        <Kpi title="GCs no filtro" value={kpis.activeGroups} color="teal" hint={undefined} />
        <Kpi title="Check-ins enviados" value={kpis.sent} color="green" hint={`${kpis.rate}%`} />
        <Kpi title="Pendentes" value={kpis.pending} color={kpis.pending ? 'orange' : 'gray'} hint={undefined} />
        <Kpi title="Encontros" value={kpis.meetings} color="blue" hint={undefined} />
        <Kpi title="Presentes" value={kpis.present} color="indigo" hint={`Média ${kpis.avg}`} />
        <Kpi title="Visitantes" value={kpis.visitors} color="grape" hint={undefined} />
      </SimpleGrid>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        <Paper withBorder p="md" radius="md">
          <Text fw={600} mb="sm">Presentes x Visitantes por encontro</Text>
          {byMeeting.length > 0 ? (
            <BarChart h={260} data={byMeeting} dataKey="date" series={[{ name: 'Presentes', color: 'teal.6' }, { name: 'Visitantes', color: 'grape.5' }]} tickLine="y" withLegend />
          ) : <Text c="dimmed" ta="center" py="xl">Sem encontros no período.</Text>}
        </Paper>
        <Paper withBorder p="md" radius="md">
          <Text fw={600} mb="sm">Envio de check-in no mês</Text>
          {kpis.activeGroups > 0 ? (
            <Group justify="center" align="center" gap="xl">
              <DonutChart data={donut} size={180} thickness={24} chartLabel={`${kpis.rate}%`} />
              <Stack gap={6}>
                <Badge color="teal" variant="light">Enviados: {kpis.sent}</Badge>
                <Badge color="orange" variant="light">Pendentes: {kpis.pending}</Badge>
                <Text size="xs" c="dimmed">GCs ativos: {kpis.activeGroups}</Text>
              </Stack>
            </Group>
          ) : <Text c="dimmed" ta="center" py="xl">Sem dados no período.</Text>}
        </Paper>
      </SimpleGrid>

      {!groupFilter && (
        <Paper withBorder p="md" radius="md">
          <Text fw={600} mb="sm">Presentes x Visitantes por GC (mês)</Text>
          {byGroup.length > 0 ? (
            <BarChart h={280} data={byGroup} dataKey="group" series={[{ name: 'Presentes', color: 'blue.6' }, { name: 'Visitantes', color: 'grape.5' }]} tickLine="y" withLegend />
          ) : <Text c="dimmed" ta="center" py="xl">Sem dados no período.</Text>}
        </Paper>
      )}

      {groupFilter && (
        <>
          <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
            <Kpi title="Participação média" value={`${memberReport.avgRate}%`} color="teal" hint={`${memberReport.realizedCount} encontro(s) realizado(s)`} />
            <Kpi title="Mais assíduo" value={memberReport.top ? `${memberReport.top.rate}%` : '-'} color="green" hint={memberReport.top?.name || undefined} />
            <Kpi title="Em risco (<50%)" value={memberReport.atRisk} color={memberReport.atRisk ? 'red' : 'gray'} hint="membros abaixo de 50%" />
          </SimpleGrid>

          <Paper withBorder p="md" radius="md">
            <Text fw={600} mb="sm">Participação por membro (GC selecionado)</Text>
            {memberReport.rows.length > 0 ? (
              isMobile ? (
                <Stack gap="xs">
                  {memberReport.rows.map((r:any)=> (
                    <MobileItemCard key={r.key}>
                      <Group justify="space-between" mb={4}><Text fw={600} lineClamp={1}>{r.name}</Text><Badge color={r.rate>=memberReport.avgRate?'teal':'orange'} variant="light">{r.rate}%</Badge></Group>
                      <Text size="xs" c="dimmed">Presenças: {r.present}/{r.total} · Última: {formatDateBR(r.lastPresent)}</Text>
                      <Progress value={r.rate} color={r.rate>=75?'teal':r.rate>=50?'yellow':'red'} mt={6} />
                      <Text size="xs" c={r.rate>=memberReport.avgRate?'teal':'orange'} mt={4}>{r.rate>=memberReport.avgRate?'Acima/na média do GC':'Abaixo da média do GC'}</Text>
                    </MobileItemCard>
                  ))}
                </Stack>
              ) : (
                <Table striped highlightOnHover>
                  <Table.Thead><Table.Tr><Table.Th>Membro</Table.Th><Table.Th>Presenças</Table.Th><Table.Th>Encontros</Table.Th><Table.Th>% Participação</Table.Th><Table.Th>Última presença</Table.Th><Table.Th>Nível</Table.Th></Table.Tr></Table.Thead>
                  <Table.Tbody>
                    {memberReport.rows.map((r:any)=> (
                      <Table.Tr key={r.key}>
                        <Table.Td>{r.name} {r.isGuest && <Badge size="xs" color="grape" ml={6}>Avulso</Badge>}</Table.Td>
                        <Table.Td>{r.present}</Table.Td>
                        <Table.Td>{r.total}</Table.Td>
                        <Table.Td style={{minWidth:160}}>
                          <Group gap={8} wrap="nowrap"><Text size="sm" w={42}>{r.rate}%</Text><Progress value={r.rate} color={r.rate>=75?'teal':r.rate>=50?'yellow':'red'} style={{flex:1}} /></Group>
                        </Table.Td>
                        <Table.Td>{formatDateBR(r.lastPresent)}</Table.Td>
                        <Table.Td><Badge color={r.rate>=memberReport.avgRate?'teal':'orange'} variant="light">{r.rate>=memberReport.avgRate?'Acima/na média':'Abaixo da média'}</Badge></Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              )
            ) : <Text c="dimmed" ta="center" py="md">Sem membros/encontros para calcular participação.</Text>}
          </Paper>

          {memberReport.meetings.length > 0 && memberReport.rows.length > 0 && (
            <Paper withBorder p="md" radius="md">
              <Text fw={600} mb="sm">Presença por encontro (membro x data)</Text>
              <Table.ScrollContainer minWidth={Math.max(600, 220 + memberReport.meetings.length * 90)}>
                <Table striped withTableBorder withColumnBorders>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>Membro</Table.Th>
                      {memberReport.meetings.map((m:any)=>(<Table.Th key={m.id} ta="center">{formatDateBR(m.meeting_date)}</Table.Th>))}
                      <Table.Th ta="center">%</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {memberReport.rows.map((r:any)=>(
                      <Table.Tr key={r.key}>
                        <Table.Td>{r.name}</Table.Td>
                        {memberReport.meetings.map((m:any)=>{
                          const v = r.byMeeting[m.id];
                          return <Table.Td key={m.id} ta="center">{v==='P' ? <Badge color="green" variant="light">P</Badge> : v==='F' ? <Badge color="red" variant="light">F</Badge> : <Text size="xs" c="dimmed">-</Text>}</Table.Td>;
                        })}
                        <Table.Td ta="center"><Text fw={600}>{r.rate}%</Text></Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              </Table.ScrollContainer>
              <Text size="xs" c="dimmed" mt="xs">P = presente, F = faltou/registrado ausente, - = sem registro no encontro.</Text>
            </Paper>
          )}
        </>
      )}

      <Paper withBorder p="md" radius="md">
        <Text fw={600} mb="sm">Resumo por GC</Text>
        {isMobile ? (
          <Stack gap="xs">
            {filteredSummary.map((r) => (
              <MobileItemCard key={r.group_id}>
                <Group justify="space-between" mb={4}><Text fw={600} lineClamp={1}>{r.group_name}</Text>{r.sent ? <Badge color="green" variant="light">Enviado</Badge> : <Badge color="gray" variant="light">Pendente</Badge>}</Group>
                <Text size="xs" c="dimmed">Líder: {r.leader_name || '-'}</Text>
                <SimpleGrid cols={3} mt={6}>
                  <div><Text size="xs" c="dimmed">Encontros</Text><Text size="sm" fw={600}>{r.reports_count}</Text></div>
                  <div><Text size="xs" c="dimmed">Presentes</Text><Text size="sm" fw={600}>{r.present_total}</Text></div>
                  <div><Text size="xs" c="dimmed">Visitantes</Text><Text size="sm" fw={600}>{r.visitors_total}</Text></div>
                </SimpleGrid>
                <Text size="xs" c="dimmed" mt={4}>Último check-in: {formatDateBR(r.last_report_date)}</Text>
              </MobileItemCard>
            ))}
            {filteredSummary.length === 0 && <Text c="dimmed" ta="center">Sem dados no período.</Text>}
          </Stack>
        ) : (
          <Table striped highlightOnHover>
            <Table.Thead><Table.Tr><Table.Th>GC</Table.Th><Table.Th>Líder</Table.Th><Table.Th>Status</Table.Th><Table.Th>Encontros</Table.Th><Table.Th>Presentes</Table.Th><Table.Th>Visitantes</Table.Th><Table.Th>Último check-in</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              {filteredSummary.map((r) => (
                <Table.Tr key={r.group_id}>
                  <Table.Td>{r.group_name}</Table.Td>
                  <Table.Td>{r.leader_name || '-'}</Table.Td>
                  <Table.Td>{r.sent ? <Badge color="green" variant="light">Enviado</Badge> : <Badge color="gray" variant="light">Pendente</Badge>}</Table.Td>
                  <Table.Td>{r.reports_count}</Table.Td>
                  <Table.Td>{r.present_total}</Table.Td>
                  <Table.Td>{r.visitors_total}</Table.Td>
                  <Table.Td>{formatDateBR(r.last_report_date)}</Table.Td>
                </Table.Tr>
              ))}
              {filteredSummary.length === 0 && <Table.Tr><Table.Td colSpan={7}><Text c="dimmed" ta="center">Sem dados no período.</Text></Table.Td></Table.Tr>}
            </Table.Tbody>
            {filteredSummary.length > 0 && (
              <Table.Tfoot><Table.Tr><Table.Th>Total</Table.Th><Table.Th /><Table.Th>{kpis.sent}/{kpis.activeGroups}</Table.Th><Table.Th>{kpis.meetings}</Table.Th><Table.Th>{kpis.present}</Table.Th><Table.Th>{kpis.visitors}</Table.Th><Table.Th /></Table.Tr></Table.Tfoot>
            )}
          </Table>
        )}
      </Paper>

      <Paper withBorder p="md" radius="md">
        <Text fw={600} mb="sm">Encontros do período</Text>
        {isMobile ? (
          <Stack gap="xs">
            {reports.map((r) => (
              <MobileItemCard key={r.id}>
                <Group justify="space-between" mb={4}><Text fw={600}>{formatDateBR(r.meeting_date)}</Text><Badge color={r.status === 'REALIZADO' ? 'green' : 'orange'} variant="light">{r.status === 'REALIZADO' ? 'Realizado' : 'Cancelado/Adiado'}</Badge></Group>
                <Text size="sm">{r.group_name}</Text>
                <Text size="xs" c="dimmed">Líder: {r.leader_name || '-'}</Text>
                <Group gap="md" mt={4}>
                  <Text size="xs" c="dimmed">Presentes: <Text span fw={600} c="dark">{r.present_count}</Text></Text>
                  <Text size="xs" c="dimmed">Visitantes: <Text span fw={600} c="dark">{r.visitors_count}</Text></Text>
                </Group>
                {(r.topic || r.notes) && <Text size="xs" c="dimmed" mt={4} lineClamp={2}>{r.topic || r.notes}</Text>}
              </MobileItemCard>
            ))}
            {reports.length === 0 && <Text c="dimmed" ta="center">Nenhum encontro no período.</Text>}
          </Stack>
        ) : (
          <Table striped highlightOnHover>
            <Table.Thead><Table.Tr><Table.Th>Data</Table.Th><Table.Th>GC</Table.Th><Table.Th>Status</Table.Th><Table.Th>Presentes</Table.Th><Table.Th>Visitantes</Table.Th><Table.Th>Líder</Table.Th><Table.Th>Tema/Obs.</Table.Th></Table.Tr></Table.Thead>
            <Table.Tbody>
              {reports.map((r) => (
                <Table.Tr key={r.id}>
                  <Table.Td>{formatDateBR(r.meeting_date)}</Table.Td>
                  <Table.Td>{r.group_name}</Table.Td>
                  <Table.Td><Badge color={r.status === 'REALIZADO' ? 'green' : 'orange'} variant="light">{r.status === 'REALIZADO' ? 'Realizado' : 'Cancelado/Adiado'}</Badge></Table.Td>
                  <Table.Td>{r.present_count}</Table.Td>
                  <Table.Td>{r.visitors_count}</Table.Td>
                  <Table.Td>{r.leader_name}</Table.Td>
                  <Table.Td><Text size="sm" lineClamp={1}>{r.topic || r.notes || '-'}</Text></Table.Td>
                </Table.Tr>
              ))}
              {reports.length === 0 && <Table.Tr><Table.Td colSpan={7}><Text c="dimmed" ta="center">Nenhum encontro no período.</Text></Table.Td></Table.Tr>}
            </Table.Tbody>
          </Table>
        )}
      </Paper>
    </Stack>
  );
}

function Kpi({ title, value, color, hint }: { title: string; value: number | string; color: string; hint?: string }) {
  return (
    <Paper withBorder p="md" radius="md">
      <Group justify="space-between" align="flex-start" wrap="nowrap">
        <div>
          <Text size="xs" c="dimmed" tt="uppercase" fw={700}>{title}</Text>
          <Text fw={700} size="xl">{value}</Text>
          {hint && <Text size="xs" c="dimmed">{hint}</Text>}
        </div>
        <ThemeIcon variant="light" color={color} size="lg" radius="md"><IconChartBar size={18} /></ThemeIcon>
      </Group>
    </Paper>
  );
}
