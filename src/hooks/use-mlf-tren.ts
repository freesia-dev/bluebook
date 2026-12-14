import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import type { MLFUpload } from '@/hooks/use-mlf-data';

export interface TitikTren {
  uploadId: string;
  jobdate: string;
  baki: number;
  npl: number;
  kkr: number;
  debitur: number;
  /** baki per cabang (brcd) — untuk saringan cabang */
  perCabang: Record<string, { baki: number; npl: number; kkr: number; debitur: number }>;
}

const PAGE = 1000;

/**
 * Ringkasan beberapa MLF terakhir (baki, NPL, KKR) untuk grafik tren.
 * Hanya kolom yang perlu diambil supaya ringan.
 */
export const useTrenMLF = (uploads: MLFUpload[], jumlah = 6) => {
  const pilih = uploads.slice(0, jumlah);
  return useQuery({
    queryKey: ['mlf-tren', pilih.map((u) => u.id).join(',')],
    enabled: pilih.length > 0,
    staleTime: 1000 * 60 * 10,
    queryFn: async (): Promise<TitikTren[]> => {
      const hasil: TitikTren[] = [];
      for (const u of pilih) {
        const t: TitikTren = { uploadId: u.id, jobdate: u.jobdate, baki: 0, npl: 0, kkr: 0, debitur: 0, perCabang: {} };
        let dari = 0;
        // eslint-disable-next-line no-constant-condition
        while (true) {
          const { data, error } = await (supabase as any)
            .from('mlf_data')
            .select('kol,baki,brcd')
            .eq('upload_id', u.id)
            .range(dari, dari + PAGE - 1);
          if (error) throw error;
          const baris = (data || []) as { kol: number | null; baki: number | null; brcd: string | null }[];
          for (const r of baris) {
            const kol = Number(r.kol) || 0;
            if (kol === 0) continue; // ekstrakomtabel tidak dihitung
            const baki = Number(r.baki) || 0;
            const c = (t.perCabang[r.brcd || '-'] ||= { baki: 0, npl: 0, kkr: 0, debitur: 0 });
            t.baki += baki; c.baki += baki;
            t.debitur += 1; c.debitur += 1;
            if (kol >= 3) { t.npl += baki; c.npl += baki; }
            if (kol >= 2) { t.kkr += baki; c.kkr += baki; }
          }
          if (baris.length < PAGE) break;
          dari += PAGE;
        }
        hasil.push(t);
      }
      return hasil.reverse(); // lama → baru
    },
  });
};
