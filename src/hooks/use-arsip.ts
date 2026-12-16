import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { getUnit, type UnitKredit } from '@/lib/produktif-utils';
import type { MLFRow } from '@/hooks/use-mlf-data';

export const BRCD_TELIHAN = '143';

/** Satu rekening kredit yang pernah terlihat di MLF cabang ini. */
export interface RekeningMaster {
  no_rekening: string;
  nama_debitur: string;
  nomor_pk: string | null;
  tanggal_akad: string | null;
  jatuh_tempo: string | null;
  plafon: number | null;
  baki: number | null;
  kol: number | null;
  jenis_kredit: string | null;
  produk: string | null;
  status: 'aktif' | 'lunas';
  terakhir_lihat: string | null;
  /** Nomor CIF (L0FISN). Kosong kalau MLF-nya diunggah sebelum CIF ikut tersimpan. */
  cif?: string | null;
}

export type UnitLaci = 'telihan' | 'meranti';

/** Satu map fisik di dalam laci. */
export interface BerkasArsip {
  id: string;
  brcd: string;
  /** kode permanen BB-M-xxxxxx, isi QR di sampul map (diisi database) */
  kode_map: string;
  kode_laci: string;
  /** 1 = map paling belakang laci, naik ke arah depan */
  nomor_urut: number;
  unit: UnitLaci;
  debitur_id: string | null;
  jenis_laci: 'produktif' | 'konsumtif' | 'jaminan' | 'polis';
  nama_debitur: string;
  nomor_pk: string | null;
  no_rekening: string | null;
  tanggal_akad: string | null;
  jatuh_tempo: string | null;
  plafon: number | null;
  jenis_kredit: string | null;
  status_kredit: 'aktif' | 'lunas' | 'tidak_dikenali';
  sumber: 'mlf' | 'manual';
  catatan: string | null;
  created_at: string;
  /** centang isi map, mis. { "KTP & KK debitur": true } */
  kelengkapan?: Record<string, boolean> | null;
  /** tidak ditemukan saat opname terakhir */
  perlu_telusur?: boolean;
  diserahkan_at?: string | null;
  diserahkan_kepada?: string | null;
  catatan_serah?: string | null;
}

/** Satu kali map dipinjam. */
export interface PinjamArsip {
  id: string;
  brcd: string;
  berkas_id: string;
  peminjam: string;
  keperluan: string | null;
  dipinjam_at: string;
  tenggat: string;
  diperpanjang: boolean;
  kembali_at: string | null;
  kondisi: 'lengkap' | 'kurang' | null;
  catatan_kembali: string | null;
  created_at: string;
}

/**
 * Daftar induk seluruh rekening yang pernah ada di MLF, beserta statusnya.
 * Diunduh sekali lalu dicari di sisi HP — mengetik nama tidak menunggu jaringan.
 */
export const useArsipMaster = (brcd: string = BRCD_TELIHAN) =>
  useQuery({
    queryKey: ['arsip-master', brcd],
    queryFn: async (): Promise<RekeningMaster[]> => {
      const { data, error } = await (supabase as any).rpc('arsip_master', { p_brcd: brcd });
      if (error) throw error;
      return (data || []) as RekeningMaster[];
    },
    staleTime: 60 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
    retry: 1,
  });

/** Semua map yang sudah tercatat — dipakai untuk menandai yang sudah masuk laci. */
export const useBerkasArsip = (brcd: string = BRCD_TELIHAN) =>
  useQuery({
    queryKey: ['arsip-berkas', brcd],
    queryFn: async (): Promise<BerkasArsip[]> => {
      const { data, error } = await (supabase as any)
        .from('arsip_berkas')
        .select('*')
        .eq('brcd', brcd)
        .order('kode_laci')
        .order('nomor_urut');
      if (error) throw error;
      return (data || []) as BerkasArsip[];
    },
    staleTime: 30 * 1000,
  });

/** Satu orang pemilik satu atau lebih map — pengikat riwayat kreditnya. */
export interface DebiturArsip {
  id: string;
  brcd: string;
  kode: string;
  nama: string;
  nama_kunci: string;
  nik: string | null;
  /** Nomor CIF — pengikat utama satu orang. */
  cif?: string | null;
  /** ditandai "bukan orang yang sama" di layar tinjau nama kembar */
  tinjau_beda_at?: string | null;
  catatan: string | null;
  created_at: string;
}

