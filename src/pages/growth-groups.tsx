import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActionIcon,
  Alert,
  Badge,
  Box,
  Button,
  Group,
  Menu,
  Modal,
  Paper,
  SimpleGrid,
  Stack,
  Text,
  ThemeIcon,
  Tabs,
} from '@mantine/core';
import { useRouter } from 'next/router';
import {
  IconAlertTriangle,
  IconCalendarEvent,
  IconDots,
  IconHomeHeart,
  IconLink,
  IconList,
  IconMapPin,
  IconPlus,
  IconSpeakerphone,
  IconUsersGroup,
} from '@tabler/icons-react';
import PageHeader from '../components/PageHeader';
import AuthGuard from '../components/AuthGuard';
import Layout from '../components/Layout';
import GrowthGroupsMap, { type SimulationPoint } from '../components/GrowthGroupsMap';
import GrowthGroupsTable from '../components/GrowthGroupsTable';
import GrowthGroupMembersModal from '../components/GrowthGroupMembersModal';
import { SkeletonKpiRow, SkeletonPanel } from '../components/LoadingSkeleton';
import GrowthGroupFormModal from '../components/GrowthGroupFormModal';
import { accountsApi, churchLinksApi, growthGroupsApi } from '../api/accounts';
import GCMaterialsPanel from '../components/gc/GCMaterialsPanel';
import GCCheckinPanel from '../components/gc/GCCheckinPanel';
import GCNoticesPanel from '../components/gc/GCNoticesPanel';
import GCReportsPanel from '../components/gc/GCReportsPanel';
import { useAuth, useRoleHelpers } from '../contexts/AuthContext';
import { useLanguage } from '../i18n';
import { useFeedback } from '../hooks/useFeedback';
import { useIsCompactList } from '../hooks/useListBreakpoint';
import { absoluteUrl, copyToClipboard } from '../utils/share';
import { nearestGroup, haversineMeters } from '../utils/geo';
  import type {
    GrowthGroup,
    GrowthGroupMembership,
    GrowthGroupPayload,
    GrowthGroupStats,
    GrowthGroupWeekday,
    Member,
  } from '../types';

const WEEKDAY_LABELS: Record<GrowthGroupWeekday, 'monday' | 'tuesday' | 'wednesday' | 'friday'> = {
  0: 'monday',
  1: 'tuesday',
  2: 'wednesday',
  4: 'friday',
};

interface SimResult {
  covered: number[];
  nearestId: number | null;
}

function KpiCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: React.ReactNode;
}) {
  return (
    <Paper withBorder p="sm" radius="md">
      <Group gap="sm" wrap="nowrap">
        <ThemeIcon size="lg" variant="light">
          {icon}
        </ThemeIcon>
        <Stack gap={0} style={{ minWidth: 0 }}>
          <Text size="xs" tt="uppercase" c="dimmed" fw={600} lineClamp={1}>
            {label}
          </Text>
          <Text fw={700} size="xl" lineClamp={1}>
            {value}
          </Text>
          {hint && (
            <Text size="xs" c="dimmed">
              {hint}
            </Text>
          )}
        </Stack>
      </Group>
    </Paper>
  );
}

