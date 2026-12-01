import React from 'react';
import { Container, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconCheck } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';

/**
 * Confirmação de que a pessoa encerrou o acesso de propósito. Não usa a
 * página genérica, que comunica link inválido/expirado.
 */
export default function CardLinkClosed() {
  const { t } = useLanguage();
  return (
    <Container size="xs" py={{ base: 'xl', sm: 64 }}>
      <Paper withBorder radius="lg" p={{ base: 'lg', sm: 'xl' }}>
        <Stack gap="md" align="center" ta="center">
          <ThemeIcon size={56} radius="xl" color="teal" variant="light">
            <IconCheck size={28} />
          </ThemeIcon>
          <Title order={2} data-testid="card-link-closed-title">
            {t.cardLink.closedTitle}
          </Title>
          <Text c="dimmed" data-testid="card-link-closed-body">
            {t.cardLink.closedBody}
          </Text>
        </Stack>
      </Paper>
    </Container>
  );
}