export const useDebiturArsip = (brcd: string = BRCD_TELIHAN) =>
  useQuery({
    queryKey: ['arsip-debitur', brcd],
    queryFn: async (): Promise<DebiturArsip[]> => {
      const { data, error } = await (supabase as any)
        .from('arsip_debitur')
        .select('*')
        .eq('brcd', brcd)
        .order('nama');
      if (error) throw error;
      return (data || []) as DebiturArsip[];
    },
    staleTime: 30 * 1000,
  });

export type BerkasBaru = Omit<BerkasArsip, 'id' | 'created_at' | 'kode_map' | 'debitur_id' | 'kelengkapan' | 'perlu_telusur' | 'diserahkan_at' | 'diserahkan_kepada' | 'catatan_serah'> & {
  dicatat_oleh?: string | null;
};

/**
 * Ke debitur mana map baru disambungkan:
 * - { id } untuk debitur yang sudah ada,
 * - { baru: nama } untuk membuat debitur baru dengan nama itu.
 */
export type PilihanDebitur = { id: string; cif?: string | null } | { baru: string; cif?: string | null };

/** CIF dirapikan: spasi/titik dibuang. Kosong → null. */
export const rapikanCif = (s: string | null | undefined): string | null => {
  const t = (s ?? '').replace(/[\s.\-]/g, '').trim();
  return t ? t : null;
};

/** Tulis CIF ke debitur yang belum punya. Diam saja kalau kolomnya belum ada (SQL belum dijalankan). */
const isiCifDebitur = async (id: string, cif: string | null | undefined) => {
  const c = rapikanCif(cif);
  if (!c) return;
  await (supabase as any).from('arsip_debitur').update({ cif: c }).eq('id', id).is('cif', null);
};

const buatDebitur = async (brcd: string, nama: string, cif: string | null | undefined, userId: string | null) => {
  const c = rapikanCif(cif);
  const dasar = { brcd, nama, nama_kunci: samakanNama(nama), dibuat_oleh: userId };
  let res = await (supabase as any).from('arsip_debitur').insert(c ? { ...dasar, cif: c } : dasar).select().single();
  // kolom cif belum ada → simpan tanpa CIF dulu
  if (res.error && c && /cif/i.test(res.error.message || '')) {
    res = await (supabase as any).from('arsip_debitur').insert(dasar).select().single();
  }
  if (res.error) throw res.error;
  return (res.data as DebiturArsip).id;
};

export const useSimpanBerkas = () => {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async ({ baris, debitur }: { baris: BerkasBaru; debitur: PilihanDebitur }) => {
      let debiturId: string;
      if ('id' in debitur) {
        debiturId = debitur.id;
        await isiCifDebitur(debiturId, debitur.cif);
      } else {
        debiturId = await buatDebitur(baris.brcd, debitur.baru, debitur.cif, user?.id ?? null);
      }
      const { data, error } = await (supabase as any)
        .from('arsip_berkas')
        .insert({ ...baris, debitur_id: debiturId, dicatat_oleh: user?.id ?? null })
        .select()
        .single();
      if (error) throw error;
      return data as BerkasArsip;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['arsip-berkas'] });
      qc.invalidateQueries({ queryKey: ['arsip-debitur'] });
    },
  });
};

/** Pindahkan satu map ke debitur lain, atau ke debitur baru (memisahkan riwayat). */
export const useTautkanDebitur = () => {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async ({ berkas, debitur }: { berkas: BerkasArsip; debitur: PilihanDebitur }) => {
      let debiturId: string;
      if ('id' in debitur) {
        debiturId = debitur.id;
        await isiCifDebitur(debiturId, debitur.cif);
      } else {
        debiturId = await buatDebitur(berkas.brcd, debitur.baru, debitur.cif, user?.id ?? null);
      }
      const { error } = await (supabase as any)
        .from('arsip_berkas')
        .update({ debitur_id: debiturId })
        .eq('id', berkas.id);
      if (error) throw error;
      return debiturId;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['arsip-berkas'] });
      qc.invalidateQueries({ queryKey: ['arsip-debitur'] });
    },
  });
};

