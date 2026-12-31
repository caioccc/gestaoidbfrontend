import { useEffect, useState, type ReactNode } from 'react';
import { Alert, Button, Group, Loader, Paper, SimpleGrid, Stack, Switch, Tabs, Text, ThemeIcon } from '@mantine/core';
import {
  IconAlbum, IconBooks, IconBox, IconCalendar, IconCalendarEvent, IconCertificate, IconChartBar,
  IconFileText, IconFolders, IconHeartHandshake, IconHome, IconInfoCircle, IconLink, IconMusic,
  IconPhoto, IconPray, IconSchool, IconUserPlus, IconUsers, IconUsersGroup, IconWallet,
} from '@tabler/icons-react';
import { featuresApi } from '../api/features';
import { useRoleHelpers, useAuth } from '../contexts/AuthContext';
import { FEATURES_CHANGED } from '../hooks/useDisabledFeatures';
import { useFeedback } from '../hooks/useFeedback';
import { useLanguage } from '../i18n';
import { FEATURES, type FeatureKey } from '../utils/features';

const ICONS: Record<FeatureKey, typeof IconUsers> = {
  calendar: IconCalendar, events: IconCalendarEvent, members: IconUsers, member_reports: IconChartBar,
  visitors: IconUserPlus, invites: IconHeartHandshake, worship: IconAlbum, inventory: IconBox,
  minutes: IconFileText, folders: IconFolders, media: IconPhoto, certificates: IconCertificate,
  links: IconLink, growth_groups: IconHome, visitation: IconUsersGroup, prayer_requests: IconPray,
  sunday_school: IconSchool, library: IconBooks, music: IconMusic, cfo: IconSchool, treasury: IconWallet,
};

function FeatureSwitches({ churchId }: { churchId: number }) {
  const { t } = useLanguage();
  const fb = useFeedback();
  const [disabled, setDisabled] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    setDisabled(null);
    setFailed(false);
    featuresApi.get(churchId)
      .then((list) => active && setDisabled(list))
      .catch(() => active && setFailed(true));
    return () => {
      active = false;
    };
  }, [churchId]);

  if (failed) return <Alert color="red">{t.common.toast.loadFailed}</Alert>;
  if (!disabled) return <Loader />;

  const save = async () => {
    setSaving(true);
    try {
      const saved = await featuresApi.save(churchId, disabled);
      setDisabled(saved);
      window.dispatchEvent(new CustomEvent(FEATURES_CHANGED, { detail: { id: churchId, disabled: saved } }));
      fb.success(t.features.saved);
    } catch (err) {
      fb.fromError(err, t.common.toast.saveFailed);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Stack>
      <Alert color="blue" icon={<IconInfoCircle size={16} />}>{t.features.notice}</Alert>
      <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }}>
        {FEATURES.map(({ key }) => {
          const Icon = ICONS[key];
          const item = t.features.items[key];
          return (
            <Paper key={key} withBorder radius="md" p="sm">
              <Group justify="space-between" wrap="nowrap">
                <Group gap="sm" wrap="nowrap">
                  <ThemeIcon variant="light" size="lg"><Icon size={18} /></ThemeIcon>
                  <div>
                    <Text fw={600} size="sm">{item.name}</Text>
                    <Text size="xs" c="dimmed">{item.description}</Text>
                  </div>
                </Group>
                <Switch
                  aria-label={item.name}
                  checked={!disabled.includes(key)}
                  onChange={(event) =>
                    setDisabled(event.currentTarget.checked
                      ? disabled.filter((other) => other !== key)
                      : [...disabled, key])
                  }
                />
              </Group>
            </Paper>
          );
        })}
      </SimpleGrid>
      <Button loading={saving} onClick={save} style={{ alignSelf: 'flex-end' }}>{t.features.save}</Button>
    </Stack>
  );
}

/** Perfil da Igreja com a aba de módulos, visível só ao administrador geral. */
export default function ChurchSettingsTabs({ churchId, children }: { churchId?: number; children: ReactNode }) {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { isAdmin } = useRoleHelpers(user);

  if (!isAdmin || !churchId) return <>{children}</>;
  return (
    <Tabs defaultValue="profile" keepMounted>
      <Tabs.List mb="md">
        <Tabs.Tab value="profile">{t.features.profileTab}</Tabs.Tab>
        <Tabs.Tab value="features">{t.features.tab}</Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="profile">{children}</Tabs.Panel>
      <Tabs.Panel value="features"><FeatureSwitches churchId={churchId} /></Tabs.Panel>
    </Tabs>
  );
}
