import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Badge, Button, Group, Paper, SimpleGrid, Stack, Table, Text, ThemeIcon } from '@mantine/core';
import { IconBell, IconChartBar, IconCheck, IconDownload, IconExternalLink, IconFileText, IconHomeHeart, IconUsers } from '@tabler/icons-react';
import { useRouter } from 'next/router';
import { gcMaterialsApi, gcMeetingReportsApi, gcNoticesApi, growthGroupsApi } from '../../api/accounts';
import { useAuth } from '../../contexts/AuthContext';
import { useFeedback } from '../../hooks/useFeedback';
import { formatDateBR, formatDateTimeBR } from '../../utils/formatDate';
import { SectionCard, SkeletonCards, EmptyState } from './primitives';
import type { GCNotice, GrowthGroup } from '../../types';

type SummaryRow = {
  group_id: number;
  group_name: string;
  leader_name: string;
  reports_count: number;
  present_total: number;
  visitors_total: number;
  last_report_date: string | null;
  sent: boolean;
};

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const escape = (v: string | number) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = rows.map((r) => r.map(escape).join(';')).join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

export default function GCDashboard({ year, month }: { year: number; month: number }) {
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
      const nList = Array.isArray(n) ? n : (n?.results || []);
      setNotices(nList);
      const mList = Array.isArray(mats) ? mats : (mats?.results || []);
      setMaterialsCount(Array.isArray(mats) ? mats.length : (mats?.count ?? mList.length));
    } finally {
      setLoading(false);
    }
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
      ...summary.map((r) => [
        r.group_name,
        r.leader_name || '-',
        r.sent ? 'Enviado' : 'Pendente',
        r.reports_count,
        r.present_total,
        r.visitors_total,
        formatDateBR(r.last_report_date),
      ]),
      ['TOTAL', '', '', kpis.meetings, kpis.present, kpis.visitors, ''],
    ];
    downloadCsv(`relatorio-gcs-${monthStr}.csv`, rows);
  };

  const markRead = async (id: number) => {
    try { await gcNoticesApi.ack(id); load(); } catch { fb.error('Não foi possível confirmar a leitura.'); }
  };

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
                <Table.Td>{r.group_name}</Table.Td>
                <Table.Td>{r.leader_name || '-'}</Table.Td>
                <Table.Td>{r.sent ? <Badge color="green" variant="light">Enviado</Badge> : <Badge color="gray" variant="light">Pendente</Badge>}</Table.Td>
                <Table.Td>{r.reports_count}</Table.Td>
                <Table.Td>{r.present_total}</Table.Td>
                <Table.Td>{r.visitors_total}</Table.Td>
                <Table.Td>{formatDateBR(r.last_report_date)}</Table.Td>
              </Table.Tr>
            ))}
            {summary.length === 0 && <Table.Tr><Table.Td colSpan={7}><Text c="dimmed" ta="center">Sem dados no mês.</Text></Table.Td></Table.Tr>}
          </Table.Tbody>
          {summary.length > 0 && (
            <Table.Tfoot><Table.Tr><Table.Th>Total</Table.Th><Table.Th /><Table.Th>{kpis.sent}/{kpis.activeGroups} enviados</Table.Th><Table.Th>{kpis.meetings}</Table.Th><Table.Th>{kpis.present}</Table.Th><Table.Th>{kpis.visitors}</Table.Th><Table.Th /></Table.Tr></Table.Tfoot>
          )}
        </Table>
      </SectionCard>

      <SimpleGrid cols={{ base: 1, md: 2 }} spacing="md">
        <SectionCard title="Avisos" description={`${kpis.unread} não lido(s)`} color="orange" icon={<IconBell size={18} />} action={<Button size="xs" variant="subtle" onClick={() => router.push('/growth-groups')}>Ver mural</Button>}>
          <Stack gap="sm">
            {notices.slice(0, 5).map((n) => (
              <Paper key={n.id} withBorder p="sm" radius="md">
                <Group justify="space-between" align="flex-start" wrap="nowrap">
                  <div>
                    <Group gap="xs"><Text fw={600} size="sm">{n.title}</Text>{n.pinned && <Badge size="xs" color="orange">Fixado</Badge>}</Group>
                    <Text size="xs" c="dimmed" lineClamp={2}>{n.message}</Text>
                    <Text size="xs" c="dimmed">{formatDateTimeBR(n.created_at)}</Text>
                  </div>
                  {(n.my_read === false || (n as any).is_read === false) && <Button size="xs" variant="light" onClick={() => markRead(n.id)}>Li</Button>}
                </Group>
              </Paper>
            ))}
            {notices.length === 0 && <EmptyState title="Nenhum aviso" />}
          </Stack>
        </SectionCard>

        <SectionCard title="Materiais & atalhos" description={`${materialsCount} material(is) disponível(is)`} color="blue" icon={<IconFileText size={18} />} action={<Button size="xs" variant="subtle" onClick={() => router.push('/growth-groups')}>Ver materiais</Button>}>
          <Stack gap="sm">
            <Text size="sm" c="dimmed">Acesse a Central de Materiais para baixar, compartilhar no WhatsApp ou abrir o QR Code.</Text>
            <Group>
              <Button variant="light" leftSection={<IconFileText size={16} />} onClick={() => router.push('/growth-groups')}>Central de Materiais</Button>
              <Button variant="light" color="teal" leftSection={<IconHomeHeart size={16} />} onClick={() => router.push('/growth-groups')}>Registrar check-in</Button>
            </Group>
          </Stack>
        </SectionCard>
      </SimpleGrid>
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
