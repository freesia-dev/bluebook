import { formatPersen } from '@/lib/uang';
import React, { useState, useEffect, useMemo } from 'react';
import { buatDokumen, kopInternal, kartuAngka, judulBagian, paragraf, gayaTabel, kotakKosong, kakiHalaman, posisiAkhir, WARNA, M } from '@/lib/ekspor/pdf';
import { namaBerkas } from '@/lib/ekspor/excel';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMLFUploads, useMLFData143, MLFRow } from '@/hooks/use-mlf-data';
import { fmtIDR, fmtNum, KOL_LABEL, KOL_COLOR, kolDisplay } from '@/lib/mlf-utils';
import { FileDown, Loader2, FileSpreadsheet } from 'lucide-react';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { useToast } from '@/hooks/use-toast';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';

const hexToRgb = (hex: string): [number, number, number] => {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
};

const computeStats = (rows: MLFRow[]) => {
  const totalDebitur = rows.length;
  const totalBaki = rows.reduce((s, r) => s + (Number(r.baki) || 0), 0);
  const totalPlafon = rows.reduce((s, r) => s + (Number(r.pla) || 0), 0);
  const totalTungpk = rows.reduce((s, r) => s + (Number(r.tungpk) || 0), 0);
  const totalTungbg = rows.reduce((s, r) => s + (Number(r.tungbg) || 0), 0);
  const totalTunggakan = totalTungpk + totalTungbg;

  const kolMap = new Map<number, { count: number; baki: number; tunggakan: number }>();
  rows.forEach((r) => {
    const k = Number(r.kol) || 0;
    const cur = kolMap.get(k) || { count: 0, baki: 0, tunggakan: 0 };
    cur.count += 1;
    cur.baki += Number(r.baki) || 0;
    cur.tunggakan += (Number(r.tungpk) || 0) + (Number(r.tungbg) || 0);
    kolMap.set(k, cur);
  });
  const kolData = Array.from(kolMap.entries()).sort((a, b) => a[0] - b[0]).map(([k, v]) => ({ kol: k, ...v }));

  const nplCount = rows.filter((r) => (Number(r.kol) || 0) >= 3).length;
  const nplBaki = rows.filter((r) => (Number(r.kol) || 0) >= 3).reduce((s, r) => s + (Number(r.baki) || 0), 0);
  const nplBaseRows = rows.filter((r) => (Number(r.kol) || 0) !== 0);
  const nplBaseBaki = nplBaseRows.reduce((s, r) => s + (Number(r.baki) || 0), 0);
  const nplBaseCount = nplBaseRows.length;
  const nplRatio = nplBaseBaki > 0 ? (nplBaki / nplBaseBaki) * 100 : 0;
  const nplCountRatio = nplBaseCount > 0 ? (nplCount / nplBaseCount) * 100 : 0;
  const tunggakanRatio = totalBaki > 0 ? (totalTunggakan / totalBaki) * 100 : 0;

  const prodMap = new Map<string, { count: number; baki: number; tunggakan: number }>();
  rows.forEach((r) => {
    const p = r.lytitl || 'Lainnya';
    const cur = prodMap.get(p) || { count: 0, baki: 0, tunggakan: 0 };
    cur.count += 1;
    cur.baki += Number(r.baki) || 0;
    cur.tunggakan += (Number(r.tungpk) || 0) + (Number(r.tungbg) || 0);
    prodMap.set(p, cur);
  });
  const prodData = Array.from(prodMap.entries()).map(([name, v]) => ({ name, ...v })).sort((a, b) => b.baki - a.baki);

  const aoMap = new Map<string, { count: number; baki: number; tunggakan: number }>();
  rows.forEach((r) => {
    const ao = r.l0usid || '-';
    const cur = aoMap.get(ao) || { count: 0, baki: 0, tunggakan: 0 };
    cur.count += 1;
    cur.baki += Number(r.baki) || 0;
    cur.tunggakan += (Number(r.tungpk) || 0) + (Number(r.tungbg) || 0);
    aoMap.set(ao, cur);
  });
  const aoData = Array.from(aoMap.entries()).map(([ao, v]) => ({ ao, ...v })).sort((a, b) => b.tunggakan - a.tunggakan);

  const topDebitur = [...rows]
    .map((r) => ({ ...r, tunggakan: (Number(r.tungpk) || 0) + (Number(r.tungbg) || 0) }))
    .filter((r) => r.tunggakan > 0)
    .sort((a, b) => b.tunggakan - a.tunggakan);

  return { totalDebitur, totalBaki, totalPlafon, totalTunggakan, totalTungpk, totalTungbg, kolData, nplCount, nplBaki, nplRatio, nplCountRatio, nplBaseBaki, nplBaseCount, tunggakanRatio, prodData, aoData, topDebitur };
};

