import React from 'react';
import { Container, Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconLock } from '@tabler/icons-react';
import { useLanguage } from '../../i18n';

/**
 * Página genérica única para token inexistente, expirado, bloqueado, revogado
 * ou consumido. Sem igreja, sem telefone e sem ação de autoatendimento.
 */
export default function CardLinkGeneric() {
  const { t } = useLanguage();
  return (
    <Container size="xs" py={{ base: 'xl', sm: 64 }}>
      <Paper withBorder radius="lg" p={{ base: 'lg', sm: 'xl' }}>
        <Stack gap="md" align="center" ta="center">
          <ThemeIcon size={56} radius="xl" color="gray" variant="light">
            <IconLock size={28} />
          </ThemeIcon>
          <Title order={2} data-testid="card-link-generic-title">
            {t.cardLink.genericTitle}
          </Title>
          <Text c="dimmed" data-testid="card-link-generic-body">
            {t.cardLink.genericBody}
          </Text>
        </Stack>
      </Paper>
    </Container>
  );
}