/** Ganti unit semua map di satu laci (Telihan ⇄ Meranti). */
export const useUnitLaci = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ brcd, kode_laci, unit }: { brcd: string; kode_laci: string; unit: UnitLaci }) => {
      const { error } = await (supabase as any)
        .from('arsip_berkas')
        .update({ unit })
        .eq('brcd', brcd)
        .eq('kode_laci', kode_laci);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['arsip-berkas'] }),
  });
};

/** Ganti jenis isi satu laci (produktif/konsumtif) untuk semua map di dalamnya. */
export const useJenisLaci = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ brcd, kode_laci, jenis }: { brcd: string; kode_laci: string; jenis: BerkasArsip['jenis_laci'] }) => {
      const { error } = await (supabase as any)
        .from('arsip_berkas')
        .update({ jenis_laci: jenis })
        .eq('brcd', brcd)
        .eq('kode_laci', kode_laci);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['arsip-berkas'] }),
  });
};

/** Isi CIF debitur arsip dari MLF dan gabungkan debitur yang CIF-nya sama. */
export const sinkronCif = async (brcd: string = BRCD_TELIHAN): Promise<{ diisi: number; digabung: number } | null> => {
  const { data, error } = await (supabase as any).rpc('arsip_sinkron_cif', { p_brcd: brcd });
  if (error) return null;
  const baris = Array.isArray(data) ? data[0] : data;
  return baris ? { diisi: Number(baris.diisi) || 0, digabung: Number(baris.digabung) || 0 } : null;
};

/** Balik nomor urut satu laci — untuk laci yang terlanjur dinomori dari depan. */
export const useBalikUrutan = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ brcd, kode_laci }: { brcd: string; kode_laci: string }) => {
      const { data, error } = await (supabase as any).rpc('arsip_balik_urutan', { p_brcd: brcd, p_kode_laci: kode_laci });
      if (error) throw error;
      return data as number;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['arsip-berkas'] }),
  });
};

export const useHapusBerkas = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).from('arsip_berkas').delete().eq('id', id);
      if (error) throw error;
      return id;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['arsip-berkas'] });
    },
  });
};

/* -------------------------------------------------------------- pencocokan */

