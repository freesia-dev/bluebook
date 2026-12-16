/* -------------------------------------------------------------------------- */
/*  Standar Excel Bluebook                                                    */
/*                                                                            */
/*  Semua tombol "Excel" memakai satu pembuat ini supaya hasilnya seragam:    */
/*  judul + keterangan asal data di atas, kepala tabel navy yang dibekukan    */
/*  dan berfilter, rupiah selalu 2 desimal (angka asli, bisa dijumlah),       */
/*  tanggal sebagai tanggal sungguhan, nomor rekening/CIF/PK tetap teks,      */
/*  lebar kolom menyesuaikan isi, baris TOTAL, dan siap dicetak.              */
/*                                                                            */
/*  ExcelJS dimuat hanya saat tombol unduh ditekan.                           */
/* -------------------------------------------------------------------------- */
import { downloadBlob } from '@/lib/download';

export type JenisKolom = 'teks' | 'kode' | 'angka' | 'rupiah' | 'persen' | 'tanggal' | 'kol';

export interface KolomExcel {
  judul: string;
  /** nama properti di baris; bawaan = judul */
  kunci?: string;
  jenis?: JenisKolom;
  /** lebar tetap (karakter); bawaan menyesuaikan isi */
  lebar?: number;
  /** dijumlah di baris TOTAL */
  total?: boolean;
}

export interface SheetExcel {
  nama: string;
  judul: string;
  /** baris keterangan di bawah judul: unit, periode, filter */
  keterangan?: string[];
  kolom: KolomExcel[];
  baris: Record<string, unknown>[];
  /** tulisan saat tidak ada baris */
  kosong?: string;
  /** catatan kecil di bawah tabel */
  catatan?: string[];
}

export interface RingkasanExcel {
  judul: string;
  keterangan?: string[];
  /** [label, nilai, jenis] */
  baris: [string, unknown, JenisKolom?][];
}

export interface OpsiUnduh {
  /** contoh "SuratMasuk" → Bluebook_SuratMasuk_2026-12-16.xlsx */
  nama: string;
  /** bagian tambahan nama berkas, mis. unit atau periode */
  akhiran?: string;
  sheet: SheetExcel[];
  ringkasan?: RingkasanExcel;
  /** lewati pembatasan Admin/Pemimpin (mis. simulasi kredit milik officer) */
  bebasPenjaga?: boolean;
}

const NAVY = 'FF0B2F6B';
const ORANYE = 'FFF59E0B';
const ZEBRA = 'FFF4F6FA';
const GARIS = 'FFD5DBE5';
const ABU = 'FF64748B';
const WARNA_KOL: Record<number, string> = { 1: 'FFE8F5EC', 2: 'FFFFF4D6', 3: 'FFFDE4D3', 4: 'FFFBD5D5', 5: 'FFF6C6C6' };

export const bolehUnduh = () =>
  typeof window !== 'undefined' && !!((window as any).__BLUEBOOK_IS_ADMIN__ || (window as any).__BLUEBOOK_CAN_EXPORT__);

const namaPengunduh = () => (typeof window !== 'undefined' && (window as any).__BLUEBOOK_USER_NAME__) || 'pengguna Bluebook';

export const tanggalBerkas = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const namaBerkas = (nama: string, akhiran?: string, ext = 'xlsx') => {
  const bersih = (s: string) => s.normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/\s+/g, '-');
  return `Bluebook_${bersih(nama)}${akhiran ? `_${bersih(akhiran)}` : ''}_${tanggalBerkas()}.${ext}`;
};

const BULAN: Record<string, number> = { jan: 1, feb: 2, mar: 3, apr: 4, mei: 5, may: 5, jun: 6, jul: 7, agu: 8, agt: 8, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, des: 12, dec: 12 };

