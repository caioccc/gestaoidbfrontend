import React from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MantineProvider } from '@mantine/core';
import { LanguageProvider, translations } from '../../i18n';
import CardLinkGeneric from '../../components/cartao/CardLinkGeneric';

const renderWithLocale = (locale: 'pt-br' | 'en' | 'es') => {
  localStorage.setItem('idb_locale', locale);
  return render(
    <MantineProvider>
      <LanguageProvider>
        <CardLinkGeneric />
      </LanguageProvider>
    </MantineProvider>,
  );
};

describe('i18n da carteirinha', () => {
  beforeEach(() => localStorage.clear());

  it('mantém as chaves de carteirinha nos três idiomas', () => {
    for (const locale of ['pt-br', 'en', 'es'] as const) {
      expect(translations[locale].cardLink.genericTitle).toBeTruthy();
      expect(translations[locale].cardLink.confirmTitle).toBeTruthy();
      expect(translations[locale].shareCard.generate).toBeTruthy();
      expect(translations[locale].alertsBell.cardLinkBlocked).toContain('{name}');
    }
  });

  it('renderiza a página genérica em inglês e espanhol', async () => {
    renderWithLocale('en');
    expect(await screen.findByText('This link is no longer available')).toBeTruthy();

    localStorage.clear();
    renderWithLocale('es');
    await waitFor(() =>
      expect(screen.getAllByText('Este enlace ya no está disponible').length).toBeGreaterThan(0),
    );
  });

  it('não usa nome de menor nem termo alarmista nos textos genéricos', () => {
    for (const locale of ['pt-br', 'en', 'es'] as const) {
      const text = `${translations[locale].cardLink.genericTitle} ${translations[locale].cardLink.genericBody}`;
      expect(text).not.toMatch(/Ana|menor|CPF|bloqueado|expirado|revogado/i);
    }
  });
});