/** Nama dibanding tanpa gelar, tanda baca, dan spasi ganda. */
export const samakanNama = (s: string | null | undefined): string =>
  (s || '')
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ')
    .replace(/\b(H|HJ|HAJI|IR|DRS|DRA|S\s?E|S\s?T|S\s?H|M\s?M|S\s?PD|A\s?MD)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

/**
 * Kredit yang lebih baru atas nama yang sama — tanda berkas ini sudah di-top up.
 * Dipakai supaya map lama otomatis tertaut ke akad penggantinya.
 */
export const cariTopUp = (
  rek: RekeningMaster,
  semua: RekeningMaster[],
): RekeningMaster | null => {
  const nama = samakanNama(rek.nama_debitur);
  const cif = rapikanCif(rek.cif);
  if (!nama && !cif) return null;
  const orangSama = (r: RekeningMaster) => {
    const c = rapikanCif(r.cif);
    // kalau dua-duanya punya CIF, CIF yang menentukan; kalau tidak, nama
    if (cif && c) return c === cif;
    return !!nama && samakanNama(r.nama_debitur) === nama;
  };
  const kandidat = semua.filter(
    (r) =>
      r.no_rekening !== rek.no_rekening &&
      r.status === 'aktif' &&
      orangSama(r) &&
      (r.tanggal_akad || '') > (rek.tanggal_akad || ''),
  );
  if (kandidat.length === 0) return null;
  return kandidat.sort((a, b) => (b.tanggal_akad || '').localeCompare(a.tanggal_akad || ''))[0];
};

/** Cari di daftar induk: cocok pada nama, nomor PK, atau nomor rekening. */
export const cariRekening = (
  semua: RekeningMaster[],
  kata: string,
  batas = 30,
): RekeningMaster[] => {
  const q = kata.trim().toUpperCase();
  if (q.length < 2) return [];
  const qNama = samakanNama(q);
  const nilai = (r: RekeningMaster): number => {
    const nama = samakanNama(r.nama_debitur);
    const pk = (r.nomor_pk || '').toUpperCase();
    const rek = (r.no_rekening || '').toUpperCase();
    const cif = rapikanCif(r.cif) || '';
    if (nama === qNama) return 0;
    if (cif && cif === rapikanCif(q)) return 0;
    if (pk.startsWith(q) || rek.startsWith(q)) return 1;
    if (nama.startsWith(qNama)) return 2;
    if (nama.includes(qNama)) return 3;
    if (pk.includes(q) || rek.includes(q)) return 4;
    return 99;
  };
  return semua
    .map((r) => ({ r, n: nilai(r) }))
    .filter((x) => x.n < 99)
    .sort((a, b) => a.n - b.n || (b.r.tanggal_akad || '').localeCompare(a.r.tanggal_akad || ''))
    .slice(0, batas)
    .map((x) => x.r);
};

/* ---------------------------------------------------------------- unit & riwayat */

/** Unit kredit sebuah rekening, memakai aturan yang sama dengan menu Produktif. */
export const unitRekening = (r: RekeningMaster): UnitKredit =>
  getUnit({ l0lnno: r.no_rekening, l0narr: r.nomor_pk } as unknown as MLFRow);

/** Satu baris di riwayat debitur: map fisik, rekening MLF, atau keduanya. */
export interface BarisRiwayat {
  kunci: string;
  nama: string;
  nomor_pk: string | null;
  no_rekening: string | null;
  tanggal_akad: string | null;
  plafon: number | null;
  status: 'aktif' | 'lunas' | 'tidak_dikenali';
  map: BerkasArsip | null;
  rekening: RekeningMaster | null;
}

/**
 * Riwayat lengkap satu debitur, diurutkan dari akad paling lama:
 * semua map yang tersambung ke debitur itu, ditambah rekening MLF atas nama
 * yang sama (atau atas nama di map-mapnya) yang belum punya map.
 */
export const riwayatDebitur = (
  debitur: DebiturArsip,
  berkas: BerkasArsip[],
  master: RekeningMaster[],
): BarisRiwayat[] => {
  const maps = berkas.filter((b) => b.debitur_id === debitur.id);
  const kunciNama = new Set([debitur.nama_kunci, ...maps.map((m) => samakanNama(m.nama_debitur))].filter(Boolean));
  const cifDeb = rapikanCif(debitur.cif);
  const rekDiMap = new Set(maps.map((m) => m.no_rekening).filter(Boolean) as string[]);
  const masterPerRek = new Map(master.map((r) => [r.no_rekening, r]));
  // rekening yang sudah punya map di laci lain milik debitur lain tidak ikut
  const rekDiMapLain = new Set(
    berkas.filter((b) => b.debitur_id !== debitur.id && b.no_rekening).map((b) => b.no_rekening as string),
  );

  const baris: BarisRiwayat[] = maps.map((m) => {
    const r = m.no_rekening ? masterPerRek.get(m.no_rekening) ?? null : null;
    return {
      kunci: m.id,
      nama: m.nama_debitur,
      nomor_pk: m.nomor_pk,
      no_rekening: m.no_rekening,
      tanggal_akad: m.tanggal_akad,
      plafon: m.plafon,
      status: r ? r.status : m.status_kredit,
      map: m,
      rekening: r,
    };
  });
  master.forEach((r) => {
    if (rekDiMap.has(r.no_rekening) || rekDiMapLain.has(r.no_rekening)) return;
    const c = rapikanCif(r.cif);
    if (cifDeb && c) {
      if (c !== cifDeb) return; // nama sama tapi orangnya lain
    } else if (!kunciNama.has(samakanNama(r.nama_debitur))) return;
    baris.push({
      kunci: r.no_rekening,
      nama: r.nama_debitur,
      nomor_pk: r.nomor_pk,
      no_rekening: r.no_rekening,
      tanggal_akad: r.tanggal_akad,
      plafon: r.plafon,
      status: r.status,
      map: null,
      rekening: r,
    });
  });
  return baris.sort((a, b) => (a.tanggal_akad || '0000').localeCompare(b.tanggal_akad || '0000'));
};

/**
 * Debitur untuk satu rekening MLF: CIF sama lebih dulu; kalau tidak ada, nama
 * persis sama — asal debitur itu belum punya CIF lain (nama kembar).
 */
export const debiturUntuk = (
  nama: string,
  cif: string | null | undefined,
  daftar: DebiturArsip[],
): DebiturArsip | null => {
  const c = rapikanCif(cif);
  if (c) {
    const persis = daftar.find((d) => rapikanCif(d.cif) === c);
    if (persis) return persis;
  }
  const k = samakanNama(nama);
  if (!k) return null;
  return daftar.find((d) => d.nama_kunci === k && (!c || !rapikanCif(d.cif))) ?? null;
};

/** Debitur yang paling mungkin sama orangnya dengan nama ini (nama kunci persis sama). */
export const debiturSeNama = (nama: string, daftar: DebiturArsip[]): DebiturArsip | null => {
  const k = samakanNama(nama);
  if (!k) return null;
  return daftar.find((d) => d.nama_kunci === k) ?? null;
};

/**
 * Saran sambungan untuk map lama yang diketik manual: debitur yang sudah ada
 * dan nama-nama di MLF yang mirip. Nama yang persis sama diletakkan paling atas.
 */
export interface SaranDebitur {
  kunci: string;
  nama: string;
  debitur: DebiturArsip | null;
  rekening: RekeningMaster[];
  persis: boolean;
  /** CIF orang ini, kalau diketahui */
  cif: string | null;
  /** cocok karena CIF yang diketik sama */
  cifCocok: boolean;
}

export const saranDebitur = (
  nama: string,
  daftar: DebiturArsip[],
  master: RekeningMaster[],
  batas = 6,
  cifKetik?: string | null,
): SaranDebitur[] => {
  const q = samakanNama(nama);
  const cq = rapikanCif(cifKetik);
  if (q.length < 3 && !cq) return [];
  const kata = q.split(' ').filter(Boolean);
  const mirip = (k: string) => q.length >= 3 && (k === q || k.includes(q) || q.includes(k) || kata.every((w) => k.includes(w)));
  // satu orang = satu CIF; tanpa CIF, satu nama kunci
  const kunciDari = (cif: string | null, k: string) => (cif ? `cif:${cif}` : `nama:${k}`);
  const peta = new Map<string, SaranDebitur>();
  daftar.forEach((d) => {
    const c = rapikanCif(d.cif);
    const cocok = !!cq && c === cq;
    if (!cocok && !mirip(d.nama_kunci)) return;
    const kunci = kunciDari(c, d.nama_kunci);
    peta.set(kunci, { kunci, nama: d.nama, debitur: d, rekening: [], persis: d.nama_kunci === q || cocok, cif: c, cifCocok: cocok });
  });
  master.forEach((r) => {
    const k = samakanNama(r.nama_debitur);
    const c = rapikanCif(r.cif);
    const cocok = !!cq && c === cq;
    if (!k || (!cocok && !mirip(k))) return;
    let kunci = kunciDari(c, k);
    // rekening ber-CIF yang debiturnya masih tanpa CIF tapi namanya sama → gabung ke situ
    if (c && !peta.has(kunci) && peta.has(`nama:${k}`)) kunci = `nama:${k}`;
    const ada = peta.get(kunci) ?? { kunci, nama: r.nama_debitur, debitur: null, rekening: [], persis: k === q || cocok, cif: c, cifCocok: cocok };
    if (cocok) { ada.cifCocok = true; ada.persis = true; }
    if (!ada.cif && c) ada.cif = c;
    ada.rekening.push(r);
    peta.set(kunci, ada);
  });
  return [...peta.values()]
    .sort((a, b) =>
      Number(b.cifCocok) - Number(a.cifCocok)
      || Number(b.persis) - Number(a.persis)
      || b.rekening.filter((r) => r.status === 'aktif').length - a.rekening.filter((r) => r.status === 'aktif').length
      || a.nama.localeCompare(b.nama))
    .slice(0, batas);
};

/* ================================================================ peminjaman */

export const usePinjamArsip = (brcd: string = BRCD_TELIHAN) =>
  useQuery({
    queryKey: ['arsip-pinjam', brcd],
    queryFn: async (): Promise<PinjamArsip[]> => {
      const { data, error } = await (supabase as any)
        .from('arsip_pinjam')
        .select('*')
        .eq('brcd', brcd)
        .order('dipinjam_at', { ascending: false })
        .limit(1000);
      if (error) throw error;
      return (data || []) as PinjamArsip[];
    },
    staleTime: 20 * 1000,
  });

const segarkanArsip = (qc: ReturnType<typeof useQueryClient>) => {
  qc.invalidateQueries({ queryKey: ['arsip-pinjam'] });
  qc.invalidateQueries({ queryKey: ['arsip-berkas'] });
};

export const usePinjamkan = () => {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (p: { berkas: BerkasArsip; peminjam: string; keperluan: string; tenggat: string }) => {
      const { data, error } = await (supabase as any)
        .from('arsip_pinjam')
        .insert({
          brcd: p.berkas.brcd,
          berkas_id: p.berkas.id,
          peminjam: p.peminjam,
          keperluan: p.keperluan,
          tenggat: p.tenggat,
          dicatat_oleh: user?.id ?? null,
        })
        .select()
        .single();
      if (error) {
        if (String(error.message || '').includes('uniq_arsip_pinjam_terbuka')) {
          throw new Error('Map ini sedang dipinjam orang lain.');
        }
        throw error;
      }
      return data as PinjamArsip;
    },
    onSuccess: () => segarkanArsip(qc),
  });
};

