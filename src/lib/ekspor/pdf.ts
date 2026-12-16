/* -------------------------------------------------------------------------- */
/*  Templat PDF laporan internal Bluebook                                     */
/*                                                                            */
/*  Dua jenis dokumen:                                                        */
/*  - Kop Resmi (kop surat bank lengkap) — dokumen keluar & berita acara:     */
/*    SLIK OJK, Simulasi, BA. Tidak diatur di sini.                           */
/*  - Laporan Internal — semua laporan lain. Bilah navy berlogo, judul, unit, */
/*    periode, garis oranye; kaki halaman seragam. Mengikuti gaya Laporan     */
/*    Pipeline yang sudah dipakai ke kantor pusat.                            */
/* -------------------------------------------------------------------------- */
import type jsPDFType from 'jspdf';
import logoBankaltimtara from '@/assets/logo-bankaltimtara.png';

export type RGB = [number, number, number];
export const WARNA = {
  navy: [11, 47, 107] as RGB,
  navyMuda: [30, 74, 140] as RGB,
  oranye: [245, 158, 11] as RGB,
  teks: [30, 41, 59] as RGB,
  abu: [100, 116, 139] as RGB,
  garis: [213, 219, 229] as RGB,
  zebra: [244, 246, 250] as RGB,
  latar: [241, 245, 249] as RGB,
  merah: [185, 28, 28] as RGB,
  hijau: [21, 128, 61] as RGB,
  kuning: [180, 83, 9] as RGB,
};
export const WARNA_KOL: Record<number, RGB> = { 1: [21, 128, 61], 2: [180, 83, 9], 3: [194, 65, 12], 4: [185, 28, 28], 5: [127, 29, 29] };
export const NAMA_KANTOR = 'Bankaltimtara KCP Telihan (143)';

/** Huruf bawaan PDF tidak punya ≥ ≤ → ✓ dan emoji — ubah ke kata supaya tidak jadi huruf acak. */
export const teksAman = (s: unknown): string =>
  String(s ?? '')
    .replace(/≥\s*(\d+)/g, '$1 ke atas')
    .replace(/≤\s*(\d+)/g, 'maks. $1')
    .replace(/≥/g, '>=').replace(/≤/g, '<=')
    .replace(/→/g, ' ke ').replace(/←/g, ' dari ')
    .replace(/[✓✔]/g, 'v').replace(/[✗✘]/g, 'x')
    .replace(/ /g, ' ')
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/ {2,}/g, ' ');

let logoCache: Promise<string | null> | null = null;
export const logoDataUrl = () => {
  logoCache ??= fetch(logoBankaltimtara)
    .then((r) => r.blob())
    .then((b) => new Promise<string>((ok, gagal) => { const f = new FileReader(); f.onload = () => ok(f.result as string); f.onerror = gagal; f.readAsDataURL(b); }))
    .catch(() => null);
  return logoCache;
};

