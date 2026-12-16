import type { ExecutiveKPI } from '@/pages/executive/ExecutiveDashboardPage';
import { formatRupiah, formatPersen, formatAngka, formatDesimal } from '@/lib/uang';
import { unduhExcel, namaBerkas, type SheetExcel } from '@/lib/ekspor/excel';
import { buatDokumen, kopInternal, judulBagian, kartuAngka, gayaTabel, kotakKosong, kakiHalaman, posisiAkhir, teksAman, WARNA, M, type RGB } from '@/lib/ekspor/pdf';

const NAMA_KOL: Record<number, string> = { 1: 'Lancar', 2: 'DPK', 3: 'Kurang Lancar', 4: 'Diragukan', 5: 'Macet' };

/** Kalimat ringkasan yang sama dengan kartu "Ringkasan periode ini" di layar. */
export const ringkasanExecutive = (k: ExecutiveKPI): { nada: 'baik' | 'waspada' | 'netral'; teks: string }[] => {
  const out: { nada: 'baik' | 'waspada' | 'netral'; teks: string }[] = [];
  if (k.pembanding) out.push({ nada: k.growthBaki >= 0 ? 'baik' : 'waspada', teks: `Baki debet ${k.growthBaki >= 0 ? 'tumbuh' : 'turun'} ${formatRupiah(Math.abs(k.growthBaki))} (${formatPersen(Math.abs(k.growthBakiPct))}) sejak ${k.pembanding}.` });
  if (k.nplPrevRatio !== null && k.pembanding) {
    const d = k.nplRatio - k.nplPrevRatio;
    out.push({ nada: d <= 0 ? 'baik' : 'waspada', teks: `NPL ${formatPersen(k.nplRatio)}, ${d <= 0 ? 'membaik' : 'memburuk'} ${formatDesimal(Math.abs(d), 2)} poin dari ${formatPersen(k.nplPrevRatio)}${k.nplRatio <= 2 ? ' — masih di bawah batas 2%.' : ' — di atas batas aman 2%.'}` });
  } else out.push({ nada: k.nplRatio <= 2 ? 'baik' : 'waspada', teks: `NPL ${formatPersen(k.nplRatio)} dari ${formatAngka(k.totalDebitur)} debitur.` });
  if ((k.memburuk?.count ?? 0) || (k.membaik?.count ?? 0)) out.push({ nada: (k.memburuk?.count ?? 0) > (k.membaik?.count ?? 0) ? 'waspada' : 'netral', teks: `${formatAngka(k.memburuk?.count ?? 0)} rekening turun kolektibilitas (baki ${formatRupiah(k.memburuk?.baki ?? 0)}), ${formatAngka(k.membaik?.count ?? 0)} membaik.` });
  if (k.kol1Menunggak?.length) out.push({ nada: 'waspada', teks: `${formatAngka(k.kol1Menunggak.length)} debitur masih KOL 1 tetapi sudah menunggak — perlu ditagih sebelum turun ke KOL 2.` });
  out.push({ nada: 'netral', teks: `${formatAngka(k.cairCount)} fasilitas baru cair (${formatRupiah(k.cairBaki)}), ${formatAngka(k.lunasCount)} lunas/tutup. 10 debitur terbesar memegang ${formatPersen(k.konsentrasiTop10 ?? 0)} baki.` });
  return out;
};

/* ------------------------------------------------------------------ Excel */

