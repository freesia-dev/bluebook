import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { BRCD_TELIHAN, type BerkasArsip } from '@/hooks/use-arsip';
import { kodeKardus } from '@/lib/arsip';

/* ================================================================== kardus */

export interface KardusArsip {
  id: string;
  brcd: string;
  kode: string;
  nomor: number;
  lokasi: string | null;
  catatan: string | null;
  ditutup_at: string | null;
  created_at: string;
}

export const useKardus = (brcd: string = BRCD_TELIHAN) =>
  useQuery({
    queryKey: ['arsip-kardus', brcd],
    queryFn: async (): Promise<KardusArsip[]> => {
      const { data, error } = await (supabase as any)
        .from('arsip_kardus').select('*').eq('brcd', brcd).order('nomor');
      if (error) throw error;
      return (data || []) as KardusArsip[];
    },
    staleTime: 30 * 1000,
  });

export const useBuatKardus = () => {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async ({ nomor, lokasi }: { nomor: number; lokasi?: string | null }) => {
      const { data, error } = await (supabase as any)
        .from('arsip_kardus')
        .insert({ brcd: BRCD_TELIHAN, kode: kodeKardus(nomor), nomor, lokasi: lokasi || null, dibuat_oleh: user?.id ?? null })
        .select().single();
      if (error) throw error;
      return data as KardusArsip;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['arsip-kardus'] }),
  });
};

export const useUbahKardus = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...ubah }: { id: string; lokasi?: string | null; catatan?: string | null; ditutup_at?: string | null }) => {
      const { error } = await (supabase as any).from('arsip_kardus').update(ubah).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['arsip-kardus'] }),
  });
};

/** Pindahkan map yang sudah tercatat (mis. di laci) ke tempat lain dengan nomor urut baru. */
export const usePindahMap = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, kode_laci, nomor_urut, status_kredit }: { id: string; kode_laci: string; nomor_urut: number; status_kredit?: BerkasArsip['status_kredit'] }) => {
      const ubah: Record<string, unknown> = { kode_laci, nomor_urut };
      if (status_kredit) ubah.status_kredit = status_kredit;
      const { error } = await (supabase as any).from('arsip_berkas').update(ubah).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['arsip-berkas'] }),
  });
};

/* ================================================================== polis */

export interface PolisArsip {
  id: string;
  brcd: string;
  berkas_id: string;
  urutan: number;
  nama_tertanggung: string;
  nomor_polis: string | null;
  no_rekening: string | null;
  nomor_pk: string | null;
  cif: string | null;
  jenis: string | null;
  asuransi: string | null;
  masa_awal: string | null;
  masa_akhir: string | null;
  catatan: string | null;
  /** nomor offering letter (SQL 2026-12-21) */
  nomor_ol?: string | null;
  uang_pertanggungan?: number | null;
  /** map berkas kredit yang dijamin polis ini, kalau kreditnya tidak ada di MLF */
  berkas_kredit_id?: string | null;
  created_at: string;
}

/** Kolom yang baru ada setelah SQL 2026-12-21 dijalankan. */
const KOLOM_V2 = ['nomor_ol', 'uang_pertanggungan', 'berkas_kredit_id'] as const;
const kolomBelumAda = (e: unknown) => {
  const x = e as { code?: string; message?: string } | null;
  return x?.code === 'PGRST204' || /column .* (does not exist|not find)|schema cache/i.test(x?.message || '');
};
const tanpaV2 = <T extends Record<string, unknown>>(o: T) => {
  const c: Record<string, unknown> = { ...o };
  KOLOM_V2.forEach((k) => delete c[k]);
  return c;
};

/** Insert polis; kalau SQL 2026-12-21 belum dijalankan, simpan tanpa kolom baru. */
const sisipPolis = async (baris: Record<string, unknown>[]) => {
  const { error } = await (supabase as any).from('arsip_polis').insert(baris);
  if (!error) return;
  if (!kolomBelumAda(error)) throw error;
  const { error: e2 } = await (supabase as any).from('arsip_polis').insert(baris.map(tanpaV2));
  if (e2) throw e2;
};

export const usePolis = (brcd: string = BRCD_TELIHAN) =>
  useQuery({
    queryKey: ['arsip-polis', brcd],
    queryFn: async (): Promise<PolisArsip[]> => {
      const semua: PolisArsip[] = [];
      // ambil bertahap supaya tidak terpotong batas 1.000 baris
      for (let dari = 0; ; dari += 1000) {
        const { data, error } = await (supabase as any)
          .from('arsip_polis').select('*').eq('brcd', brcd)
          .order('berkas_id').order('urutan').range(dari, dari + 999);
        if (error) throw error;
        semua.push(...((data || []) as PolisArsip[]));
        if (!data || data.length < 1000) break;
      }
      return semua;
    },
    staleTime: 30 * 1000,
  });

