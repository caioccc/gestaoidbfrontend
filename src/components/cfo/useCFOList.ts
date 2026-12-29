import { useCallback, useEffect, useRef, useState } from 'react';
import { useServerPagination } from '../ListPagination';
import { useFeedback } from '../../hooks/useFeedback';
import type { Paginated } from '../../types';

type Params = Record<string, unknown>;

/**
 * Listagem server-side padrão do CFO: busca com debounce, filtros categóricos,
 * paginação e itens por página. Todas as telas seguem o mesmo contrato de API.
 */
export function useCFOList<T>(
  fetcher: (params: Params) => Promise<Paginated<T>>,
  initialFilters: Params = {},
) {
  const pagination = useServerPagination();
  const fb = useFeedback();
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filters, setFiltersState] = useState<Params>(initialFilters);
  const [reloadKey, setReloadKey] = useState(0);
  const requestId = useRef(0);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    const current = ++requestId.current;
    setLoading(true);
    fetcher({
      page: pagination.page,
      page_size: pagination.pageSize,
      search: debouncedSearch || undefined,
      ...filters,
    })
      .then((data) => {
        if (current !== requestId.current) return;
        setItems(data.results ?? []);
        pagination.setTotal(data.count ?? 0);
      })
      .catch((err) => {
        if (current === requestId.current) fb.fromError(err);
      })
      .finally(() => {
        if (current === requestId.current) setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination.page, pagination.pageSize, debouncedSearch, filters, reloadKey]);

  const setFilter = useCallback(
    (key: string, value: unknown) => {
      setFiltersState((prev) => {
        const next = { ...prev };
        if (value === '' || value === null || value === undefined) delete next[key];
        else next[key] = value;
        return next;
      });
      pagination.reset();
    },
    [pagination],
  );

  const resetFilters = useCallback(() => {
    setFiltersState(initialFilters);
    setSearch('');
    pagination.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pagination]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  const activeFilterCount = Object.keys(filters).length;

  return {
    items,
    setItems,
    loading,
    search,
    setSearch,
    filters,
    setFilter,
    resetFilters,
    activeFilterCount,
    reload,
    pagination,
  };
}
