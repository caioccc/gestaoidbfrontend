import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import {
  Box,
  Group,
  Text,
  Stack,
  Badge,
  Button,
  Center,
  ThemeIcon,
  Modal,
  TextInput,
  PasswordInput,
  Select,
} from '@mantine/core';
import { useForm } from '@mantine/form';
import {
  IconUserShield,
  IconPlus,
  IconTrash,
  IconRefresh,
  IconBuildingChurch,
  IconShieldLock,
} from '@tabler/icons-react';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import AuthGuard from '../components/AuthGuard';
import Layout from '../components/Layout';
import MobileItemCard from '../components/MobileItemCard';
import { SkeletonResponsiveTable } from '../components/LoadingSkeleton';
import { ListPagination, useListPagination } from '../components/ListPagination';
import { ListCard, ListTable } from '../components/lists';
import { useLanguage } from '../i18n';
import { useAuth, useRoleHelpers } from '../contexts/AuthContext';
import { accountsApi } from '../api/accounts';
import { ChurchMembership, Member, Role } from '../types';
import { toUpperCamelWords, isValidEmail } from '../utils/format';
import {
  ROLE_LABELS,
  assignableRoleOptions,
  canChangeMembership,
  canRemoveMembership,
} from '../utils/rolePermissions';
import { useFeedback } from '../hooks/useFeedback';

interface AddUserForm {
  email: string;
  name: string;
  role: Role;
  member: string | null;
  password: string;
  password2: string;
}

const isStrongPassword = (v: string) =>
  v.length >= 8 && /\d/.test(v) && /[^A-Za-z0-9]/.test(v);

