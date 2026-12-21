// Pencocokan daftar polis kiriman asuransi dengan kredit di MLF.
import { rapikanCif, samakanNama, type BerkasArsip, type RekeningMaster } from '@/hooks/use-arsip';
import type { BarisBacaan, PolisArsip } from '@/hooks/use-arsip-ekstra';

export const JENIS_POLIS = ['Jiwa', 'Kebakaran', 'Kredit', 'Lainnya'] as const;

const angka = (s: string | null | undefined) => (s || '').replace(/\D/g, '');
/** Nomor PK tanpa titik, spasi, garis miring — "001/PK-KCP.TLH/I/2024" → "001PKKCPTLHI2024". */
export const pkKunci = (s: string | null | undefined) => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');

/**
 * Dua nomor PK dianggap sama kalau bentuk rapinya sama, atau salah satunya
 * memuat yang lain (asuransi sering menulis PK tanpa kode kantor / tahun).
 * Minimal 6 karakter supaya "001" tidak dianggap sama dengan segalanya.
 */
export const samaPk = (a: string | null | undefined, b: string | null | undefined) => {
  const x = pkKunci(a);
  const y = pkKunci(b);
  if (x.length < 6 || y.length < 6) return false;
  if (x === y) return true;
  const [pendek, panjang] = x.length < y.length ? [x, y] : [y, x];
  if (pendek.length >= 8 && /\d/.test(pendek) && panjang.includes(pendek)) return true;
  // "0045/PK/XII/2026" vs "0045/PK-KCP.TLH/XII/2026": nomor urut, bulan, dan tahun sama
  const a1 = intiPk(a);
  const b1 = intiPk(b);
  return !!a1 && !!b1 && a1.urut === b1.urut && a1.tahun === b1.tahun && (!a1.bulan || !b1.bulan || a1.bulan === b1.bulan);
};

const ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
/** Bagian inti nomor PK: nomor urut di depan, bulan romawi, dan tahun. */
const intiPk = (s: string | null | undefined) => {
  const t = (s || '').toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
  if (t.length < 3 || !t.some((x) => x === 'PK' || x === 'SPK')) return null;
  if (!/^\d+$/.test(t[0])) return null;
  const tahun = [...t].reverse().find((x) => /^(19|20)\d{2}$/.test(x));
  if (!tahun) return null;
  return { urut: Number(t[0]), tahun, bulan: t.find((x) => ROMAWI.includes(x)) ?? null };
};

export type StatusCocok = 'cocok' | 'pilih' | 'tidak';

