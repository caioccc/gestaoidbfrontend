import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import {
  IconBuildingChurch,
  IconCalendarEvent,
  IconHistory,
  IconSettings,
  IconSpeakerphone,
  IconUsers,
} from '@tabler/icons-react';
import { useAuth, useRoleHelpers } from '../../contexts/AuthContext';
import { useLanguage } from '../../i18n';

interface SchedulingModuleNavProps {
  departmentId?: number | string | null;
  showChurchTab?: boolean;
  noticesCount?: number;
}

type NavItem = {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ size?: number; 'aria-hidden'?: boolean }>;
  badge?: number;
};

/**
 * Navegação do módulo em dois grupos: trabalho (Agenda da igreja,
 * Departamentos) × pessoal/registro (Minhas escalas, Avisos, Histórico).
 * No mobile mantém a barra inferior com os mesmos destinos e alvos de 48 px.
 */
export default function SchedulingModuleNav({
  showChurchTab = true,
  noticesCount,
}: SchedulingModuleNavProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const auth = useAuth() as {
    user?: Parameters<typeof useRoleHelpers>[0];
  } | undefined;
  const { hasRole } = useRoleHelpers(auth?.user ?? null);
  const canManageSettings = hasRole(
    'PASTOR', 'ADMIN_TECNICO', 'SECRETARIA',
  );

  const workItems: NavItem[] = showChurchTab
    ? [
        {
          href: '/escalas',
          label: t.scheduling.churchAgenda,
          shortLabel: t.scheduling.navShortAgenda,
          icon: IconBuildingChurch,
        },
        {
          href: '/escalas/departamentos',
          label: t.scheduling.departmentsLabel,
          shortLabel: t.scheduling.navShortDepartment,
          icon: IconUsers,
        },
      ]
    : [];

  const personalItems: NavItem[] = [
    {
      href: '/escalas/minhas',
      label: t.scheduling.mySchedules,
      shortLabel: t.scheduling.navShortMySchedules,
      icon: IconCalendarEvent,
    },
    {
      href: '/escalas/avisos',
      label: t.scheduling.notices,
      shortLabel: t.scheduling.navShortNotices,
      icon: IconSpeakerphone,
      badge: noticesCount && noticesCount > 0 ? noticesCount : undefined,
    },
    {
      href: '/escalas/historico',
      label: t.scheduling.history,
      shortLabel: t.scheduling.navShortHistory,
      icon: IconHistory,
    },
    ...(showChurchTab && canManageSettings
      ? [{
        href: '/escalas/configuracoes',
        label: t.scheduling.settings,
        shortLabel: t.scheduling.settings,
        icon: IconSettings,
      }]
      : []),
  ];
  const items = [...workItems, ...personalItems];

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

  const renderDesktopItem = (item: NavItem) => {
    const active = isActive(item.href);
    const Icon = item.icon;
    return (
      <Link
        key={item.href}
        href={linkHref(item.href)}
        aria-current={active ? 'page' : undefined}
        className={`sched-mnav-item${active ? ' is-active' : ''}`}
        style={{ minHeight: 48 }}
      >
        <Icon size={15} aria-hidden={true} />
        <span>{item.label}</span>
        {item.badge ? (
          <span className="sched-nav-count" aria-hidden="true">
            {item.badge}
          </span>
        ) : null}
      </Link>
    );
  };

  return (
    <>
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
      <nav
        aria-label={t.scheduling.moduleNav}
        className="sched-module-nav"
      >
        <div
          role="group"
          aria-label={t.scheduling.moduleNavWork}
          style={{ display: 'flex', alignItems: 'center' }}
        >
          {workItems.map(renderDesktopItem)}
        </div>
        {workItems.length > 0 ? (
          <span className="sched-mnav-sep" aria-hidden="true" />
        ) : null}
        <div
          role="group"
          aria-label={t.scheduling.moduleNavPersonal}
          style={{ display: 'flex', alignItems: 'center' }}
        >
          {personalItems.map(renderDesktopItem)}
        </div>
      </nav>

      <nav
        aria-label={t.scheduling.moduleNav}
        data-testid="scheduling-module-nav-mobile"
        style={{
          position: 'fixed',
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: 100,
          paddingBottom: 'env(safe-area-inset-bottom)',
          backgroundColor: 'var(--surface, #ffffff)',
          borderTop: '1px solid var(--line, #dce2df)',
          display: 'none',
        }}
        className="sched-mobile-nav"
      >
        <style>{`
          @media (max-width: 47.99em) {
            .sched-mobile-nav { display: grid !important; grid-template-columns: repeat(${items.length}, minmax(0, 1fr)); }
            nav[aria-label="${t.scheduling.moduleNav}"]:not(.sched-mobile-nav) { display: none; }
          }
        `}</style>
        <div
          style={{
            gridColumn: '1 / -1',
            display: 'grid',
            gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))`,
            alignItems: 'center',
          }}
        >
          {items.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={linkHref(item.href)}
                aria-current={active ? 'page' : undefined}
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 2,
                  minHeight: 56,
                  padding: '6px 4px',
                  textDecoration: 'none',
                  fontSize: 11,
                  fontWeight: 600,
                  color: active
                    ? 'var(--primary-ink, #1b3e60)'
                    : 'var(--muted, #566270)',
                }}
              >
                <Icon size={18} aria-hidden={true} />
                <span>{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