export async function buatDokumen(orientasi: 'portrait' | 'landscape' = 'portrait') {
  const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([import('jspdf'), import('jspdf-autotable')]);
  const doc = new jsPDF({ orientation: orientasi, unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'normal');
  return { doc, autoTable };
}

export const M = 14;
const lebar = (doc: jsPDFType) => doc.internal.pageSize.getWidth();
const tinggi = (doc: jsPDFType) => doc.internal.pageSize.getHeight();

/** Bilah kepala laporan internal. Mengembalikan posisi y untuk isi berikutnya. */
export async function kopInternal(doc: jsPDFType, o: { judul: string; sub?: string; kanan?: string[]; label?: string }): Promise<number> {
  const W = lebar(doc);
  const H = 30;
  doc.setFillColor(...WARNA.navy);
  doc.rect(0, 0, W, H, 'F');
  doc.setFillColor(...WARNA.oranye);
  doc.rect(0, H, W, 1.2, 'F');

  const logo = await logoDataUrl();
  let x = M;
  if (logo) {
    doc.setFillColor(255, 255, 255);
    doc.roundedRect(M, 6, 30, 18, 2, 2, 'F');
    try { doc.addImage(logo, 'PNG', M + 2.5, 7.8, 25, 12.5); } catch { /* logo gagal — lanjut */ }
    x = M + 35;
  }
  // ruang judul = lebar halaman dikurangi kolom keterangan kanan
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const lebarKanan = Math.max(0, ...(o.kanan ?? []).map((t) => doc.getTextWidth(teksAman(t))), o.label ? doc.getTextWidth(o.label.toUpperCase()) + 8 : 0);
  const ruang = W - M - lebarKanan - 6 - x;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  let ukuran = 16;
  doc.setFontSize(ukuran);
  while (ukuran > 11 && doc.getTextWidth(teksAman(o.judul).toUpperCase()) > ruang) { ukuran -= 0.5; doc.setFontSize(ukuran); }
  doc.text(teksAman(o.judul).toUpperCase(), x, 14.5);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(203, 213, 225);
  doc.text(teksAman(o.sub ?? NAMA_KANTOR), x, 20.5);

  const kanan = o.kanan ?? [];
  let yk = 11;
  if (o.label) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    const w = doc.getTextWidth(o.label.toUpperCase()) + 8;
    doc.setFillColor(...WARNA.oranye);
    doc.roundedRect(W - M - w, 6.5, w, 6.5, 1.5, 1.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.text(o.label.toUpperCase(), W - M - w / 2, 10.9, { align: 'center' });
    yk = 18;
  }
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(226, 232, 240);
  kanan.forEach((t, i) => doc.text(teksAman(t), W - M, yk + i * 4.6, { align: 'right' }));
  doc.setTextColor(...WARNA.teks);
  return H + 8;
}

/** Bilah tipis di halaman lanjutan. */
export function kepalaLanjutan(doc: jsPDFType, judul: string, kanan?: string) {
  const W = lebar(doc);
  doc.setFillColor(...WARNA.navy);
  doc.rect(0, 0, W, 11, 'F');
  doc.setFillColor(...WARNA.oranye);
  doc.rect(0, 11, W, 0.8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(255, 255, 255);
  doc.text(teksAman(judul).toUpperCase(), M, 7.3);
  if (kanan) { doc.setFont('helvetica', 'normal'); doc.setTextColor(203, 213, 225); doc.text(teksAman(kanan), W - M, 7.3, { align: 'right' }); }
  doc.setTextColor(...WARNA.teks);
}

/** Judul bagian dengan penanda navy. Pindah halaman bila sisa ruang kurang dari `butuh` mm. */
export function judulBagian(doc: jsPDFType, teks: string, y: number, o: { keterangan?: string; butuh?: number; lanjutan?: string } = {}): number {
  if (y + (o.butuh ?? 30) > tinggi(doc) - 18) {
    doc.addPage();
    if (o.lanjutan) kepalaLanjutan(doc, o.lanjutan);
    y = o.lanjutan ? 20 : M;
  }
  doc.setFillColor(...WARNA.navy);
  doc.rect(M, y - 3.6, 1.6, 5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...WARNA.navy);
  doc.text(teksAman(teks), M + 4, y);
  if (o.keterangan) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...WARNA.abu);
    doc.text(teksAman(o.keterangan), lebar(doc) - M, y, { align: 'right' });
  }
  doc.setTextColor(...WARNA.teks);
  return y + 4.5;
}

/** Paragraf biasa yang membungkus sendiri. */
export function paragraf(doc: jsPDFType, teks: string, y: number, o: { ukuran?: number; warna?: RGB; tebal?: boolean; lebarMaks?: number } = {}): number {
  doc.setFont('helvetica', o.tebal ? 'bold' : 'normal');
  doc.setFontSize(o.ukuran ?? 9.5);
  doc.setTextColor(...(o.warna ?? WARNA.teks));
  const baris = doc.splitTextToSize(teksAman(teks), o.lebarMaks ?? lebar(doc) - 2 * M);
  doc.text(baris, M, y);
  return y + baris.length * (o.ukuran ?? 9.5) * 0.42 + 1.5;
}