/** Ubah berbagai bentuk tanggal ("2026-12-01", "1/12/2026", "01 Desember 2026", Date) jadi Date (tengah hari UTC). */
export const keTanggal = (v: unknown): Date | null => {
  if (v === null || v === undefined || v === '' || v === '-') return null;
  if (v instanceof Date) return isNaN(v.getTime()) ? null : new Date(Date.UTC(v.getFullYear(), v.getMonth(), v.getDate(), 12));
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], 12));
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) return new Date(Date.UTC(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2] - 1, +m[1], 12));
  m = s.match(/^(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
  if (m && BULAN[m[2].slice(0, 3).toLowerCase()]) return new Date(Date.UTC(+m[3], BULAN[m[2].slice(0, 3).toLowerCase()] - 1, +m[1], 12));
  return null;
};

const keAngka = (v: unknown): number | null => {
  if (v === null || v === undefined || v === '' || v === '-') return null;
  if (typeof v === 'number') return Number.isFinite(v) ? v : null;
  const s = String(v).replace(/[^\d,.-]/g, '');
  if (!s) return null;
  // gaya Indonesia: 1.234.567,89
  const n = Number(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : /\.\d{3}(\.|$)/.test(s) ? s.replace(/\./g, '') : s);
  return Number.isFinite(n) ? n : null;
};

const bulat2 = (n: number) => Math.round(n * 100) / 100;

const nilaiSel = (v: unknown, jenis: JenisKolom): unknown => {
  switch (jenis) {
    case 'rupiah': { const n = keAngka(v); return n === null ? null : bulat2(n); }
    case 'angka': case 'kol': return keAngka(v);
    case 'persen': { const n = keAngka(v); return n === null ? null : bulat2(n) / 100; }
    case 'tanggal': return keTanggal(v) ?? (v === null || v === undefined ? null : String(v));
    case 'kode': return v === null || v === undefined ? null : String(v);
    default: return v === null || v === undefined ? null : typeof v === 'number' ? v : String(v);
  }
};

const FORMAT: Partial<Record<JenisKolom, string>> = {
  rupiah: '#,##0.00;[Red]-#,##0.00',
  angka: '#,##0',
  kol: '0',
  persen: '0.00%',
  tanggal: 'dd/mm/yyyy',
  kode: '@',
};

const panjangTeks = (v: unknown, jenis: JenisKolom) => {
  if (v === null || v === undefined) return 0;
  if (jenis === 'tanggal') return 10;
  if (jenis === 'rupiah' && typeof v === 'number') return v.toFixed(2).length + Math.floor(Math.abs(v).toFixed(0).length / 3) + 1;
  return String(v).length;
};

/**
 * Tebak jenis kolom dari judul dan isinya — dipakai untuk tombol Excel lama
 * yang mengirim baris siap tampil (objek { 'Judul Kolom': nilai }).
 */
export const tebakJenis = (judul: string, contoh: unknown[]): JenisKolom => {
  const j = judul.toLowerCase();
  const isi = contoh.filter((v) => v !== null && v !== undefined && v !== '');
  if (/^(no|no\.|nomor urut)$/.test(j)) return 'angka';
  if (/^kol(ektibilitas)?$/.test(j)) return 'kol';
  if (/tanggal|tgl|jatuh tempo|akad\b|terbit|berakhir|mulai|dibuat|diunggah/.test(j) && isi.some((v) => keTanggal(v))) return 'tanggal';
  if (/rekening|cif|nomor|no\.|kode|nik|ktp|bilyet|seri|pk\b|loan|hp|telepon|telp/.test(j)) return 'kode';
  if (/persen|%|rasio|npl|kkr/.test(j) && isi.every((v) => typeof v === 'number')) return 'persen';
  if (/plafon|nominal|saldo|baki|outstanding|tunggakan|angsuran|pokok|bunga|cartridge|setor|selisih|jumlah disetor|biaya|premi|provisi|gaji|penghasilan|rp|dana/.test(j) && isi.every((v) => keAngka(v) !== null)) return 'rupiah';
  if (isi.length && isi.every((v) => typeof v === 'number')) return 'angka';
  return 'teks';
};

/** Ubah baris siap tampil jadi definisi kolom otomatis. */
export const kolomOtomatis = (baris: Record<string, unknown>[]): KolomExcel[] => {
  const kunci = [...new Set(baris.flatMap((b) => Object.keys(b)))];
  return kunci.map((k) => {
    const jenis = tebakJenis(k, baris.slice(0, 200).map((b) => b[k]));
    return { judul: k, jenis, total: jenis === 'rupiah' };
  });
};

async function bangunBuku(opsi: OpsiUnduh) {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Bluebook Telihan';
  wb.created = new Date();
  const dicetak = `Diunduh oleh ${namaPengunduh()} · ${new Date().toLocaleString('id-ID', { dateStyle: 'long', timeStyle: 'short' })} WITA`;

  const judulBlok = (ws: any, judul: string, ket: string[], lebarKolom: number) => {
    ws.addRow([judul]).font = { bold: true, size: 14, color: { argb: NAVY } };
    ws.addRow(['Bankaltimtara KCP Telihan (143) · Bluebook']).font = { size: 10, color: { argb: ABU } };
    ket.forEach((k) => { ws.addRow([k]).font = { size: 10, color: { argb: 'FF334155' } }; });
    ws.addRow([dicetak]).font = { size: 9, italic: true, color: { argb: ABU } };
    // garis oranye tipis di bawah blok judul
    const r = ws.addRow([]);
    for (let c = 1; c <= Math.max(1, lebarKolom); c++) r.getCell(c).border = { top: { style: 'medium', color: { argb: ORANYE } } };
    r.height = 6;
  };

  if (opsi.ringkasan) {
    const rs = opsi.ringkasan;
    const ws = wb.addWorksheet('Ringkasan', { views: [{ showGridLines: false }] });
    judulBlok(ws, rs.judul, rs.keterangan ?? [], 2);
    rs.baris.forEach(([label, nilai, jenis]) => {
      if (label && nilai === undefined) { // subjudul
        const r = ws.addRow([label]); r.font = { bold: true, color: { argb: NAVY } }; r.height = 20; return;
      }
      const j = jenis ?? (typeof nilai === 'number' ? 'rupiah' : 'teks');
      const r = ws.addRow([label, nilaiSel(nilai, j)]);
      r.getCell(1).font = { color: { argb: 'FF334155' } };
      r.getCell(2).font = { bold: true };
      if (FORMAT[j]) r.getCell(2).numFmt = FORMAT[j]!;
      r.getCell(2).alignment = { horizontal: j === 'teks' || j === 'kode' ? 'left' : 'right', vertical: 'top', wrapText: j === 'teks' };
      if (j === 'teks') r.getCell(2).font = { bold: false };
      [1, 2].forEach((c) => { r.getCell(c).border = { bottom: { style: 'hair', color: { argb: GARIS } } }; });
    });
    if (opsi.sheet.length) {
      ws.addRow([]);
      ws.addRow(['Isi berkas ini']).font = { bold: true, color: { argb: NAVY } };
      opsi.sheet.forEach((s) => { ws.addRow([`• ${s.nama}`, `${s.baris.length.toLocaleString('id-ID')} baris — ${s.judul}`]); });
    }
    ws.pageSetup = { paperSize: 9, orientation: 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.5, right: 0.5, top: 0.6, bottom: 0.6, header: 0.2, footer: 0.2 } };
    ws.getColumn(1).width = 40;
    ws.getColumn(2).width = rs.baris.some(([, v, j]) => (j ?? 'teks') === 'teks' && String(v ?? '').length > 40) ? 80 : 34;
  }

  for (const s of opsi.sheet) {
    const nama = s.nama.replace(/[\\/?*[\]:]/g, '-').slice(0, 31);
    const ws = wb.addWorksheet(nama, { views: [{ showGridLines: false }] });
    const kol = s.kolom.map((k) => ({ ...k, kunci: k.kunci ?? k.judul, jenis: k.jenis ?? 'teks' as JenisKolom }));
    judulBlok(ws, s.judul, s.keterangan ?? [], kol.length);

    const kepala = ws.addRow(kol.map((k) => k.judul));
    const barisKepala = kepala.number;
    kepala.height = 30;
    kepala.eachCell((c: any) => {
      c.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
      c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
      c.border = { left: { style: 'thin', color: { argb: 'FF2A4A85' } }, right: { style: 'thin', color: { argb: 'FF2A4A85' } } };
    });

    const lebar = kol.map((k) => Math.min(12, Math.max(6, k.judul.length / 1.6)));
    if (!s.baris.length) {
      const r = ws.addRow([s.kosong ?? 'Belum ada data untuk pilihan ini.']);
      r.getCell(1).font = { italic: true, color: { argb: ABU } };
      ws.mergeCells(r.number, 1, r.number, Math.max(1, kol.length));
      r.height = 24;
    }
    s.baris.forEach((b, i) => {
      const r = ws.addRow(kol.map((k) => nilaiSel(b[k.kunci], k.jenis)));
      r.eachCell({ includeEmpty: true }, (c: any, nomor: number) => {
        const k = kol[nomor - 1];
        if (!k) return;
        if (FORMAT[k.jenis]) c.numFmt = FORMAT[k.jenis]!;
        c.alignment = { vertical: 'top', horizontal: ['rupiah', 'angka', 'persen'].includes(k.jenis) ? 'right' : k.jenis === 'kol' || k.jenis === 'tanggal' ? 'center' : 'left', wrapText: k.jenis === 'teks' };
        c.border = { bottom: { style: 'hair', color: { argb: GARIS } } };
        if (k.jenis === 'kol' && typeof c.value === 'number' && WARNA_KOL[c.value]) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: WARNA_KOL[c.value] } };
        else if (i % 2 === 1) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA } };
        lebar[nomor - 1] = Math.max(lebar[nomor - 1], panjangTeks(c.value, k.jenis));
      });
    });

    const adaTotal = s.baris.length > 0 && kol.some((k) => k.total);
    if (adaTotal) {
      const awal = barisKepala + 1;
      const akhir = barisKepala + s.baris.length;
      const r = ws.addRow(kol.map((k, i) => (i === 0 ? 'TOTAL' : null)));
      kol.forEach((k, i) => {
        const c = r.getCell(i + 1);
        if (k.total) {
          const huruf = ws.getColumn(i + 1).letter;
          const jumlah = s.baris.reduce((t, b) => t + (Number(nilaiSel(b[k.kunci], k.jenis)) || 0), 0);
          c.value = { formula: `SUBTOTAL(9,${huruf}${awal}:${huruf}${akhir})`, result: bulat2(jumlah) };
          c.numFmt = FORMAT[k.jenis] ?? FORMAT.rupiah!;
          c.alignment = { horizontal: 'right' };
        }
        c.font = { bold: true };
        c.border = { top: { style: 'double', color: { argb: NAVY } } };
      });
    }

    (s.catatan ?? []).forEach((t, i) => {
      if (i === 0) ws.addRow([]);
      ws.addRow([t]).font = { size: 9, italic: true, color: { argb: ABU } };
    });

    kol.forEach((k, i) => { ws.getColumn(i + 1).width = k.lebar ?? Math.min(45, Math.max(8, Math.ceil(lebar[i] * 1.1) + 2)); });
    // kolom pertama juga memuat judul — jangan dibuat lebar oleh judul
    ws.views = [{ state: 'frozen', ySplit: barisKepala, showGridLines: false }];
    if (s.baris.length) ws.autoFilter = { from: { row: barisKepala, column: 1 }, to: { row: barisKepala, column: Math.max(1, kol.length) } };
    ws.pageSetup = {
      paperSize: 9, orientation: kol.length > 6 ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
      printTitlesRow: `${barisKepala}:${barisKepala}`,
    };
    ws.headerFooter = { oddFooter: `&L&8${s.judul}&R&8Halaman &P dari &N` };
  }
  return wb;
}