export type PolisBaru = Omit<PolisArsip, 'id' | 'brcd' | 'berkas_id' | 'created_at'>;

/** Simpan satu map polis (baris arsip_berkas jenis 'polis') beserta isinya. */
export const useSimpanMapPolis = () => {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async ({ map, polis }: {
      map: { kode_laci: string; nomor_urut: number; unit: 'telihan' | 'meranti'; judul: string; catatan: string | null };
      polis: PolisBaru[];
    }) => {
      const { data: b, error: e1 } = await (supabase as any)
        .from('arsip_berkas')
        .insert({
          brcd: BRCD_TELIHAN,
          kode_laci: map.kode_laci,
          nomor_urut: map.nomor_urut,
          jenis_laci: 'polis',
          unit: map.unit,
          nama_debitur: map.judul,
          nomor_pk: null,
          no_rekening: null,
          tanggal_akad: null,
          jatuh_tempo: null,
          plafon: null,
          jenis_kredit: null,
          status_kredit: 'aktif',
          sumber: 'manual',
          catatan: map.catatan,
          dicatat_oleh: user?.id ?? null,
        })
        .select().single();
      if (e1) throw e1;
      const berkas = b as BerkasArsip;
      if (polis.length) {
        const baris = polis.map((p) => ({ ...p, brcd: BRCD_TELIHAN, berkas_id: berkas.id, dicatat_oleh: user?.id ?? null }));
        try {
          await sisipPolis(baris);
        } catch (e2) {
          // jangan tinggalkan map kosong kalau isinya gagal tersimpan
          await (supabase as any).from('arsip_berkas').delete().eq('id', berkas.id);
          throw e2;
        }
      }
      return berkas;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['arsip-berkas'] });
      qc.invalidateQueries({ queryKey: ['arsip-polis'] });
    },
  });
};

export const useTambahPolis = () => {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async ({ berkas_id, polis }: { berkas_id: string; polis: PolisBaru[] }) => {
      const baris = polis.map((p) => ({ ...p, brcd: BRCD_TELIHAN, berkas_id, dicatat_oleh: user?.id ?? null }));
      await sisipPolis(baris);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['arsip-polis'] }),
  });
};

/** Ubah satu polis (nama, nomor, sambungan kredit). */
export const useUbahPolis = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ubah }: { id: string; ubah: Partial<PolisBaru> }) => {
      const { error } = await (supabase as any).from('arsip_polis').update(ubah).eq('id', id);
      if (!error) return;
      if (!kolomBelumAda(error)) throw error;
      const { error: e2 } = await (supabase as any).from('arsip_polis').update(tanpaV2(ubah)).eq('id', id);
      if (e2) throw e2;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['arsip-polis'] }),
  });
};

export const useHapusPolis = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from('arsip_polis').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['arsip-polis'] }),
  });
};

/* ------------------------------------------------------------- baca foto daftar */

export interface BarisBacaan {
  nama: string;
  nomor_polis: string | null;
  no_rekening: string | null;
  nomor_pk: string | null;
  nomor_ol?: string | null;
  masa_awal?: string | null;
  masa_akhir?: string | null;
  uang_pertanggungan?: number | null;
}

/** Keterangan umum yang terbaca dari kop dokumen. */
export interface KepalaBacaan {
  asuransi?: string | null;
  jenis?: string | null;
  tanggal?: string | null;
}

/** Kirim foto daftar kiriman ke /api/polis-baca (Workers AI) dan ambil barisnya. */
export const bacaFotoDaftar = async (gambar: string): Promise<{ baris: BarisBacaan[]; kepala?: KepalaBacaan; model?: string }> => {
  const { data: sesi } = await supabase.auth.getSession();
  const token = sesi.session?.access_token;
  const r = await fetch('/api/polis-baca', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ gambar }),
  });
  const teks = await r.text();
  let json: any = null;
  try { json = JSON.parse(teks); } catch { /* bukan JSON */ }
  if (!r.ok) throw new Error(json?.error || `Gagal membaca foto (${r.status})`);
  return { baris: (json?.baris || []) as BarisBacaan[], kepala: json?.kepala || undefined, model: json?.model };
};
