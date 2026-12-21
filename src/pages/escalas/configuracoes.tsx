import React from 'react';
import { Container } from '@mantine/core';
import AuthGuard from '../../components/AuthGuard';
import Layout from '../../components/Layout';
import PageHeader from '../../components/PageHeader';
import SchedulingEmptyState from '../../components/scheduling/SchedulingEmptyState';
import SchedulingModuleNav from '../../components/scheduling/SchedulingModuleNav';
import { useLanguage } from '../../i18n';

export default function ConfiguracoesEscalasPage() {
  const { t } = useLanguage();

  return (
    <AuthGuard>
      <Layout>
        <Container size="lg" py="md" className="scheduling-surface">
          <PageHeader
            hideDescriptionOnMobile
            title={t.scheduling.settingsTitle}
            description={t.scheduling.settingsDescription}
          />
          <SchedulingModuleNav />
          <SchedulingEmptyState
            title={t.scheduling.emptyTitle}
            description={t.scheduling.emptyDescription}
          />
        </Container>
      </Layout>
    </AuthGuard>
  );
}
