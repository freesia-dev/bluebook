import React, { useEffect, useMemo, useState } from 'react';
import { formatPersen, formatDesimal } from '@/lib/uang';
import { KolChip } from '@/components/ui/kol-chip';
import { useTrenMLF } from '@/hooks/use-mlf-tren';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { TombolTanya } from '@/components/tanya/TanyaBluebook';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Progress } from '@/components/ui/progress';
import { useMLFUploads, useMLFDataAll, type MLFRow } from '@/hooks/use-mlf-data';
import { useLoanSimulations, PIPELINE_STAGES, PIPELINE_LABELS } from '@/hooks/use-loan-calc';
import { fmtIDR, fmtNum, KOL_LABEL, KOL_COLOR, kolDisplay } from '@/lib/mlf-utils';
import { getUnit } from '@/lib/produktif-utils';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RTooltip, BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend, ComposedChart, Line, ReferenceLine, LabelList } from 'recharts';
import { format } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { AlertTriangle, ArrowDownRight, ArrowUpRight, Banknote, CalendarClock, ChevronDown, Download, FileSpreadsheet, FileText, Gauge, Layers, ShieldAlert, Sparkles, TrendingUp, Users, Wallet } from 'lucide-react';
import { StatCard } from '@/components/ui/stat-card';

/** Tone lama KpiCard dipetakan ke palet tint StatCard bersama. */
const KPI_TONE_TINT = {
  primary: 'blue',
  success: 'emerald',
  warning: 'amber',
  danger: 'rose',
  info: 'sky',
} as const;
import { exportExecutiveExcel, exportExecutivePDF } from '@/lib/executive-report';

export const BRANCHES = [
  { code: '008', name: 'Kantor Cabang Bontang' },
  { code: '118', name: 'Capem Marangkayu' },
  { code: '143', name: 'Capem Telihan' },
  { code: '185', name: 'KCP Lok Tuan' },
];
const branchName = (code?: string | null) =>
  BRANCHES.find((b) => b.code === code)?.name || code || 'Lainnya';

const num = (v: any) => Number(v) || 0;
const pct = (a: number, b: number) => (b > 0 ? (a / b) * 100 : 0);
const fmtPct = (n: number) => `${formatPersen(n, 2)}`;

export interface ExecutiveKPI {
  periode: string;
  pembanding: string | null;
  cabang: string;
  totalDebitur: number;
  totalBaki: number;
  totalPlafon: number;
  totalTunggakan: number;
  totalTungpk: number;
  totalTungbg: number;
  nplBaki: number;
  nplCount: number;
  nplRatio: number;
  kkrBaki: number;
  kkrCount: number;
  kkrRatio: number;
  lancarBaki: number;
  lancarRatio: number;
  dpkBaki: number;
  dpkCount: number;
  ekstraCount: number;
  ekstraBaki: number;
  kolData: { kol: number; name: string; count: number; baki: number; tunggakan: number; share: number }[];
  growthBaki: number;
  growthBakiPct: number;
  growthDebitur: number;
  cairCount: number;
  cairBaki: number;
  lunasCount: number;
  lunasBaki: number;
  nplPrevRatio: number | null;
  branchData: { code: string; name: string; count: number; baki: number; npl: number; nplRatio: number; tunggakan: number }[];
  produkData: { name: string; count: number; baki: number }[];
  unitData: { unit: string; count: number; baki: number; npl: number }[];
  aoData: { ao: string; count: number; baki: number; tunggakan: number; nplRatio: number }[];
  topDebitur: { nama: string; loan: string; kol: number; baki: number; tunggakan: number }[];
  pipeline: { stage: string; label: string; count: number; plafon: number }[];
  pipelineTotal: { count: number; plafon: number; cair: number; cairPlafon: number; batal: number; konversi: number };
  /** Perpindahan kolektibilitas dari periode pembanding ke periode ini (rekening yang ada di keduanya). */
  migrasi?: { dari: number; ke: number; count: number; baki: number }[];
  memburuk?: { count: number; baki: number };
  membaik?: { count: number; baki: number };
  /** Peringatan dini */
  kol1Menunggak?: { nama: string; loan: string; baki: number; tunggakan: number }[];
  jatuhTempo?: { nama: string; loan: string; kol: number; baki: number; tanggal: string }[];
  konsentrasiTop10?: number;
}

/**
 * Kartu KPI dashboard eksekutif — dibangun di atas StatCard bersama (lihat
 * src/components/ui/stat-card.tsx) supaya gaya kartu statistik konsisten
 * dengan dashboard Monitoring & Security, bukan implementasi lokal terpisah.
 */
const KpiCard: React.FC<{
  icon: React.ElementType;
  label: string;
  value: string;
  sub?: string;
  tone?: 'primary' | 'success' | 'warning' | 'danger' | 'info';
  delta?: number | null;
  deltaSuffix?: string;
  invertDelta?: boolean;
}> = ({ icon, label, value, sub, tone = 'primary', delta = null, deltaSuffix = '%', invertDelta }) => (
  <StatCard
    compact
    icon={icon as any}
    title={label}
    value={value}
    description={sub}
    tint={KPI_TONE_TINT[tone]}
    trend={delta !== null ? { value: delta, isPositive: delta >= 0, suffix: `${deltaSuffix} vs periode lalu`, invert: invertDelta } : undefined}
  />
);