/** Bangun dan unduh berkas Excel. Mengembalikan false bila dibatasi peran. */
export async function unduhExcel(opsi: OpsiUnduh): Promise<boolean> {
  if (!opsi.bebasPenjaga && !bolehUnduh()) {
    try { (await import('sonner')).toast.error('Export dibatasi', { description: 'Hanya Admin dan Pemimpin yang dapat mengunduh data.' }); } catch { /* abaikan */ }
    return false;
  }
  const wb = await bangunBuku(opsi);
  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), namaBerkas(opsi.nama, opsi.akhiran));
  return true;
}

/** Untuk uji otomatis: hasilkan buffer tanpa mengunduh. */
export async function bufferExcel(opsi: OpsiUnduh) {
  return (await bangunBuku(opsi)).xlsx.writeBuffer();
}

/** Jalan pintas untuk daftar sederhana: baris siap tampil → satu sheet standar. */
export async function unduhDaftar(baris: Record<string, unknown>[], nama: string, judul: string, opsi: { keterangan?: string[]; akhiran?: string; sheet?: string; kolom?: KolomExcel[]; bebasPenjaga?: boolean; nomorUlang?: boolean } = {}) {
  const rapi = opsi.nomorUlang === false ? baris : baris.map((b, i) => ('No' in b ? { ...b, No: i + 1 } : b));
  return unduhExcel({
    nama,
    akhiran: opsi.akhiran,
    bebasPenjaga: opsi.bebasPenjaga,
    sheet: [{ nama: opsi.sheet ?? judul, judul, keterangan: opsi.keterangan, kolom: opsi.kolom ?? kolomOtomatis(rapi), baris: rapi }],
  });
}

