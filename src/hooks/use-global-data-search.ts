import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { isRouteAllowedFor } from '@/lib/role-permissions';
import { SEARCH_SPECS, SearchResult, Row, escapeSearchTerm } from '@/lib/global-search-specs';

/**
 * Query pencarian data lintas modul (dipakai Command Palette / kotak Cari).
 * Hasil yang halamannya tidak boleh dibuka peran pengguna ini dibuang, jadi
 * pencarian tidak membocorkan modul lain.
 */
export function useGlobalDataSearch(term: string) {
  const trimmed = term.trim();
  const { permissions } = useAuth();

  const { data: semua = [], isFetching } = useQuery({
    queryKey: ['global-search', trimmed],
    enabled: trimmed.length >= 2,
    staleTime: 1000 * 30,
    queryFn: async (): Promise<SearchResult[]> => {
      const safe = escapeSearchTerm(trimmed);
      if (safe.length < 2) return [];
      const settled = await Promise.all(
        SEARCH_SPECS.map(async (spec) => {
          try {
            const filter = spec.cols.map((c) => `${c}.ilike.%${safe}%`).join(',');
            let q = (supabase as any).from(spec.table).select('*').or(filter);
            if (spec.urut) q = q.order(spec.urut, { ascending: false });
            const { data, error } = await q.limit(spec.ambil ?? 5);
            if (error || !data) return [] as SearchResult[];
            const terlihat = new Set<string>();
            const baris = (data as Row[]).filter((r) => {
              if (!spec.unik) return true;
              const k = spec.unik(r);
              if (terlihat.has(k)) return false;
              terlihat.add(k);
              return true;
            }).slice(0, 5);
            return baris.map((r) => ({
              id: `${spec.table}-${r.id}`,
              recordId: String(r.id),
              record: r,
              title: String(spec.title(r) ?? '-'),
              subtitle: String(spec.subtitle(r) ?? ''),
              module: spec.module,
              icon: spec.icon,
              href: typeof spec.href === 'function' ? spec.href(r) : spec.href,
              badgeColor: spec.badgeColor,
              editable: !!spec.editable,
              tanya: spec.tanya?.(r),
            }));
          } catch {
            return [] as SearchResult[];
          }
        }),
      );
      return settled.flat();
    },
  });

  const results = useMemo(
    () => semua.filter((r) => isRouteAllowedFor(r.href.split('?')[0], permissions)),
    [semua, permissions],
  );

  const groupedResults = useMemo(() => {
    const groups: Record<string, SearchResult[]> = {};
    results.forEach((r) => {
      (groups[r.module] ||= []).push(r);
    });
    return groups;
  }, [results]);

  return { results, groupedResults, isFetching };
}
