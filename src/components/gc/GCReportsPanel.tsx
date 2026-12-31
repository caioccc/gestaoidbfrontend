import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ActionIcon, Badge, Button, Group, Paper, Progress, ScrollArea, Select, SimpleGrid, Stack, Table, Text, ThemeIcon } from '@mantine/core';
import { BarChart, DonutChart } from '@mantine/charts';
import { Carousel } from '@mantine/carousel';
import Autoplay from 'embla-carousel-autoplay';
import type { EmblaCarouselType } from 'embla-carousel';
import { IconAlertTriangle, IconCalendarEvent, IconChartBar, IconChevronLeft, IconChevronRight, IconDownload, IconTrophy, IconUserCheck, IconUserPlus } from '@tabler/icons-react';
import { gcMeetingReportsApi, growthGroupsApi } from '../../api/accounts';
import { MonthYearPicker } from '../MonthYearPicker';
import { formatDateBR } from '../../utils/formatDate';
import { getGrowthGroupAttendanceInsights } from '../../utils/growthGroupAttendanceInsights';
import { useIsMobile } from '../../hooks/useIsMobile';
import MobileItemCard from '../MobileItemCard';
import type { GrowthGroup, GrowthGroupMeetingReport } from '../../types';

type SummaryRow = { group_id: number; group_name: string; leader_name: string; reports_count: number; present_total: number; visitors_total: number; realized_count: number; realized_present_total: number; present_average: number; visitor_average: number; last_report_date: string | null; sent: boolean; reminder_whatsapp_url?: string | null; };

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const escape = (v: string | number) => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
  const csv = rows.map((r) => r.map(escape).join(';')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function GCReportsPanel({ groups, onRegisterMeeting }: { groups: GrowthGroup[]; canManageAll: boolean; onRegisterMeeting?: (groupId: number | null) => void }) {
  const isMobile = useIsMobile();
  const now = new Date();
  const [year, setYear] = useState<number>(now.getFullYear());
  const [month, setMonth] = useState<number>(now.getMonth() + 1);
  const [groupFilter, setGroupFilter] = useState<string | null>(null);
  const [summary, setSummary] = useState<SummaryRow[]>([]);
  const [reports, setReports] = useState<GrowthGroupMeetingReport[]>([]);
  const [groupMembers, setGroupMembers] = useState<any[]>([]);
  const [loaded, setLoaded] = useState(false);
  const carouselApi = useRef<EmblaCarouselType | null>(null);
  const monthStr = `${year}-${String(month).padStart(2, '0')}`;
  const autoplay = useRef(Autoplay({
    delay: 4000,
    stopOnInteraction: false,
    stopOnMouseEnter: true,
    stopOnFocusIn: true,
  }));

  const load = () => {
    setLoaded(false);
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
      setLoaded(true);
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
    const realizedMeetings = filteredSummary.reduce((a, r) => a + (r.realized_count || 0), 0);
    const realizedPresent = filteredSummary.reduce((a, r) => a + (r.realized_present_total || 0), 0);
    const visitors = filteredSummary.reduce((a, r) => a + (r.visitors_total || 0), 0);
    const avgPresent = realizedMeetings > 0 ? (realizedPresent / realizedMeetings).toFixed(1) : '0.0';
    const rate = activeGroups > 0 ? Math.round((sent / activeGroups) * 100) : 0;
    return { activeGroups, sent, pending, meetings, present, visitors, avgPresent, rate };
  }, [filteredSummary]);

  const byMeeting = useMemo(() => {
    const sorted = [...reports].sort((a, b) => (a.meeting_date || '').localeCompare(b.meeting_date || ''));
    return sorted.map((r) => ({ date: formatDateBR(r.meeting_date), Presentes: r.present_count || 0, Visitantes: r.visitors_count || 0 }));
  }, [reports]);

  const byGroup = useMemo(() => {
    return filteredSummary.map((r) => ({ group: r.group_name.length > 14 ? r.group_name.slice(0, 14) + '…' : r.group_name, Presentes: r.present_average, Visitantes: r.visitor_average }));
  }, [filteredSummary]);

  const donut = useMemo(() => ([
    { name: 'Enviados', value: kpis.sent, color: 'teal.6' },
    { name: 'Pendentes', value: kpis.pending, color: 'orange.5' },
  ]), [kpis.sent, kpis.pending]);

  const memberReport = useMemo(() => {
    if (!groupFilter) return { rows: [] as any[], meetings: [] as GrowthGroupMeetingReport[], realizedCount: 0, avgRate: 0, top3: [] as any[], atRiskTop3: [] as any[] };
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
    const top3 = realizedCount > 0 ? rows.filter((row) => row.total > 0).slice(0, 3) : [];
    const atRiskTop3 = realizedCount > 0 ? rows
      .filter((row) => row.rate < 50)
      .sort((a, b) => a.rate - b.rate || a.present - b.present || a.name.localeCompare(b.name))
      .slice(0, 3) : [];
    return { rows, meetings: realized, realizedCount, avgRate, top3, atRiskTop3 };
  }, [groupFilter, reports, groupMembers]);

  const groupInsights = useMemo(
    () => {
      const activeGroupIds = new Set(summary.map((row) => row.group_id));
      return getGrowthGroupAttendanceInsights(
        reports.filter((report) => activeGroupIds.has(report.group)),
      );
    },
    [reports, summary],
  );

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

  const isEmpty = loaded && reports.length === 0;
  const decimal = (v: number | string) => Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

  const summaryCard = (r: SummaryRow) => (
    <Paper
      withBorder
      p="sm"
      radius="md"
      h="100%"
      style={{ borderLeft: `4px solid var(--mantine-color-${r.sent ? 'teal' : 'orange'}-6)` }}
    >
      <Group justify="space-between" align="flex-start" mb={4} wrap="nowrap" gap="xs">
        <Text fw={600} style={{ minWidth: 0 }}>{r.group_name}</Text>
        <Badge color={r.sent ? 'teal' : 'orange'} variant="light" style={{ flexShrink: 0 }}>{r.sent ? 'Enviado' : 'Pendente'}</Badge>
      </Group>
      <Text size="xs" c="dimmed">Líder: {r.leader_name || '-'}</Text>
      <Text size="xs" c="dimmed">Encontros: {r.reports_count} • Média: {decimal(r.present_average)} • Visitantes: {r.visitors_total}</Text>
      <Text size="xs" c="dimmed">Último check-in: {formatDateBR(r.last_report_date)}</Text>
      {r.reminder_whatsapp_url && (
        <Button component="a" href={r.reminder_whatsapp_url} target="_blank" rel="noopener noreferrer" variant="default" size="xs" mt="xs" fullWidth>
          Cobrar líder
        </Button>
      )}
    </Paper>
  );

  return (
    <Stack gap="md">
      <Group justify="space-between" align="end" wrap="wrap">
        <Group align="end">
          <MonthYearPicker label="Mês/Ano" year={year} month={month} onChange={(y, m) => { setYear(y); setMonth(m); }} />
          <Select label="GC" placeholder="Todos os GCs" clearable data={groups.map((g) => ({ value: String(g.id), label: g.name }))} value={groupFilter} onChange={setGroupFilter} w={260} />
        </Group>
        <Button variant="light" leftSection={<IconDownload size={16} />} onClick={exportCsv}>Exportar CSV</Button>
      </Group>

      {isMobile ? (
        <SimpleGrid cols={2} spacing="xs">
          {[
            { label: 'Check-ins', value: `${kpis.sent}/${kpis.activeGroups}` },
            { label: 'Pendentes', value: kpis.pending },
            { label: 'Média/enc.', value: decimal(kpis.avgPresent) },
            { label: 'Visitantes', value: kpis.visitors },
          ].map((k) => (
            <Paper key={k.label} withBorder p="xs" radius="md">
              <Text size="xs" c="dimmed">{k.label}</Text>
              <Text fw={700} size="xl">{k.value}</Text>
            </Paper>
          ))}
        </SimpleGrid>
      ) : (
      <SimpleGrid cols={{ base: 2, sm: 3, lg: 6 }} spacing="md">
        <Kpi title="GCs no filtro" value={kpis.activeGroups} color="teal" hint={undefined} />
        <Kpi title="Check-ins enviados" value={kpis.sent} color="green" hint={`${kpis.rate}%`} />
        <Kpi title="Pendentes" value={kpis.pending} color={kpis.pending ? 'orange' : 'gray'} hint={undefined} />
        <Kpi title="Encontros" value={kpis.meetings} color="blue" hint={undefined} />
        <Kpi title="Presentes (média)" value={Number(kpis.avgPresent).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} color="indigo" hint="por encontro realizado" />
        <Kpi title="Visitantes" value={kpis.visitors} color="grape" hint={undefined} />
      </SimpleGrid>
      )}

      {isEmpty && (
        <Paper withBorder p="md" radius="md" ta="center">
          <ThemeIcon variant="light" color="orange" size="lg" radius="md"><IconCalendarEvent size={20} /></ThemeIcon>
          <Text fw={600} mt="xs">Nenhum encontro registrado no período</Text>
          <Text size="sm" c="dimmed">Registre um encontro ou cobre o check-in dos líderes pendentes abaixo.</Text>
          {onRegisterMeeting && (
            <Button mt="sm" leftSection={<IconUserPlus size={16} />} onClick={() => onRegisterMeeting(groupFilter ? Number(groupFilter) : null)}>Registrar encontro</Button>
          )}
        </Paper>
      )}

      {!isEmpty && (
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
      )}

      {!isEmpty && !groupFilter && (
        <Paper withBorder p="md" radius="md">
          <Text fw={600} mb="sm">Média de presentes x visitantes por GC (mês)</Text>
          {byGroup.length > 0 ? (
            <BarChart h={280} data={byGroup} dataKey="group" series={[{ name: 'Média de presentes', color: 'blue.6' }, { name: 'Média de visitantes', color: 'grape.5' }]} tickLine="y" withLegend />
          ) : <Text c="dimmed" ta="center" py="xl">Sem dados no período.</Text>}
        </Paper>
      )}

      {!isEmpty && groupFilter && (
        <>
          <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
            <InsightCard title="Participação média" color="teal" icon={<IconUserCheck size={18} />}>
              {memberReport.realizedCount > 0 ? (
                <>
                  <Text fw={700} size="xl">{memberReport.avgRate}%</Text>
                  <Text size="xs" c="dimmed">{memberReport.realizedCount} encontro(s) realizado(s)</Text>
                </>
              ) : <Text size="sm" c="dimmed">Sem encontros realizados no período.</Text>}
            </InsightCard>
            <InsightCard title="Top 3 mais assíduos" color="green" icon={<IconTrophy size={18} />}>
              <AttendanceRankList rows={memberReport.top3} emptyText="Sem dados de presença." detailLabel="encontros" />
            </InsightCard>
            <InsightCard title="Top 3 em risco (<50%)" color="red" icon={<IconAlertTriangle size={18} />}>
              <AttendanceRankList rows={memberReport.atRiskTop3} emptyText="Nenhum participante abaixo de 50%." detailLabel="encontros" />
            </InsightCard>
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

      {!isEmpty && !groupFilter && (
        <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} spacing="md">
          <InsightCard title="Participação média" color="teal" icon={<IconUserCheck size={18} />}>
            {groupInsights.groupsWithData > 0 ? (
              <>
                <Text fw={700} size="xl">{groupInsights.averageRate}%</Text>
                <Text size="xs" c="dimmed">Média geral dos {groupInsights.groupsWithData} GC(s) com presenças registradas</Text>
              </>
            ) : <Text size="sm" c="dimmed">Sem dados de presença no período.</Text>}
          </InsightCard>
          <InsightCard title="Top 3 grupos mais assíduos" color="green" icon={<IconTrophy size={18} />}>
            <AttendanceRankList rows={groupInsights.top3} emptyText="Sem grupos com presenças registradas." detailLabel="registros de presença" />
          </InsightCard>
          <InsightCard title="Top 3 grupos em risco (<50%)" color="red" icon={<IconAlertTriangle size={18} />}>
            <AttendanceRankList rows={groupInsights.atRiskTop3} emptyText="Nenhum grupo abaixo de 50%." detailLabel="registros de presença" />
          </InsightCard>
        </SimpleGrid>
      )}

      <Paper withBorder p="md" radius="md">
        <Group justify="space-between" mb="sm">
          <Text fw={600}>Resumo por GC</Text>
          {!isMobile && filteredSummary.length > 1 && (
            <Group gap={4}>
              <ActionIcon
                variant="light"
                color="teal"
                aria-label="GC anterior"
                onClick={() => carouselApi.current?.scrollPrev()}
              >
                <IconChevronLeft size={18} />
              </ActionIcon>
              <ActionIcon
                variant="light"
                color="teal"
                aria-label="Próximo GC"
                onClick={() => carouselApi.current?.scrollNext()}
              >
                <IconChevronRight size={18} />
              </ActionIcon>
            </Group>
          )}
        </Group>
        {isMobile && filteredSummary.length > 0 ? (
          <Stack gap="xs">
            {filteredSummary.map((r) => <div key={r.group_id}>{summaryCard(r)}</div>)}
          </Stack>
        ) : filteredSummary.length > 0 ? (
          <Carousel
            slideSize={{ base: '100%', sm: '50%', lg: '33.333333%' }}
            slideGap="sm"
            emblaOptions={{
              align: 'start',
              loop: filteredSummary.length > 1,
              containScroll: 'trimSnaps',
            }}
            plugins={[autoplay.current]}
            getEmblaApi={(api) => { carouselApi.current = api; }}
            withControls={false}
            withIndicators={filteredSummary.length > 1}
            controlSize={28}
          >
            {filteredSummary.map((r) => (
              <Carousel.Slide key={r.group_id} h="100%">
                {summaryCard(r)}
              </Carousel.Slide>
            ))}
          </Carousel>
        ) : (
          <Text c="dimmed" ta="center">Sem dados no período.</Text>
        )}
      </Paper>

      {!isEmpty && (
      <Paper withBorder p="md" radius="md">
        <Text fw={600} mb="sm">Encontros do período</Text>
        {isMobile ? (
          <ScrollArea.Autosize mah={420} type="auto" offsetScrollbars>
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
          </ScrollArea.Autosize>
        ) : (
          <ScrollArea.Autosize mah={420} type="auto" offsetScrollbars>
            <Table.ScrollContainer minWidth={900}>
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
            </Table.ScrollContainer>
          </ScrollArea.Autosize>
        )}
      </Paper>
      )}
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

function InsightCard({ title, color, icon, children }: { title: string; color: string; icon: ReactNode; children: ReactNode }) {
  return (
    <Paper withBorder p="md" radius="md" bg={`${color}.0`}>
      <Group align="flex-start" gap="sm" wrap="nowrap">
        <ThemeIcon size="lg" radius="md" color={color} variant="light">{icon}</ThemeIcon>
        <Stack gap={4} style={{ flex: 1, minWidth: 0 }}>
          <Text size="xs" c="dimmed" tt="uppercase" fw={700}>{title}</Text>
          {children}
        </Stack>
      </Group>
    </Paper>
  );
}

function AttendanceRankList({ rows, emptyText, detailLabel }: { rows: { key: string | number; name: string; rate: number; present: number; total: number }[]; emptyText: string; detailLabel: string }) {
  if (rows.length === 0) return <Text size="sm" c="dimmed">{emptyText}</Text>;

  return (
    <Stack gap="xs">
      {rows.map((row, index) => (
        <div key={row.key}>
          <Group justify="space-between" gap="xs" wrap="nowrap" mb={3}>
            <Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>
              <Badge size="sm" circle variant="light">{index + 1}</Badge>
              <Text size="sm" fw={500} lineClamp={1}>{row.name}</Text>
            </Group>
            <Text size="sm" fw={700} style={{ flexShrink: 0 }}>{row.rate}%</Text>
          </Group>
          <Progress value={row.rate} color={row.rate >= 75 ? 'teal' : row.rate >= 50 ? 'yellow' : 'red'} size="xs" />
          <Text size="xs" c="dimmed" mt={2}>{row.present}/{row.total} {detailLabel}</Text>
        </div>
      ))}
    </Stack>
  );
}
