import React from 'react';
import { Stack, Text, ThemeIcon, Title } from '@mantine/core';
import { IconCalendarTime } from '@tabler/icons-react';

interface SchedulingEmptyStateProps {
  title: string;
  description?: string;
  icon?: React.ReactNode;
}

/** Estado vazio calmo, com texto e ícone (nunca só cor). */
export default function SchedulingEmptyState({
  title,
  description,
  icon,
}: SchedulingEmptyStateProps) {
  return (
    <Stack align="center" gap="sm" py="xl" role="status">
      <ThemeIcon variant="light" size={48} radius="xl" aria-hidden="true">
        {icon ?? <IconCalendarTime size={26} />}
      </ThemeIcon>
      <Title order={4} ta="center">
        {title}
      </Title>
      {description ? (
        <Text c="dimmed" size="sm" ta="center">
          {description}
        </Text>
      ) : null}
    </Stack>
  );
}
