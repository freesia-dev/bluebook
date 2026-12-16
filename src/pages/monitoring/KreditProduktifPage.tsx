import { unduhExcel, namaBerkas } from '@/lib/ekspor/excel';
import { buatDokumen, kopInternal, kartuAngka, judulBagian, gayaTabel, kotakKosong, kakiHalaman, kepalaLanjutan, posisiAkhir, WARNA, M } from '@/lib/ekspor/pdf';
import { formatPersen } from '@/lib/uang';
import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { FileSpreadsheet, FileDown, TrendingUp, Users, Wallet, AlertTriangle, Percent, CalendarClock, ExternalLink } from 'lucide-react';
import { useMLFUploads, useMLFDataByBranch, type MLFRow } from '@/hooks/use-mlf-data';
import { useMLFArrears, fmtHariTunggak } from '@/hooks/use-mlf-arrears';

import { fmtIDR, fmtNum, KOL_LABEL, KOL_COLOR, kolDisplay } from '@/lib/mlf-utils';
import {
  getUnit,
  isProduktif,
  jenisProduktif,
  getJangkaWaktuBulan,
  getAngsuranPokok,
  UNIT_LABEL,
  type UnitKredit,
} from '@/lib/produktif-utils';
import { LaporanPipelineContent } from '@/pages/monitoring/LaporanPipelinePage';
import { cn } from '@/lib/utils';

const hexToRgbLocal = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};

interface UnitAgg {
  count: number;
  plafon: number;
  baki: number;
  tunggakan: number;
  angsuran: number;
  npl: number;
  nplCount: number;
  modalKerja: number;
  investasi: number;
  kolCounts: Record<number, number>;
}

const emptyAgg = (): UnitAgg => ({
  count: 0, plafon: 0, baki: 0, tunggakan: 0, angsuran: 0,
  npl: 0, nplCount: 0, modalKerja: 0, investasi: 0, kolCounts: {},
});

const aggregate = (rows: (MLFRow & { _unit: UnitKredit; _angsuran: number; _jw: number })[]): UnitAgg => {
  const a = emptyAgg();
  rows.forEach((r) => {
    const k = Number(r.kol) || 0;
    const tung = (Number(r.tungpk) || 0) + (Number(r.tungbg) || 0);
    a.count += 1;
    a.plafon += Number(r.pla) || 0;
    a.baki += Number(r.baki) || 0;
    a.tunggakan += tung;
    a.angsuran += r._angsuran;
    if (k >= 3) { a.npl += Number(r.baki) || 0; a.nplCount += 1; }
    if (jenisProduktif(r) === 'Modal Kerja') a.modalKerja += 1;
    else if (jenisProduktif(r) === 'Investasi') a.investasi += 1;
    a.kolCounts[k] = (a.kolCounts[k] || 0) + 1;
  });
  return a;
};

