import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/router';
import {
  Badge,
  Button,
  Card,
  Checkbox,
  Group,
  Stack,
  Text,
  Title,
} from '@mantine/core';
import { IconArrowLeft, IconDeviceFloppy, IconShieldLock } from '@tabler/icons-react';
import AuthGuard from '../../components/AuthGuard';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import { SkeletonResponsiveTable } from '../../components/LoadingSkeleton';
import { useAuth } from '../../contexts/AuthContext';
import { useFeedback } from '../../hooks/useFeedback';
import { accountsApi } from '../../api/accounts';
import type { MembershipPermissionsResponse, MembershipPermissionItem } from '../../types';

export default function UserPermissionsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const fb = useFeedback();
  const membershipId = Number(router.query.membershipId);
  const churchId = Number(router.query.churchId) || (user?.church?.id ?? 0);

  const [data, setData] = useState<MembershipPermissionsResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<Record<string, boolean>>({});

  const load = useCallback(async () => {
    if (!churchId || !membershipId) return;
    setLoading(true);
    try {
      const res = await accountsApi.getUserPermissions(churchId, membershipId);
      setData(res);
      const next: Record<string, boolean> = {};
      res.permissions.forEach((p) => { next[p.code] = p.effective; });
      setDraft(next);
    } catch (err) {
      fb.fromError(err);
    } finally {
      setLoading(false);
    }
  }, [churchId, membershipId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { load(); }, [load]);

  const grouped = useMemo(() => {
    const items = data?.permissions ?? [];
    const map = new Map<string, { label: string; items: MembershipPermissionItem[] }>();
    items.forEach((item) => {
      const entry = map.get(item.module) || { label: item.module_label, items: [] };
      entry.items.push(item);
      map.set(item.module, entry);
    });
    return Array.from(map.entries());
  }, [data]);

  const toggle = (code: string, value: boolean) => {
    setDraft((prev) => ({ ...prev, [code]: value }));
  };

  const restoreDefaults = () => {
    if (!data) return;
    const next: Record<string, boolean> = {};
    data.permissions.forEach((p) => { next[p.code] = p.default_allowed; });
    setDraft(next);
  };

  const save = async () => {
    if (!data || !churchId || !membershipId) return;
    setSaving(true);
    try {
      const overrides = data.permissions.map((p) => ({
        code: p.code,
        allowed: !!draft[p.code],
      }));
      const res = await accountsApi.updateUserPermissions(churchId, membershipId, overrides);
      setData(res);
      const next: Record<string, boolean> = {};
      res.permissions.forEach((p) => { next[p.code] = p.effective; });
      setDraft(next);
      fb.success('Permissões salvas.');
    } catch (err) {
      fb.fromError(err);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AuthGuard roles={['PASTOR', 'ADMIN_TECNICO']}>
      <Layout>
        <PageHeader
          title="Permissões do usuário"
          description={data ? `${data.user_name || data.user_email} — ${data.role_display}` : 'Defina o que este usuário pode fazer em cada módulo.'}
        >
          <Group gap="xs">
            <Button variant="default" leftSection={<IconArrowLeft size={16} />} onClick={() => router.push('/users')}>
              Voltar
            </Button>
            <Button variant="light" onClick={restoreDefaults} disabled={!data || saving}>
              Restaurar padrão
            </Button>
            <Button leftSection={<IconDeviceFloppy size={16} />} onClick={save} loading={saving} disabled={!data}>
              Salvar
            </Button>
          </Group>
        </PageHeader>

        {loading || !data ? (
          <SkeletonResponsiveTable rows={8} columns={3} breakpoint="sm" />
        ) : (
          <Stack gap="md">
            <Text size="sm" c="dimmed">
              Por padrão cada perfil tem habilidades pré-definidas. Marque/desmarque para personalizar este usuário (mesmo com o perfil atual).
            </Text>
            {grouped.map(([moduleKey, group]) => (
              <Card key={moduleKey} withBorder shadow="xs" p="md">
                <Group justify="space-between" mb="sm">
                  <Group gap="xs">
                    <IconShieldLock size={18} />
                    <Title order={5}>{group.label}</Title>
                  </Group>
                  <Badge variant="light">{group.items.length} ações</Badge>
                </Group>
                <Stack gap="xs">
                  {group.items.map((item) => {
                    const value = !!draft[item.code];
                    const isCustomized = value !== item.default_allowed;
                    return (
                      <Group key={item.code} justify="space-between" wrap="nowrap">
                        <Checkbox
                          label={item.action_label}
                          checked={value}
                          onChange={(e) => toggle(item.code, e.currentTarget.checked)}
                        />
                        <Group gap={6}>
                          {isCustomized && <Badge size="xs" color="orange" variant="light">Personalizado</Badge>}
                          <Badge size="xs" color={item.default_allowed ? 'teal' : 'gray'} variant="outline">
                            Padrão: {item.default_allowed ? 'permitido' : 'não'}
                          </Badge>
                        </Group>
                      </Group>
                    );
                  })}
                </Stack>
              </Card>
            ))}
          </Stack>
        )}
      </Layout>
    </AuthGuard>
  );
}
