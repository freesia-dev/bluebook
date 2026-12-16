// Tanya Bluebook — unduh jawaban tabel sebagai Excel atau PDF.
// Library dimuat saat tombol ditekan supaya pop up tetap ringan.
// Izin unduh tetap mengikuti penjaga export (hanya Admin & Pemimpin).

import { rp, tgl, persen, type JawabTabel, type Kolom, type Lencana } from './jawaban';
import { unduhExcel as unduhExcelStandar, namaBerkas, type JenisKolom, type KolomExcel } from '@/lib/ekspor/excel';
import { buatDokumen, kopInternal, kartuAngka, gayaTabel, kotakKosong, kakiHalaman, paragraf, posisiAkhir, teksAman, WARNA, NAMA_KANTOR } from '@/lib/ekspor/pdf';

const nilaiMentah = (k: Kolom, v: unknown): string | number => {
  if (v === null || v === undefined) return '';
  switch (k.jenis) {
    case 'uang':
    case 'angka':
      return Number(v) || 0;
    case 'persen':
      return Math.round((Number(v) || 0) * 10) / 10;
    case 'tanggal':
      return tgl(String(v));
    case 'lencana':
    case 'kol':
      return (v as Lencana)?.teks ?? '';
    default:
      return String(v);
  }
};

const nilaiTeks = (k: Kolom, v: unknown): string => {
  if (v === null || v === undefined || v === '') return '—';
  switch (k.jenis) {
    case 'uang':
      return rp(Number(v));
    case 'angka':
      return (Number(v) || 0).toLocaleString('id-ID');
    case 'persen':
      return persen(Number(v) || 0, 0);
    case 'tanggal':
      return tgl(String(v));
    case 'lencana':
    case 'kol':
      return (v as Lencana)?.teks ?? '';
    default:
      return String(v);
  }
};

const kolomPakai = (t: JawabTabel) => t.kolom.filter((k) => k.label);

const jenisExcel = (k: Kolom): JenisKolom => (
  k.jenis === 'uang' ? 'rupiah' : k.jenis === 'angka' ? 'angka' : k.jenis === 'persen' ? 'teks' : k.jenis === 'tanggal' ? 'tanggal' : 'teks'
);

export async function unduhExcel(t: JawabTabel, pertanyaan?: string) {
  const kol = kolomPakai(t);
  const kolomX: KolomExcel[] = [];
  for (const k of kol) {
    kolomX.push({ judul: k.label, kunci: k.kunci, jenis: jenisExcel(k), total: k.jenis === 'uang' });
    if (k.sub) kolomX.push({ judul: k.label === 'Debitur' ? 'Produk · unit' : `${k.label} (rincian)`, kunci: `${k.kunci}__sub`, jenis: 'teks' });
  }
  const baris = t.baris.map((b) => {
    const o: Record<string, unknown> = {};
    for (const k of kol) {
      o[k.kunci] = k.jenis === 'tanggal' ? b[k.kunci] : k.jenis === 'persen' ? persen(Number(b[k.kunci]) || 0, 1) : nilaiMentah(k, b[k.kunci]);
      if (k.sub) o[`${k.kunci}__sub`] = b[k.sub] ? String(b[k.sub]).replace(/ · —$/, '') : null;
    }
    return o;
  });
  await unduhExcelStandar({
    nama: 'TanyaBluebook',
    akhiran: t.namaFile.replace(/^tanya-?/, ''),
    sheet: [{
      nama: 'Jawaban',
      judul: teksAman(t.judul),
      keterangan: [pertanyaan ? `Pertanyaan: "${pertanyaan}"` : null, [t.angkaUtama, t.keterangan].filter(Boolean).join(' · ') || null, ...(t.ringkas ?? []).map((r) => `${r.label}: ${r.nilai}`)].filter(Boolean) as string[],
      kolom: kolomX,
      baris,
      kosong: t.kosong,
      catatan: t.catatan,
    }],
  });
}

export async function unduhPdf(t: JawabTabel, pertanyaan?: string) {
  const { doc, autoTable } = await buatDokumen('landscape');
  const kol = kolomPakai(t);
  let y = await kopInternal(doc, {
    judul: t.judul,
    sub: `Tanya Bluebook · ${NAMA_KANTOR}`,
    kanan: [t.keterangan ?? '', `${t.baris.length.toLocaleString('id-ID')} baris`].filter(Boolean),
  });
  if (pertanyaan) y = paragraf(doc, `Pertanyaan: "${pertanyaan}"`, y, { ukuran: 9, warna: WARNA.abu });
  if (t.ringkas?.length || t.angkaUtama) {
    y = kartuAngka(doc, y, [
      ...(t.angkaUtama ? [{ label: 'Hasil', nilai: t.angkaUtama }] : []),
      ...(t.ringkas ?? []).slice(0, t.angkaUtama ? 4 : 5).map((r) => ({ label: r.label, nilai: String(r.nilai) })),
    ], 18);
  }
  if (!t.baris.length) {
    y = kotakKosong(doc, y, t.kosong ?? 'Tidak ada data yang cocok dengan pertanyaan ini.');
  } else {
    autoTable(doc, {
      ...gayaTabel(t.judul),
      startY: y,
      head: [kol.map((k) => k.label)],
      body: t.baris.map((b) => kol.map((k) => {
        const utama = teksAman(nilaiTeks(k, b[k.kunci]));
        const sub = k.sub && b[k.sub] ? teksAman(String(b[k.sub]).replace(/ · —$/, '')) : '';
        return sub ? `${utama}\n${sub}` : utama;
      })),
      columnStyles: Object.fromEntries(kol.map((k, i) => [i, { halign: k.jenis === 'uang' || k.jenis === 'angka' || k.jenis === 'persen' ? 'right' : 'left' }])),
    });
    y = posisiAkhir(doc) + 6;
  }
  (t.catatan ?? []).forEach((c) => { y = paragraf(doc, c, y, { ukuran: 8, warna: WARNA.abu }); });
  kakiHalaman(doc, `Tanya Bluebook — ${t.judul}`);
  doc.save(namaBerkas('TanyaBluebook', t.namaFile.replace(/^tanya-?/, ''), 'pdf'));
}

export { nilaiTeks };
