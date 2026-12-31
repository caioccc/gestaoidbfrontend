import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/charts/styles.css';
import '@mantine/notifications/styles.css';
import '@mantine/dropzone/styles.css';
import '@mantine/carousel/styles.css';
import '@mantine/tiptap/styles.css';
import 'mantine-datatable/styles.css';
import '../styles/landing.css';
import '../styles/scheduling-tokens.css';
import {
  inter,
  jakarta,
  publicSans,
  sourceSerif,
} from '../styles/fonts';
import { SCHEDULING_TOKENS } from '../styles/schedulingTokens';
import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat';
import 'dayjs/locale/pt-br';
import 'dayjs/locale/es';

// CRITICO: sem este plugin o dayjs ignora o 2o argumento de `dayjs(val, format)`
// e faz o parse com o construtor nativo `new Date(string)`, que interpreta
// "12/04/1997" no padrao americano MM/DD/YYYY (4 de dezembro) em vez de
// DD/MM/YYYY (12 de abril). O Mantine chama `dayjs(val, valueFormat, locale)`
// no DateInput/DatePickerInput, entao sem o plugin TODOS os campos de data do
// projeto trocam dia e mes.
dayjs.extend(customParseFormat);

import React from 'react';
import type { AppProps } from 'next/app';
import Head from 'next/head';
import { useRouter } from 'next/router';
import { MantineProvider, createTheme } from '@mantine/core';
import { DatesProvider } from '@mantine/dates';
import { Notifications } from '@mantine/notifications';
import { AuthProvider } from '../contexts/AuthContext';
import { useAuth, useRoleHelpers } from '../contexts/AuthContext';
import { LanguageProvider, useLanguage, SupportedLocale } from '../i18n';
import Layout from '../components/Layout';
import AuthGuard from '../components/AuthGuard';

const theme = createTheme({
  primaryColor: 'blue',
  defaultRadius: 'md',
  components: {
    Select: { defaultProps: { comboboxProps: { hideDetached: false } } },
    MultiSelect: { defaultProps: { comboboxProps: { hideDetached: false } } },
    TagsInput: { defaultProps: { comboboxProps: { hideDetached: false } } },
    Modal: {
      defaultProps: {
        overlayProps: { backgroundOpacity: 0.6, blur: 3 },
        radius: 'md',
      },
    },
  },
  // Tokens do redesign de Escalas disponíveis em JS/Mantine sem alterar o
  // tema visual do restante do app; os valores em CSS ficam escopados em
  // `.scheduling-surface` (`scheduling-tokens.css`).
  other: {
    scheduling: SCHEDULING_TOKENS,
  },
});

const APP_ROUTES = [
  '/dashboard',
  '/import',
  '/entries',
  '/exits',
  '/receipts',
  '/tithers',
  '/closings',
  '/reports',
  '/dre',
  '/statement',
  '/calendar',
  '/events',
  '/visitation',
  '/prayer-requests',
  '/settings',
  '/validation',
  '/library/books',
  '/library/loans',
  '/library/shelves',
  '/cfo',
  '/cfo/academico',
  '/cfo/matriculas',
  '/cfo/chamada',
  '/cfo/avaliacoes',
  '/cfo/materiais',
  '/cfo/avisos',
  '/cfo/certificados',
  '/cfo/relatorios',
  '/cfo/equipe',
  '/cfo/aluno',
];

const FINANCE_ROUTES = [
  '/import',
  '/entries',
  '/exits',
  '/receipts',
  '/tithers',
  '/closings',
  '/reports',
  '/dre',
  '/statement',
  '/validation',
];

const FINANCE_ROLES = ['TESOUREIRO', 'PASTOR', 'ADMIN_TECNICO', 'ADMIN'];

const PUBLIC_ROUTES = [
  '/p/[slug]',
  '/p/materiais-gc/[codigo]',
  '/p/[slug]/visitante',
  '/gc/[slug]',
  '/convite/[token]',
  '/calendario/[hash]',
  '/formulario/[hash]',
  '/ata/[hash]',
  '/folder/[hash]',
  '/check-in/[token]',
  '/inscricao/[token]',
  '/cfo/requerimento/[token]',
  '/cfo/definir-senha/[uid]/[token]',
  '/catalogo-livros/[hash]',
  '/cartao',
  '/cartao/[token]',
  '/midias',
  '/validar-cfo/[code]',
];

// Registro central de papéis por rota (item "Gestão de Acessos"/PROFESSOR_EBD).
// Estas páginas possuem AuthGuard próprio; o guarda aqui garante que papéis sem
// acesso nem renderizem o conteúdo, mesmo acessando a URL diretamente.
const ALL_ROLES = [
  'PASTOR',
  'ADMIN_TECNICO',
  'SECRETARIA',
  'LIDER',
  'TESOUREIRO',
  'INTERCESSAO',
  'LOUVOR',
  'MUSICO',
  'PROFESSOR_EBD',
];

