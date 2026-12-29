import React from 'react';
import { Box, Card, type CardProps } from '@mantine/core';

interface ListCardProps extends Omit<CardProps, 'children'> {
  children: React.ReactNode;
  pagination?: React.ReactNode;
}

export default function ListCard({ children, pagination, ...props }: ListCardProps) {
  return (
    <Card withBorder shadow="sm" p={0} {...props}>
      {children}
      {pagination ? <Box px="md" pb="sm">{pagination}</Box> : null}
    </Card>
  );
}