export const exportExecutiveExcel = async (k: ExecutiveKPI) => {
  const ket = [`Periode MLF ${k.periode}${k.pembanding ? ` · pembanding ${k.pembanding}` : ''}`, `Cakupan: ${k.cabang}`];
  const sheet: SheetExcel[] = [
    {
      nama: 'Kolektibilitas', judul: 'Komposisi kolektibilitas', keterangan: ket,
      kolom: [{ judul: 'KOL', kunci: 'kol', jenis: 'kol' }, { judul: 'Keterangan', kunci: 'nama' }, { judul: 'Debitur', kunci: 'count', jenis: 'angka', total: true }, { judul: 'Baki Debet', kunci: 'baki', jenis: 'rupiah', total: true }, { judul: 'Tunggakan', kunci: 'tunggakan', jenis: 'rupiah', total: true }, { judul: 'Porsi', kunci: 'share', jenis: 'persen' }],
      baris: k.kolData.map((d) => ({ ...d, nama: NAMA_KOL[d.kol] ?? d.name })),
    },
    {
      nama: 'Perpindahan KOL', judul: 'Perpindahan kolektibilitas', keterangan: [...ket, 'Rekening yang ada di kedua periode'],
      kolom: [{ judul: 'Dari KOL', kunci: 'dari', jenis: 'kol' }, { judul: 'Ke KOL', kunci: 'ke', jenis: 'kol' }, { judul: 'Arah', kunci: 'arah' }, { judul: 'Rekening', kunci: 'count', jenis: 'angka', total: true }, { judul: 'Baki Debet', kunci: 'baki', jenis: 'rupiah', total: true }],
      baris: (k.migrasi ?? []).filter((m) => m.dari !== m.ke).map((m) => ({ ...m, arah: m.ke > m.dari ? 'Memburuk' : 'Membaik' })),
      kosong: k.pembanding ? 'Tidak ada perpindahan kolektibilitas.' : 'Butuh MLF pembanding untuk menghitung perpindahan.',
    },
    {
      nama: 'KOL1 Menunggak', judul: 'Peringatan dini: KOL 1 tetapi menunggak', keterangan: ket,
      kolom: [{ judul: 'No', kunci: 'no', jenis: 'angka' }, { judul: 'Nama Debitur', kunci: 'nama' }, { judul: 'No. Loan', kunci: 'loan', jenis: 'kode' }, { judul: 'Baki Debet', kunci: 'baki', jenis: 'rupiah', total: true }, { judul: 'Tunggakan', kunci: 'tunggakan', jenis: 'rupiah', total: true }],
      baris: (k.kol1Menunggak ?? []).map((d, i) => ({ ...d, no: i + 1 })),
      kosong: 'Tidak ada debitur KOL 1 yang menunggak.',
    },
    {
      nama: 'Jatuh Tempo 90 Hari', judul: 'Kredit jatuh tempo 90 hari ke depan', keterangan: ket,
      kolom: [{ judul: 'No', kunci: 'no', jenis: 'angka' }, { judul: 'Nama Debitur', kunci: 'nama' }, { judul: 'No. Loan', kunci: 'loan', jenis: 'kode' }, { judul: 'KOL', kunci: 'kol', jenis: 'kol' }, { judul: 'Jatuh Tempo', kunci: 'tanggal', jenis: 'tanggal' }, { judul: 'Baki Debet', kunci: 'baki', jenis: 'rupiah', total: true }],
      baris: (k.jatuhTempo ?? []).map((d, i) => ({ ...d, no: i + 1 })),
      kosong: 'Tidak ada kredit yang jatuh tempo dalam 90 hari.',
    },
    {
      nama: 'Per Cabang', judul: 'Kinerja per cabang', keterangan: ket,
      kolom: [{ judul: 'Kode', kunci: 'code', jenis: 'kode' }, { judul: 'Cabang', kunci: 'name' }, { judul: 'Debitur', kunci: 'count', jenis: 'angka', total: true }, { judul: 'Baki Debet', kunci: 'baki', jenis: 'rupiah', total: true }, { judul: 'Tunggakan', kunci: 'tunggakan', jenis: 'rupiah', total: true }, { judul: 'NPL', kunci: 'nplRatio', jenis: 'persen' }],
      baris: k.branchData,
    },
    {
      nama: 'Per Produk', judul: 'Portofolio per produk', keterangan: ket,
      kolom: [{ judul: 'Produk', kunci: 'name' }, { judul: 'Debitur', kunci: 'count', jenis: 'angka', total: true }, { judul: 'Baki Debet', kunci: 'baki', jenis: 'rupiah', total: true }],
      baris: k.produkData,
    },
    {
      nama: 'Kinerja AO', judul: 'Kinerja Account Officer', keterangan: ket,
      kolom: [{ judul: 'Kode AO', kunci: 'ao', jenis: 'kode' }, { judul: 'Debitur', kunci: 'count', jenis: 'angka', total: true }, { judul: 'Baki Debet', kunci: 'baki', jenis: 'rupiah', total: true }, { judul: 'Tunggakan', kunci: 'tunggakan', jenis: 'rupiah', total: true }, { judul: 'NPL', kunci: 'nplRatio', jenis: 'persen' }],
      baris: k.aoData,
    },
    {
      nama: 'Top Tunggakan', judul: 'Debitur dengan tunggakan terbesar', keterangan: ket,
      kolom: [{ judul: 'No', kunci: 'no', jenis: 'angka' }, { judul: 'Nama Debitur', kunci: 'nama' }, { judul: 'No. Loan', kunci: 'loan', jenis: 'kode' }, { judul: 'KOL', kunci: 'kol', jenis: 'kol' }, { judul: 'Baki Debet', kunci: 'baki', jenis: 'rupiah', total: true }, { judul: 'Tunggakan', kunci: 'tunggakan', jenis: 'rupiah', total: true }],
      baris: k.topDebitur.map((d, i) => ({ ...d, no: i + 1 })),
    },
    {
      nama: 'Pipeline', judul: 'Loan pipeline (Simulasi Kredit)', keterangan: [`Konversi ke cair ${formatPersen(k.pipelineTotal.konversi)} · ${formatAngka(k.pipelineTotal.batal)} dibatalkan`],
      kolom: [{ judul: 'Tahap', kunci: 'label' }, { judul: 'Jumlah', kunci: 'count', jenis: 'angka', total: true }, { judul: 'Plafon', kunci: 'plafon', jenis: 'rupiah', total: true }],
      baris: k.pipeline,
    },
  ];
  await unduhExcel({
    nama: 'ExecutiveDashboard',
    akhiran: k.cabang,
    ringkasan: {
      judul: 'Executive Dashboard',
      keterangan: ket,
      baris: [
        ['Ringkasan', undefined],
        ...ringkasanExecutive(k).map((r, i) => [`${i + 1}.`, r.teks, 'teks'] as [string, unknown, 'teks']),
        ['Indikator utama', undefined],
        ['Outstanding / baki debet', k.totalBaki, 'rupiah'],
        ['Total plafon', k.totalPlafon, 'rupiah'],
        ['Total debitur', k.totalDebitur, 'angka'],
        ['Perubahan debitur', k.growthDebitur, 'angka'],
        ['Total tunggakan', k.totalTunggakan, 'rupiah'],
        ['   tunggakan pokok', k.totalTungpk, 'rupiah'],
        ['   tunggakan bunga', k.totalTungbg, 'rupiah'],
        ['Kualitas aset', undefined],
        ['NPL (KOL 3–5) nominal', k.nplBaki, 'rupiah'],
        ['NPL rasio', k.nplRatio, 'persen'],
        ['NPL periode lalu', k.nplPrevRatio ?? null, 'persen'],
        ['NPL jumlah debitur', k.nplCount, 'angka'],
        ['KKR (KOL 2–5) nominal', k.kkrBaki, 'rupiah'],
        ['KKR rasio', k.kkrRatio, 'persen'],
        ['DPK (KOL 2) nominal', k.dpkBaki, 'rupiah'],
        ['Ekstrakomtabel (rekening)', k.ekstraCount, 'angka'],
        ['Pertumbuhan', undefined],
        ['Pertumbuhan baki debet', k.growthBaki, 'rupiah'],
        ['Pertumbuhan baki debet (%)', k.growthBakiPct, 'persen'],
        ['Fasilitas baru cair', k.cairCount, 'angka'],
        ['Nominal baru cair', k.cairBaki, 'rupiah'],
        ['Fasilitas lunas / tutup', k.lunasCount, 'angka'],
        ['Nominal lunas / tutup', k.lunasBaki, 'rupiah'],
      ],
    },
    sheet,
  });
};