/* ----------------------------------------------- laporan berbentuk tabel bebas */

export interface LembarAoa { nama: string; aoa: unknown[][]; lebar?: number[] }

/**
 * Untuk laporan yang susunannya sudah baku (mis. Laporan Pipeline untuk portal
 * kantor pusat): isi dan urutan sel dipertahankan persis, hanya diberi gaya —
 * judul, kepala tabel, baris seksi, baris TOTAL, dan angka 2 desimal.
 */
export async function unduhAoa(opsi: { nama: string; akhiran?: string; lembar: LembarAoa[]; bebasPenjaga?: boolean }) {
  if (!opsi.bebasPenjaga && !bolehUnduh()) {
    try { (await import('sonner')).toast.error('Export dibatasi', { description: 'Hanya Admin dan Pemimpin yang dapat mengunduh data.' }); } catch { /* abaikan */ }
    return false;
  }
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Bluebook Telihan';
  for (const l of opsi.lembar) {
    const ws = wb.addWorksheet(l.nama.replace(/[\\/?*[\]:]/g, '-').slice(0, 31), { views: [{ showGridLines: false }] });
    const lebarMaks = Math.max(1, ...l.aoa.map((r) => r.length));
    let catatan = false;
    l.aoa.forEach((baris, i) => {
      const r = ws.addRow(baris.map((v) => (v === '' ? null : v)));
      const pertama = typeof baris[0] === 'string' ? (baris[0] as string) : '';
      const sisaKosong = baris.slice(1).every((v) => v === '' || v === null || v === undefined);
      const isiNama = (v: unknown) => typeof v === 'string' && v !== '';
      if (i === 0) { r.font = { bold: true, size: 14, color: { argb: NAVY } }; return; }
      if (/^(Produk|Unit|Periode|Kolektibilitas|Uraian)$/i.test(pertama) && baris.slice(1).some(isiNama)) {
        r.height = 30;
        for (let c = 1; c <= baris.length; c++) {
          const sel = r.getCell(c);
          sel.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10 };
          sel.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } };
          sel.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'center', wrapText: true };
        }
        return;
      }
      if (pertama && sisaKosong) {
        if (/^catatan$/i.test(pertama)) { catatan = true; r.font = { bold: true, color: { argb: NAVY } }; return; }
        if (catatan || i <= 4) { r.font = { size: 10, italic: catatan, color: { argb: catatan ? ABU : 'FF334155' } }; return; }
        const seksi = pertama === pertama.toUpperCase();
        r.font = { bold: true, color: { argb: NAVY }, size: seksi ? 11 : 10 };
        if (seksi) for (let c = 1; c <= lebarMaks; c++) r.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE6ECF5' } };
        return;
      }
      const total = /^(TOTAL|GABUNGAN|JUMLAH)/i.test(pertama);
      r.eachCell({ includeEmpty: false }, (sel: any) => {
        if (typeof sel.value === 'number') { sel.numFmt = '#,##0.00;[Red]-#,##0.00'; sel.alignment = { horizontal: 'right' }; }
        sel.border = total ? { top: { style: 'double', color: { argb: NAVY } } } : { bottom: { style: 'hair', color: { argb: GARIS } } };
        if (total) sel.font = { bold: true };
      });
    });
    const lebar = l.lebar?.length ? l.lebar : Array.from({ length: lebarMaks }, (_, c) => Math.min(45, Math.max(10, ...l.aoa.slice(1).map((r) => {
      const v = r[c];
      return v === null || v === undefined ? 0 : typeof v === 'number' ? v.toFixed(2).length + 4 : (c === 0 ? Math.min(String(v).length, 40) : String(v).length);
    }))));
    lebar.forEach((w, c) => { ws.getColumn(c + 1).width = w; });
    ws.pageSetup = { paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } };
    ws.headerFooter = { oddFooter: `&L&8${l.nama} · Bluebook Telihan&R&8Halaman &P dari &N` };
  }
  const buf = await wb.xlsx.writeBuffer();
  downloadBlob(new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), namaBerkas(opsi.nama, opsi.akhiran));
  return true;
}

