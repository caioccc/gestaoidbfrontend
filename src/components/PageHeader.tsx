import React from 'react';
import { Box, Group, Title, Text, Stack } from '@mantine/core';

interface PageHeaderProps {
  title: string;
  description?: string;
  children?: React.ReactNode;
  /** Caminho curto acima do título (ex.: Escalas / Departamentos / Mídia). */
  breadcrumb?: React.ReactNode;
  /** Oculta a descrição em telas pequenas para compactar o cabeçalho. */
  hideDescriptionOnMobile?: boolean;
}

export default function PageHeader({
  title,
  description,
  children,
  breadcrumb,
  hideDescriptionOnMobile = false,
}: PageHeaderProps) {
  return (
    <Stack gap={2} mb="lg">
      {breadcrumb ? <Box mb={2}>{breadcrumb}</Box> : null}
      <Group justify="space-between" align="flex-start" wrap="wrap">
        <Stack gap={2}>
          <Title order={2}>{title}</Title>
          {description && (
            <Text
              c="dimmed"
              size="sm"
              visibleFrom={hideDescriptionOnMobile ? 'sm' : undefined}
            >
              {description}
            </Text>
          )}
        </Stack>
        {children}
      </Group>
    </Stack>
  );
}