const computeAkanLunas = (rows: MLFRow[], jobdate: string) => {
  const job = new Date(jobdate);
  const start = new Date(job.getFullYear(), job.getMonth(), 1);
  const e = new Date(job.getFullYear(), job.getMonth() + 3, 0);
  const end = new Date(e.getFullYear(), e.getMonth() + 1, 0);
  const items = rows
    .filter((r) => r.date1)
    .map((r) => ({ ...r, _due: new Date(r.date1 as string) }))
    .filter((r) => r._due >= start && r._due <= end)
    .sort((a, b) => a._due.getTime() - b._due.getTime());
  return { items, start, end };
};

const ExportPDFPage: React.FC = () => {
  const { toast } = useToast();
  const { data: uploads = [] } = useMLFUploads();
  const [selectedUpload, setSelectedUpload] = useState<string | undefined>(undefined);
  const [generating, setGenerating] = useState(false);
  const [includeEkstrakom, setIncludeEkstrakom] = useState(false);

  useEffect(() => {
    if (!selectedUpload && uploads.length > 0) setSelectedUpload(uploads[0].id);
  }, [uploads, selectedUpload]);

  const { data: allRows = [], isLoading } = useMLFData143(selectedUpload);
  const rows = useMemo(
    () => (includeEkstrakom ? allRows : allRows.filter((r) => (Number(r.kol) || 0) !== 0)),
    [allRows, includeEkstrakom]
  );
  const stats = useMemo(() => computeStats(rows), [rows]);
  const uploadInfo = uploads.find((u) => u.id === selectedUpload);

  const urutan = uploads.findIndex((u) => u.id === selectedUpload);
  const uploadLalu = urutan >= 0 ? uploads[urutan + 1] : undefined;
  const { data: rowsLaluSemua = [] } = useMLFData143(uploadLalu?.id);

  const generatePDF = async () => {
    if (!uploadInfo) return;
    setGenerating(true);
    try {
      const { doc, autoTable } = await buatDokumen('portrait');
      const JUDUL = 'Laporan Monitoring KKR & NPL';
      const tglData = format(new Date(uploadInfo.jobdate), 'dd MMMM yyyy', { locale: idLocale });
      const kanan = { halign: 'right' as const };
      const gaya = gayaTabel(JUDUL);
      const rowsLalu = includeEkstrakom ? rowsLaluSemua : rowsLaluSemua.filter((r) => (Number(r.kol) || 0) !== 0);
      const lalu = rowsLalu.length ? computeStats(rowsLalu) : null;
      const tung = (r: MLFRow) => (Number(r.tungpk) || 0) + (Number(r.tungbg) || 0);

      let y = await kopInternal(doc, {
        judul: JUDUL,
        sub: 'Bankaltimtara KCP Telihan (143) · Telihan & Meranti',
        kanan: [`Periode MLF ${tglData}`, includeEkstrakom ? 'Termasuk ekstrakomtabel' : 'Tanpa ekstrakomtabel'],
      });

      // perubahan antar MLF
      const peta = new Map(rowsLalu.map((r) => [r.l0lnno, r]));
      const turun: (MLFRow & { kolLalu: number })[] = [];
      let membaik = 0;
      const baruNunggak: MLFRow[] = [];
      rows.forEach((r) => {
        const p0 = peta.get(r.l0lnno);
        if (!p0) return;
        const k1 = Number(r.kol) || 0; const k0 = Number(p0.kol) || 0;
        if (k1 && k0 && k1 > k0) turun.push({ ...r, kolLalu: k0 });
        else if (k1 && k0 && k1 < k0) membaik += 1;
        else if (tung(r) > 0 && tung(p0) <= 0) baruNunggak.push(r);
      });
      turun.sort((a, b) => (Number(b.baki) || 0) - (Number(a.baki) || 0));

      const kkrBaki = stats.kolData.filter((d) => d.kol >= 2).reduce((t, d) => t + d.baki, 0);
      const kkr = stats.nplBaseBaki ? (kkrBaki / stats.nplBaseBaki) * 100 : 0;
      y = kartuAngka(doc, y, [
        { label: 'Debitur', nilai: fmtNum(stats.totalDebitur), sub: `Outstanding ${fmtIDR(stats.totalBaki)}` },
        { label: 'NPL (KOL 3-5)', nilai: formatPersen(stats.nplRatio, 2), sub: lalu ? `sebelumnya ${formatPersen(lalu.nplRatio, 2)}` : `${fmtNum(stats.nplCount)} debitur`, warna: stats.nplRatio > 2 ? WARNA.merah : WARNA.hijau },
        { label: 'KKR (KOL 2-5)', nilai: formatPersen(kkr, 2), sub: fmtIDR(kkrBaki), warna: WARNA.kuning },
        { label: 'Tunggakan', nilai: fmtIDR(stats.totalTunggakan), sub: `${formatPersen(stats.tunggakanRatio, 2)} dari outstanding`, warna: WARNA.merah },
      ]);

      // ringkasan kalimat
      y = judulBagian(doc, 'Ringkasan', y);
      const kalimat: string[] = [];
      if (lalu && uploadLalu) {
        const d = stats.nplRatio - lalu.nplRatio;
        kalimat.push(`NPL ${formatPersen(stats.nplRatio, 2)}, ${d <= 0 ? 'turun' : 'naik'} ${formatPersen(Math.abs(d), 2).replace('%', ' poin')} dibanding MLF ${format(new Date(uploadLalu.jobdate), 'dd MMM yyyy', { locale: idLocale })}${stats.nplRatio <= 2 ? ', masih di bawah batas 2%.' : ', di atas batas 2%.'}`);
        kalimat.push(`${fmtNum(turun.length)} rekening turun kolektibilitas, ${fmtNum(membaik)} membaik, ${fmtNum(baruNunggak.length)} mulai menunggak.`);
        const dBaki = stats.totalBaki - lalu.totalBaki;
        kalimat.push(`Outstanding ${dBaki >= 0 ? 'bertambah' : 'berkurang'} ${fmtIDR(Math.abs(dBaki))}; jumlah debitur ${stats.totalDebitur - lalu.totalDebitur >= 0 ? '+' : ''}${fmtNum(stats.totalDebitur - lalu.totalDebitur)}.`);
      } else kalimat.push(`NPL ${formatPersen(stats.nplRatio, 2)} dari ${fmtNum(stats.totalDebitur)} debitur. Belum ada MLF sebelumnya untuk dibandingkan.`);
      kalimat.push(`${fmtNum(stats.topDebitur.length)} debitur memiliki tunggakan berjalan, total ${fmtIDR(stats.totalTunggakan)}.`);
      kalimat.forEach((t) => { y = paragraf(doc, `•  ${t}`, y, { ukuran: 9.2 }); });
      y += 3;

      // komposisi KOL
      y = judulBagian(doc, 'Komposisi kolektibilitas', y, { lanjutan: JUDUL, butuh: 60 });
      const maxBaki = Math.max(...stats.kolData.map((d) => d.baki), 1);
      const W = doc.internal.pageSize.getWidth();
      stats.kolData.forEach((d, i) => {
        const ry = y + i * 7;
        const warna = hexToRgb((KOL_COLOR[d.kol] || '#94a3b8').replace('#', ''));
        doc.setFont('helvetica', 'bold'); doc.setFontSize(8); doc.setTextColor(...WARNA.teks);
        doc.text(`KOL ${kolDisplay(d.kol)} ${KOL_LABEL[d.kol] || ''}`, M, ry + 4.2);
        const bx = M + 40; const bw = W - 2 * M - 40 - 52;
        doc.setFillColor(...WARNA.latar); doc.roundedRect(bx, ry + 1, bw, 4.4, 1, 1, 'F');
        doc.setFillColor(...warna); doc.roundedRect(bx, ry + 1, Math.max((d.baki / maxBaki) * bw, 0.6), 4.4, 1, 1, 'F');
        doc.setFont('helvetica', 'normal'); doc.setFontSize(7.5);
        doc.text(`${fmtNum(d.count)} debitur · ${fmtIDR(d.baki)}`, bx + bw + 2, ry + 4.2);
      });
      y += stats.kolData.length * 7 + 3;
      autoTable(doc, {
        ...gaya, startY: y,
        head: [['KOL', 'Keterangan', 'Debitur', 'Outstanding', 'Tunggakan', 'Porsi']],
        body: stats.kolData.map((d) => [kolDisplay(d.kol), KOL_LABEL[d.kol] || '-', fmtNum(d.count), fmtIDR(d.baki), fmtIDR(d.tunggakan), formatPersen(stats.totalBaki ? (d.baki / stats.totalBaki) * 100 : 0, 2)]),
        foot: [['', 'Total', fmtNum(stats.totalDebitur), fmtIDR(stats.totalBaki), fmtIDR(stats.totalTunggakan), '100,00%']],
        columnStyles: { 0: { halign: 'center', cellWidth: 12 }, 2: kanan, 3: kanan, 4: kanan, 5: kanan },
      });
      y = posisiAkhir(doc) + 8;

      // turun kol
      y = judulBagian(doc, 'Turun kolektibilitas sejak MLF sebelumnya', y, { lanjutan: JUDUL, keterangan: uploadLalu ? `dibanding ${format(new Date(uploadLalu.jobdate), 'dd MMM yyyy', { locale: idLocale })}` : undefined });
      if (!uploadLalu) y = kotakKosong(doc, y, 'Belum ada MLF sebelumnya untuk dibandingkan.');
      else if (!turun.length) y = kotakKosong(doc, y, 'Tidak ada debitur yang turun kolektibilitas. ');
      else {
        autoTable(doc, {
          ...gaya, startY: y,
          head: [['No', 'Nama Debitur', 'No Rekening', 'KOL', 'Outstanding', 'Tunggakan', 'AO']],
          body: turun.slice(0, 25).map((r, i) => [String(i + 1), r.l0name || '-', r.l0lnno || '-', `${kolDisplay(r.kolLalu)} ke ${kolDisplay(Number(r.kol))}`, fmtIDR(Number(r.baki) || 0), fmtIDR(tung(r)), r.l0usid || '-']),
          columnStyles: { 0: { halign: 'center', cellWidth: 8 }, 3: { halign: 'center', textColor: WARNA.merah, fontStyle: 'bold' }, 4: kanan, 5: kanan },
        });
        y = posisiAkhir(doc) + 8;
      }

      // per produk & AO
      y = judulBagian(doc, 'Outstanding per produk', y, { lanjutan: JUDUL });
      autoTable(doc, {
        ...gaya, startY: y,
        head: [['Produk', 'Debitur', 'Outstanding', 'Tunggakan']],
        body: stats.prodData.map((p) => [p.name, fmtNum(p.count), fmtIDR(p.baki), fmtIDR(p.tunggakan)]),
        columnStyles: { 1: kanan, 2: kanan, 3: kanan },
      });
      y = posisiAkhir(doc) + 8;
      y = judulBagian(doc, 'Per Account Officer', y, { lanjutan: JUDUL });
      autoTable(doc, {
        ...gaya, startY: y,
        head: [['Kode AO', 'Debitur', 'Outstanding', 'Tunggakan', 'NPL']],
        body: stats.aoData.map((a) => {
          const milik = rows.filter((r) => (r.l0usid || '-') === a.ao);
          const dasar = milik.filter((r) => Number(r.kol)).reduce((t, r) => t + (Number(r.baki) || 0), 0);
          const buruk = milik.filter((r) => (Number(r.kol) || 0) >= 3).reduce((t, r) => t + (Number(r.baki) || 0), 0);
          return [a.ao, fmtNum(a.count), fmtIDR(a.baki), fmtIDR(a.tunggakan), formatPersen(dasar ? (buruk / dasar) * 100 : 0, 2)];
        }),
        columnStyles: { 1: kanan, 2: kanan, 3: kanan, 4: kanan },
      });
      y = posisiAkhir(doc) + 8;

      // akan lunas
      const akan = computeAkanLunas(rows, uploadInfo.jobdate);
      const akanTotalBaki = akan.items.reduce((t, r) => t + (Number(r.baki) || 0), 0);
      y = judulBagian(doc, `Kredit akan lunas ${format(akan.start, 'MMM yyyy', { locale: idLocale })} – ${format(akan.end, 'MMM yyyy', { locale: idLocale })}`, y, { lanjutan: JUDUL, keterangan: `${fmtNum(akan.items.length)} debitur · ${fmtIDR(akanTotalBaki)}` });
      if (!akan.items.length) y = kotakKosong(doc, y, 'Tidak ada kredit yang jatuh tempo dalam tiga bulan ini.');
      else {
        autoTable(doc, {
          ...gaya, startY: y,
          head: [['Jatuh Tempo', 'Nama Debitur', 'No Rekening', 'Produk', 'KOL', 'Outstanding', 'AO']],
          body: akan.items.map((d: any) => [format(d._due, 'dd/MM/yyyy'), d.l0name || '-', d.l0lnno || '-', (d.lytitl || '-').slice(0, 28), d.kol == null ? '-' : kolDisplay(d.kol), fmtIDR(Number(d.baki) || 0), d.l0usid || '-']),
          columnStyles: { 4: { halign: 'center' }, 5: kanan },
        });
        y = posisiAkhir(doc) + 8;
      }

      // tunggakan
      y = judulBagian(doc, 'Debitur dengan tunggakan berjalan', y, { lanjutan: JUDUL, keterangan: `${fmtNum(stats.topDebitur.length)} debitur, urut tunggakan terbesar`, butuh: 40 });
      if (!stats.topDebitur.length) y = kotakKosong(doc, y, 'Tidak ada debitur yang menunggak.');
      else autoTable(doc, {
        ...gaya, startY: y,
        head: [['No', 'Nama Debitur', 'No Rekening', 'Produk', 'KOL', 'Outstanding', 'Tunggakan', 'AO']],
        body: stats.topDebitur.map((d, i) => [String(i + 1), d.l0name || '-', d.l0lnno || '-', (d.lytitl || '-').slice(0, 24), d.kol == null ? '-' : kolDisplay(d.kol), fmtIDR(Number(d.baki) || 0), fmtIDR(d.tunggakan), d.l0usid || '-']),
        columnStyles: { 0: { halign: 'center', cellWidth: 8 }, 4: { halign: 'center' }, 5: kanan, 6: { halign: 'right', textColor: WARNA.kuning, fontStyle: 'bold' } },
      });

      kakiHalaman(doc, JUDUL);
      const fileName = namaBerkas('MonitoringKKR-NPL', uploadInfo.jobdate, 'pdf');
      doc.save(fileName);
      toast({ title: 'PDF berhasil dibuat', description: fileName });
    } catch (e: any) {
      toast({ title: 'Gagal membuat PDF', description: e.message || 'Terjadi kesalahan.', variant: 'destructive' });
    } finally {
      setGenerating(false);
    }
  };

  return (
    <MainLayout>
      <PageHeader title="Export PDF — Monitoring KKR & NPL" description="Cetak laporan monitoring sebagai dokumen PDF profesional" />

      {uploads.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileSpreadsheet className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">Belum ada data MLF yang diupload.</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Pengaturan Cetak</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Periode Data</label>
              <Select value={selectedUpload} onValueChange={setSelectedUpload}>
                <SelectTrigger className="w-full sm:w-[320px]">
                  <SelectValue placeholder="Pilih periode" />
                </SelectTrigger>
                <SelectContent>
                  {uploads.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {format(new Date(u.jobdate), 'dd MMMM yyyy', { locale: idLocale })}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-lg border border-border bg-muted/30">
              <Switch id="pdf-ekstra" checked={includeEkstrakom} onCheckedChange={setIncludeEkstrakom} />
              <Label htmlFor="pdf-ekstra" className="cursor-pointer">
                <span className="text-sm font-medium">Sertakan data Ekstrakomtabel (KOL 0)</span>
                <span className="block text-[11px] text-muted-foreground">
                  {includeEkstrakom ? 'Akan ditampilkan' : 'Tidak ditampilkan'} dalam PDF
                </span>
              </Label>
            </div>

            {uploadInfo && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 p-4 rounded-lg bg-muted/40 border border-border">
                <Stat label="Debitur" value={fmtNum(stats.totalDebitur)} />
                <Stat label="Outstanding" value={fmtIDR(stats.totalBaki)} />
                <Stat label="Tunggakan Berjalan" value={fmtIDR(stats.totalTunggakan)} />
                <Stat label="NPL" value={`${fmtNum(stats.nplCount)} • ${fmtIDR(stats.nplBaki)}`} />
                <Stat label="Rasio NPL" value={`${formatPersen(stats.nplRatio, 2)}`} />
              </div>
            )}

            <Button onClick={generatePDF} disabled={generating || isLoading || rows.length === 0} size="lg" className="w-full sm:w-auto">
              {generating ? (
                <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Membuat PDF...</>
              ) : (
                <><FileDown className="w-4 h-4 mr-2" /> Generate Laporan PDF</>
              )}
            </Button>
          </CardContent>
        </Card>
      )}
    </MainLayout>
  );
};

const Stat: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <p className="text-[10px] text-muted-foreground uppercase tracking-wide">{label}</p>
    <p className="text-sm font-bold">{value}</p>
  </div>
);

export default ExportPDFPage;