export interface BarisKonfirmasi {
  kunci: string;
  nama: string;
  nomor_polis: string;
  no_rekening_daftar: string;
  nomor_pk_daftar: string;
  nomor_ol: string;
  masa_awal: string | null;
  masa_akhir: string | null;
  uang_pertanggungan: number | null;
  /** rekening yang dipilih (no_rekening MLF) — null = tidak disambung */
  pilihan: string | null;
  /** map berkas kredit di arsip yang nomor PK-nya sama (untuk kredit yang sudah lepas dari MLF) */
  mapKredit: string | null;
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
export const cocokkan = (b: BarisBacaan, master: RekeningMaster[], mapsKredit: BerkasArsip[] = []): BarisKonfirmasi => {
  const dasar = {
    kunci: `b${++urut}`,
    nama: (b.nama || '').trim().toUpperCase(),
    nomor_polis: (b.nomor_polis || '').trim(),
    no_rekening_daftar: (b.no_rekening || '').trim(),
    nomor_pk_daftar: (b.nomor_pk || '').trim(),
    nomor_ol: (b.nomor_ol || '').trim(),
    masa_awal: b.masa_awal ?? null,
    masa_akhir: b.masa_akhir ?? null,
    uang_pertanggungan: b.uang_pertanggungan ?? null,
    mapKredit: null as string | null,
    lewati: false,
  };
  // map kredit di arsip (bukan map polis) yang nomor PK-nya sama
  const mapPk = (pk: string) => mapsKredit.filter((m) => m.jenis_laci !== 'polis' && samaPk(m.nomor_pk, pk));
  const terbaru = (a: RekeningMaster, c: RekeningMaster) =>
    Number(c.status === 'aktif') - Number(a.status === 'aktif') || (c.tanggal_akad || '').localeCompare(a.tanggal_akad || '');

  const rek = angka(b.no_rekening);
  if (rek.length >= 6) {
    const persis = master.filter((r) => angka(r.no_rekening) === rek);
    const ujung = persis.length ? persis : rek.length >= 8 ? master.filter((r) => angka(r.no_rekening).endsWith(rek.slice(-8))) : [];
    if (ujung.length === 1) return { ...dasar, pilihan: ujung[0].no_rekening, mapKredit: mapsKredit.find((m) => m.jenis_laci !== 'polis' && m.no_rekening === ujung[0].no_rekening)?.id ?? null, kandidat: ujung, status: 'cocok', alasan: 'nomor rekening sama' };
  }
  const pk = b.nomor_pk || '';
  if (pkKunci(pk).length >= 6) {
    const k = master.filter((r) => samaPk(r.nomor_pk, pk));
    const m = mapPk(pk);
    if (k.length === 1) {
      const mp = m.find((x) => x.no_rekening === k[0].no_rekening) ?? (m.length === 1 ? m[0] : null);
      return { ...dasar, pilihan: k[0].no_rekening, mapKredit: mp?.id ?? null, kandidat: k, status: 'cocok', alasan: 'nomor PK sama' };
    }
    // kreditnya sudah tidak ada di MLF, tapi mapnya ada di arsip
    if (k.length === 0 && m.length === 1) {
      return { ...dasar, pilihan: m[0].no_rekening, mapKredit: m[0].id, kandidat: [], status: 'cocok', alasan: 'nomor PK sama dengan map di arsip' };
    }
  }
  const n = samakanNama(b.nama);
  if (!n) return { ...dasar, pilihan: null, kandidat: [], status: 'tidak', alasan: 'isi nama tertanggung dulu' };
  const petaMap = (rek: string | null) => mapsKredit.find((m) => m.jenis_laci !== 'polis' && rek && m.no_rekening === rek)?.id ?? null;
  const persis = master.filter((r) => samakanNama(r.nama_debitur) === n).sort(terbaru);
  if (persis.length === 1) {
    return { ...dasar, pilihan: persis[0].no_rekening, mapKredit: petaMap(persis[0].no_rekening), kandidat: persis, status: 'cocok', alasan: rek ? 'nomor rekening tidak cocok, lewat nama' : 'lewat nama' };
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
  // tidak ada di MLF (biasanya sudah lunas): cari map kreditnya di arsip
  const diArsip = mapsKredit.filter((m) => m.jenis_laci !== 'polis' && samakanNama(m.nama_debitur) === n);
  if (diArsip.length === 1) {
    return { ...dasar, pilihan: diArsip[0].no_rekening, mapKredit: diArsip[0].id, kandidat: [], status: 'cocok', alasan: 'tidak di MLF, nama sama dengan map di arsip' };
  }
  return { ...dasar, pilihan: null, kandidat: [], status: 'tidak', alasan: diArsip.length > 1 ? `${diArsip.length} map di arsip atas nama ini — isi nomor PK` : 'tidak ketemu di MLF maupun arsip' };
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
  const iOl = cari('offering', ' ol', 'no ol', 'no. ol');
  const s = (r: unknown[], i: number) => (i >= 0 && r[i] != null ? String(r[i]).trim() : null);
  return rows.slice(iJudul + 1)
    .map((r) => ({ nama: (s(r, iNama) || '').toUpperCase(), nomor_polis: s(r, iPolis), no_rekening: s(r, iRek), nomor_pk: s(r, iPk), nomor_ol: s(r, iOl) }))
    .filter((b) => b.nama.length >= 2 && !/^total|^jumlah/i.test(b.nama));
};

/**
 * Polis yang menjamin satu map berkas kredit: lewat sambungan langsung,
 * nomor rekening, atau nomor PK yang sama.
 */
export const polisUntukMap = (map: Pick<BerkasArsip, 'id' | 'no_rekening' | 'nomor_pk'>, polis: PolisArsip[]) =>
  polis.filter((p) =>
    p.berkas_kredit_id === map.id
    || (!!map.no_rekening && p.no_rekening === map.no_rekening)
    || samaPk(p.nomor_pk, map.nomor_pk));

/** Map berkas kredit yang dijamin satu polis (kebalikan polisUntukMap). */
export const mapKreditUntukPolis = <M extends BerkasArsip>(p: PolisArsip, maps: M[]): M | null => {
  const kredit = maps.filter((m) => m.jenis_laci !== 'polis');
  return kredit.find((m) => m.id === p.berkas_kredit_id)
    ?? (p.no_rekening ? kredit.find((m) => m.no_rekening === p.no_rekening) : undefined)
    ?? kredit.find((m) => samaPk(m.nomor_pk, p.nomor_pk))
    ?? null;
};

/** Ubah baris konfirmasi jadi baris tabel arsip_polis. */
export const keBarisPolis = (
  x: BarisKonfirmasi,
  urutan: number,
  r: RekeningMaster | undefined,
  mapKredit: BerkasArsip | undefined,
  jenis: string,
  asuransi: string,
) => ({
  urutan,
  nama_tertanggung: x.nama,
  nomor_polis: x.nomor_polis || null,
  no_rekening: r?.no_rekening ?? mapKredit?.no_rekening ?? null,
  nomor_pk: r?.nomor_pk ?? mapKredit?.nomor_pk ?? (x.nomor_pk_daftar || null),
  nomor_ol: x.nomor_ol || null,
  cif: r?.cif ?? null,
  jenis,
  asuransi,
  masa_awal: x.masa_awal ?? r?.tanggal_akad ?? mapKredit?.tanggal_akad ?? null,
  masa_akhir: x.masa_akhir ?? r?.jatuh_tempo ?? mapKredit?.jatuh_tempo ?? null,
  uang_pertanggungan: x.uang_pertanggungan ?? null,
  berkas_kredit_id: mapKredit?.id ?? null,
  catatan: x.pilihan || mapKredit ? null : 'tidak tersambung ke kredit',
});
