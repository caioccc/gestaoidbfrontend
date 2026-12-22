import React from 'react';
import { useRouter } from 'next/router';
import { Container } from '@mantine/core';
import AuthGuard from '../../components/AuthGuard';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SchedulingEmptyState from '../../components/scheduling/SchedulingEmptyState';
import SchedulingModuleNav from '../../components/scheduling/SchedulingModuleNav';
import { useLanguage } from '../../i18n';

export default function AvisosEscalasPage() {
  const { t } = useLanguage();
  const router = useRouter();
  const memberEntry = router.query.entry === 'member';

  return (
    <AuthGuard>
      <Layout>
        <Container size="lg" py="md" className="scheduling-surface">
          <PageHeader
            hideDescriptionOnMobile
            title={t.scheduling.noticesTitle}
            description={t.scheduling.noticesDescription}
          />
          <SchedulingModuleNav showChurchTab={!memberEntry} />
          <SchedulingEmptyState
            title={t.scheduling.emptyTitle}
            description={t.scheduling.emptyDescription}
          />
        </Container>
      </Layout>
    </AuthGuard>
  );
}
