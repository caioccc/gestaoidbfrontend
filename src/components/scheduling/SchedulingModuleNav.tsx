import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { Box, Group, Text } from '@mantine/core';
import {
  IconBuildingChurch,
  IconCalendarEvent,
  IconHistory,
  IconSpeakerphone,
  IconUsers,
} from '@tabler/icons-react';
import { useLanguage } from '../../i18n';

interface SchedulingModuleNavProps {
  departmentId?: number | string | null;
  showChurchTab?: boolean;
}

/**
 * Navegação do módulo: abas no desktop e barra inferior no mobile.
 * Rótulos textuais e alvos de 48 px; a página atual é marcada por aria-current.
 */
export default function SchedulingModuleNav({
  showChurchTab = true,
}: SchedulingModuleNavProps) {
  const { t } = useLanguage();
  const router = useRouter();

  const items = [
    ...(showChurchTab
      ? [
          {
            href: '/escalas',
            label: t.scheduling.churchTab,
            icon: IconBuildingChurch,
          },
        ]
      : []),
    ...(showChurchTab
      ? [
          {
            href: '/escalas/departamentos',
            label: t.scheduling.departmentTab,
            icon: IconUsers,
          },
        ]
      : []),
    {
      href: '/escalas/minhas',
      label: t.scheduling.mySchedules,
      icon: IconCalendarEvent,
    },
    {
      href: '/escalas/avisos',
      label: t.scheduling.notices,
      icon: IconSpeakerphone,
    },
    {
      href: '/escalas/historico',
      label: t.scheduling.history,
      icon: IconHistory,
    },
  ];

  // Quem entrou pelas próprias escalas (membro/voluntário) não pode ver as
  // abas de gestão do módulo; o contexto `entry=member` precisa acompanhar
  // os links para continuar valendo em Avisos, Histórico etc.
  const memberEntry = !showChurchTab;
  const linkHref = (href: string) => (
    memberEntry ? `${href}?entry=member` : href
  );

  const fromQuery = typeof router.query?.from === 'string'
    ? router.query.from
    : '';
  const isActivityRoute = router.pathname.startsWith('/escalas/atividade');
  const cameFromDepartment = fromQuery.startsWith('department:');
  const isActive = (href: string) => {
    if (isActivityRoute) {
      if (href === '/escalas') return !cameFromDepartment;
      if (href === '/escalas/departamentos') return cameFromDepartment;
      return false;
    }
    if (href === '/escalas') return router.pathname === '/escalas';
    if (href === '/escalas/departamentos') {
      return router.pathname === '/escalas/departamentos'
        || router.pathname.startsWith('/escalas/departamento');
    }
    return router.pathname.startsWith(href);
  };

  const renderItem = (
    item: (typeof items)[number],
    mobile: boolean,
  ) => {
    const active = isActive(item.href);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={linkHref(item.href)}
        aria-current={active ? 'page' : undefined}
        style={{
          display: 'flex',
          flexDirection: mobile ? 'column' : 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 4,
          minHeight: 48,
          minWidth: mobile ? 56 : undefined,
          padding: mobile ? '6px 8px' : '8px 14px',
          borderRadius: 'var(--mantine-radius-md)',
          textDecoration: 'none',
          color: active
            ? 'var(--mantine-primary-color-filled)'
            : 'var(--mantine-color-dimmed)',
          backgroundColor: active
            ? 'var(--mantine-primary-color-light)'
            : 'transparent',
          fontWeight: active ? 600 : 400,
        }}
      >
        <Icon size={20} aria-hidden="true" />
        <Text size={mobile ? 'xs' : 'sm'} component="span">
          {item.label}
        </Text>
      </Link>
    );
  };

  return (
    <>
      {/* Reserva o espaço da barra fixa no fim do documento. O padding fica
          no body porque a barra é renderizada no topo da página, junto ao
          cabeçalho, e um espaçador em fluxo aqui abriria um vão no topo. */}
      <style>{`
        .scheduling-surface {
          --mantine-color-dimmed: var(--mantine-color-gray-7);
        }
        @media (max-width: 47.99em) {
          body {
            padding-bottom: calc(72px + env(safe-area-inset-bottom));
          }
          .scheduling-surface {
            --mantine-font-size-xs: 0.8125rem;
          }
        }
      `}</style>
      <Box component="nav" aria-label={t.scheduling.moduleNav} visibleFrom="sm">
        <Group gap="xs" wrap="wrap">
          {items.map((item) => renderItem(item, false))}
        </Group>
      </Box>
      <Box
        component="nav"
        aria-label={t.scheduling.moduleNav}
        hiddenFrom="sm"
        data-testid="scheduling-module-nav-mobile"
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 100,
          paddingBottom: 'env(safe-area-inset-bottom)',
          backgroundColor: 'var(--mantine-color-body)',
          borderTop: '1px solid var(--mantine-color-default-border)',
          boxShadow: '0 -2px 8px rgba(0, 0, 0, 0.06)',
        }}
      >
        <Group gap={0} justify="space-around" wrap="nowrap">
          {items.map((item) => renderItem(item, true))}
        </Group>
      </Box>
    </>
  );
}