/* -------------------------------------------------------------------- PDF */

export const exportExecutivePDF = async (k: ExecutiveKPI) => {
  const { doc, autoTable } = await buatDokumen('landscape');
  const W = doc.internal.pageSize.getWidth();
  const JUDUL = 'Executive Dashboard';
  let y = await kopInternal(doc, {
    judul: JUDUL,
    sub: `Bankaltimtara · ${k.cabang}`,
    label: 'Pemimpin',
    kanan: [`Periode MLF ${k.periode}`, k.pembanding ? `Pembanding ${k.pembanding}` : 'Tanpa pembanding'],
  });

  // ringkasan kalimat
  y = judulBagian(doc, 'Ringkasan periode ini', y);
  y += 1;
  const nadaWarna: Record<string, RGB> = { baik: WARNA.hijau, waspada: WARNA.kuning, netral: WARNA.abu };
  const lebarKolom = (W - 2 * M - 8) / 2;
  const butir = ringkasanExecutive(k);
  let yKiri = y; let yKanan = y;
  butir.forEach((b, i) => {
    const kiri = i % 2 === 0;
    const x = kiri ? M : M + lebarKolom + 8;
    const yy = kiri ? yKiri : yKanan;
    doc.setFillColor(...nadaWarna[b.nada]);
    doc.circle(x + 1.2, yy - 1.1, 1.1, 'F');
    doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...WARNA.teks);
    const baris = doc.splitTextToSize(teksAman(b.teks), lebarKolom - 5);
    doc.text(baris, x + 4, yy);
    const naik = baris.length * 3.9 + 2.2;
    if (kiri) yKiri += naik; else yKanan += naik;
  });
  y = Math.max(yKiri, yKanan) + 2;

  y = kartuAngka(doc, y, [
    { label: 'Outstanding', nilai: formatRupiah(k.totalBaki), sub: `Plafon ${formatRupiah(k.totalPlafon)}` },
    { label: 'Debitur', nilai: formatAngka(k.totalDebitur), sub: `${k.growthDebitur >= 0 ? '+' : ''}${formatAngka(k.growthDebitur)} dari periode lalu` },
    { label: 'NPL (KOL 3-5)', nilai: formatPersen(k.nplRatio), sub: `${formatAngka(k.nplCount)} debitur · ${formatRupiah(k.nplBaki)}`, warna: k.nplRatio > 2 ? WARNA.merah : WARNA.hijau },
    { label: 'KKR (KOL 2-5)', nilai: formatPersen(k.kkrRatio), sub: formatRupiah(k.kkrBaki), warna: WARNA.kuning },
    { label: 'Pertumbuhan', nilai: formatPersen(k.growthBakiPct), sub: formatRupiah(k.growthBaki), warna: k.growthBaki >= 0 ? WARNA.hijau : WARNA.merah },
    { label: 'Tunggakan', nilai: formatRupiah(k.totalTunggakan), sub: `Pokok ${formatRupiah(k.totalTungpk)}`, warna: WARNA.merah },
  ], 22);

  const kanan = { halign: 'right' as const };
  const gaya = gayaTabel(JUDUL);

  y = judulBagian(doc, 'Komposisi kolektibilitas', y, { lanjutan: JUDUL, butuh: 40 });
  autoTable(doc, {
    ...gaya, startY: y,
    head: [['KOL', 'Keterangan', 'Debitur', 'Baki Debet', 'Tunggakan', 'Porsi']],
    body: k.kolData.map((d) => [String(d.kol), NAMA_KOL[d.kol] ?? d.name, formatAngka(d.count), formatRupiah(d.baki), formatRupiah(d.tunggakan), formatPersen(d.share)]),
    foot: [['', 'Total', formatAngka(k.totalDebitur), formatRupiah(k.totalBaki), formatRupiah(k.totalTunggakan), '100,00%']],
    columnStyles: { 0: { halign: 'center', cellWidth: 14 }, 2: kanan, 3: kanan, 4: kanan, 5: kanan },
    didParseCell: (d: any) => { if (d.section === 'body' && d.column.index === 0) { d.cell.styles.textColor = [255, 255, 255]; d.cell.styles.fillColor = ({ 1: [21, 128, 61], 2: [180, 83, 9], 3: [194, 65, 12], 4: [185, 28, 28], 5: [127, 29, 29] } as Record<number, RGB>)[Number(d.cell.raw)] ?? WARNA.abu; d.cell.styles.fontStyle = 'bold'; } },
  });
  y = posisiAkhir(doc) + 8;

  y = judulBagian(doc, 'Perpindahan kolektibilitas', y, { lanjutan: JUDUL, keterangan: k.pembanding ? `dibanding ${k.pembanding}` : undefined });
  const pindah = (k.migrasi ?? []).filter((m) => m.dari !== m.ke).sort((a, b) => b.baki - a.baki);
  if (!pindah.length) y = kotakKosong(doc, y, k.pembanding ? 'Tidak ada rekening yang berpindah kolektibilitas.' : 'Butuh MLF pembanding untuk menghitung perpindahan.');
  else {
    autoTable(doc, {
      ...gaya, startY: y,
      head: [['Dari', 'Ke', 'Arah', 'Rekening', 'Baki Debet']],
      body: pindah.map((m) => [`KOL ${m.dari}`, `KOL ${m.ke}`, m.ke > m.dari ? 'Memburuk' : 'Membaik', formatAngka(m.count), formatRupiah(m.baki)]),
      columnStyles: { 3: kanan, 4: kanan },
      didParseCell: (d: any) => { if (d.section === 'body' && d.column.index === 2) { d.cell.styles.textColor = d.cell.raw === 'Memburuk' ? WARNA.merah : WARNA.hijau; d.cell.styles.fontStyle = 'bold'; } },
    });
    y = posisiAkhir(doc) + 8;
  }

  const daftarPeringatan = (judul: string, ket: string, kepala: string[], isi: string[][], kosong: string, kolKanan: number[]) => {
    y = judulBagian(doc, judul, y, { lanjutan: JUDUL, keterangan: ket });
    if (!isi.length) { y = kotakKosong(doc, y, kosong); return; }
    autoTable(doc, { ...gaya, startY: y, head: [kepala], body: isi, columnStyles: Object.fromEntries(kolKanan.map((c) => [c, kanan])) });
    y = posisiAkhir(doc) + 8;
  };
  daftarPeringatan('Peringatan dini: KOL 1 tetapi menunggak', `${formatAngka(k.kol1Menunggak?.length ?? 0)} debitur`, ['No', 'Nama Debitur', 'No. Loan', 'Baki Debet', 'Tunggakan'],
    (k.kol1Menunggak ?? []).slice(0, 15).map((d, i) => [String(i + 1), d.nama, d.loan, formatRupiah(d.baki), formatRupiah(d.tunggakan)]), 'Tidak ada debitur KOL 1 yang menunggak.', [0, 3, 4]);
  daftarPeringatan('Jatuh tempo 90 hari ke depan', 'peluang perpanjangan / top up', ['No', 'Nama Debitur', 'No. Loan', 'KOL', 'Jatuh Tempo', 'Baki Debet'],
    (k.jatuhTempo ?? []).slice(0, 15).map((d, i) => [String(i + 1), d.nama, d.loan, String(d.kol), d.tanggal, formatRupiah(d.baki)]), 'Tidak ada kredit yang jatuh tempo dalam 90 hari.', [0, 3, 5]);
  daftarPeringatan('Debitur dengan tunggakan terbesar', '10 teratas', ['No', 'Nama Debitur', 'No. Loan', 'KOL', 'Baki Debet', 'Tunggakan'],
    k.topDebitur.map((d, i) => [String(i + 1), d.nama, d.loan, String(d.kol), formatRupiah(d.baki), formatRupiah(d.tunggakan)]), 'Tidak ada tunggakan.', [0, 3, 4, 5]);
  daftarPeringatan('Kinerja Account Officer', '', ['Kode AO', 'Debitur', 'Baki Debet', 'Tunggakan', 'NPL'],
    k.aoData.map((a) => [a.ao, formatAngka(a.count), formatRupiah(a.baki), formatRupiah(a.tunggakan), formatPersen(a.nplRatio)]), 'Belum ada data AO.', [1, 2, 3, 4]);
  daftarPeringatan('Portofolio per produk', '', ['Produk', 'Debitur', 'Baki Debet'],
    k.produkData.map((p) => [p.name, formatAngka(p.count), formatRupiah(p.baki)]), 'Belum ada data produk.', [1, 2]);
  daftarPeringatan('Loan pipeline & mutasi fasilitas', `konversi ke cair ${formatPersen(k.pipelineTotal.konversi)}`, ['Uraian', 'Jumlah', 'Nominal'],
    [
      ...k.pipeline.map((p) => [`Pipeline — ${p.label}`, formatAngka(p.count), formatRupiah(p.plafon)]),
      ['Pipeline dibatalkan', formatAngka(k.pipelineTotal.batal), '-'],
      ['Baru cair periode berjalan', formatAngka(k.cairCount), formatRupiah(k.cairBaki)],
      ['Lunas / ditutup', formatAngka(k.lunasCount), formatRupiah(k.lunasBaki)],
      ['Ekstrakomtabel', formatAngka(k.ekstraCount), formatRupiah(k.ekstraBaki)],
    ], '', [1, 2]);

  kakiHalaman(doc, JUDUL);
  doc.save(namaBerkas('ExecutiveDashboard', k.cabang, 'pdf'));
};
