import { useMemo } from 'react';
import { useQueries, useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useMLFUploads, type MLFRow, type MLFUpload } from '@/hooks/use-mlf-data';
import { getAngsuranPokok, getUnit } from '@/lib/produktif-utils';
import { tanggalAngsuran } from '@/lib/pipeline-segmen';

// Data untuk dashboard Bento: dihitung dari MLF cabang 143 (unggahan terakhir
// tiap bulan, 6 bulan ke belakang), tabel arsip, dan pengisian ATM. Kunci
// cache sama dengan Loan Monitoring, jadi tidak diunduh dua kali.

const BRCD = '143';
const sb = supabase as any;

async function barisMLF(uploadId: string): Promise<MLFRow[]> {
  const semua: MLFRow[] = [];
  const PAGE = 1000;
  for (let dari = 0; ; dari += PAGE) {
    const { data, error } = await sb.from('mlf_data').select('*').eq('upload_id', uploadId).eq('brcd', BRCD).range(dari, dari + PAGE - 1);
    if (error) throw error;
    const potong = (data || []) as MLFRow[];
    semua.push(...potong);
    if (potong.length < PAGE) break;
  }
  return semua;
}

export type UnitDash = 'telihan' | 'kcp';
const n = (x: unknown) => Number(x) || 0;
const kol = (r: MLFRow) => n(r.kol);
const tunggak = (r: MLFRow) => n(r.tungpk) + n(r.tungbg);
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Telihan = seluruh cabang tanpa Meranti (aturan yang sama dengan Laporan Pipeline). */
export const saringUnitDash = (rows: MLFRow[], unit: UnitDash) => (unit === 'kcp' ? rows : rows.filter((r) => getUnit(r) !== 'meranti'));

export function ringkasMLF(rows: MLFRow[], jobdate?: string) {
  let dasar = 0;
  let bermasalah = 0;
  let kol2 = 0;
  let bakiKol2 = 0;
  let cair = 0;
  let cairN = 0;
  const bulan = jobdate?.slice(0, 7);
  for (const r of rows) {
    const k = kol(r);
    if (k === 0) continue;
    const b = n(r.baki);
    dasar += b;
    if (k >= 3) bermasalah += b;
    if (k === 2) {
      kol2 += 1;
      bakiKol2 += b;
    }
    if (bulan && (r.date || '').slice(0, 7) === bulan) {
      cair += n(r.pla);
      cairN += 1;
    }
  }
  return { npl: dasar ? (bermasalah / dasar) * 100 : 0, bermasalah, baki: dasar, kol2, bakiKol2, cair, cairN };
}

/** Unggahan terakhir tiap bulan, paling lama → terbaru, maksimal `jumlah` bulan. */
function perBulan(uploads: MLFUpload[], jumlah = 6): MLFUpload[] {
  const peta = new Map<string, MLFUpload>();
  for (const u of uploads) {
    const k = u.jobdate.slice(0, 7);
    if (!peta.has(k)) peta.set(k, u); // uploads urut terbaru dulu
  }
  return [...peta.values()].slice(0, jumlah).reverse();
}