const KreditProduktifPage: React.FC = () => {
  const { data: uploads = [] } = useMLFUploads();
  const [selectedUpload, setSelectedUpload] = useState<string | undefined>(undefined);
  const [includeEkstrakom, setIncludeEkstrakom] = useState(false);
  const [activeUnit, setActiveUnit] = useState<'telihan' | 'meranti'>('telihan');
  const [search, setSearch] = useState('');
  const [kolFilter, setKolFilter] = useState<string>('all');
  const [searchParams, setSearchParams] = useSearchParams();
  const mainTab = searchParams.get('tab') === 'laporan' ? 'laporan' : 'produktif';
  const setMainTab = (v: string) => setSearchParams(v === 'laporan' ? { tab: 'laporan' } : {}, { replace: true });

  useEffect(() => {
    if (!selectedUpload && uploads.length > 0) setSelectedUpload(uploads[0].id);
  }, [uploads, selectedUpload]);

  const { data: allRows = [], isLoading } = useMLFDataByBranch(selectedUpload, '143');
  const selectedUploadInfo = uploads.find((u) => u.id === selectedUpload);
  const {
    data: arrearsMap,
    isLoading: arrearsLoading,
    isError: arrearsError,
  } = useMLFArrears('143', selectedUploadInfo?.jobdate);
  /** Tanda pengganti saat riwayat tunggakan belum siap — supaya "—" tidak
   *  berarti tiga hal sekaligus: kosong, sedang dihitung, atau gagal. */
  const tandaArrears = arrearsLoading ? 'menghitung…' : arrearsError ? 'gagal dimuat' : null;


  // Enrich + filter Produktif
  const produktifRows = useMemo(() => {
    return allRows
      .filter(isProduktif)
      .filter((r) => includeEkstrakom || (Number(r.kol) || 0) !== 0)
      .map((r) => ({
        ...r,
        _unit: getUnit(r),
        _jw: getJangkaWaktuBulan(r),
        _angsuran: getAngsuranPokok(r),
      }));
  }, [allRows, includeEkstrakom]);

  const telihanRows = useMemo(() => produktifRows.filter((r) => r._unit === 'telihan'), [produktifRows]);
  const merantiRows = useMemo(() => produktifRows.filter((r) => r._unit === 'meranti'), [produktifRows]);
  const unknownRows = useMemo(() => produktifRows.filter((r) => r._unit === 'unknown'), [produktifRows]);
  const missingDate = useMemo(
    () => produktifRows.length > 0 && produktifRows.every((r) => !(r as any).date),
    [produktifRows],
  );

  const telihanAgg = useMemo(() => aggregate(telihanRows), [telihanRows]);
  const merantiAgg = useMemo(() => aggregate(merantiRows), [merantiRows]);

  const rowsForActive = activeUnit === 'telihan' ? telihanRows : merantiRows;
  const aggForActive = activeUnit === 'telihan' ? telihanAgg : merantiAgg;

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rowsForActive.filter((r) => {
      if (kolFilter !== 'all' && String(Number(r.kol) || 0) !== kolFilter) return false;
      if (!q) return true;
      return (
        (r.l0name || '').toLowerCase().includes(q) ||
        (r.l0lnno || '').toLowerCase().includes(q) ||
        (r.l0narr || '').toLowerCase().includes(q) ||
        (r.lytitl || '').toLowerCase().includes(q) ||
        (r.l0usid || '').toLowerCase().includes(q)
      );
    });
  }, [rowsForActive, search, kolFilter]);

  const nplRatioTelihan = telihanAgg.baki > 0 ? (telihanAgg.npl / telihanAgg.baki) * 100 : 0;
  const nplRatioMeranti = merantiAgg.baki > 0 ? (merantiAgg.npl / merantiAgg.baki) * 100 : 0;

  const compareData = [
    {
      metric: 'Debitur',
      Telihan: telihanAgg.count,
      Meranti: merantiAgg.count,
    },
    {
      metric: 'NPL (debitur)',
      Telihan: telihanAgg.nplCount,
      Meranti: merantiAgg.nplCount,
    },
    {
      metric: 'Modal Kerja',
      Telihan: telihanAgg.modalKerja,
      Meranti: merantiAgg.modalKerja,
    },
    {
      metric: 'Investasi',
      Telihan: telihanAgg.investasi,
      Meranti: merantiAgg.investasi,
    },
  ];

  const totalProduktif = telihanAgg.count + merantiAgg.count + unknownRows.length;
  const shareTelihan = totalProduktif > 0 ? (telihanAgg.count / totalProduktif) * 100 : 0;
  const shareMeranti = totalProduktif > 0 ? (merantiAgg.count / totalProduktif) * 100 : 0;

  // ================= EXPORT =================


  const periodeTeks = selectedUploadInfo ? format(new Date(selectedUploadInfo.jobdate), 'dd MMMM yyyy', { locale: idLocale }) : '-';
  const barisDetail = () => filteredRows.map((r, idx) => {
    const ar = arrearsMap?.get(r.l0lnno || '');
    const tung = (Number(r.tungpk) || 0) + (Number(r.tungbg) || 0);
    return {
      no: idx + 1, loan: r.l0lnno, nama: r.l0name, pk: r.l0narr, produk: r.lytitl, jenis: jenisProduktif(r),
      plafon: Number(r.pla) || 0, baki: Number(r.baki) || 0, tunggakan: tung, jw: r._jw || 0, angsuran: r._angsuran || 0,
      kol: Number(r.kol) || 0, ao: r.l0usid, mulai: (r as any).date || null, jt: r.date1 || null,
      hari: tung > 0 && ar?.hariTunggak != null ? ar.hariTunggak : null,
      bayar: ar?.lastPaymentDate || null, nominalBayar: ar?.lastPaymentAmount || null,
    };
  });

  const handleExportExcel = async () => {
    const nplPct = aggForActive.baki > 0 ? (aggForActive.npl / aggForActive.baki) * 100 : 0;
    const ket = [`Unit ${UNIT_LABEL[activeUnit]} · periode MLF ${periodeTeks}`, 'Kredit produktif = Modal Kerja dan Investasi (kolom group2 MLF)'];
    await unduhExcel({
      nama: 'KreditProduktif',
      akhiran: `${UNIT_LABEL[activeUnit]}_${selectedUploadInfo?.jobdate ?? ''}`,
      ringkasan: {
        judul: `Laporan Kredit Produktif — Unit ${UNIT_LABEL[activeUnit]}`,
        keterangan: ket,
        baris: [
          ['Portofolio', undefined],
          ['Debitur produktif', aggForActive.count, 'angka'],
          ['   modal kerja', aggForActive.modalKerja, 'angka'],
          ['   investasi', aggForActive.investasi, 'angka'],
          ['Total plafon', aggForActive.plafon, 'rupiah'],
          ['Total outstanding', aggForActive.baki, 'rupiah'],
          ['Angsuran pokok per bulan', aggForActive.angsuran, 'rupiah'],
          ['Kualitas', undefined],
          ['Total tunggakan', aggForActive.tunggakan, 'rupiah'],
          ['NPL (KOL 3–5) outstanding', aggForActive.npl, 'rupiah'],
          ['NPL debitur', aggForActive.nplCount, 'angka'],
          ['NPL rasio', nplPct, 'persen'],
          ['Perbandingan unit', undefined],
          ['Telihan: debitur / outstanding', `${fmtNum(telihanAgg.count)} debitur · ${fmtIDR(telihanAgg.baki)}`, 'teks'],
          ['Meranti: debitur / outstanding', `${fmtNum(merantiAgg.count)} debitur · ${fmtIDR(merantiAgg.baki)}`, 'teks'],
        ],
      },
      sheet: [{
        nama: `Debitur ${UNIT_LABEL[activeUnit]}`,
        judul: `Detail debitur kredit produktif — Unit ${UNIT_LABEL[activeUnit]}`,
        keterangan: ket,
        kolom: [
          { judul: 'No', kunci: 'no', jenis: 'angka' }, { judul: 'Nomor Loan', kunci: 'loan', jenis: 'kode' }, { judul: 'Nama Debitur', kunci: 'nama' },
          { judul: 'Nomor PK', kunci: 'pk', jenis: 'kode' }, { judul: 'Produk', kunci: 'produk' }, { judul: 'Jenis', kunci: 'jenis' },
          { judul: 'Plafon', kunci: 'plafon', jenis: 'rupiah', total: true }, { judul: 'Outstanding', kunci: 'baki', jenis: 'rupiah', total: true },
          { judul: 'Tunggakan', kunci: 'tunggakan', jenis: 'rupiah', total: true }, { judul: 'Jangka Waktu (bln)', kunci: 'jw', jenis: 'angka' },
          { judul: 'Angsuran Pokok/bln', kunci: 'angsuran', jenis: 'rupiah', total: true }, { judul: 'KOL', kunci: 'kol', jenis: 'kol' },
          { judul: 'AO', kunci: 'ao', jenis: 'kode' }, { judul: 'Tanggal Mulai', kunci: 'mulai', jenis: 'tanggal' }, { judul: 'Jatuh Tempo', kunci: 'jt', jenis: 'tanggal' },
          { judul: 'Hari Tunggak', kunci: 'hari', jenis: 'angka' }, { judul: 'Bayar Terakhir', kunci: 'bayar', jenis: 'tanggal' },
          { judul: 'Nominal Bayar Terakhir', kunci: 'nominalBayar', jenis: 'rupiah' },
        ],
        baris: barisDetail(),
        kosong: `Belum ada debitur kredit produktif di unit ${UNIT_LABEL[activeUnit]} pada MLF ini.`,
      }],
    });
  };

  const handleExportPDF = async () => {
    const { doc, autoTable } = await buatDokumen('landscape');
    const JUDUL = `Laporan Kredit Produktif — ${UNIT_LABEL[activeUnit]}`;
    const pageW = doc.internal.pageSize.getWidth();
    const kanan = { halign: 'right' as const };
    const gaya = gayaTabel(JUDUL);
    let y = await kopInternal(doc, {
      judul: 'Laporan Kredit Produktif',
      sub: 'Bankaltimtara KCP Telihan (143) · Modal Kerja & Investasi',
      label: `Unit ${UNIT_LABEL[activeUnit]}`,
      kanan: [`Periode MLF ${periodeTeks}`],
    });

    const nplPct = aggForActive.baki > 0 ? (aggForActive.npl / aggForActive.baki) * 100 : 0;
    const tungPct = aggForActive.baki > 0 ? (aggForActive.tunggakan / aggForActive.baki) * 100 : 0;
    const otherUnitAgg = activeUnit === 'telihan' ? merantiAgg : telihanAgg;
    const share = totalProduktif > 0 ? (aggForActive.count / totalProduktif) * 100 : 0;
    y = kartuAngka(doc, y, [
      { label: 'Debitur produktif', nilai: fmtNum(aggForActive.count), sub: `${formatPersen(share, 1)} dari total · MK ${fmtNum(aggForActive.modalKerja)} · Inv ${fmtNum(aggForActive.investasi)}` },
      { label: 'Outstanding', nilai: fmtIDR(aggForActive.baki), sub: `Plafon ${fmtIDR(aggForActive.plafon)}`, warna: WARNA.hijau },
      { label: 'NPL (KOL 3-5)', nilai: formatPersen(nplPct, 2), sub: `${fmtNum(aggForActive.nplCount)} debitur · ${fmtIDR(aggForActive.npl)}`, warna: nplPct > 2 ? WARNA.merah : WARNA.hijau },
      { label: 'Tunggakan', nilai: fmtIDR(aggForActive.tunggakan), sub: `${formatPersen(tungPct, 2)} dari OS · angsuran/bln ${fmtIDR(aggForActive.angsuran)}`, warna: WARNA.kuning },
    ]);

    if (!aggForActive.count) {
      y = kotakKosong(doc, y, `Belum ada debitur kredit produktif di unit ${UNIT_LABEL[activeUnit]} pada MLF ${periodeTeks}.`);
    } else {
      y = judulBagian(doc, 'Distribusi kolektibilitas', y);
      const kolEntries = [0, 1, 2, 3, 4, 5].map((k) => ({ k, count: aggForActive.kolCounts[k] || 0 })).filter((d) => d.count > 0);
      const maxKol = Math.max(...kolEntries.map((d) => d.count), 1);
      kolEntries.forEach((d, i) => {
        const ry = y + i * 7;
        const color = hexToRgbLocal((KOL_COLOR[d.k] || '#94a3b8').replace('#', ''));
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...WARNA.teks);
        doc.text(`KOL ${kolDisplay(d.k)}  ${KOL_LABEL[d.k] || ''}`, M, ry + 4.2);
        const bx = M + 48; const bw = pageW - 2 * M - 48 - 30;
        doc.setFillColor(...WARNA.latar); doc.roundedRect(bx, ry + 1, bw, 4, 1, 1, 'F');
        doc.setFillColor(color[0], color[1], color[2]); doc.roundedRect(bx, ry + 1, Math.max((d.count / maxKol) * bw, 0.6), 4, 1, 1, 'F');
        doc.text(`${fmtNum(d.count)} debitur`, bx + bw + 2, ry + 4.2);
      });
      y += kolEntries.length * 7 + 4;
    }

    y = judulBagian(doc, 'Perbandingan unit', y, { lanjutan: JUDUL });
    const nplLain = otherUnitAgg.baki > 0 ? (otherUnitAgg.npl / otherUnitAgg.baki) * 100 : 0;
    autoTable(doc, {
      ...gaya, startY: y,
      head: [['Unit', 'Debitur', 'Outstanding', 'Tunggakan', 'NPL', 'Angsuran pokok / bln']],
      body: [
        [UNIT_LABEL[activeUnit], fmtNum(aggForActive.count), fmtIDR(aggForActive.baki), fmtIDR(aggForActive.tunggakan), formatPersen(nplPct, 2), fmtIDR(aggForActive.angsuran)],
        [activeUnit === 'telihan' ? 'Meranti' : 'Telihan', fmtNum(otherUnitAgg.count), fmtIDR(otherUnitAgg.baki), fmtIDR(otherUnitAgg.tunggakan), formatPersen(nplLain, 2), fmtIDR(otherUnitAgg.angsuran)],
      ],
      columnStyles: { 1: kanan, 2: kanan, 3: kanan, 4: kanan, 5: kanan },
      didParseCell: (d: any) => { if (d.section === 'body' && d.row.index === 0) d.cell.styles.fontStyle = 'bold'; },
    });
    y = posisiAkhir(doc) + 8;

    const topTung = [...filteredRows]
      .map((r) => ({ ...r, _tung: (Number(r.tungpk) || 0) + (Number(r.tungbg) || 0) }))
      .filter((r) => r._tung > 0)
      .sort((a, b) => b._tung - a._tung)
      .slice(0, 10);
    y = judulBagian(doc, 'Tunggakan terbesar', y, { lanjutan: JUDUL, keterangan: '10 teratas' });
    if (!topTung.length) y = kotakKosong(doc, y, 'Tidak ada debitur kredit produktif yang menunggak.');
    else {
      autoTable(doc, {
        ...gaya, startY: y,
        head: [['No', 'Nama Debitur', 'Nomor Loan', 'Jenis', 'KOL', 'Outstanding', 'Tunggakan', 'AO']],
        body: topTung.map((r, i) => [String(i + 1), r.l0name || '-', r.l0lnno || '-', jenisProduktif(r), kolDisplay(Number(r.kol) || 0), fmtIDR(Number(r.baki) || 0), fmtIDR(r._tung), r.l0usid || '-']),
        columnStyles: { 0: { halign: 'center', cellWidth: 9 }, 4: { halign: 'center' }, 5: kanan, 6: { halign: 'right', textColor: WARNA.kuning, fontStyle: 'bold' } },
      });
      y = posisiAkhir(doc) + 8;
    }

    if (filteredRows.length) {
      doc.addPage();
      kepalaLanjutan(doc, JUDUL, `${fmtNum(filteredRows.length)} debitur`);
      autoTable(doc, {
        ...gaya, startY: 18,
        styles: { ...gaya.styles, fontSize: 7, cellPadding: 1.3 },
        headStyles: { ...gaya.headStyles, fontSize: 7.2, halign: 'center' },
        head: [['No', 'Nomor Loan', 'Nama', 'Nomor PK', 'Jenis', 'Plafon', 'Outstanding', 'Tunggakan', 'JW (bln)', 'Angs. Pokok/bln', 'KOL', 'Jatuh Tempo', 'Hari Tunggak', 'Bayar Terakhir', 'Nominal Bayar']],
        body: barisDetail().map((r) => [
          String(r.no), r.loan || '-', r.nama || '-', r.pk || '-', r.jenis, fmtIDR(r.plafon), fmtIDR(r.baki), fmtIDR(r.tunggakan), fmtNum(r.jw), fmtIDR(r.angsuran),
          kolDisplay(r.kol), r.jt ? format(new Date(r.jt), 'dd/MM/yy') : '-', r.hari != null ? `${fmtNum(r.hari)} hr` : '-',
          r.bayar ? format(new Date(r.bayar), 'dd/MM/yy') : '-', r.nominalBayar ? fmtIDR(r.nominalBayar) : '-',
        ]),
        columnStyles: {
          0: { halign: 'center', cellWidth: 8 }, 1: { cellWidth: 18 }, 2: { cellWidth: 32 }, 3: { cellWidth: 32 }, 4: { cellWidth: 14, halign: 'center' },
          5: { cellWidth: 20, halign: 'right' }, 6: { cellWidth: 20, halign: 'right' }, 7: { cellWidth: 20, halign: 'right' }, 8: { cellWidth: 10, halign: 'center' },
          9: { cellWidth: 20, halign: 'right' }, 10: { cellWidth: 9, halign: 'center', fontStyle: 'bold' }, 11: { cellWidth: 14, halign: 'center' },
          12: { cellWidth: 14, halign: 'center' }, 13: { cellWidth: 16, halign: 'center' }, 14: { cellWidth: 20, halign: 'right' },
        },
        didParseCell: (data: any) => {
          if (data.section === 'body' && data.column.index === 10) {
            const v = Number(data.cell.raw === 'E' ? 0 : data.cell.raw);
            if (v >= 3) { data.cell.styles.textColor = WARNA.merah; data.cell.styles.fontStyle = 'bold'; }
            else if (v === 2) data.cell.styles.textColor = WARNA.kuning;
          }
        },
      });
    }

    kakiHalaman(doc, JUDUL);
    doc.save(namaBerkas('KreditProduktif', `${UNIT_LABEL[activeUnit]}_${selectedUploadInfo?.jobdate ?? ''}`, 'pdf'));
  };

  return (
    <MainLayout>
      <PageHeader
        title="Laporan Kredit"
        description={
          mainTab === 'laporan'
            ? 'Booking, Run Off, dan Paid Off per minggu — bahan pengisian portal Weekly Pipeline.'
            : 'Pemisahan debitur kredit produktif (Modal Kerja & Investasi) Capem 143 Telihan berdasarkan Unit Telihan vs Meranti (dari nomor PK di MLF).'
        }
      />

      <Tabs value={mainTab} onValueChange={setMainTab} className="mb-4">
        <TabsList>
          <TabsTrigger value="produktif">Kredit Produktif Unit</TabsTrigger>
          <TabsTrigger value="laporan">Laporan Pipeline</TabsTrigger>
        </TabsList>
      </Tabs>

      {mainTab === 'laporan' ? (
        <LaporanPipelineContent />
      ) : (
      <>
      {/* Controls */}
      <Card className="mb-4">
        <CardContent className="pt-6 flex flex-col md:flex-row md:items-end gap-4">
          <div className="flex-1 min-w-[240px]">
            <p className="text-xs text-muted-foreground mb-1 font-medium uppercase tracking-wide">Periode MLF</p>
            <Select value={selectedUpload} onValueChange={setSelectedUpload}>
              <SelectTrigger><SelectValue placeholder="Pilih periode" /></SelectTrigger>
              <SelectContent>
                {uploads.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {format(new Date(u.jobdate), 'dd MMMM yyyy', { locale: idLocale })} — {u.filename}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex items-center gap-3 p-3 rounded-lg border bg-muted/30">
            <Switch id="ekstra-toggle" checked={includeEkstrakom} onCheckedChange={setIncludeEkstrakom} />
            <Label htmlFor="ekstra-toggle" className="cursor-pointer text-sm">
              Sertakan Ekstrakomtabel
            </Label>
          </div>
        </CardContent>
      </Card>

      {uploads.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileSpreadsheet className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">Belum ada data MLF. Silakan upload terlebih dahulu.</p>
          </CardContent>
        </Card>
      ) : (
        <>
          {missingDate && (
            <div className="mb-4 p-3 rounded-lg border border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900 text-sm text-amber-900 dark:text-amber-100">
              <strong>Perhatian:</strong> File MLF pada periode ini belum memiliki kolom <code className="px-1 rounded bg-amber-100 dark:bg-amber-900/40">DATE</code> (tanggal mulai kredit), sehingga <em>Jangka Waktu</em> dan <em>Angsuran Pokok/bulan</em> tidak dapat dihitung. Silakan upload ulang file MLF (kolom DATE akan otomatis terbaca).
            </div>
          )}

          {/* KPI comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
            <MiniKPI icon={Users} title="Telihan" primary={fmtNum(telihanAgg.count)} sub={`${formatPersen(shareTelihan, 1)} · OS ${fmtIDR(telihanAgg.baki)} · Angs/bln ${fmtIDR(telihanAgg.angsuran)}`} tone="blue" />
            <MiniKPI icon={Users} title="Meranti" primary={fmtNum(merantiAgg.count)} sub={`${formatPersen(shareMeranti, 1)} · OS ${fmtIDR(merantiAgg.baki)} · Angs/bln ${fmtIDR(merantiAgg.angsuran)}`} tone="emerald" />
            <MiniKPI icon={TrendingUp} title="Perbandingan NPL" primary={`${formatPersen(nplRatioTelihan, 2)} vs ${formatPersen(nplRatioMeranti, 2)}`} sub={`Telihan vs Meranti · ${unknownRows.length} tanpa unit`} tone="amber" />
          </div>

          {/* Bar chart comparison */}
          <Card className="mb-4">
            <CardHeader>
              <CardTitle className="text-base">Perbandingan Telihan vs Meranti</CardTitle>
            </CardHeader>
            <CardContent>
              <ResponsiveContainer width="100%" height={240}>
                <BarChart data={compareData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.4} />
                  <XAxis dataKey="metric" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(v: any) => fmtNum(v as number)} />
                  <Legend />
                  <Bar dataKey="Telihan" fill="#2563eb" radius={[6, 6, 0, 0]} />
                  <Bar dataKey="Meranti" fill="#059669" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </CardContent>
          </Card>

          {/* Tabs */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <CardTitle className="text-base">Detail Debitur Kredit Produktif</CardTitle>
                  <Badge className={cn(
                    'text-white',
                    activeUnit === 'telihan' ? 'bg-blue-600 hover:bg-blue-600' : 'bg-emerald-600 hover:bg-emerald-600'
                  )}>
                    Unit {UNIT_LABEL[activeUnit]}
                  </Badge>
                  <Badge variant="outline" className="font-mono">
                    {fmtNum(filteredRows.length)} / {fmtNum(aggForActive.count)} debitur
                  </Badge>
                  <Badge variant="outline" className="text-xs">
                    Angs. Pokok/bln: {fmtIDR(aggForActive.angsuran)}
                  </Badge>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={handleExportExcel}>
                    <FileSpreadsheet className="w-4 h-4 mr-2" /> Excel
                  </Button>
                  <Button size="sm" variant="outline" onClick={handleExportPDF}>
                    <FileDown className="w-4 h-4 mr-2" /> PDF
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <Tabs value={activeUnit} onValueChange={(v) => setActiveUnit(v as any)}>
                <TabsList className="mb-4">
                  <TabsTrigger value="telihan">Telihan ({fmtNum(telihanAgg.count)})</TabsTrigger>
                  <TabsTrigger value="meranti">Meranti ({fmtNum(merantiAgg.count)})</TabsTrigger>
                </TabsList>

                {(['telihan', 'meranti'] as const).map((unit) => {
                  const agg = unit === 'telihan' ? telihanAgg : merantiAgg;
                  const nplRatio = agg.baki > 0 ? (agg.npl / agg.baki) * 100 : 0;
                  return (
                    <TabsContent key={unit} value={unit} className="space-y-4">
                      {/* Stat row */}
                      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                        <StatBox icon={Users} label="Debitur" value={fmtNum(agg.count)} />
                        <StatBox icon={Wallet} label="Plafon" value={fmtIDR(agg.plafon)} />
                        <StatBox icon={Wallet} label="Outstanding" value={fmtIDR(agg.baki)} tone="emerald" />
                        <StatBox icon={AlertTriangle} label="Tunggakan" value={fmtIDR(agg.tunggakan)} tone="amber" />
                        <StatBox icon={Percent} label="NPL" value={`${formatPersen(nplRatio, 2)}`} sub={`${fmtNum(agg.nplCount)} debitur`} tone={nplRatio >= 5 ? 'rose' : nplRatio >= 2 ? 'amber' : 'emerald'} />
                        <StatBox icon={CalendarClock} label="Angsuran Pokok/bln" value={fmtIDR(agg.angsuran)} tone="blue" />
                      </div>

                      {/* Breakdown */}
                      <div className="flex flex-wrap gap-2 items-center">
                        <span className="text-xs text-muted-foreground">Jenis:</span>
                        <Badge variant="outline">Modal Kerja: {fmtNum(agg.modalKerja)}</Badge>
                        <Badge variant="outline">Investasi: {fmtNum(agg.investasi)}</Badge>
                        <span className="text-xs text-muted-foreground ml-4">Distribusi KOL:</span>
                        {[0, 1, 2, 3, 4, 5].map((k) => (
                          agg.kolCounts[k] ? (
                            <Badge key={k} style={{ backgroundColor: KOL_COLOR[k], color: 'white' }}>
                              KOL {kolDisplay(k)}: {fmtNum(agg.kolCounts[k])}
                            </Badge>
                          ) : null
                        ))}
                      </div>

                      {/* Filter */}
                      {unit === activeUnit && (
                        <div className="flex flex-col sm:flex-row gap-2">
                          <Input
                            placeholder="Cari nama, nomor loan, PK, produk, AO..."
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                            className="flex-1"
                          />
                          <Select value={kolFilter} onValueChange={setKolFilter}>
                            <SelectTrigger className="w-full sm:w-[180px]">
                              <SelectValue placeholder="Filter KOL" />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="all">Semua KOL</SelectItem>
                              {[0, 1, 2, 3, 4, 5].map((k) => (
                                <SelectItem key={k} value={String(k)}>KOL {kolDisplay(k)} - {KOL_LABEL[k]}</SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      )}

                      {/* Table */}
                      {unit === activeUnit && (
                        <div className="rounded-lg border overflow-x-auto">
                          <Table>
                            <TableHeader>
                              <TableRow className="bg-muted/50">
                                <TableHead className="w-10">No</TableHead>
                                <TableHead>Nomor Loan</TableHead>
                                <TableHead>Nama Debitur</TableHead>
                                <TableHead>Nomor PK</TableHead>
                                <TableHead>Produk</TableHead>
                                <TableHead>Jenis</TableHead>
                                <TableHead className="text-right">Plafon</TableHead>
                                <TableHead className="text-right">Outstanding</TableHead>
                                <TableHead className="text-right">Tunggakan</TableHead>
                                <TableHead className="text-center">Hari Tunggak</TableHead>
                                <TableHead>Bayar Terakhir</TableHead>
                                <TableHead className="text-center">JW (bln)</TableHead>
                                <TableHead className="text-right">Angs. Pokok/bln</TableHead>
                                <TableHead className="text-center">KOL</TableHead>
                                <TableHead>AO</TableHead>
                                <TableHead>Jatuh Tempo</TableHead>
                                <TableHead className="w-10"></TableHead>
                              </TableRow>

                            </TableHeader>
                            <TableBody>
                              {filteredRows.length === 0 ? (
                                <TableRow>
                                  <TableCell colSpan={17} className="text-center text-muted-foreground py-8">
                                    {isLoading ? 'Memuat data...' : 'Tidak ada debitur produktif untuk unit ini.'}
                                  </TableCell>
                                </TableRow>
                              ) : filteredRows.map((r, idx) => {
                                const kol = Number(r.kol) || 0;
                                const tung = (Number(r.tungpk) || 0) + (Number(r.tungbg) || 0);
                                const ar = arrearsMap?.get(r.l0lnno || '');
                                return (
                                  <TableRow key={r.id} className={cn(kol >= 3 && 'bg-rose-50/50 dark:bg-rose-950/20')}>
                                    <TableCell>{idx + 1}</TableCell>
                                    <TableCell className="font-mono text-xs">{r.l0lnno || '-'}</TableCell>
                                    <TableCell className="font-medium">{r.l0name || '-'}</TableCell>
                                    <TableCell className="font-mono text-xs">{r.l0narr || '-'}</TableCell>
                                    <TableCell className="text-xs">{r.lytitl || '-'}</TableCell>
                                    <TableCell>
                                      <Badge variant="outline" className="text-xs">{jenisProduktif(r)}</Badge>
                                    </TableCell>
                                    <TableCell className="text-right">{fmtIDR(Number(r.pla) || 0)}</TableCell>
                                    <TableCell className="text-right">{fmtIDR(Number(r.baki) || 0)}</TableCell>
                                    <TableCell className={cn('text-right', tung > 0 && 'text-amber-700 font-medium')}>{fmtIDR(tung)}</TableCell>
                                    <TableCell className="text-center">
                                      {tandaArrears ? (
                                        <span className="text-muted-foreground text-[11px] italic">{tandaArrears}</span>
                                      ) : tung > 0 && ar?.hariTunggak !== null && ar?.hariTunggak !== undefined ? (
                                        <Badge
                                          variant="outline"
                                          className={cn(
                                            'text-xs',
                                            ar.hariTunggak > 90 ? 'border-rose-500 text-rose-600' :
                                            ar.hariTunggak > 30 ? 'border-amber-500 text-amber-700 dark:text-amber-400' :
                                            'border-slate-300 text-slate-600',
                                          )}
                                          title={ar.hariTunggakMinimal ? 'Tunggakan sudah ada sejak data MLF paling awal — angka minimal' : undefined}
                                        >
                                          {fmtHariTunggak(ar)} hari
                                        </Badge>
                                      ) : (
                                        <span className="text-muted-foreground text-xs">—</span>
                                      )}
                                    </TableCell>
                                    <TableCell className="text-xs whitespace-nowrap">
                                      {tandaArrears ? (
                                        <span className="text-muted-foreground text-[11px] italic">{tandaArrears}</span>
                                      ) : ar?.lastPaymentDate ? (
                                        <span title={ar.recentPayments.map((p) => `${format(new Date(p.jobdate), 'dd/MM/yyyy')} · ${fmtIDR(p.amount)}`).join('\n')}>
                                          <span className="font-medium">{format(new Date(ar.lastPaymentDate), 'dd/MM/yyyy')}</span>
                                          <span className="block text-emerald-700 dark:text-emerald-400 font-medium">{fmtIDR(ar.lastPaymentAmount)}</span>
                                        </span>
                                      ) : <span className="text-muted-foreground">—</span>}
                                    </TableCell>
                                    <TableCell className="text-center">{r._jw || '-'}</TableCell>
                                    <TableCell className="text-right font-medium">{r._angsuran ? fmtIDR(r._angsuran) : '-'}</TableCell>
                                    <TableCell className="text-center">
                                      <Badge style={{ backgroundColor: KOL_COLOR[kol], color: 'white' }}>{kolDisplay(kol)}</Badge>
                                    </TableCell>

                                    <TableCell className="text-xs">{r.l0usid || '-'}</TableCell>
                                    <TableCell className="text-xs">{r.date1 ? format(new Date(r.date1), 'dd/MM/yy') : '-'}</TableCell>
                                    <TableCell>
                                      {kol >= 3 && (
                                        <Link to={`/monitoring/kontak?q=${encodeURIComponent(r.l0name || '')}`}
                                          title="Lihat di Kontak Debitur"
                                          className="text-primary hover:underline inline-flex">
                                          <ExternalLink className="w-3.5 h-3.5" />
                                        </Link>
                                      )}
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </div>
                      )}
                    </TabsContent>
                  );
                })}
              </Tabs>

              {unknownRows.length > 0 && (
                <div className="mt-4 p-3 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200">
                  <strong>{unknownRows.length} debitur</strong> memiliki nomor PK tanpa penanda ULM-TLH / BPD-TLH sehingga tidak dapat dipisahkan otomatis. Cek kolom Nomor PK di data MLF untuk verifikasi.
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
      </>
      )}
    </MainLayout>
  );
};

// ============= small UI components =============
const MiniKPI: React.FC<{ icon: React.ElementType; title: string; primary: string; sub: string; tone: 'blue' | 'emerald' | 'amber' }> = ({ icon: Icon, title, primary, sub, tone }) => {
  const bg = tone === 'blue' ? 'from-blue-500 to-indigo-600' : tone === 'emerald' ? 'from-emerald-500 to-teal-600' : 'from-amber-500 to-orange-600';
  return (
    <div className={cn('relative overflow-hidden rounded-xl p-5 text-white shadow-md bg-gradient-to-br', bg)}>
      <Icon className="absolute right-3 top-3 w-6 h-6 opacity-70" />
      <p className="text-xs uppercase tracking-wider opacity-90">{title}</p>
      <p className="text-2xl font-bold mt-1 break-words">{primary}</p>
      <p className="text-xs opacity-90 mt-1 break-words">{sub}</p>
    </div>
  );
};

const StatBox: React.FC<{ icon: React.ElementType; label: string; value: string; sub?: string; tone?: 'emerald' | 'amber' | 'rose' | 'blue' }> = ({ icon: Icon, label, value, sub, tone }) => {
  const color = tone === 'emerald' ? 'text-emerald-700 dark:text-emerald-400' : tone === 'amber' ? 'text-amber-700 dark:text-amber-400' : tone === 'rose' ? 'text-rose-600' : tone === 'blue' ? 'text-blue-600' : 'text-foreground';
  return (
    <div className="p-3 rounded-lg border bg-card">
      <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
        <Icon className="w-3.5 h-3.5" />
        {label}
      </div>
      <p className={cn('text-lg font-bold break-words', color)}>{value}</p>
      {sub && <p className="text-[10px] text-muted-foreground mt-0.5">{sub}</p>}
    </div>
  );
};

export default KreditProduktifPage;