export const useKembalikan = () => {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (p: { pinjam: PinjamArsip; kondisi: 'lengkap' | 'kurang'; catatan: string }) => {
      const { error } = await (supabase as any)
        .from('arsip_pinjam')
        .update({
          kembali_at: new Date().toISOString(),
          kondisi: p.kondisi,
          catatan_kembali: p.catatan || null,
          dikembalikan_oleh: user?.id ?? null,
        })
        .eq('id', p.pinjam.id)
        .is('kembali_at', null);
      if (error) throw error;
      // map yang dikembalikan jelas ada wujudnya — hapus tanda telusur
      await (supabase as any).from('arsip_berkas').update({ perlu_telusur: false }).eq('id', p.pinjam.berkas_id);
    },
    onSuccess: () => segarkanArsip(qc),
  });
};

/** Perpanjang tenggat — hanya sekali per peminjaman. */
export const usePerpanjang = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { pinjam: PinjamArsip; tenggat: string }) => {
      const { error } = await (supabase as any)
        .from('arsip_pinjam')
        .update({ tenggat: p.tenggat, diperpanjang: true })
        .eq('id', p.pinjam.id)
        .eq('diperpanjang', false);
      if (error) throw error;
    },
    onSuccess: () => segarkanArsip(qc),
  });
};