export default function GrowthGroupsPage() {
  const { user } = useAuth();
  const { hasRole } = useRoleHelpers(user);
  const { t } = useLanguage();
  const fb = useFeedback();
  const router = useRouter();
  const isCompact = useIsCompactList();
  const [showKpis, setShowKpis] = useState(false);
  const [checkinGroupId, setCheckinGroupId] = useState<number | null>(null);

  const isAdmin = !!user?.is_staff;
  const role = (user?.role || '') as string;
  const canManageAll = isAdmin || ['PASTOR','ADMIN_TECNICO','SECRETARIA','LIDER','LIDER_GERAL_GC'].includes(role);
  const canEditAny = canManageAll || role === 'TESOUREIRO' || role === 'LIDER_GC';
  const canDelete = canManageAll; // tesoureiro e l��der de GC nǜo excluem
  const canDeleteMeeting = isAdmin || role === 'LIDER_GERAL_GC';
  const canManageMaterials = canManageAll;
  const isGcLeaderOnly = role === 'LIDER_GC';
  const canEdit = canEditAny;

  const [groups, setGroups] = useState<GrowthGroup[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [stats, setStats] = useState<GrowthGroupStats | null>(null);
  const [memberships, setMemberships] = useState<GrowthGroupMembership[]>([]);
  const [loading, setLoading] = useState(true);
  const [joiningId, setJoiningId] = useState<number | null>(null);

  const [search, setSearch] = useState('');
  const [weekdayFilter, setWeekdayFilter] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<GrowthGroup | null>(null);
  const [saving, setSaving] = useState(false);
  const [toDelete, setToDelete] = useState<GrowthGroup | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [membersGroup, setMembersGroup] = useState<GrowthGroup | null>(null);

  const [focusedId, setFocusedId] = useState<number | null>(null);
  const [simulation, setSimulation] = useState<SimulationPoint | null>(null);
  const [simResult, setSimResult] = useState<SimResult>({ covered: [], nearestId: null });

  const [activeTab, setActiveTab] = useState<string | null>(isGcLeaderOnly ? 'checkin' : 'dashboard');
  const [materialOpenSignal, setMaterialOpenSignal] = useState(0);
  const [noticeOpenSignal, setNoticeOpenSignal] = useState(0);
  const [checkinOpenSignal, setCheckinOpenSignal] = useState(0);
  const deepLinkHandledRef = useRef(false);

  useEffect(() => {
    if (!router.isReady || deepLinkHandledRef.current) return;
    const tabParam = typeof router.query.tab === 'string' ? router.query.tab : '';
    const openParam = typeof router.query.open === 'string' ? router.query.open : '';
    const allowedTabs = isGcLeaderOnly ? ['checkin', 'materials', 'notices'] : ['dashboard', 'table', 'materials', 'checkin', 'notices', 'reports'];
    if (tabParam && allowedTabs.includes(tabParam)) {
      setActiveTab(tabParam);
    } else if (isGcLeaderOnly) {
      setActiveTab('checkin');
    }
    if (tabParam === 'checkin' && openParam === 'new') {
      deepLinkHandledRef.current = true;
      setActiveTab('checkin');
      setCheckinOpenSignal((n) => n + 1);
    }
  }, [router.isReady, router.query.tab, router.query.open, isGcLeaderOnly]);

  const load = useCallback(() => {
    setLoading(true);
    Promise.all([
      growthGroupsApi.list(),
      growthGroupsApi.stats(),
      growthGroupsApi.mine().catch(() => [] as GrowthGroupMembership[]),
    ])
      .then(([g, s, m]) => {
        setGroups(g);
        setStats(s);
        setMemberships(m);
      })
          .catch((err) => {
            fb.fromError(err, t.growthGroups.loadError);
          })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!formOpen) return;
    accountsApi.members().then(setMembers).catch(() => setMembers([]));
  }, [formOpen]);

  const openCreate = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (g: GrowthGroup) => {
    setEditing(g);
    setFormOpen(true);
  };

  const viewOnMap = (g: GrowthGroup) => {
    setFocusedId(g.id);
  };

  const joinedGroupIds = new Set(
    memberships.filter((m) => m.status === 'ACTIVE').map((m) => m.group)
  );

  const isJoined = (g: GrowthGroup) => joinedGroupIds.has(g.id);

  const applyMembership = (m: GrowthGroupMembership) => {
    setMemberships((prev) => [...prev.filter((x) => x.group !== m.group), m]);
  };

  const handleJoin = (g: GrowthGroup) => {
    setJoiningId(g.id);
    growthGroupsApi
      .join(g.id)
      .then((m) => {
        applyMembership(m);
        fb.success(t.growthGroups.joined);
      })
      .catch((err) => fb.fromError(err, t.growthGroups.joinError))
      .finally(() => setJoiningId(null));
  };

  const handleLeave = (g: GrowthGroup) => {
    setJoiningId(g.id);
    growthGroupsApi
      .leave(g.id)
      .then((m) => {
        applyMembership(m);
        fb.success(t.growthGroups.left);
      })
      .catch((err) => fb.fromError(err, t.growthGroups.joinError))
      .finally(() => setJoiningId(null));
  };

  const handleCoverage = useCallback((covered: number[], nearestId: number | null) => {
    setSimResult({ covered, nearestId });
  }, []);

  const handleSaved = (payload: GrowthGroupPayload) => {
    setSaving(true);
    const request = editing
      ? growthGroupsApi.update(editing.id, payload)
      : growthGroupsApi.create(payload);
    request
      .then(() => {
        fb.success(t.growthGroups.saved);
        setFormOpen(false);
        load();
      })
      .catch(() => {
        fb.error(t.growthGroups.saveError);
      })
      .finally(() => setSaving(false));
  };

  const copyPublicLink = async () => {
    let path = '/gc';
    try {
      const config = await churchLinksApi.config();
      if (config.slug) path = `/gc/${config.slug}`;
    } catch {
      // slug indisponível: copia o caminho relativo
    }
    await copyToClipboard(absoluteUrl(path));
    fb.success(t.growthGroups.publicLinkCopied);
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    setDeleting(true);
    growthGroupsApi
      .remove(toDelete.id)
      .then(() => {
        fb.success(t.growthGroups.deleteDone);
        setToDelete(null);
        load();
      })
      .catch(() => {
        fb.error(t.growthGroups.saveError);
      })
      .finally(() => setDeleting(false));
  };

  const weekdayName = (w: GrowthGroupWeekday | number | null) => {
    if (w == null) return '—';
    return t.growthGroups[WEEKDAY_LABELS[w as GrowthGroupWeekday]];
  };

  const filtered = groups.filter((g) => {
    if (weekdayFilter && String(g.weekday) !== weekdayFilter) return false;
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      g.name.toLowerCase().includes(q) ||
      g.leader_name.toLowerCase().includes(q) ||
      (g.host_name || '').toLowerCase().includes(q) ||
      g.address.toLowerCase().includes(q)
    );
  });

  const registerMeeting = (groupId: number | null) => {
    setCheckinGroupId(groupId);
    setActiveTab('checkin');
    setCheckinOpenSignal((n) => n + 1);
  };

  // Na aba Relatórios os KPIs globais repetem os do filtro; no celular ficam ocultos
  const canShowKpis = !isGcLeaderOnly && !(isCompact && activeTab === 'reports');

  const overlapCount = stats?.overlap_count ?? 0;
  const nearest = simulation
    ? nearestGroup(groups, simulation)
    : null;
  const nearestDist =
    nearest != null &&
    nearest.latitude != null &&
    nearest.longitude != null &&
    simulation
      ? Math.round(haversineMeters(nearest.latitude, nearest.longitude, simulation.lat, simulation.lng))
      : null;
  const coveredCount = simResult.covered.length;

  return (
    <AuthGuard>
      <Layout>
        <PageHeader
          title={t.growthGroups.title}
          description={t.growthGroups.subtitle}
        >
          {canEdit && (
            <Group gap="sm">
              {isGcLeaderOnly && activeTab !== 'checkin' && (
                <Button leftSection={<IconCalendarEvent size={16} />} onClick={() => { setActiveTab('checkin'); setCheckinOpenSignal((n) => n + 1); }}>Registrar Encontro</Button>
              )}
              {!isGcLeaderOnly && (
                <Menu position="bottom-end" withArrow shadow="md">
                  <Menu.Target>
                    <ActionIcon variant="default" size="lg" aria-label="Mais ações">
                      <IconDots size={18} />
                    </ActionIcon>
                  </Menu.Target>
                  <Menu.Dropdown>
                    <Menu.Item leftSection={<IconHomeHeart size={14} />} onClick={openCreate}>Novo GC</Menu.Item>
                    {canManageMaterials && <Menu.Item leftSection={<IconPlus size={14} />} onClick={() => { setActiveTab('materials'); setMaterialOpenSignal((n) => n + 1); }}>Novo Material</Menu.Item>}
                    {canManageAll && <Menu.Item leftSection={<IconSpeakerphone size={14} />} onClick={() => { setActiveTab('notices'); setNoticeOpenSignal((n) => n + 1); }}>Novo Aviso</Menu.Item>}
                    <Menu.Divider />
                    <Menu.Item leftSection={<IconLink size={14} />} onClick={copyPublicLink}>Copiar Link Público</Menu.Item>
                    <Menu.Item leftSection={<IconList size={14} />} onClick={() => setActiveTab('table')}>Ver Lista de GC&apos;s</Menu.Item>
                    <Menu.Item leftSection={<IconList size={14} />} onClick={() => setActiveTab('notices')}>Ver Lista de Avisos</Menu.Item>
                  </Menu.Dropdown>
                </Menu>
              )}
            </Group>
          )}
        </PageHeader>

        <Stack gap="md">
          {canShowKpis && isCompact && (
            <Button variant="subtle" size="compact-sm" onClick={() => setShowKpis((v) => !v)} aria-expanded={showKpis} style={{ alignSelf: 'flex-start' }}>
              {showKpis ? 'Ocultar indicadores' : 'Ver indicadores'}
            </Button>
          )}
          {canShowKpis && (!isCompact || showKpis) && (loading ? (
            <SkeletonKpiRow
              count={5}
              cols={{ base: 2, sm: 3, md: 5 }}
              withHint
            />
          ) : (
            <SimpleGrid cols={{ base: 2, sm: 3, md: 5 }} spacing="sm">
              <KpiCard
                label={t.growthGroups.kpiActive}
                value={String(stats?.total_active ?? 0)}
                icon={<IconHomeHeart size={20} />}
              />
              <KpiCard
                label={t.growthGroups.kpiLeaders}
                value={String(stats?.total_leaders ?? 0)}
                icon={<IconUsersGroup size={20} />}
              />
              <KpiCard
                label={t.growthGroups.kpiMembers}
                value={String(stats?.total_members ?? 0)}
                icon={<IconUsersGroup size={20} />}
              />
              <KpiCard
                label={t.growthGroups.kpiDay}
                value={weekdayName(stats?.most_frequent_day ?? null)}
                icon={<IconCalendarEvent size={20} />}
              />
              <KpiCard
                label={t.growthGroups.kpiCoverage}
                value={`${stats?.coverage ?? 0}/${stats?.total_active ?? 0}`}
                icon={<IconHomeHeart size={20} />}
                hint={t.growthGroups.kpiCoverageValue.replace(
                  '{count}',
                  String(stats?.coverage ?? 0)
                )}
              />
            </SimpleGrid>
          ))}

          {!isGcLeaderOnly && !loading && overlapCount > 0 && (!isCompact || activeTab === 'dashboard') && (
            <Alert
              color="orange"
              variant="light"
              radius="md"
              icon={<IconAlertTriangle size={18} />}
              title={t.growthGroups.overlapTitle}
            >
              {t.growthGroups.overlapAlert.replace('{count}', String(overlapCount))}
            </Alert>
          )}

          <Tabs
            value={activeTab}
            onChange={(tab) => {
              // zera o pedido de abertura para o modal não reabrir ao voltar à aba
              setCheckinOpenSignal(0);
              setCheckinGroupId(null);
              setActiveTab(tab);
            }}
            keepMounted={false}
          >
            <Tabs.List style={{ flexWrap: 'nowrap', overflowX: 'auto', overflowY: 'hidden', whiteSpace: 'nowrap' }}>
              {!isGcLeaderOnly && <Tabs.Tab style={{ flexShrink: 0 }} value="dashboard">Mapa</Tabs.Tab>}
              {!isGcLeaderOnly && <Tabs.Tab style={{ flexShrink: 0 }} value="table">Lista de GC&apos;s</Tabs.Tab>}
              <Tabs.Tab style={{ flexShrink: 0 }} value="materials">Materiais</Tabs.Tab>
              <Tabs.Tab style={{ flexShrink: 0 }} value="notices">Mural de Avisos</Tabs.Tab>
              <Tabs.Tab style={{ flexShrink: 0 }} value="checkin">Check-in</Tabs.Tab>
              {!isGcLeaderOnly && <Tabs.Tab style={{ flexShrink: 0 }} value="reports">Relatórios</Tabs.Tab>}
            </Tabs.List>

            {!isGcLeaderOnly && (
              <Tabs.Panel value="dashboard" pt="md">
                {loading ? (
                  <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
                    <SkeletonPanel height={420} />
                  </Paper>
                ) : (
                  <Stack gap="sm">
                    <Paper withBorder radius="md" style={{ overflow: 'hidden' }}>
                      <GrowthGroupsMap
                        groups={groups}
                        focusedId={focusedId}
                        overlapIds={stats?.overlap_ids ?? []}
                        simulation={simulation}
                        onSimulationChange={setSimulation}
                        onCoverageChange={handleCoverage}
                      />
                    </Paper>
                    {simulation && (
                      <Paper withBorder p="md">
                        <Stack gap="xs">
                          {coveredCount > 0 ? (
                            <>
                              <Text size="sm" fw={600}>
                                {t.growthGroups.simulationCovered.replace('{count}', String(coveredCount))}
                              </Text>
                              <Group gap={6}>
                                {simResult.covered
                                  .map((id) => groups.find((g) => g.id === id))
                                  .filter((g): g is GrowthGroup => g != null)
                                  .map((g) => (
                                    <Badge key={g.id} variant="light" color="green" leftSection={<IconMapPin size={12} />}>{g.name}</Badge>
                                  ))}
                              </Group>
                            </>
                          ) : (
                            <Text size="sm" c="dimmed">{t.growthGroups.simulationNotCovered}</Text>
                          )}
                          {nearest && nearestDist != null && coveredCount === 0 && (
                            <Text size="xs" c="dimmed">
                              {t.growthGroups.simulationNearest.replace('{name}', nearest.name).replace('{meters}', String(nearestDist))}
                            </Text>
                          )}
                        </Stack>
                      </Paper>
                    )}
                  </Stack>
                )}
              </Tabs.Panel>
            )}

            {!isGcLeaderOnly && (
              <Tabs.Panel value="table" pt="md">
                <GrowthGroupsTable
                  groups={filtered}
                  loading={loading}
                  canEdit={canManageAll || role === 'TESOUREIRO' || role === 'LIDER_GC'}
                  canDelete={canDelete}
                  search={search}
                  onSearchChange={setSearch}
                  weekdayFilter={weekdayFilter ?? ''}
                  onWeekdayFilterChange={setWeekdayFilter}
                  onView={viewOnMap}
                  onEdit={openEdit}
                  onDelete={setToDelete}
                  onManageMembers={setMembersGroup}
                  onRegisterMeeting={(g) => registerMeeting(g.id)}
                  canJoin={!isGcLeaderOnly}
                  isJoined={isJoined}
                  joiningId={joiningId}
                  onJoin={handleJoin}
                  onLeave={handleLeave}
                />
              </Tabs.Panel>
            )}

            <Tabs.Panel value="materials" pt="md">
              <GCMaterialsPanel canManage={canManageMaterials} openSignal={materialOpenSignal} />
            </Tabs.Panel>

            <Tabs.Panel value="checkin" pt="md">
              <GCCheckinPanel canManageAll={canManageAll} canDelete={canDeleteMeeting} isGcLeaderOnly={isGcLeaderOnly} myMemberId={(user as any)?.member_id ?? (user as any)?.member?.id ?? null} groups={groups} openSignal={checkinOpenSignal} initialGroupId={checkinGroupId} />
            </Tabs.Panel>

            <Tabs.Panel value="notices" pt="md">
              <GCNoticesPanel canManage={canManageAll} openSignal={noticeOpenSignal} />
            </Tabs.Panel>

            {!isGcLeaderOnly && (
              <Tabs.Panel value="reports" pt="md">
                <GCReportsPanel groups={groups} canManageAll={canManageAll} onRegisterMeeting={registerMeeting} />
              </Tabs.Panel>
            )}
          </Tabs>
        </Stack>

        <GrowthGroupFormModal
          opened={formOpen}
          editing={editing}
          members={members}
          saving={saving}
          onClose={() => setFormOpen(false)}
          onSaved={handleSaved}
        />

        <GrowthGroupMembersModal
          opened={!!membersGroup}
          group={membersGroup}
          onClose={() => setMembersGroup(null)}
          onSaved={load}
        />

        <Modal
          opened={!!toDelete}
          onClose={() => setToDelete(null)}
          title={t.growthGroups.confirmDeleteTitle}
        >
          <Stack gap="lg">
            <Text>
              {t.growthGroups.confirmDeleteBody.replace(
                '{name}',
                toDelete ? toDelete.name : ''
              )}
            </Text>
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setToDelete(null)}>
                {t.common.cancel}
              </Button>
              <Button color="red" loading={deleting} onClick={confirmDelete}>
                {t.common.delete}
              </Button>
            </Group>
          </Stack>
        </Modal>
      </Layout>
    </AuthGuard>
  );
}