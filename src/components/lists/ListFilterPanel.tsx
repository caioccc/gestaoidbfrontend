import React from 'react';
import { Paper, type PaperProps } from '@mantine/core';

export default function ListFilterPanel({ children, ...props }: PaperProps & { children?: React.ReactNode }) {
  return (
    <Paper withBorder radius="md" p="sm" {...props}>
      {children}
    </Paper>
  );
}