/* ================================================================ isi & serah-terima */

export const useUbahBerkas = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { id: string; ubah: Partial<BerkasArsip> & Record<string, unknown> }) => {
      const { error } = await (supabase as any).from('arsip_berkas').update(p.ubah).eq('id', p.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['arsip-berkas'] }),
  });
};

export const useSerahkanJaminan = () => {
  const qc = useQueryClient();
  const { user } = useAuth();
  return useMutation({
    mutationFn: async (p: { berkas: BerkasArsip; kepada: string; catatan: string }) => {
      const { error } = await (supabase as any)
        .from('arsip_berkas')
        .update({
          diserahkan_at: new Date().toISOString(),
          diserahkan_kepada: p.kepada,
          diserahkan_oleh: user?.id ?? null,
          catatan_serah: p.catatan || null,
        })
        .eq('id', p.berkas.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['arsip-berkas'] }),
  });
};

/* ================================================================ opname */

export interface HasilRapikan {
  jumlah_scan: number;
  cocok: number;
  pindah: number;
  telusur: number;
  pindahan: { id: string; nama: string; dari: string }[];
  hilang: { id: string; nama: string; nomor: number }[];
}

export const useRapikanLaci = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { brcd: string; kode_laci: string; urutan: string[] }) => {
      const { data, error } = await (supabase as any).rpc('arsip_rapikan_laci', {
        p_brcd: p.brcd, p_kode_laci: p.kode_laci, p_urutan: p.urutan,
      });
      if (error) throw error;
      return data as HasilRapikan;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['arsip-berkas'] });
      qc.invalidateQueries({ queryKey: ['arsip-opname'] });
    },
  });
};

export interface OpnameArsip {
  id: string;
  kode_laci: string;
  jumlah_scan: number;
  cocok: number;
  pindah: number;
  telusur: number;
  created_at: string;
}

export const useOpnameArsip = (brcd: string = BRCD_TELIHAN) =>
  useQuery({
    queryKey: ['arsip-opname', brcd],
    queryFn: async (): Promise<OpnameArsip[]> => {
      const { data, error } = await (supabase as any)
        .from('arsip_opname')
        .select('id,kode_laci,jumlah_scan,cocok,pindah,telusur,created_at')
        .eq('brcd', brcd)
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data || []) as OpnameArsip[];
    },
    staleTime: 60 * 1000,
  });
