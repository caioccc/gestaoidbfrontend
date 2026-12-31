/** Módulos que podem ser desativados por igreja (mesmas chaves do backend). */
export const FEATURES = [
  { key: 'calendar', routes: ['/calendar'] },
  { key: 'events', routes: ['/events'] },
  { key: 'members', routes: ['/members'] },
  { key: 'member_reports', routes: ['/members-reports'] },
  { key: 'visitors', routes: ['/visitors'] },
  { key: 'invites', routes: ['/convites'] },
  { key: 'worship', routes: ['/cultos'] },
  { key: 'inventory', routes: ['/inventory'] },
  { key: 'minutes', routes: ['/atas'] },
  { key: 'folders', routes: ['/folders'] },
  { key: 'media', routes: ['/medias', '/midias'] },
  { key: 'certificates', routes: ['/certificates'] },
  { key: 'links', routes: ['/links'] },
  { key: 'growth_groups', routes: ['/growth-groups'] },
  { key: 'visitation', routes: ['/visitation'] },
  { key: 'prayer_requests', routes: ['/prayer-requests'] },
  { key: 'sunday_school', routes: ['/sunday-school'] },
  { key: 'library', routes: ['/library'] },
  { key: 'music', routes: ['/songs', '/setlists'] },
  { key: 'cfo', routes: ['/cfo'] },
  {
    key: 'treasury',
    routes: ['/import', '/entries', '/exits', '/receipts', '/tithers', '/closings', '/dre', '/statement', '/validation'],
  },
] as const;

export type FeatureKey = (typeof FEATURES)[number]['key'];

/** Diz se a rota pertence a um módulo desativado, inclusive subpáginas e rotas por igreja. */
export function isRouteDisabled(path: string, disabled: readonly string[] = []): boolean {
  const clean = path.split(/[?#]/)[0].replace(/^\/(admin\/churches|churches)\/\d+/, '');
  return FEATURES.some(
    (feature) =>
      disabled.includes(feature.key) &&
      feature.routes.some((route) => clean === route || clean.startsWith(`${route}/`)),
  );
}
