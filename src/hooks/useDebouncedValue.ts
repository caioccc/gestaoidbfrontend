import { useEffect, useState } from 'react';

/** Espera padrão antes de disparar buscas de pessoas ao digitar. */
export const SEARCH_DEBOUNCE_MS = 300;

/**
 * Devolve o valor atualizado somente depois que ele fica estável pelo tempo
 * de espera. Usado nas buscas de pessoas para evitar uma requisição por tecla.
 * Texto vazio é aplicado na hora para limpar a busca sem esperar.
 */
export function useDebouncedValue<T>(
  value: T,
  delay: number = SEARCH_DEBOUNCE_MS,
): T {
  const [debounced, setDebounced] = useState(value);
  const isCleared = typeof value === 'string' && value.trim() === '';

  useEffect(() => {
    if (isCleared) {
      setDebounced(value);
      return undefined;
    }
    const timer = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(timer);
  }, [value, delay, isCleared]);

  return debounced;
}
