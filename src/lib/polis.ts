// Pencocokan daftar polis kiriman asuransi dengan kredit di MLF.
import { rapikanCif, samakanNama, type RekeningMaster } from '@/hooks/use-arsip';
import type { BarisBacaan, PolisArsip } from '@/hooks/use-arsip-ekstra';

export const JENIS_POLIS = ['Jiwa', 'Kebakaran', 'Kredit', 'Lainnya'] as const;

const angka = (s: string | null | undefined) => (s || '').replace(/\D/g, '');
const pkKunci = (s: string | null | undefined) => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

export type StatusCocok = 'cocok' | 'pilih' | 'tidak';

export interface BarisKonfirmasi {
  kunci: string;
  nama: string;
  nomor_polis: string;
  no_rekening_daftar: string;
  nomor_pk_daftar: string;
  /** rekening yang dipilih (no_rekening MLF) — null = tidak disambung */
  pilihan: string | null;
  kandidat: RekeningMaster[];
  status: StatusCocok;
  alasan: string;
  lewati: boolean;
}

let urut = 0;

/**
 * Cocokkan satu baris bacaan ke MLF:
 *  1. nomor rekening (angkanya saja, boleh beda titik/spasi, atau 8 digit terakhir)
 *  2. nomor PK
 *  3. nama persis (kalau lebih dari satu kredit → pilih, yang terbaru di atas)
 *  4. nama mirip → pilih
 */
export const cocokkan = (b: BarisBacaan, master: RekeningMaster[]): BarisKonfirmasi => {
  const dasar = {
    kunci: `b${++urut}`,
    nama: (b.nama || '').trim().toUpperCase(),
    nomor_polis: (b.nomor_polis || '').trim(),
    no_rekening_daftar: (b.no_rekening || '').trim(),
    nomor_pk_daftar: (b.nomor_pk || '').trim(),
    lewati: false,
  };
  const terbaru = (a: RekeningMaster, c: RekeningMaster) =>
    Number(c.status === 'aktif') - Number(a.status === 'aktif') || (c.tanggal_akad || '').localeCompare(a.tanggal_akad || '');

  const rek = angka(b.no_rekening);
  if (rek.length >= 6) {
    const persis = master.filter((r) => angka(r.no_rekening) === rek);
    const ujung = persis.length ? persis : rek.length >= 8 ? master.filter((r) => angka(r.no_rekening).endsWith(rek.slice(-8))) : [];
    if (ujung.length === 1) return { ...dasar, pilihan: ujung[0].no_rekening, kandidat: ujung, status: 'cocok', alasan: 'lewat nomor rekening' };
  }
  const pk = pkKunci(b.nomor_pk);
  if (pk.length >= 6) {
    const k = master.filter((r) => pkKunci(r.nomor_pk) === pk);
    if (k.length === 1) return { ...dasar, pilihan: k[0].no_rekening, kandidat: k, status: 'cocok', alasan: 'lewat nomor PK' };
  }
  const n = samakanNama(b.nama);
  if (!n) return { ...dasar, pilihan: null, kandidat: [], status: 'tidak', alasan: 'nama kosong' };
  const persis = master.filter((r) => samakanNama(r.nama_debitur) === n).sort(terbaru);
  if (persis.length === 1) {
    return { ...dasar, pilihan: persis[0].no_rekening, kandidat: persis, status: 'cocok', alasan: rek ? 'nomor rekening tidak cocok, lewat nama' : 'lewat nama' };
  }
  if (persis.length > 1) {
    // satu orang (CIF sama) dengan beberapa kredit → yang aktif & terbaru jadi pilihan awal
    const cif = new Set(persis.map((r) => rapikanCif(r.cif)).filter(Boolean));
    const alasan = cif.size > 1 ? 'nama kembar, CIF berbeda' : `${persis.length} kredit atas nama ini`;
    return { ...dasar, pilihan: persis[0].no_rekening, kandidat: persis, status: 'pilih', alasan };
  }
  const kata = n.split(' ').filter((w) => w.length > 1);
  const mirip = master
    .filter((r) => { const k = samakanNama(r.nama_debitur); return kata.length > 0 && kata.every((w) => k.includes(w)); })
    .sort(terbaru)
    .slice(0, 6);
  if (mirip.length) return { ...dasar, pilihan: null, kandidat: mirip, status: 'pilih', alasan: 'nama mirip — pilih yang benar' };
  return { ...dasar, pilihan: null, kandidat: [], status: 'tidak', alasan: 'tidak ketemu di MLF' };
};

/** Kredit yang cair dalam N bulan terakhir tapi belum punya polis tercatat. */
export const polisBelumDatang = (master: RekeningMaster[], polis: PolisArsip[], bulan: number, hariIni = new Date()) => {
  const batas = new Date(hariIni);
  batas.setMonth(batas.getMonth() - bulan);
  const iso = batas.toISOString().slice(0, 10);
  const adaRek = new Set(polis.map((p) => p.no_rekening).filter(Boolean) as string[]);
  const adaPk = new Set(polis.map((p) => pkKunci(p.nomor_pk)).filter((x) => x.length >= 6));
  return master
    .filter((r) => r.status === 'aktif' && (r.tanggal_akad || '') >= iso)
    .filter((r) => !adaRek.has(r.no_rekening) && !adaPk.has(pkKunci(r.nomor_pk)))
    .map((r) => ({ r, umur: Math.floor((hariIni.getTime() - new Date(r.tanggal_akad as string).getTime()) / 86400000) }))
    .sort((a, b) => b.umur - a.umur);
};

/** Perkecil foto sebelum dikirim (sisi terpanjang 1600 px, JPEG). */
export const perkecilFoto = (file: File, sisi = 1600): Promise<string> =>
  new Promise((ok, gagal) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const skala = Math.min(1, sisi / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * skala);
      c.height = Math.round(img.height * skala);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      ok(c.toDataURL('image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); gagal(new Error('Foto tidak bisa dibuka')); };
    img.src = url;
  });

/** Baca daftar dari Excel/CSV: cari baris judul yang memuat "nama", lalu kolom polis/rekening/PK. */
export const bacaExcel = async (file: File): Promise<BarisBacaan[]> => {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, blankrows: false }) as unknown[][];
  const norm = (v: unknown) => String(v ?? '').toLowerCase();
  const iJudul = rows.findIndex((r) => r.some((c) => norm(c).includes('nama')));
  if (iJudul < 0) return [];
  const j = rows[iJudul].map(norm);
  const cari = (...k: string[]) => j.findIndex((c) => k.some((x) => c.includes(x)));
  const iNama = cari('nama');
  const iPolis = cari('polis', 'sertifikat');
  const iRek = cari('rek', 'rekening', 'no. kredit', 'no kredit');
  const iPk = cari('pk', 'perjanjian');
  const s = (r: unknown[], i: number) => (i >= 0 && r[i] != null ? String(r[i]).trim() : null);
  return rows.slice(iJudul + 1)
    .map((r) => ({ nama: s(r, iNama) || '', nomor_polis: s(r, iPolis), no_rekening: s(r, iRek), nomor_pk: s(r, iPk) }))
    .filter((b) => b.nama.length >= 2 && !/^total|^jumlah/i.test(b.nama));
};