const ExecutiveDashboardPage: React.FC = () => {
  const { data: uploads = [] } = useMLFUploads();
  const [uploadId, setUploadId] = useState<string | undefined>();
  const [branch, setBranch] = useState<string>('ALL');
  const { data: simulations = [] } = useLoanSimulations();

  useEffect(() => {
    if (!uploadId && uploads.length > 0) setUploadId(uploads[0].id);
  }, [uploads, uploadId]);

  const current = uploads.find((u) => u.id === uploadId);

  // Pembanding: upload terakhir sebelum awal bulan periode berjalan (fallback: upload sebelumnya)
  const baseline = useMemo(() => {
    if (!current) return undefined;
    const sel = new Date(current.jobdate);
    const monthStart = new Date(sel.getFullYear(), sel.getMonth(), 1);
    const earlier = uploads.filter((u) => new Date(u.jobdate) < sel);
    return earlier.find((u) => new Date(u.jobdate) < monthStart) || earlier[0];
  }, [uploads, current]);

  const { data: allRows = [], isLoading } = useMLFDataAll(uploadId);
  const { data: baseRowsAll = [] } = useMLFDataAll(baseline?.id);

  const filterBranch = (rows: MLFRow[]) => (branch === 'ALL' ? rows : rows.filter((r) => r.brcd === branch));

  const kpi = useMemo<ExecutiveKPI>(() => {
    const scoped = filterBranch(allRows);
    const rows = scoped.filter((r) => num(r.kol) !== 0);
    const ekstra = scoped.filter((r) => num(r.kol) === 0);
    const baseScoped = filterBranch(baseRowsAll).filter((r) => num(r.kol) !== 0);

    const sum = (arr: MLFRow[], f: (r: MLFRow) => number) => arr.reduce((s, r) => s + f(r), 0);
    const totalBaki = sum(rows, (r) => num(r.baki));
    const totalPlafon = sum(rows, (r) => num(r.pla));
    const totalTungpk = sum(rows, (r) => num(r.tungpk));
    const totalTungbg = sum(rows, (r) => num(r.tungbg));

    const npl = rows.filter((r) => num(r.kol) >= 3);
    const kkr = rows.filter((r) => num(r.kol) >= 2);
    const lancar = rows.filter((r) => num(r.kol) === 1);
    const dpk = rows.filter((r) => num(r.kol) === 2);

    const kolMap = new Map<number, { count: number; baki: number; tunggakan: number }>();
    rows.forEach((r) => {
      const k = num(r.kol);
      const cur = kolMap.get(k) || { count: 0, baki: 0, tunggakan: 0 };
      cur.count += 1;
      cur.baki += num(r.baki);
      cur.tunggakan += num(r.tungpk) + num(r.tungbg);
      kolMap.set(k, cur);
    });
    const kolData = Array.from(kolMap.entries())
      .sort((a, b) => a[0] - b[0])
      .map(([k, v]) => ({ kol: k, name: `KOL ${kolDisplay(k)} · ${KOL_LABEL[k] || ''}`, ...v, share: pct(v.baki, totalBaki) }));

    // Growth & mutasi fasilitas
    const baseBaki = sum(baseScoped, (r) => num(r.baki));
    const baseKeys = new Set(baseScoped.map((r) => r.l0lnno || ''));
    const curKeys = new Set(rows.map((r) => r.l0lnno || ''));
    const cair = rows.filter((r) => r.l0lnno && !baseKeys.has(r.l0lnno));
    const lunas = baseScoped.filter((r) => r.l0lnno && !curKeys.has(r.l0lnno));
    const baseNplBaki = sum(baseScoped.filter((r) => num(r.kol) >= 3), (r) => num(r.baki));

    // Cabang
    const brMap = new Map<string, { count: number; baki: number; npl: number; tunggakan: number }>();
    rows.forEach((r) => {
      const c = r.brcd || '-';
      const cur = brMap.get(c) || { count: 0, baki: 0, npl: 0, tunggakan: 0 };
      cur.count += 1;
      cur.baki += num(r.baki);
      cur.tunggakan += num(r.tungpk) + num(r.tungbg);
      if (num(r.kol) >= 3) cur.npl += num(r.baki);
      brMap.set(c, cur);
    });
    const branchData = Array.from(brMap.entries())
      .map(([code, v]) => ({ code, name: branchName(code), ...v, nplRatio: pct(v.npl, v.baki) }))
      .sort((a, b) => b.baki - a.baki);

    // Produk
    const prodMap = new Map<string, { count: number; baki: number }>();
    rows.forEach((r) => {
      const p = r.lytitl || 'Lainnya';
      const cur = prodMap.get(p) || { count: 0, baki: 0 };
      cur.count += 1;
      cur.baki += num(r.baki);
      prodMap.set(p, cur);
    });
    const produkData = Array.from(prodMap.entries())
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.baki - a.baki)
      .slice(0, 8);

    // Unit (Telihan/Meranti) — relevan untuk cabang 143
    const unitMap = new Map<string, { count: number; baki: number; npl: number }>();
    rows.filter((r) => r.brcd === '143').forEach((r) => {
      const u = getUnit(r);
      const label = u === 'telihan' ? 'Telihan' : u === 'meranti' ? 'Meranti' : 'Tanpa Unit';
      const cur = unitMap.get(label) || { count: 0, baki: 0, npl: 0 };
      cur.count += 1;
      cur.baki += num(r.baki);
      if (num(r.kol) >= 3) cur.npl += num(r.baki);
      unitMap.set(label, cur);
    });
    const unitData = Array.from(unitMap.entries()).map(([unit, v]) => ({ unit, ...v }));

    // AO
    const aoMap = new Map<string, { count: number; baki: number; tunggakan: number; npl: number }>();
    rows.forEach((r) => {
      const ao = r.l0usid || '-';
      const cur = aoMap.get(ao) || { count: 0, baki: 0, tunggakan: 0, npl: 0 };
      cur.count += 1;
      cur.baki += num(r.baki);
      cur.tunggakan += num(r.tungpk) + num(r.tungbg);
      if (num(r.kol) >= 3) cur.npl += num(r.baki);
      aoMap.set(ao, cur);
    });
    const aoData = Array.from(aoMap.entries())
      .map(([ao, v]) => ({ ao, count: v.count, baki: v.baki, tunggakan: v.tunggakan, nplRatio: pct(v.npl, v.baki) }))
      .sort((a, b) => b.baki - a.baki)
      .slice(0, 10);

    const topDebitur = rows
      .map((r) => ({
        nama: r.l0name || '-',
        loan: r.l0lnno || '-',
        kol: num(r.kol),
        baki: num(r.baki),
        tunggakan: num(r.tungpk) + num(r.tungbg),
      }))
      .filter((r) => r.tunggakan > 0)
      .sort((a, b) => b.tunggakan - a.tunggakan)
      .slice(0, 10);

    // Migrasi kolektibilitas (roll rate) — hanya rekening yang ada di kedua periode
    const kolLama = new Map<string, number>();
    baseScoped.forEach((r) => { if (r.l0lnno) kolLama.set(r.l0lnno, num(r.kol)); });
    const migMap = new Map<string, { dari: number; ke: number; count: number; baki: number }>();
    const memburuk = { count: 0, baki: 0 };
    const membaik = { count: 0, baki: 0 };
    rows.forEach((r) => {
      if (!r.l0lnno || !kolLama.has(r.l0lnno)) return;
      const dari = kolLama.get(r.l0lnno)!;
      const ke = num(r.kol);
      if (dari === 0) return;
      const k = `${dari}-${ke}`;
      const cur = migMap.get(k) || { dari, ke, count: 0, baki: 0 };
      cur.count += 1;
      cur.baki += num(r.baki);
      migMap.set(k, cur);
      if (ke > dari) { memburuk.count += 1; memburuk.baki += num(r.baki); }
      if (ke < dari) { membaik.count += 1; membaik.baki += num(r.baki); }
    });

    // Peringatan dini
    const kol1Menunggak = rows
      .filter((r) => num(r.kol) === 1 && num(r.tungpk) + num(r.tungbg) > 0)
      .map((r) => ({ nama: r.l0name || '-', loan: r.l0lnno || '-', baki: num(r.baki), tunggakan: num(r.tungpk) + num(r.tungbg) }))
      .sort((a, b) => b.tunggakan - a.tunggakan);
    const acuan = current ? new Date(current.jobdate) : new Date();
    const batasJT = new Date(acuan.getTime() + 90 * 86400000);
    const jatuhTempo = rows
      .map((r) => ({ r, t: r.date1 ? new Date(r.date1) : null }))
      .filter((x) => x.t && !isNaN(x.t.getTime()) && x.t >= acuan && x.t <= batasJT)
      .map((x) => ({ nama: x.r.l0name || '-', loan: x.r.l0lnno || '-', kol: num(x.r.kol), baki: num(x.r.baki), tanggal: x.r.date1 as string }))
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
    const top10Baki = [...rows].map((r) => num(r.baki)).sort((a, b) => b - a).slice(0, 10).reduce((a, b) => a + b, 0);

    // Pipeline kredit
    const pipeline = PIPELINE_STAGES.map((stage) => {
      const items = simulations.filter((s) => (s.pipeline_status || 'simulasi') === stage);
      return {
        stage,
        label: PIPELINE_LABELS[stage],
        count: items.length,
        plafon: items.reduce((s, i) => s + num(i.plafon), 0),
      };
    });
    const batal = simulations.filter((s) => s.pipeline_status === 'batal');
    const cairPipe = pipeline.find((p) => p.stage === 'cair')!;
    const aktif = simulations.filter((s) => s.pipeline_status !== 'batal');

    return {
      periode: current ? format(new Date(current.jobdate), 'dd MMMM yyyy', { locale: idLocale }) : '-',
      pembanding: baseline ? format(new Date(baseline.jobdate), 'dd MMMM yyyy', { locale: idLocale }) : null,
      cabang: branch === 'ALL' ? 'Seluruh Cabang' : branchName(branch),
      totalDebitur: rows.length,
      totalBaki,
      totalPlafon,
      totalTunggakan: totalTungpk + totalTungbg,
      totalTungpk,
      totalTungbg,
      nplBaki: sum(npl, (r) => num(r.baki)),
      nplCount: npl.length,
      nplRatio: pct(sum(npl, (r) => num(r.baki)), totalBaki),
      kkrBaki: sum(kkr, (r) => num(r.baki)),
      kkrCount: kkr.length,
      kkrRatio: pct(sum(kkr, (r) => num(r.baki)), totalBaki),
      lancarBaki: sum(lancar, (r) => num(r.baki)),
      lancarRatio: pct(sum(lancar, (r) => num(r.baki)), totalBaki),
      dpkBaki: sum(dpk, (r) => num(r.baki)),
      dpkCount: dpk.length,
      ekstraCount: ekstra.length,
      ekstraBaki: sum(ekstra, (r) => num(r.baki)),
      kolData,
      growthBaki: totalBaki - baseBaki,
      growthBakiPct: baseBaki > 0 ? ((totalBaki - baseBaki) / baseBaki) * 100 : 0,
      growthDebitur: rows.length - baseScoped.length,
      cairCount: cair.length,
      cairBaki: sum(cair, (r) => num(r.baki)),
      lunasCount: lunas.length,
      lunasBaki: sum(lunas, (r) => num(r.baki)),
      nplPrevRatio: baseScoped.length ? pct(baseNplBaki, baseBaki) : null,
      branchData,
      produkData,
      unitData,
      aoData,
      topDebitur,
      pipeline,
      pipelineTotal: {
        count: aktif.length,
        plafon: aktif.reduce((s, i) => s + num(i.plafon), 0),
        cair: cairPipe.count,
        cairPlafon: cairPipe.plafon,
        batal: batal.length,
        konversi: pct(cairPipe.count, aktif.length),
      },
      migrasi: Array.from(migMap.values()),
      memburuk,
      membaik,
      kol1Menunggak,
      jatuhTempo,
      konsentrasiTop10: pct(top10Baki, totalBaki),
    };
  }, [allRows, baseRowsAll, branch, simulations, current, baseline]);

  const nplDelta = kpi.nplPrevRatio === null ? null : kpi.nplRatio - kpi.nplPrevRatio;

  // Tren 6 MLF terakhir sampai periode yang dipilih
  const uploadsSampai = useMemo(() => {
    const i = uploads.findIndex((u) => u.id === uploadId);
    return i < 0 ? [] : uploads.slice(i);
  }, [uploads, uploadId]);
  const { data: tren = [] } = useTrenMLF(uploadsSampai, 6);
  const dataTren = tren.map((t) => {
    const c = branch === 'ALL' ? t : t.perCabang[branch] || { baki: 0, npl: 0, kkr: 0, debitur: 0 };
    return {
      label: format(new Date(t.jobdate), 'dd MMM', { locale: idLocale }),
      baki: c.baki / 1e9,
      npl: Number(pct(c.npl, c.baki).toFixed(2)),
      kkr: Number(pct(c.kkr, c.baki).toFixed(2)),
    };
  });

  // Ringkasan kalimat untuk pemimpin — dibaca dalam 10 detik
  const ringkasan: { nada: 'baik' | 'waspada' | 'netral'; teks: React.ReactNode }[] = [];
  if (kpi.pembanding) {
    ringkasan.push({
      nada: kpi.growthBaki >= 0 ? 'baik' : 'waspada',
      teks: <>Baki debet {kpi.growthBaki >= 0 ? 'tumbuh' : 'turun'} <b className="angka">{fmtIDR(Math.abs(kpi.growthBaki))}</b> ({fmtPct(Math.abs(kpi.growthBakiPct))}) sejak {kpi.pembanding}.</>,
    });
  }
  if (nplDelta !== null) {
    ringkasan.push({
      nada: nplDelta <= 0 ? 'baik' : 'waspada',
      teks: <>NPL <b>{fmtPct(kpi.nplRatio)}</b>, {nplDelta <= 0 ? 'membaik' : 'memburuk'} {formatDesimal(Math.abs(nplDelta), 2)} poin dari {fmtPct(kpi.nplPrevRatio ?? 0)}{kpi.nplRatio <= 2 ? ' — masih di bawah batas 2%.' : ' — di atas batas aman 2%.'}</>,
    });
  } else {
    ringkasan.push({ nada: kpi.nplRatio <= 2 ? 'baik' : 'waspada', teks: <>NPL <b>{fmtPct(kpi.nplRatio)}</b> dari {fmtNum(kpi.totalDebitur)} debitur.</> });
  }
  if ((kpi.memburuk?.count ?? 0) > 0 || (kpi.membaik?.count ?? 0) > 0) {
    ringkasan.push({
      nada: (kpi.memburuk?.count ?? 0) > (kpi.membaik?.count ?? 0) ? 'waspada' : 'netral',
      teks: <><b>{fmtNum(kpi.memburuk?.count ?? 0)}</b> rekening turun kolektibilitas (baki <span className="angka">{fmtIDR(kpi.memburuk?.baki ?? 0)}</span>), <b>{fmtNum(kpi.membaik?.count ?? 0)}</b> membaik.</>,
    });
  }
  if ((kpi.kol1Menunggak?.length ?? 0) > 0) {
    ringkasan.push({
      nada: 'waspada',
      teks: <><b>{fmtNum(kpi.kol1Menunggak!.length)}</b> debitur masih KOL 1 tapi sudah menunggak — perlu ditagih sebelum turun ke KOL 2.</>,
    });
  }
  ringkasan.push({
    nada: 'netral',
    teks: <>{fmtNum(kpi.cairCount)} fasilitas baru cair (<span className="angka">{fmtIDR(kpi.cairBaki)}</span>), {fmtNum(kpi.lunasCount)} lunas/tutup. 10 debitur terbesar memegang {fmtPct(kpi.konsentrasiTop10 ?? 0, )} baki.</>,
  });

  return (
    <MainLayout>
      <PageHeader
        title="Executive Dashboard"
        description="Ringkasan KPI portofolio kredit, kualitas aset, dan pipeline — khusus Pemimpin."
        actions={
          <>
            <TombolTanya />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="gap-2"><Download className="h-4 w-4" aria-hidden /> Unduh <ChevronDown className="h-4 w-4 opacity-60" aria-hidden /></Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem onSelect={() => exportExecutivePDF(kpi)}><FileText className="mr-2 h-4 w-4" aria-hidden /> Laporan PDF</DropdownMenuItem>
                <DropdownMenuItem onSelect={() => exportExecutiveExcel(kpi)}><FileSpreadsheet className="mr-2 h-4 w-4" aria-hidden /> Data Excel</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </>
        }
      />

      <div className="flex flex-wrap items-center gap-3 mb-5">
        <Select value={uploadId} onValueChange={setUploadId}>
          <SelectTrigger className="w-full sm:w-[260px]" aria-label="Periode data MLF"><SelectValue placeholder="Pilih periode data (MLF)" /></SelectTrigger>
          <SelectContent>
            {uploads.map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {format(new Date(u.jobdate), 'dd MMM yyyy', { locale: idLocale })} · {fmtNum(u.total_rows)} baris
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select value={branch} onValueChange={setBranch}>
          <SelectTrigger className="w-full sm:w-[220px]" aria-label="Cabang"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="ALL">Seluruh Cabang</SelectItem>
            {BRANCHES.map((b) => (
              <SelectItem key={b.code} value={b.code}>{b.code} · {b.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-4 text-sm text-muted-foreground">
        <Badge variant="outline">Periode: {kpi.periode}</Badge>
        <Badge variant="outline">{kpi.cabang}</Badge>
        {kpi.pembanding && <Badge variant="outline">Pembanding: {kpi.pembanding}</Badge>}
        {isLoading && <span>Memuat data…</span>}
      </div>

      {/* Ringkasan eksekutif */}
      <Card className="mb-5 border-primary/20 bg-primary/[0.03]">
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base"><Sparkles className="h-4 w-4 text-primary" aria-hidden /> Ringkasan periode ini</CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid gap-2 sm:grid-cols-2">
            {ringkasan.map((x, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm leading-relaxed">
                <span aria-hidden className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${x.nada === 'baik' ? 'bg-success' : x.nada === 'waspada' ? 'bg-warning' : 'bg-muted-foreground/50'}`} />
                <span>{x.teks}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {/* KPI utama */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-5">
        <KpiCard icon={Wallet} label="Outstanding (Baki Debet)" value={fmtIDR(kpi.totalBaki)} sub={`Plafon ${fmtIDR(kpi.totalPlafon)}`} delta={kpi.growthBakiPct} />
        <KpiCard icon={Users} label="Total Debitur" value={fmtNum(kpi.totalDebitur)} sub={`${kpi.growthDebitur >= 0 ? '+' : ''}${fmtNum(kpi.growthDebitur)} vs periode lalu`} tone="info" />
        <KpiCard icon={ShieldAlert} label="NPL (KOL 3–5)" value={fmtPct(kpi.nplRatio)} sub={`${fmtNum(kpi.nplCount)} debitur · ${fmtIDR(kpi.nplBaki)}`} tone={kpi.nplRatio > 5 ? 'danger' : 'success'} delta={nplDelta} deltaSuffix=" pp" invertDelta />
        <KpiCard icon={Gauge} label="KKR (KOL 2–5)" value={fmtPct(kpi.kkrRatio)} sub={`${fmtNum(kpi.kkrCount)} debitur · ${fmtIDR(kpi.kkrBaki)}`} tone={kpi.kkrRatio > 10 ? 'warning' : 'success'} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-6">
        <KpiCard icon={TrendingUp} label="Pertumbuhan Kredit" value={fmtIDR(kpi.growthBaki)} sub={`${fmtPct(kpi.growthBakiPct)} sejak ${kpi.pembanding || '-'}`} tone={kpi.growthBaki >= 0 ? 'success' : 'danger'} />
        <KpiCard icon={Banknote} label="Fasilitas Baru Cair" value={fmtNum(kpi.cairCount)} sub={fmtIDR(kpi.cairBaki)} tone="success" />
        <KpiCard icon={Layers} label="Fasilitas Lunas/Tutup" value={fmtNum(kpi.lunasCount)} sub={fmtIDR(kpi.lunasBaki)} tone="info" />
        <KpiCard icon={ShieldAlert} label="Total Tunggakan" value={fmtIDR(kpi.totalTunggakan)} sub={`Pokok ${fmtIDR(kpi.totalTungpk)} · Bunga ${fmtIDR(kpi.totalTungbg)}`} tone="warning" />
      </div>

      {/* Tren & perpindahan kolektibilitas */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4 mb-6">
        <Card className="lg:col-span-3">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Tren {dataTren.length} periode terakhir</CardTitle>
            <p className="text-xs text-muted-foreground">Batang: baki debet (miliar Rp). Garis: NPL dan KKR (%). Garis merah putus-putus = batas NPL 2%.</p>
          </CardHeader>
          <CardContent>
            <div className="h-[260px]">
              {dataTren.length < 2 ? (
                <p className="flex h-full items-center justify-center text-sm text-muted-foreground">Butuh minimal 2 unggahan MLF untuk menampilkan tren.</p>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <ComposedChart data={dataTren} margin={{ top: 18, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="label" fontSize={12} />
                    <YAxis yAxisId="baki" fontSize={12} width={44} tickFormatter={(v) => formatDesimal(v, 0)} />
                    <YAxis yAxisId="pct" orientation="right" fontSize={12} width={40} tickFormatter={(v) => `${formatDesimal(v, 0)}%`} />
                    <RTooltip formatter={(v: any, n: any) => (n === 'Baki (M)' ? `Rp ${formatDesimal(Number(v), 2)} M` : formatPersen(Number(v), 2))} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <ReferenceLine yAxisId="pct" y={2} stroke="#DC2626" strokeDasharray="4 3" />
                    <Bar yAxisId="baki" dataKey="baki" name="Baki (M)" fill="hsl(var(--primary) / 0.25)" radius={[6, 6, 0, 0]} />
                    <Line yAxisId="pct" dataKey="npl" name="NPL" stroke="hsl(var(--destructive))" strokeWidth={2.5} dot={{ r: 3 }}>
                      <LabelList dataKey="npl" position="top" fontSize={11} formatter={(v: any) => formatDesimal(Number(v), 2)} />
                    </Line>
                    <Line yAxisId="pct" dataKey="kkr" name="KKR" stroke="hsl(var(--warning))" strokeWidth={2} dot={{ r: 2.5 }} />
                  </ComposedChart>
                </ResponsiveContainer>
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Perpindahan kolektibilitas</CardTitle>
            <p className="text-xs text-muted-foreground">{kpi.pembanding ? `Dari ${kpi.pembanding} ke ${kpi.periode}` : 'Belum ada periode pembanding'}</p>
          </CardHeader>
          <CardContent>
            <div className="mb-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-destructive/20 bg-destructive/5 p-3">
                <p className="flex items-center gap-1 text-xs font-medium text-destructive"><ArrowDownRight className="h-3.5 w-3.5" aria-hidden /> Turun kualitas</p>
                <p className="text-xl font-bold">{fmtNum(kpi.memburuk?.count ?? 0)} <span className="text-sm font-medium text-muted-foreground">rekening</span></p>
                <p className="angka text-xs text-muted-foreground">{fmtIDR(kpi.memburuk?.baki ?? 0)}</p>
              </div>
              <div className="rounded-xl border border-success/20 bg-success/5 p-3">
                <p className="flex items-center gap-1 text-xs font-medium text-success"><ArrowUpRight className="h-3.5 w-3.5" aria-hidden /> Membaik</p>
                <p className="text-xl font-bold">{fmtNum(kpi.membaik?.count ?? 0)} <span className="text-sm font-medium text-muted-foreground">rekening</span></p>
                <p className="angka text-xs text-muted-foreground">{fmtIDR(kpi.membaik?.baki ?? 0)}</p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-center text-xs">
                <caption className="sr-only">Jumlah rekening per perpindahan KOL (baris = KOL lama, kolom = KOL sekarang)</caption>
                <thead>
                  <tr>
                    <th className="p-1.5 text-left font-medium text-muted-foreground">Lama ↓ / Kini →</th>
                    {[1, 2, 3, 4, 5].map((k) => <th key={k} className="p-1.5 font-semibold">{k}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {[1, 2, 3, 4, 5].map((dari) => (
                    <tr key={dari}>
                      <th className="p-1.5 text-left font-semibold">KOL {dari}</th>
                      {[1, 2, 3, 4, 5].map((ke) => {
                        const sel = kpi.migrasi?.find((m) => m.dari === dari && m.ke === ke);
                        const n = sel?.count ?? 0;
                        const kelas = n === 0 ? 'text-muted-foreground/60' : ke > dari ? 'bg-destructive/10 font-bold text-destructive' : ke < dari ? 'bg-success/10 font-bold text-success' : 'bg-muted/60 font-semibold';
                        return <td key={ke} className={`rounded p-1.5 ${kelas}`} title={sel ? fmtIDR(sel.baki) : undefined}>{n}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Peringatan dini */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base"><AlertTriangle className="h-4 w-4 text-warning" aria-hidden /> KOL 1 tapi sudah menunggak</CardTitle>
            <p className="text-xs text-muted-foreground">{fmtNum(kpi.kol1Menunggak?.length ?? 0)} debitur · berisiko turun ke KOL 2 bila tidak ditagih</p>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {(kpi.kol1Menunggak?.length ?? 0) === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Tidak ada. Semua KOL 1 lancar tanpa tunggakan.</p>
            ) : (
              <Table>
                <TableHeader><TableRow><TableHead>Debitur</TableHead><TableHead className="whitespace-nowrap text-right">Baki</TableHead><TableHead className="whitespace-nowrap text-right">Tunggakan</TableHead></TableRow></TableHeader>
                <TableBody>
                  {kpi.kol1Menunggak!.slice(0, 6).map((d) => (
                    <TableRow key={d.loan}>
                      <TableCell><div className="font-medium">{d.nama}</div><div className="text-xs text-muted-foreground">{d.loan}</div></TableCell>
                      <TableCell className="angka text-right">{fmtIDR(d.baki)}</TableCell>
                      <TableCell className="angka text-right font-semibold text-warning">{fmtIDR(d.tunggakan)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base"><CalendarClock className="h-4 w-4 text-info" aria-hidden /> Jatuh tempo 90 hari ke depan</CardTitle>
            <p className="text-xs text-muted-foreground">{fmtNum(kpi.jatuhTempo?.length ?? 0)} fasilitas · peluang perpanjangan / top up</p>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            {(kpi.jatuhTempo?.length ?? 0) === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">Tidak ada fasilitas yang jatuh tempo dalam 90 hari.</p>
            ) : (
              <Table>
                <TableHeader><TableRow><TableHead>Debitur</TableHead><TableHead>KOL</TableHead><TableHead>Jatuh tempo</TableHead><TableHead className="whitespace-nowrap text-right">Baki</TableHead></TableRow></TableHeader>
                <TableBody>
                  {kpi.jatuhTempo!.slice(0, 6).map((d) => (
                    <TableRow key={d.loan}>
                      <TableCell><div className="font-medium">{d.nama}</div><div className="text-xs text-muted-foreground">{d.loan}</div></TableCell>
                      <TableCell><KolChip kol={d.kol} /></TableCell>
                      <TableCell className="whitespace-nowrap">{format(new Date(d.tanggal), 'dd MMM yyyy', { locale: idLocale })}</TableCell>
                      <TableCell className="angka text-right">{fmtIDR(d.baki)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Kolektibilitas */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <Card className="lg:col-span-1">
          <CardHeader className="pb-2"><CardTitle className="text-base">Komposisi Kolektibilitas</CardTitle></CardHeader>
          <CardContent>
            <div className="h-[240px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={kpi.kolData} dataKey="baki" nameKey="name" innerRadius={55} outerRadius={95} paddingAngle={2}>
                    {kpi.kolData.map((d) => <Cell key={d.kol} fill={KOL_COLOR[d.kol]} />)}
                  </Pie>
                  <RTooltip formatter={(v: any) => fmtIDR(Number(v))} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="space-y-1.5 mt-2">
              {kpi.kolData.map((d) => (
                <div key={d.kol} className="flex items-center gap-2 text-xs">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: KOL_COLOR[d.kol] }} />
                  <span className="flex-1 truncate">{d.name}</span>
                  <span className="font-semibold">{formatPersen(d.share, 1)}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader className="pb-2"><CardTitle className="text-base">Rincian Kolektibilitas</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Kolektibilitas</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Debitur</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Baki Debet</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Tunggakan</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Porsi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {kpi.kolData.map((d) => (
                  <TableRow key={d.kol}>
                    <TableCell>
                      <KolChip kol={d.kol} label />
                    </TableCell>
                    <TableCell className="angka text-right">{fmtNum(d.count)}</TableCell>
                    <TableCell className="angka text-right font-medium">{fmtIDR(d.baki)}</TableCell>
                    <TableCell className="angka text-right">{fmtIDR(d.tunggakan)}</TableCell>
                    <TableCell className="angka text-right">
                      <div className="flex items-center gap-2 justify-end">
                        <Progress value={d.share} className="hidden w-12 h-1.5 xl:block" aria-hidden />
                        <span className="text-xs font-semibold w-12 text-right">{formatPersen(d.share, 1)}</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                <TableRow className="font-semibold bg-muted/40">
                  <TableCell>Total (tanpa ekstrakomtabel)</TableCell>
                  <TableCell className="angka text-right">{fmtNum(kpi.totalDebitur)}</TableCell>
                  <TableCell className="angka text-right">{fmtIDR(kpi.totalBaki)}</TableCell>
                  <TableCell className="angka text-right">{fmtIDR(kpi.totalTunggakan)}</TableCell>
                  <TableCell className="angka text-right">100%</TableCell>
                </TableRow>
              </TableBody>
            </Table>
            <p className="text-xs text-muted-foreground mt-2">
              Ekstrakomtabel: {fmtNum(kpi.ekstraCount)} rekening · {fmtIDR(kpi.ekstraBaki)} (tidak dihitung dalam rasio).
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Pipeline */}
      <Card className="mb-6">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Loan Pipeline (Simulasi → Cair)</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-4">
            {kpi.pipeline.map((p) => (
              <div key={p.stage} className="rounded-xl border border-border/60 p-3 bg-muted/30">
                <p className="text-xs text-muted-foreground">{p.label}</p>
                <p className="text-xl font-bold">{fmtNum(p.count)}</p>
                <p className="text-xs text-muted-foreground truncate">{fmtIDR(p.plafon)}</p>
              </div>
            ))}
          </div>
          <div className="h-[220px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={kpi.pipeline}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="label" fontSize={11} />
                <YAxis fontSize={11} tickFormatter={(v) => fmtNum(Number(v))} />
                <RTooltip formatter={(v: any, n: any) => (n === 'plafon' ? fmtIDR(Number(v)) : fmtNum(Number(v)))} />
                <Legend />
                <Bar dataKey="count" name="Jumlah Pengajuan" fill="hsl(var(--primary))" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-4 text-sm mt-3">
            <span>Total pengajuan aktif: <b>{fmtNum(kpi.pipelineTotal.count)}</b> ({fmtIDR(kpi.pipelineTotal.plafon)})</span>
            <span>Realisasi cair: <b>{fmtNum(kpi.pipelineTotal.cair)}</b> ({fmtIDR(kpi.pipelineTotal.cairPlafon)})</span>
            <span>Dibatalkan: <b>{fmtNum(kpi.pipelineTotal.batal)}</b></span>
            <span>Konversi: <b>{fmtPct(kpi.pipelineTotal.konversi)}</b></span>
          </div>
        </CardContent>
      </Card>

      {/* Cabang & produk */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Kinerja per Cabang</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Cabang</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Debitur</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Baki Debet</TableHead>
                  <TableHead className="whitespace-nowrap text-right">NPL</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {kpi.branchData.map((b) => (
                  <TableRow key={b.code}>
                    <TableCell className="font-medium">{b.code} · {b.name}</TableCell>
                    <TableCell className="angka text-right">{fmtNum(b.count)}</TableCell>
                    <TableCell className="angka text-right">{fmtIDR(b.baki)}</TableCell>
                    <TableCell className="angka text-right">
                      <Badge variant={b.nplRatio > 5 ? 'destructive' : 'secondary'}>{fmtPct(b.nplRatio)}</Badge>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {kpi.unitData.length > 0 && (
              <div className="mt-4">
                <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">Capem Telihan per Unit</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {kpi.unitData.map((u) => (
                    <div key={u.unit} className="rounded-lg border p-2">
                      <p className="text-xs text-muted-foreground">{u.unit}</p>
                      <p className="text-sm font-bold">{fmtNum(u.count)} debitur</p>
                      <p className="angka text-xs">{fmtIDR(u.baki)}</p>
                      <p className="text-xs text-muted-foreground">NPL {fmtPct(pct(u.npl, u.baki))}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Portofolio per Produk (Top 8)</CardTitle></CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={kpi.produkData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                  <XAxis type="number" fontSize={12} tickFormatter={(v) => `${formatDesimal(Number(v) / 1e9, 1)} M`} />
                  <YAxis type="category" dataKey="name" width={130} fontSize={12} />
                  <RTooltip formatter={(v: any) => fmtIDR(Number(v))} />
                  <Bar dataKey="baki" name="Baki Debet" fill="hsl(var(--primary))" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* AO & top tunggakan */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">Kinerja Account Officer</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>AO</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Debitur</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Baki Debet</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Tunggakan</TableHead>
                  <TableHead className="whitespace-nowrap text-right">NPL</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {kpi.aoData.map((a) => (
                  <TableRow key={a.ao}>
                    <TableCell className="font-medium">{a.ao}</TableCell>
                    <TableCell className="angka text-right">{fmtNum(a.count)}</TableCell>
                    <TableCell className="angka text-right">{fmtIDR(a.baki)}</TableCell>
                    <TableCell className="angka text-right">{fmtIDR(a.tunggakan)}</TableCell>
                    <TableCell className="angka text-right">{fmtPct(a.nplRatio)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-base">10 Tunggakan Terbesar</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Debitur</TableHead>
                  <TableHead>KOL</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Baki Debet</TableHead>
                  <TableHead className="whitespace-nowrap text-right">Tunggakan</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {kpi.topDebitur.map((d) => (
                  <TableRow key={d.loan}>
                    <TableCell>
                      <div className="font-medium truncate max-w-[180px]">{d.nama}</div>
                      <div className="text-xs text-muted-foreground">{d.loan}</div>
                    </TableCell>
                    <TableCell>
                      <KolChip kol={d.kol} />
                    </TableCell>
                    <TableCell className="angka text-right">{fmtIDR(d.baki)}</TableCell>
                    <TableCell className="angka text-right font-semibold text-destructive">{fmtIDR(d.tunggakan)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>
    </MainLayout>
  );
};

export default ExecutiveDashboardPage;
