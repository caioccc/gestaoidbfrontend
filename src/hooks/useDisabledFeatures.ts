import { useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { featuresApi } from '../api/features';
import { useAuth } from '../contexts/AuthContext';

export const FEATURES_CHANGED = 'church-features-changed';
const NONE: string[] = [];

/** Módulos desativados da igreja em tela: a da rota (`/churches/3/...`) ou a ativa. */
export function useDisabledFeatures(): { disabled: string[]; loading: boolean } {
  const { user } = useAuth();
  const router = useRouter();
  const raw = router.query?.churchId ?? router.query?.congregationId;
  const routeId = Number(Array.isArray(raw) ? raw[0] : raw) || null;
  const scopedId = routeId && routeId !== user?.church?.id ? routeId : null;
  const [scoped, setScoped] = useState<{ id: number; disabled: string[] } | null>(null);
  const [own, setOwn] = useState<{ id: number; disabled: string[] } | null>(null);

  useEffect(() => {
    if (!scopedId) return;
    let active = true;
    featuresApi.get(scopedId)
      .catch(() => NONE)
      .then((disabled) => active && setScoped({ id: scopedId, disabled }));
    return () => {
      active = false;
    };
  }, [scopedId]);

  useEffect(() => {
    const onChange = (event: Event) => {
      const detail = (event as CustomEvent<{ id: number; disabled: string[] }>).detail;
      setOwn(detail);
      setScoped(detail);
    };
    window.addEventListener(FEATURES_CHANGED, onChange);
    return () => window.removeEventListener(FEATURES_CHANGED, onChange);
  }, []);

  if (scopedId) {
    const ready = scoped?.id === scopedId;
    return { disabled: ready ? scoped.disabled : NONE, loading: !ready };
  }
  const saved = own && own.id === user?.church?.id ? own.disabled : null;
  return { disabled: saved ?? user?.church?.disabled_features ?? NONE, loading: false };
}