const LIBRARY_ACCESS_ROLES = ['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'TESOUREIRO', 'LIDER', 'ADMIN'];

const ROUTE_ROLES: Record<string, string[]> = {
  '/sunday-school': ['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'PROFESSOR_EBD', 'LIDER'],
  '/growth-groups': ['MEMBRO', 'PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'TESOUREIRO', 'INTERCESSAO', 'PROFESSOR_EBD', 'LIDER', 'LIDER_GERAL_GC', 'LIDER_GC'],
  // M��dulos de secretaria/administrativa: PROFESSOR_EBD fica de fora.
  '/cultos': ALL_ROLES.filter((r) => r !== 'PROFESSOR_EBD'),
  '/atas': ALL_ROLES.filter((r) => r !== 'PROFESSOR_EBD'),
  '/folders': ['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'TESOUREIRO', 'LIDER'],
  '/medias': ['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'TESOUREIRO', 'LIDER'],
  '/library/books': LIBRARY_ACCESS_ROLES,
  '/library/loans': LIBRARY_ACCESS_ROLES,
  '/library/shelves': LIBRARY_ACCESS_ROLES,
  '/admin/events/[eventId]/check-in': ['PASTOR', 'ADMIN_TECNICO', 'SECRETARIA', 'TESOUREIRO', 'LIDER', 'ADMIN'],
};

const PUBLIC_ROOT_ID = 'public-root';

const ADMIN_ONLY: string[] = [];

const DATE_LOCALE: Record<SupportedLocale, string> = {
  'pt-br': 'pt-br',
  en: 'en',
  es: 'es',
};

function AppContent({ children }: { children: React.ReactNode }) {
  const { locale } = useLanguage();
  return (
    <DatesProvider settings={{ locale: DATE_LOCALE[locale] }}>{children}</DatesProvider>
  );
}

function RouteGate({
  Component,
  pageProps,
}: {
  Component: AppProps['Component'];
  pageProps: AppProps['pageProps'];
}) {
  const router = useRouter();
  const { user } = useAuth();
  const { canAccessCfo } = useRoleHelpers(user);
  const isAppRoute = APP_ROUTES.includes(router.pathname);
  const isPublicRoute = PUBLIC_ROUTES.includes(router.pathname);
  const isAdminRoute = ADMIN_ONLY.includes(router.pathname);
  const isFinanceRoute = FINANCE_ROUTES.includes(router.pathname);
  const isSchedulingRoute = router.pathname === '/escalas'
    || router.pathname.startsWith('/escalas/');
  const isCfoRoute = router.pathname === '/cfo' || router.pathname.startsWith('/cfo/');

  if (!isAppRoute) {
    if (isPublicRoute) {
      return (
        <MantineProvider
          forceColorScheme="light"
          getRootElement={() => document.getElementById(PUBLIC_ROOT_ID) ?? undefined}
          cssVariablesSelector={`#${PUBLIC_ROOT_ID}`}
        >
          <div id={PUBLIC_ROOT_ID} data-mantine-color-scheme="light">
            <Component {...pageProps} />
          </div>
        </MantineProvider>
      );
    }
    const routeRoles = ROUTE_ROLES[router.pathname];
    if (routeRoles) {
      return (
        <AuthGuard roles={routeRoles}>
          <Component {...pageProps} />
        </AuthGuard>
      );
    }
    if (isSchedulingRoute) {
      // As variáveis de fonte do redesign ficam disponíveis só dentro do
      // módulo Escalas; o token CSS e a tipografia são aplicados em
      // `.scheduling-surface`, sem tocar na casca global (Layout).
      return (
        <div
          className={`${sourceSerif.variable} ${publicSans.variable} scheduling-scope`}
        >
          <Component {...pageProps} />
        </div>
      );
    }
    return <Component {...pageProps} />;
  }

  return (
    <AuthGuard
      adminOnly={isAdminRoute}
      roles={isFinanceRoute ? FINANCE_ROLES : undefined}
      allow={isCfoRoute ? canAccessCfo : undefined}
    >
      <Layout>
        <Component {...pageProps} />
      </Layout>
    </AuthGuard>
  );
}

export default function App({ Component, pageProps }: AppProps) {
  return (
    <div className={`${inter.variable} ${jakarta.variable}`}>
      <MantineProvider theme={theme} defaultColorScheme="light">
        {/* As variáveis de fonte também valem para conteúdo em portal
            (modais do módulo usam a classe `.scheduling-surface`). */}
        <style>{`.scheduling-surface { --font-display: ${sourceSerif.style.fontFamily}; --font-body: ${publicSans.style.fontFamily}; }`}</style>
        <Head>
          <title>Gestão IDB - Sistema Integrado de Gestão Eclesial</title>
          <meta
            name="description"
            content="Plataforma de gestão integrada para a Igreja de Deus no Brasil: secretaria, membresia, tesouraria, liturgia e prestação de contas oficial da Convenção Regional."
            key="description"
          />
          <meta name="theme-color" content="#1c4ed8" key="theme-color" />
          <meta name="viewport" content="minimum-scale=1, initial-scale=1, width=device-width" />
        </Head>
        {/* `limit={3}` evita a pilha de 5 toasts em acoes em lote (importacao,
            exclusao em lote): os extras entram em fila ao inves de cobrir a tela.
            `pauseResetOnHover="notification"` faz cada toast contar o tempo
            quando o cursor esta sobre ele, e nao todos ao mesmo tempo. */}
        <Notifications
          position="top-right"
          limit={3}
          autoClose={3000}
          pauseResetOnHover="notification"
          containerWidth={380}
        />
        <LanguageProvider>
          <AppContent>
            <AuthProvider>
              <RouteGate Component={Component} pageProps={pageProps} />
            </AuthProvider>
          </AppContent>
        </LanguageProvider>
      </MantineProvider>
    </div>
  );
}
