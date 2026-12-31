import type { ReactNode } from 'react';
import { Alert, Button, Loader, Stack } from '@mantine/core';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useDisabledFeatures } from '../hooks/useDisabledFeatures';
import { useLanguage } from '../i18n';
import { isRouteDisabled } from '../utils/features';

export default function FeatureGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { t } = useLanguage();
  const { disabled, loading } = useDisabledFeatures();

  if (loading) return <Loader />;
  if (!isRouteDisabled(router.asPath, disabled)) return <>{children}</>;
  return (
    <Stack align="flex-start">
      <Alert color="orange" title={t.features.blockedTitle}>{t.features.blockedBody}</Alert>
      <Button component={Link} href="/dashboard" variant="light">{t.features.back}</Button>
    </Stack>
  );
}