export function useDashboardBento(unit: UnitDash = 'telihan') {
  const { data: uploads = [] } = useMLFUploads();
  const terbaru = uploads[0];
  const sebelum = uploads[1];
  const bulanan = useMemo(() => perBulan(uploads), [uploads]);

  const ids = useMemo(() => {
    const s = new Set<string>(bulanan.map((u) => u.id));
    if (terbaru) s.add(terbaru.id);
    if (sebelum) s.add(sebelum.id);
    return [...s];
  }, [bulanan, terbaru, sebelum]);

  const hasil = useQueries({
    queries: ids.map((id) => ({
      queryKey: ['mlf-data-by-branch', id, BRCD],
      queryFn: () => barisMLF(id),
      staleTime: 5 * 60_000,
    })),
  });
  const peta = new Map<string, MLFRow[]>();
  ids.forEach((id, i) => {
    const d = hasil[i]?.data;
    if (d) peta.set(id, d);
  });
  const memuat = !terbaru || hasil.some((h) => h.isLoading);
  const kunciData = hasil.map((h) => h.dataUpdatedAt).join('|');

  const data = useMemo(() => {
    if (!terbaru || !peta.get(terbaru.id)) return null;
    const semua = peta.get(terbaru.id)!;
    const rows = saringUnitDash(semua, unit);
    const kini = ringkasMLF(rows, terbaru.jobdate);
    const tren = bulanan.map((u) => {
      const r = peta.get(u.id);
      return { bulan: u.jobdate, ...(r ? ringkasMLF(saringUnitDash(r, unit), u.jobdate) : ringkasMLF([], u.jobdate)) };
    });
    const lalu = tren.length > 1 ? tren[tren.length - 2] : null;
    const kcp = unit === 'kcp' ? kini : ringkasMLF(semua, terbaru.jobdate);

    // ---------------------------------------------------------- tugas hari ini
    const hariIni = new Date();
    const tglHari = hariIni.getDate();
    const aktif = semua.filter((r) => kol(r) !== 0 && n(r.baki) > 0);
    const jatuhHariIni = aktif.filter((r) => tanggalAngsuran(r).hari === tglHari);
    const angsuranHariIni = jatuhHariIni.reduce((s, r) => s + getAngsuranPokok(r), 0);
    const akhirMinggu = iso(new Date(hariIni.getFullYear(), hariIni.getMonth(), tglHari + 6));
    const jtMinggu = aktif.filter((r) => {
      const t = (r.date1 || '').slice(0, 10);
      return t >= iso(hariIni) && t <= akhirMinggu;
    });

    // ---------------------------------------------------------- dibanding MLF sebelumnya
    const prev = sebelum ? peta.get(sebelum.id) ?? [] : [];
    const prevPer = new Map(prev.map((r) => [r.l0lnno, r]));
    const kiniPer = new Set(semua.map((r) => r.l0lnno));
    const baruNunggak = aktif.filter((r) => tunggak(r) > 0 && (!prevPer.get(r.l0lnno) || tunggak(prevPer.get(r.l0lnno)!) === 0));
    const turunKol = aktif
      .filter((r) => {
        const p = prevPer.get(r.l0lnno);
        return p && kol(r) > kol(p) && kol(p) !== 0;
      })
      .map((r) => ({ nama: (r.l0name || '').trim(), dari: kol(prevPer.get(r.l0lnno)!), ke: kol(r) }));
    const baru = sebelum ? semua.filter((r) => r.l0lnno && !prevPer.has(r.l0lnno)) : [];
    const hilang = sebelum ? prev.filter((r) => r.l0lnno && !kiniPer.has(r.l0lnno) && kol(r) !== 0) : [];

    const pantauKol2 = rows
      .filter((r) => kol(r) === 2)
      .sort((a, b) => tunggak(b) - tunggak(a))
      .slice(0, 5)
      .map((r) => ({ nama: (r.l0name || '').trim(), produk: r.lytitl || '', tunggakan: tunggak(r), baki: n(r.baki) }));

    return {
      kini, lalu, kcp, tren, pantauKol2,
      tugas: {
        jatuhHariIni: jatuhHariIni.length,
        angsuranHariIni,
        baruNunggak: baruNunggak.map((r) => ({ nama: (r.l0name || '').trim(), tunggakan: tunggak(r) })),
        jtMinggu: jtMinggu.map((r) => ({ nama: (r.l0name || '').trim(), tanggal: (r.date1 || '').slice(0, 10), baki: n(r.baki) })),
      },
      kabar: {
        turunKol,
        baru: { jumlah: baru.length, plafon: baru.reduce((s, r) => s + n(r.pla), 0) },
        lunas: { jumlah: hilang.length, baki: hilang.reduce((s, r) => s + n(r.baki), 0) },
        dari: sebelum?.jobdate ?? null,
      },
      jobdate: terbaru.jobdate,
    };
  }, [terbaru?.id, sebelum?.id, kunciData, unit, bulanan]); // eslint-disable-line react-hooks/exhaustive-deps

  return { data, memuat, adaData: uploads.length > 0 };
}

// ------------------------------------------------------------------ arsip
export function useRingkasArsip() {
  return useQuery({
    queryKey: ['dashboard-arsip', BRCD],
    queryFn: async () => {
      const hariIni = iso(new Date());
      const [pinjam, telusur, kembali] = await Promise.all([
        sb.from('arsip_pinjam').select('id, berkas_id, peminjam, tenggat').eq('brcd', BRCD).is('kembali_at', null),
        sb.from('arsip_berkas').select('id', { count: 'exact', head: true }).eq('brcd', BRCD).eq('perlu_telusur', true),
        sb.from('arsip_pinjam').select('peminjam, kembali_at, berkas:arsip_berkas(nama_debitur)').eq('brcd', BRCD).not('kembali_at', 'is', null).order('kembali_at', { ascending: false }).limit(3),
      ]);
      if (pinjam.error) throw pinjam.error;
      const rows = (pinjam.data || []) as { tenggat: string; peminjam: string }[];
      return {
        dipinjam: rows.length,
        lewat: rows.filter((r) => (r.tenggat || '').slice(0, 10) < hariIni).length,
        telusur: telusur.count ?? 0,
        kembali: ((kembali.data || []) as any[]).map((r) => ({ nama: r.berkas?.nama_debitur ?? 'Map', oleh: r.peminjam, kapan: r.kembali_at as string })),
      };
    },
    staleTime: 60_000,
    retry: false,
  });
}

// ------------------------------------------------------------------ ATM
export function useRingkasATM() {
  return useQuery({
    queryKey: ['dashboard-atm'],
    queryFn: async () => {
      const [isi, selisih] = await Promise.all([
        sb.from('pengisian_atm').select('tanggal, hari, jam, nama_teller, jumlah_selisih, saldo_buku_besar').order('tanggal', { ascending: false }).order('jam', { ascending: false }).limit(2),
        sb.from('selisih_atm').select('id, nominal', { count: 'exact' }).is('penyelesaian_id', null),
      ]);
      if (isi.error) throw isi.error;
      const daftar = (isi.data || []) as { tanggal: string; hari: string; jam: string; nama_teller: string | null; jumlah_selisih: number; saldo_buku_besar: number }[];
      const s = (selisih.data || []) as { nominal: number }[];
      return {
        terakhir: daftar[0] ?? null,
        selisihTerbuka: selisih.error ? null : s.length,
        nominalSelisih: s.reduce((a, r) => a + (Number(r.nominal) || 0), 0),
      };
    },
    staleTime: 60_000,
    retry: false,
  });
}
