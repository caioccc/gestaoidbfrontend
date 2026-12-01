import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { LanguageProvider } from '../../i18n';
import CardLinkGeneric from '../../components/cartao/CardLinkGeneric';
import CardLinkHead from '../../components/cartao/CardLinkHead';

vi.mock('next/head', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

const renderGeneric = () =>
  render(
    <MantineProvider>
      <LanguageProvider>
        <CardLinkGeneric />
      </LanguageProvider>
    </MantineProvider>,
  );

describe('CardLinkGeneric', () => {
  it('orienta falar com quem enviou sem revelar validade ou motivo, sem autoatendimento', () => {
    renderGeneric();

    expect(screen.getByTestId('card-link-generic-title')).toHaveTextContent(
      'Este link não está mais disponível',
    );
    expect(screen.getByTestId('card-link-generic-body')).toHaveTextContent(
      /quem enviou a mensagem/i,
    );
    expect(screen.getByTestId('card-link-generic-body')).not.toHaveTextContent(
      /7 dias|24 horas|expirado|bloqueado|revogado|consumido/i,
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('publica metadados og genéricos, sem membro ou igreja', async () => {
    render(
      <MantineProvider>
        <LanguageProvider>
          <CardLinkHead />
        </LanguageProvider>
      </MantineProvider>,
    );

    await waitFor(() => {
      expect(
        document.querySelector('meta[property="og:title"]')?.getAttribute('content'),
      ).toBe('Carteirinha digital');
    });
    expect(
      document.querySelector('meta[property="og:image"]')?.getAttribute('content'),
    ).toBe('/images/og-image.png');
    const ogText = Array.from(document.querySelectorAll('meta'))
      .map((meta) => meta.getAttribute('content') || '')
      .join(' ');
    expect(ogText).not.toContain('Maria');
  });

  it('não identifica igreja, membro ou motivo do bloqueio', () => {
    const { container } = renderGeneric();
    const text = container.textContent || '';

    expect(text).not.toMatch(/secretaria/i);
    expect(text).not.toMatch(/Maria|João|Ana/);
    expect(text).not.toMatch(/expirado|bloqueado|revogado|consumido/i);
  });
});
