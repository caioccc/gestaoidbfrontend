import React from 'react';
import { Box } from '@mantine/core';

const SMALL_WORDS = new Set(['de', 'da', 'do', 'das', 'dos', 'e', 'a', 'o']);

export function churchInitials(name: string): string {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((word) => word.length > 1 && !SMALL_WORDS.has(word.toLowerCase()))
    .slice(0, 3);
  const initials = words.map((word) => word[0]).join('').toUpperCase();
  return initials || name.slice(0, 2).toUpperCase();
}

/**
 * Marca neutra quando a igreja ainda não enviou a logo. Não substitui a
 * logo real: o cabeçalho do export usa a imagem quando ela existe.
 */
export default function ChurchMonogram({
  name,
  size = 44,
}: {
  name: string;
  size?: number;
}) {
  return (
    <Box
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        borderRadius: 12,
        backgroundColor: '#0f766e',
        color: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontWeight: 700,
        fontSize: size * 0.34,
        letterSpacing: 0.4,
        flexShrink: 0,
      }}
    >
      {churchInitials(name)}
    </Box>
  );
}