/** Deretan kartu angka ringkasan. */
export function kartuAngka(doc: jsPDFType, y: number, kartu: { label: string; nilai: string; sub?: string; warna?: RGB }[], tinggiKartu = 21): number {
  const W = lebar(doc) - 2 * M;
  const jarak = 3.5;
  const w = (W - jarak * (kartu.length - 1)) / kartu.length;
  kartu.forEach((k, i) => {
    const x = M + i * (w + jarak);
    doc.setFillColor(...WARNA.latar);
    doc.roundedRect(x, y, w, tinggiKartu, 1.8, 1.8, 'F');
    doc.setFillColor(...(k.warna ?? WARNA.navy));
    doc.rect(x, y + 2, 1.2, tinggiKartu - 4, 'F');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...WARNA.abu);
    doc.text(teksAman(k.label).toUpperCase(), x + 4.5, y + 5.6);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(k.nilai.length > 16 ? 11.5 : 14);
    doc.setTextColor(...(k.warna ?? WARNA.navy));
    doc.text(teksAman(k.nilai), x + 4.5, y + 12.8);
    if (k.sub) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.2);
      doc.setTextColor(...WARNA.abu);
      doc.text(doc.splitTextToSize(teksAman(k.sub), w - 7).slice(0, 2), x + 4.5, y + 17.2);
    }
  });
  doc.setTextColor(...WARNA.teks);
  return y + tinggiKartu + 6;
}

/** Gaya tabel standar untuk jspdf-autotable. */
export const gayaTabel = (lanjutan?: string) => ({
  margin: { left: M, right: M, top: lanjutan ? 18 : M, bottom: 16 },
  styles: { font: 'helvetica', fontSize: 8.3, cellPadding: { top: 1.8, bottom: 1.8, left: 2.2, right: 2.2 }, textColor: WARNA.teks, lineColor: WARNA.garis, lineWidth: 0.1, valign: 'middle' as const, overflow: 'linebreak' as const },
  headStyles: { fillColor: WARNA.navy, textColor: [255, 255, 255] as RGB, fontStyle: 'bold' as const, fontSize: 8.3, valign: 'middle' as const },
  footStyles: { fillColor: [226, 232, 240] as RGB, textColor: WARNA.navy, fontStyle: 'bold' as const },
  alternateRowStyles: { fillColor: WARNA.zebra },
  willDrawPage: lanjutan ? (data: { pageNumber: number; doc: jsPDFType }) => { if (data.pageNumber > 1) kepalaLanjutan(data.doc, lanjutan); } : undefined,
});

/** Kotak "belum ada data" selebar halaman, menggantikan tabel kosong. */
export function kotakKosong(doc: jsPDFType, y: number, teks: string): number {
  const W = lebar(doc) - 2 * M;
  doc.setFillColor(...WARNA.latar);
  doc.roundedRect(M, y, W, 11, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(9);
  doc.setTextColor(...WARNA.abu);
  doc.text(teksAman(teks), M + W / 2, y + 7, { align: 'center' });
  doc.setTextColor(...WARNA.teks);
  return y + 17;
}

/** Kaki halaman seragam di semua halaman. Panggil terakhir, sebelum save. */
export function kakiHalaman(doc: jsPDFType, judulLaporan: string) {
  const n = doc.getNumberOfPages();
  const W = lebar(doc);
  const H = tinggi(doc);
  const nama = (typeof window !== 'undefined' && (window as any).__BLUEBOOK_USER_NAME__) || '';
  const waktu = new Date().toLocaleString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  for (let i = 1; i <= n; i++) {
    doc.setPage(i);
    doc.setDrawColor(...WARNA.garis);
    doc.setLineWidth(0.2);
    doc.line(M, H - 11, W - M, H - 11);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.setTextColor(...WARNA.abu);
    const kiri = teksAman(`${judulLaporan} · Internal ${NAMA_KANTOR}`);
    const tengah = teksAman(`Dicetak ${nama ? `oleh ${nama}, ` : ''}${waktu} WITA`);
    if (W < 250) {
      doc.text(kiri, M, H - 7.5);
      doc.text(tengah, M, H - 4.2);
      doc.text(`Halaman ${i} dari ${n}`, W - M, H - 7.5, { align: 'right' });
    } else {
      doc.text(kiri, M, H - 6.5);
      doc.text(tengah, W / 2, H - 6.5, { align: 'center' });
      doc.text(`Halaman ${i} dari ${n}`, W - M, H - 6.5, { align: 'right' });
    }
  }
}

export const posisiAkhir = (doc: jsPDFType, cadangan = 40) => ((doc as any).lastAutoTable?.finalY ?? cadangan) as number;