/** Ubah daftar [label, nilai] (gaya lama) jadi baris ringkasan: angka = rupiah, kecuali tenor/tarif/umur. */
export const ringkasanDariAoa = (aoa: unknown[][]): [string, unknown, JenisKolom?][] =>
  aoa.filter((r) => r.length && !(r.length === 1 && /^SIMULASI/i.test(String(r[0]))))
    .map((r) => {
      const label = String(r[0] ?? '');
      if (r.length === 1 || r[1] === undefined) return [label.replace(/^[—-]\s*|\s*[—-]$/g, '').trim(), undefined];
      const v = r[1];
      if (typeof v === 'number') {
        if (/tarif|rate/i.test(label)) return [label, v.toLocaleString('id-ID', { maximumFractionDigits: 6 }), 'teks'];
        if (/tenor|\(bulan\)|umur|jumlah|blokir angsuran$/i.test(label) && Number.isInteger(v)) return [label, v, 'angka'];
        return [label, v, 'rupiah'];
      }
      return [label, typeof v === 'string' ? v.replace(/(\d)\.(\d+)%/g, '$1,$2%') : v, 'teks'];
    });

export const KOLOM_ANGSURAN: KolomExcel[] = [
  { judul: 'Bulan ke', kunci: 'bulan', jenis: 'angka' },
  { judul: 'Tanggal', kunci: 'tanggal', jenis: 'tanggal' },
  { judul: 'Pokok', kunci: 'pokok', jenis: 'rupiah', total: true },
  { judul: 'Bunga', kunci: 'bunga', jenis: 'rupiah', total: true },
  { judul: 'Angsuran', kunci: 'angsuran', jenis: 'rupiah', total: true },
  { judul: 'Saldo Pokok', kunci: 'saldo', jenis: 'rupiah' },
];