export default function UsersPage() {
  const router = useRouter();
  const { t } = useLanguage();
  const fb = useFeedback();
  const { user } = useAuth();
  const { canManageChurchUsers } = useRoleHelpers(user);
  // Secretária vê a lista (somente leitura); Pastor(a)/Admin Técnico gerenciam.
  const canManageUsers = canManageChurchUsers;
  const roleOptions = assignableRoleOptions(user);
  const defaultRole: Role =
    roleOptions.find((option) => option.value === 'PASTOR')?.value ??
    roleOptions[0]?.value ??
    'MEMBRO';
  // O seletor desabilitado precisa exibir o papel atual mesmo quando ele não
  // é atribuível ao ator (Pastor, outro Admin Técnico ou o próprio vínculo).
  const displayOptionsFor = (membership: ChurchMembership) => {
    if (roleOptions.some((option) => option.value === membership.role)) {
      return roleOptions;
    }
    return [
      {
        value: membership.role,
        label: ROLE_LABELS[membership.role] ?? membership.role_display,
      },
      ...roleOptions,
    ];
  };
  const churchId = user?.church?.id ?? null;
  const [users, setUsers] = useState<ChurchMembership[]>([]);
  const [loading, setLoading] = useState(false);
  const [opened, setOpened] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingRoleId, setSavingRoleId] = useState<number | null>(null);
  const [toRemove, setToRemove] = useState<ChurchMembership | null>(null);
  const [removing, setRemoving] = useState(false);
  const pagination = useListPagination(users);

  const load = useCallback(() => {
    if (!churchId) return;
    setLoading(true);
    accountsApi
      .churchUsers(churchId)
      .then(setUsers)
      .catch(() => setUsers([]))
      .finally(() => setLoading(false));
  }, [churchId]);

  useEffect(() => {
    load();
  }, [load]);

  const form = useForm<AddUserForm>({
    initialValues: {
      email: '',
      name: '',
      role: defaultRole,
      member: null,
      password: '',
      password2: '',
    },
    validate: {
      email: (v) => (isValidEmail(v) ? null : t.email),
      password: (v) => (isStrongPassword(v) ? null : t.usersPage.passwordError),
      password2: (v, values) =>
        v === values.password ? null : t.usersPage.passwordMismatch,
      member: (v, values) =>
        values.role === 'PROFESSOR_EBD' && !v
          ? t.usersPage.memberRequired
          : null,
    },
  });

  const [members, setMembers] = useState<Member[]>([]);
  useEffect(() => {
    if (!churchId || !canManageUsers) {
      setMembers([]);
      return;
    }
    let active = true;
    accountsApi
      .churchMembers(churchId)
      .then((list) => active && setMembers(list))
      .catch((err) => {
        if (active) {
          setMembers([]);
          fb.fromError(err, t.usersPage.membersLoadError);
        }
      });
    return () => {
      active = false;
    };
  }, [canManageUsers, churchId, fb, t.usersPage.membersLoadError]);

  const memberOptionsFor = (userId?: number) =>
    members
      .filter((member) => !member.user || member.user === userId)
      .map((member) => ({
        value: String(member.id),
        label: member.name,
      }));
  const userIdForEmail = (email: string) =>
    users.find(
      (membership) =>
        membership.user_email.toLowerCase() === email.trim().toLowerCase(),
    )?.user_id;

  const handleAdd = async () => {
    if (!churchId) return;
    const valid = form.validate();
    if (valid.hasErrors) return;
    setSaving(true);
    try {
      await accountsApi.addChurchUser(churchId, {
        email: form.values.email.trim(),
        name: toUpperCamelWords(form.values.name),
        role: form.values.role,
        member: form.values.member ? Number(form.values.member) : undefined,
        password: form.values.password,
        password2: form.values.password2,
      });
      fb.success(t.usersPage.saved);
      setOpened(false);
      form.reset();
      load();
    } catch (err: any) {
      const data = err?.response?.data;
      const msg =
        data?.email?.[0] ||
        data?.password?.[0] ||
        data?.password2?.[0] ||
        data?.member?.[0] ||
        data?.detail;
      fb.error(msg || t.overview);
    } finally {
      setSaving(false);
    }
  };

  const handleMemberChange = async (
    membershipId: number,
    memberId: string | null,
  ) => {
    if (!churchId || !canManageUsers || membershipId === user?.id) return;
    setSavingRoleId(membershipId);
    try {
      await accountsApi.updateChurchUser(churchId, membershipId, {
        member: memberId ? Number(memberId) : null,
      });
      fb.success(t.usersPage.memberUpdated);
      load();
    } catch (err) {
      fb.fromError(err);
    } finally {
      setSavingRoleId(null);
    }
  };

  const handleRoleChange = async (membershipId: number, role: Role) => {
    if (!churchId || !canManageUsers || membershipId === user?.id) return;
    setSavingRoleId(membershipId);
    try {
        await accountsApi.updateChurchUser(churchId, membershipId, { role });
        fb.success(t.usersPage.roleUpdated);
        load();
      } catch (err) {
        fb.fromError(err);
      } finally {
      setSavingRoleId(null);
    }
  };

  const handleRemove = async () => {
    if (!churchId || !canManageUsers || !toRemove) return;
    setRemoving(true);
    try {
        await accountsApi.removeChurchUser(churchId, toRemove.id);
        fb.success(t.usersPage.removed);
        setToRemove(null);
        load();
      } catch (err) {
        fb.fromError(err, t.common.toast.deleteFailed);
      } finally {
      setRemoving(false);
    }
  };

  if (!churchId) {
    return (
      <AuthGuard roles={['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA']}>
        <Layout>
          <EmptyState
            variant="center"
            minHeight="60vh"
            icon={<IconBuildingChurch size={24} />}
            title={t.usersPage.empty}
          />
        </Layout>
      </AuthGuard>
    );
  }

  const roleSelect = (u: ChurchMembership) => (
    <Select
      size="xs"
      maxDropdownHeight={420}
      value={u.role}
      data={displayOptionsFor(u)}
      disabled={
        !canManageUsers ||
        !canChangeMembership(u) ||
        u.user_id === user?.id ||
        savingRoleId === u.id
      }
      onChange={(v) => v && handleRoleChange(u.id, v as Role)}
      data-testid={`user-role-${u.id}`}
      variant="default"
      w={230}
    />
  );

  const memberSelect = (u: ChurchMembership) => (
    <Select
      size="xs"
      searchable
      clearable={u.role !== 'PROFESSOR_EBD'}
      maxDropdownHeight={320}
      value={u.member_id ? String(u.member_id) : null}
      data={memberOptionsFor(u.user_id)}
      placeholder={t.usersPage.memberPlaceholder}
      disabled={
        !canManageUsers ||
        !canChangeMembership(u) ||
        u.user_id === user?.id ||
        savingRoleId === u.id
      }
      onChange={(v) => handleMemberChange(u.id, v)}
      data-testid={`user-member-${u.id}`}
      w={240}
    />
  );

  const deleteAction = (u: ChurchMembership) => (
    <Group gap={4} wrap="nowrap">
      {canManageUsers && canChangeMembership(u) && (
        <Button
          size="xs"
          variant="subtle"
          leftSection={<IconShieldLock size={14} />}
          onClick={() => router.push(`/users/permissions?membershipId=${u.id}&churchId=${churchId}`)}
          data-testid={`user-permissions-${u.id}`}
        >
          Permissões
        </Button>
      )}
      {canManageUsers && canRemoveMembership(u) ? (
        <Button
          size="xs"
          variant="subtle"
          color="red"
          leftSection={<IconTrash size={14} />}
          disabled={u.user_id === user?.id}
          onClick={() => setToRemove(u)}
          data-testid={`user-remove-${u.id}`}
        >
          {t.common.delete}
        </Button>
      ) : null}
    </Group>
  );

  const rows = pagination.pageItems.map((u) => (
    <ListTable.Tr key={u.id} data-testid={`user-row-${u.id}`}>
      <ListTable.Td>
        <Text fw={600}>
          {u.user_name}
          {u.user_id === user?.id && (
            <Badge ml={4} size="xs" variant="light" color="blue">
              {t.usersPage.self}
            </Badge>
          )}
        </Text>
      </ListTable.Td>
      <ListTable.Td>{u.user_email}</ListTable.Td>
      <ListTable.Td>{roleSelect(u)}</ListTable.Td>
      <ListTable.Td>{memberSelect(u)}</ListTable.Td>
      <ListTable.Td>{deleteAction(u)}</ListTable.Td>
    </ListTable.Tr>
  ));

  const mobileCards = pagination.pageItems.map((u) => (
    <MobileItemCard
      key={u.id}
      testId={`user-mobile-${u.id}`}
      media={
        <ThemeIcon color="blue" variant="light" radius="md" size="lg">
          <IconUserShield size={20} />
        </ThemeIcon>
      }
      actions={deleteAction(u)}
    >
      <Stack gap={4}>
        <Text fw={600}>
          {u.user_name}
          {u.user_id === user?.id && (
            <Badge ml={4} size="xs" variant="light" color="blue">
              {t.usersPage.self}
            </Badge>
          )}
        </Text>
        <Text size="sm" c="dimmed" truncate>
          {u.user_email}
        </Text>
        {roleSelect(u)}
        {memberSelect(u)}
      </Stack>
    </MobileItemCard>
  ));

  return (
    <AuthGuard roles={['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA']}>
      <Layout>
        <PageHeader
          title={t.usersPage.title}
          description={`${t.usersPage.subtitle} — ${user?.church?.name}`}
        >
          <Group gap="xs">
            <Button
              variant="default"
              leftSection={<IconRefresh size={16} />}
              onClick={load}
              data-testid="users-refresh"
            >
              {t.common.filter}
            </Button>
            {canManageUsers && (
              <Button
                leftSection={<IconPlus size={16} />}
                onClick={() => setOpened(true)}
                data-testid="users-new"
              >
                {t.usersPage.addUser}
              </Button>
            )}
          </Group>
        </PageHeader>

        <ListCard
          pagination={
            <ListPagination
              page={pagination.page}
              onPageChange={pagination.setPage}
              pageSize={pagination.pageSize}
              onPageSizeChange={pagination.changePageSize}
              total={pagination.total}
              totalPages={pagination.totalPages}
              rangeStart={pagination.rangeStart}
              rangeEnd={pagination.rangeEnd}
              testId="users-pagination"
            />
          }
        >
          {loading ? (
            <SkeletonResponsiveTable rows={10} columns={5} breakpoint="sm" inCard={false} />
          ) : users.length === 0 ? (
            <EmptyState
              variant="center"
              icon={<IconUserShield size={24} />}
              title={t.usersPage.empty}
            />
          ) : (
            <>
              <Box visibleFrom="sm">
                <ListTable>
                  <ListTable.Thead>
                    <ListTable.Tr>
                      <ListTable.Th>{t.common.name}</ListTable.Th>
                      <ListTable.Th>{t.email}</ListTable.Th>
                      <ListTable.Th>{t.usersPage.userRole}</ListTable.Th>
                      <ListTable.Th>{t.usersPage.memberAssociation}</ListTable.Th>
                      <ListTable.Th>{t.common.actions}</ListTable.Th>
                    </ListTable.Tr>
                  </ListTable.Thead>
                  <ListTable.Tbody>{rows}</ListTable.Tbody>
                </ListTable>
              </Box>
              <Stack hiddenFrom="sm" gap="xs" p="sm">
                {mobileCards}
              </Stack>
            </>
          )}
        </ListCard>

        <Modal
          opened={opened}
          onClose={() => setOpened(false)}
          title={t.usersPage.addUser}
          centered
        >
          <form onSubmit={form.onSubmit(handleAdd)}>
            <Stack gap="md">
              <TextInput
                label={t.email}
                required
                data-testid="user-email"
                {...form.getInputProps('email')}
              />
              <TextInput
                label={t.common.name}
                data-testid="user-name"
                {...form.getInputProps('name')}
              />
              <Select
                label={t.usersPage.userRole}
                required
                maxDropdownHeight={420}
                data={roleOptions}
                data-testid="user-role-new"
                {...form.getInputProps('role')}
              />
              {(form.values.role === 'PROFESSOR_EBD' || form.values.role === 'PROFESSOR_CFO') && (
                <Select
                  label={t.usersPage.memberAssociation}
                  placeholder={t.usersPage.memberPlaceholder}
                  required={form.values.role === 'PROFESSOR_EBD'}
                  clearable
                  searchable
                  data={memberOptionsFor(userIdForEmail(form.values.email))}
                  nothingFoundMessage={t.usersPage.noMembersAvailable}
                  data-testid="user-member-new"
                  {...form.getInputProps('member')}
                />
              )}
              <PasswordInput
                label={t.password}
                description={t.usersPage.passwordHint}
                required
                autoComplete="new-password"
                data-testid="user-password"
                {...form.getInputProps('password')}
              />
              <PasswordInput
                label={t.confirmPassword}
                required
                autoComplete="new-password"
                data-testid="user-password2"
                {...form.getInputProps('password2')}
              />
              <Group justify="flex-end">
                <Button variant="default" onClick={() => setOpened(false)}>
                  {t.common.cancel}
                </Button>
                <Button type="submit" loading={saving} data-testid="user-submit">
                  {t.common.save}
                </Button>
              </Group>
            </Stack>
          </form>
        </Modal>

        <Modal
          opened={!!toRemove}
          onClose={() => setToRemove(null)}
          title={t.usersPage.removeTitle}
          centered
        >
          <Stack gap="md">
            <Text>{t.usersPage.removeBody.replace('{name}', toRemove?.user_name || '')}</Text>
            <Group justify="flex-end">
              <Button variant="default" onClick={() => setToRemove(null)}>
                {t.common.cancel}
              </Button>
              <Button
                color="red"
                loading={removing}
                onClick={handleRemove}
                data-testid="user-remove-confirm"
              >
                {t.common.delete}
              </Button>
            </Group>
          </Stack>
        </Modal>
      </Layout>
    </AuthGuard>
  );
}