import React, { useEffect, useMemo } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { StatCard } from '@/components/ui/stat-card';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  Mail, 
  Send, 
  CreditCard, 
  FileText, 
  Download, 
  Plus,
  TrendingUp,
  Clock,
  HardDrive,
  Database,
  Landmark,
  Loader2,
  XCircle,
  CheckCircle2,
  FileBarChart,
  LayoutGrid,
} from 'lucide-react';
import { OjkReportDialog } from '@/components/ojk/OjkReportDialog';
import { TombolTanya } from '@/components/tanya/TanyaBluebook';
import {
  WidgetArsip, WidgetATM, WidgetBaki, WidgetKabar, WidgetKol2, WidgetNPL, WidgetPantauKol2, WidgetPencairan, WidgetSlik, WidgetSurat, WidgetTanya, WidgetTugas,
} from '@/components/dashboard/BentoWidgets';
import { getJenisKredit } from '@/lib/supabase-store';
import { CustomizableGrid, type WidgetDef } from '@/components/dashboard/CustomizableGrid';
import { supabase } from '@/integrations/supabase/client';
import { getStorageUsage } from '@/lib/storage';
import { exportAllTables } from '@/lib/export';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/hooks/use-toast';
import { useDashboardData } from '@/hooks/use-dashboard-data';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from 'recharts';

const COLORS = ['hsl(217, 91%, 45%)', 'hsl(45, 93%, 47%)', 'hsl(142, 76%, 36%)'];

/** Berapa bulan terakhir yang digambar di grafik mini kartu statistik. */
const BULAN_SPARKLINE = 6;

/** Jumlah data per bulan untuk 6 bulan terakhir (urut: paling lama → bulan ini). */
function riwayatBulanan(items?: { createdAt: Date }[]): number[] {
  const sekarang = new Date();
  const ember = new Array<number>(BULAN_SPARKLINE).fill(0);
  (items ?? []).forEach((it) => {
    const d = it?.createdAt;
    if (!(d instanceof Date) || Number.isNaN(d.getTime())) return;
    const selisih = (sekarang.getFullYear() - d.getFullYear()) * 12 + (sekarang.getMonth() - d.getMonth());
    if (selisih >= 0 && selisih < BULAN_SPARKLINE) ember[BULAN_SPARKLINE - 1 - selisih] += 1;
  });
  return ember;
}

/** Perubahan bulan ini dibanding bulan lalu, untuk ditampilkan di kartu. */
function trenBulanan(data: number[]) {
  const ini = data[data.length - 1] ?? 0;
  const lalu = data[data.length - 2] ?? 0;
  // Bulan lalu nol → persentasenya tidak bermakna, lebih baik tidak ditampilkan
  if (!lalu) return undefined;
  const pct = ((ini - lalu) / lalu) * 100;
  return { value: pct, isPositive: pct >= 0, suffix: '% dari bulan lalu' };
}

const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const { isAdmin, userName, user } = useAuth();
  const [ojkScope, setOjkScope] = React.useState<'mine' | 'all'>(isAdmin ? 'all' : 'mine');
  const ojkUserFilter = ojkScope === 'mine' ? userName : null;
  const { suratMasuk, suratKeluar, sppk, pk, kkmpak, isLoading, refetchAll, counts, ojkStats } = useDashboardData(ojkUserFilter);

  // Penggunaan database (admin only) — dihitung langsung di server untuk SEMUA tabel Bluebook,
  // tanpa terpengaruh RLS, sehingga angkanya sinkron dengan Activity Log & data sebenarnya.
  const { data: dbUsage } = useQuery({
    queryKey: ['db-usage'],
    queryFn: async () => {
      const { data, error } = await supabase.rpc('get_database_usage' as any);
      if (error) throw error;
      const u = data as any;
      return {
        tables: (u?.tables ?? []) as { table: string; rows: number; bytes: number }[],
        totalRows: Number(u?.total_rows ?? 0),
        dbBytes: Number(u?.database_bytes ?? 0),
      };
    },
    enabled: isAdmin,
    staleTime: 1000 * 30,
    refetchOnWindowFocus: true,
    refetchInterval: 1000 * 60,
  });

  // File storage usage (admin only) — now backed by Cloudflare R2 (see
  // functions/api/storage/list.ts). R2's list() is flat, so this gets the
  // true total across every folder with no depth limit (the old Supabase
  // Storage version only recursed one level deep and under-counted nested
  // folders like security-log/foto).
  const { data: fileStorageData } = useQuery({
    queryKey: ['file-storage-usage'],
    queryFn: async () => {
      const { totalBytes, totalFiles } = await getStorageUsage();
      return { usedBytes: totalBytes, fileCount: totalFiles };
    },
    enabled: isAdmin,
    staleTime: 1000 * 30,
    refetchOnWindowFocus: true,
    refetchInterval: 1000 * 60,
  });

  // Kuota disk database (bukan batas jumlah baris) — sumber batas nyata di Lovable Cloud.
  const maxDbBytes = 8 * 1024 * 1024 * 1024; // 8 GB
  const dbUsedPercent = dbUsage ? Math.min(Math.round((dbUsage.dbBytes / maxDbBytes) * 100), 100) : 0;
  const topTables = useMemo(
    () => [...(dbUsage?.tables ?? [])].sort((a, b) => b.rows - a.rows).slice(0, 3),
    [dbUsage],
  );
  const maxStorageBytes = 10 * 1024 * 1024 * 1024; // 10GB — Cloudflare R2 free tier
  const fileUsedPercent = fileStorageData ? Math.min(Math.round((fileStorageData.usedBytes / maxStorageBytes) * 100), 100) : 0;


  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  };

  useEffect(() => {
    // Realtime: any change in core public tables triggers refetch of stats AND
    // the admin storage/db usage cards so the gauges are always up-to-date.
    const invalidateUsage = () => {
      refetchAll();
      queryClient.invalidateQueries({ queryKey: ['db-usage'] });
      queryClient.invalidateQueries({ queryKey: ['file-storage-usage'] });
    };
    const tablesToWatch = [
      'surat_masuk', 'surat_keluar', 'sppk', 'pk', 'kkmpak', 'nomor_loan',
      'pengisian_atm', 'penyelesaian_selisih', 'kartu_tertelan',
      'agenda_kredit_entry', 'call_memo_penagihan', 'debitur_kontak',
      'mlf_data', 'mlf_uploads',
      'security_shift', 'security_log_entry', 'security_log_comment',
      'activity_log', 'recycle_bin',
    ];
    let channel = supabase.channel('dashboard-changes');
    tablesToWatch.forEach((t) => {
      channel = channel.on('postgres_changes' as any, { event: '*', schema: 'public', table: t }, invalidateUsage);
    });
    channel.subscribe();

    // Also refetch storage gauges when the tab regains focus
    const onFocus = () => {
      queryClient.invalidateQueries({ queryKey: ['db-usage'] });
      queryClient.invalidateQueries({ queryKey: ['file-storage-usage'] });
    };
    window.addEventListener('focus', onFocus);

    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener('focus', onFocus);
    };
  }, [refetchAll, queryClient]);

  // Nama jenis kredit (agenda kredit menyimpan id-nya, bukan nama)
  const { data: daftarJenisKredit = [] } = useQuery({ queryKey: ['jenis-kredit'], queryFn: getJenisKredit, staleTime: 30 * 60 * 1000 });
  const namaJenisKredit = useMemo(() => new Map(daftarJenisKredit.map((j: any) => [j.id, j.nama])), [daftarJenisKredit]);

  // Memoize computed values
  const totalAgendaKredit = useMemo(() => counts.sppk + counts.pk + counts.kkmpak, [counts]);

  // Grafik mini + tren bulanan untuk kartu Ringkasan Dokumen
  const spark = useMemo(() => {
    const masuk = riwayatBulanan(suratMasuk as any);
    const keluar = riwayatBulanan(suratKeluar as any);
    const kredit = riwayatBulanan([...(sppk as any ?? []), ...(pk as any ?? []), ...(kkmpak as any ?? [])]);
    const semua = masuk.map((v, i) => v + keluar[i] + kredit[i]);
    return { masuk, keluar, kredit, semua };
  }, [suratMasuk, suratKeluar, sppk, pk, kkmpak]);

  const barChartData = useMemo(() => [
    { name: 'Surat Masuk', value: counts.suratMasuk, fill: 'hsl(217, 91%, 45%)' },
    { name: 'Surat Keluar', value: counts.suratKeluar, fill: 'hsl(45, 93%, 47%)' },
    { name: 'SPPK', value: counts.sppk, fill: 'hsl(142, 76%, 36%)' },
    { name: 'PK', value: counts.pk, fill: 'hsl(262, 83%, 58%)' },
    { name: 'KK/MPAK', value: counts.kkmpak, fill: 'hsl(0, 84%, 60%)' },
  ], [counts]);

  const pieChartData = useMemo(() => [
    { name: 'Surat Masuk', value: counts.suratMasuk },
    { name: 'Surat Keluar', value: counts.suratKeluar },
    { name: 'Agenda Kredit', value: totalAgendaKredit },
  ], [counts, totalAgendaKredit]);

  // Memoize recent data (only compute when data changes)
  const recentSuratMasuk = useMemo(() => 
    [...suratMasuk]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5),
    [suratMasuk]
  );

  const recentSuratKeluar = useMemo(() => 
    [...suratKeluar]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5),
    [suratKeluar]
  );

  const recentAgendaKredit = useMemo(() => 
    [...sppk, ...pk.map(p => ({ ...p, nomorSPPK: p.nomorPK }))]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 5),
    [sppk, pk]
  );

  const handleExportAll = async () => {
    try {
      await exportAllTables();
      toast({ title: 'Export Berhasil', description: 'Semua data telah diekspor ke file Excel.' });
    } catch (error) {
      toast({ 
        title: 'Export Gagal', 
        description: 'Terjadi kesalahan saat mengekspor data.', 
        variant: 'destructive' 
      });
    }
  };

  // Show skeleton while loading (handled by Suspense, but keep for data loading)
  if (isLoading) {
    return (
      <MainLayout>
        <div className="space-y-6 animate-pulse">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="h-8 w-48 bg-muted rounded mb-2" />
              <div className="h-4 w-72 bg-muted rounded" />
            </div>
            <div className="h-10 w-40 bg-muted rounded" />
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="h-24 bg-muted rounded-xl" />
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="h-48 bg-muted rounded-xl" />
            <div className="h-48 bg-muted rounded-xl" />
          </div>
        </div>
      </MainLayout>
    );
  }

  // Widget dashboard — susunan, ukuran & visibilitasnya bisa diatur tiap user
  const SEMUA_UKURAN: WidgetDef['sizes'] = ['xs', 's', 'm', 'l'];
  const widgets: WidgetDef[] = [
    // ---------------------------------------------------------- Bento
    { id: 'b-npl', title: 'Rasio NPL', defaultSize: 'm', sizes: SEMUA_UKURAN, render: () => <WidgetNPL /> },
    { id: 'b-tugas', title: 'Tugas hari ini', defaultSize: 'm', sizes: SEMUA_UKURAN, render: () => <WidgetTugas slikMenunggu={ojkStats.diajukan} /> },
    { id: 'b-tanya', title: 'Tanya Bluebook', defaultSize: 'm', sizes: SEMUA_UKURAN, render: () => <WidgetTanya /> },
    { id: 'b-baki', title: 'Baki Telihan', defaultSize: 'xs', sizes: SEMUA_UKURAN, render: () => <WidgetBaki /> },
    { id: 'b-kol2', title: 'Kol 2 Telihan', defaultSize: 'xs', sizes: SEMUA_UKURAN, render: () => <WidgetKol2 /> },
    { id: 'b-pencairan', title: 'Pencairan', defaultSize: 's', sizes: SEMUA_UKURAN, render: () => <WidgetPencairan /> },
    { id: 'b-kol2-pantau', title: 'Pantauan kol 2', defaultSize: 's', sizes: SEMUA_UKURAN, render: () => <WidgetPantauKol2 /> },
    { id: 'b-kabar', title: 'Kabar terbaru', defaultSize: 's', sizes: SEMUA_UKURAN, render: () => <WidgetKabar suratMasuk={suratMasuk as any} /> },
    { id: 'b-slik', title: 'SLIK OJK', defaultSize: 'xs', sizes: SEMUA_UKURAN, render: () => <WidgetSlik stats={ojkStats} userName={userName} filter={ojkUserFilter} /> },
    { id: 'b-arsip', title: 'Arsip & Khasanah', defaultSize: 'xs', sizes: SEMUA_UKURAN, render: () => <WidgetArsip /> },
    { id: 'b-atm', title: 'ATM Telihan', defaultSize: 'xs', sizes: SEMUA_UKURAN, render: () => <WidgetATM /> },
    { id: 'b-surat', title: 'Surat', defaultSize: 'xs', sizes: SEMUA_UKURAN, render: () => <WidgetSurat masuk={suratMasuk as any} keluar={suratKeluar as any} /> },
    // ---------------------------------------------------------- widget lama (bisa ditampilkan lagi lewat Atur dashboard)
    {
      id: 'ringkasan',
      title: 'Ringkasan Dokumen',
      defaultHidden: true,
      defaultSize: 'l',
      render: () => (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 content-start">
          <StatCard
            title="Surat Masuk"
            value={counts.suratMasuk}
            icon={Mail}
            tint="blue"
            sparkline={spark.masuk}
            trend={trenBulanan(spark.masuk)}
          />
          <StatCard
            title="Surat Keluar"
            value={counts.suratKeluar}
            icon={Send}
            tint="sky"
            sparkline={spark.keluar}
            trend={trenBulanan(spark.keluar)}
          />
          <StatCard
            title="Agenda Kredit"
            value={totalAgendaKredit}
            icon={CreditCard}
            tint="emerald"
            sparkline={spark.kredit}
            trend={trenBulanan(spark.kredit)}
          />
          <StatCard
            title="Total Dokumen"
            value={counts.suratMasuk + counts.suratKeluar + totalAgendaKredit}
            icon={FileText}
            tint="violet"
            sparkline={spark.semua}
            trend={trenBulanan(spark.semua)}
          />
        </div>
      ),
    },
    ...(isAdmin && dbUsage
      ? ([
        {
          id: 'database',
          defaultHidden: true,
          title: 'Penggunaan Database',
          defaultSize: 'm',
          render: () => (
            <Card className="shadow-card">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <Database className="w-4 h-4 text-primary" />
                  <span className="text-sm font-medium">Penggunaan Database</span>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{formatBytes(dbUsage.dbBytes)} terpakai</span>
                    <span>{formatBytes(maxDbBytes)}</span>
                  </div>
                  <div className="h-3 rounded-full bg-secondary overflow-hidden">
                    <div 
                      className="h-full rounded-full bg-primary transition-all duration-500"
                      style={{ width: `${Math.max(dbUsedPercent, 1)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-sm bg-primary" />
                      <span className="text-muted-foreground">Digunakan: <span className="font-medium text-foreground">{dbUsedPercent}%</span></span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-sm bg-secondary border border-border" />
                      <span className="text-muted-foreground">Sisa: <span className="font-medium text-foreground">{formatBytes(Math.max(maxDbBytes - dbUsage.dbBytes, 0))}</span></span>
                    </div>
                  </div>
                  <div className="pt-1 text-[11px] text-muted-foreground leading-relaxed">
                    Total {dbUsage.totalRows.toLocaleString('id-ID')} baris di {dbUsage.tables.length} tabel
                    {topTables.length > 0 && (
                      <> · terbesar: {topTables.map((t) => `${t.table} (${t.rows.toLocaleString('id-ID')})`).join(', ')}</>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>
          ),
        },
        {
          id: 'penyimpanan',
          defaultHidden: true,
          title: 'Penyimpanan File',
          defaultSize: 'm',
          render: () => (
            <Card className="shadow-card">
              <CardContent className="p-4">
                <div className="flex items-center gap-2 mb-3">
                  <HardDrive className="w-4 h-4 text-primary" />
                  <span className="text-sm font-medium">Penyimpanan File</span>
                </div>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs text-muted-foreground">
                    <span>{fileStorageData ? formatBytes(fileStorageData.usedBytes) : '0 B'} terpakai ({fileStorageData?.fileCount || 0} file)</span>
                    <span>1 GB</span>
                  </div>
                  <div className="h-3 rounded-full bg-secondary overflow-hidden">
                    <div 
                      className="h-full rounded-full bg-primary transition-all duration-500"
                      style={{ width: `${Math.max(fileUsedPercent, 1)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs">
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-sm bg-primary" />
                      <span className="text-muted-foreground">Digunakan: <span className="font-medium text-foreground">{fileStorageData ? formatBytes(fileStorageData.usedBytes) : '0 B'}</span></span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <div className="w-2 h-2 rounded-sm bg-secondary border border-border" />
                      <span className="text-muted-foreground">Sisa: <span className="font-medium text-foreground">{fileStorageData ? formatBytes(maxStorageBytes - fileStorageData.usedBytes) : '10 GB'}</span></span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          ),
        },
        ] as WidgetDef[])
      : []),
    {
      id: 'aksi-cepat',
      defaultHidden: true,
      title: 'Quick Actions',
      defaultSize: 'm',
      render: () => (
        <Card className="shadow-card hover:shadow-card-hover transition-shadow">
          <CardHeader className="pb-3">
            <CardTitle className="font-display text-lg flex items-center gap-2">
              <Plus className="w-5 h-5 text-primary" />
              Quick Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="grid grid-cols-2 gap-3">
            <button
              onClick={() => navigate('/surat-masuk?action=add')}
              className="relative group flex flex-col items-center justify-center gap-3 p-6 rounded-xl border border-border bg-gradient-to-br from-primary/5 to-primary/10 hover:from-primary/10 hover:to-primary/20 hover:border-primary/30 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md overflow-hidden"
            >
              <div className="absolute top-2 right-2 opacity-[0.06] group-hover:opacity-[0.1] transition-opacity">
                <Mail className="w-20 h-20 -rotate-12" />
              </div>
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                <Mail className="w-6 h-6 text-primary" />
              </div>
              <div className="text-center z-10">
                <p className="font-semibold text-sm text-foreground">Input Surat Masuk</p>
                <p className="text-xs text-muted-foreground mt-0.5">Tambah surat baru</p>
              </div>
            </button>
            <button
              onClick={() => navigate('/surat-keluar?action=add')}
              className="relative group flex flex-col items-center justify-center gap-3 p-6 rounded-xl border border-border bg-gradient-to-br from-secondary/5 to-secondary/10 hover:from-secondary/10 hover:to-secondary/20 hover:border-secondary/30 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-md overflow-hidden"
            >
              <div className="absolute top-2 right-2 opacity-[0.06] group-hover:opacity-[0.1] transition-opacity">
                <Send className="w-20 h-20 -rotate-12" />
              </div>
              <div className="w-12 h-12 rounded-xl bg-secondary/10 flex items-center justify-center group-hover:bg-secondary/20 transition-colors">
                <Send className="w-6 h-6 text-secondary" />
              </div>
              <div className="text-center z-10">
                <p className="font-semibold text-sm text-foreground">Input Surat Keluar</p>
                <p className="text-xs text-muted-foreground mt-0.5">Kirim surat baru</p>
              </div>
            </button>
          </CardContent>
        </Card>
      ),
    },
    {
      id: 'distribusi',
      defaultHidden: true,
      title: 'Distribusi Dokumen',
      defaultSize: 'm',
      render: () => (
        <Card className="shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="font-display text-lg flex items-center gap-2">
              <TrendingUp className="w-5 h-5 text-primary" />
              Distribusi Dokumen
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[150px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={pieChartData} cx="50%" cy="50%" innerRadius={40} outerRadius={60} paddingAngle={5} dataKey="value">
                    {pieChartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="flex flex-wrap justify-center gap-4 mt-2 text-sm">
              {pieChartData.map((entry, index) => (
                <div key={entry.name} className="flex items-center gap-1">
                  <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index] }} />
                  <span className="text-muted-foreground text-xs sm:text-sm">{entry.name}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ),
    },
    {
      id: 'statistik-arsip',
      defaultHidden: true,
      title: 'Statistik Arsip',
      defaultSize: 'l',
      render: () => (
        <Card className="shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="font-display text-lg">Statistik Arsip</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={barChartData}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis dataKey="name" className="text-xs" tick={{ fontSize: 10 }} />
                  <YAxis className="text-xs" />
                  <Tooltip contentStyle={{ backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))', borderRadius: '8px' }} />
                  <Bar dataKey="value" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      ),
    },
    {
      id: 'slik-ojk',
      defaultHidden: true,
      title: 'Pengajuan SLIK OJK',
      defaultSize: 'l',
      render: () => (
        <Card className="shadow-card overflow-hidden border-primary/10">
          <div className="bg-gradient-to-r from-primary/5 via-primary/[0.03] to-transparent border-b border-border/60 px-5 py-4 flex items-center justify-between gap-3 flex-wrap">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0">
                <Landmark className="w-5 h-5 text-primary" />
              </div>
              <div>
                <h2 className="text-base font-display font-semibold leading-tight">Pengajuan SLIK OJK</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  {ojkScope === 'mine'
                    ? `Menampilkan data yang Anda input (${userName})`
                    : 'Menampilkan seluruh data dari semua user input'}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {isAdmin && (
                <div className="inline-flex rounded-lg border border-border bg-background p-0.5 text-xs">
                  <button
                    onClick={() => setOjkScope('mine')}
                    className={`px-3 py-1.5 rounded-md font-medium transition-colors ${ojkScope === 'mine' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    Milik Saya
                  </button>
                  <button
                    onClick={() => setOjkScope('all')}
                    className={`px-3 py-1.5 rounded-md font-medium transition-colors ${ojkScope === 'all' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                  >
                    Semua
                  </button>
                </div>
              )}
              <OjkReportDialog
                generatedBy={userName}
                userInputFilter={ojkUserFilter}
                trigger={
                  <Button size="sm" className="gap-2 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all">
                    <FileBarChart className="w-4 h-4" />
                    Generate Laporan
                  </Button>
                }
              />
            </div>
          </div>
          <CardContent className="p-5">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <StatCard
                title="Total Pengajuan"
                value={ojkStats.total}
                icon={Landmark}
                variant="primary"
                description={ojkStats.diajukan > 0 ? `${ojkStats.diajukan} menunggu aksi` : undefined}
              />
              <StatCard title="Diproses" value={ojkStats.diproses} icon={Loader2} tint="amber" attention={ojkStats.diproses > 0} />
              <StatCard title="Disetujui" value={ojkStats.selesai} icon={CheckCircle2} variant="success" />
              <StatCard title="Ditolak" value={ojkStats.ditolak} icon={XCircle} variant="default" />
            </div>
          </CardContent>
        </Card>
      ),
    },
    {
      id: 'surat-masuk-terbaru',
      defaultHidden: true,
      title: 'Surat Masuk Terbaru',
      defaultSize: 's',
      render: () => (
        <Card className="shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="font-display text-lg flex items-center gap-2">
              <Clock className="w-5 h-5 text-primary" />
              Surat Masuk Terbaru
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentSuratMasuk.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Belum ada data</p>
              ) : (
                recentSuratMasuk.map((item) => (
                  <div key={item.id} className="p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                    <p className="font-medium text-sm text-foreground truncate">{item.nomorAgenda}</p>
                    <p className="text-xs text-muted-foreground truncate">{item.perihal}</p>
                    <p className="text-xs text-muted-foreground">{item.namaPengirim}</p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      ),
    },
    {
      id: 'surat-keluar-terbaru',
      defaultHidden: true,
      title: 'Surat Keluar Terbaru',
      defaultSize: 's',
      render: () => (
        <Card className="shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="font-display text-lg flex items-center gap-2">
              <Clock className="w-5 h-5 text-secondary" />
              Surat Keluar Terbaru
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentSuratKeluar.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Belum ada data</p>
              ) : (
                recentSuratKeluar.map((item) => (
                  <div key={item.id} className="p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                    <p className="font-medium text-sm text-foreground truncate">{item.nomorAgenda}</p>
                    <p className="text-xs text-muted-foreground truncate">{item.perihal}</p>
                    <p className="text-xs text-muted-foreground">{item.namaPenerima}</p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      ),
    },
    {
      id: 'agenda-kredit-terbaru',
      defaultHidden: true,
      title: 'Agenda Kredit Terbaru',
      defaultSize: 's',
      render: () => (
        <Card className="shadow-card">
          <CardHeader className="pb-3">
            <CardTitle className="font-display text-lg flex items-center gap-2">
              <Clock className="w-5 h-5 text-success" />
              Agenda Kredit Terbaru
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {recentAgendaKredit.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">Belum ada data</p>
              ) : (
                recentAgendaKredit.map((item: any) => (
                  <div key={item.id} className="p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors">
                    <p className="font-medium text-sm text-foreground truncate">{item.nomorSPPK}</p>
                    <p className="text-xs text-muted-foreground truncate">{item.namaDebitur}</p>
                    <p className="text-xs text-muted-foreground">{namaJenisKredit.get(item.jenisKredit) ?? (/^[0-9a-f-]{36}$/i.test(item.jenisKredit || '') ? '' : item.jenisKredit)}</p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      ),
    },
  ];

  return (
    <MainLayout>
      <CustomizableGrid
        storageKey="dashboard-bento"
        userId={user?.id}
        widgets={widgets}
        renderToggle={({ editing, toggle }) => (
          <PageHeader
            title="Dashboard"
            description={`${new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} · Selamat ${(() => { const j = new Date().getHours(); return j < 10 ? 'pagi' : j < 15 ? 'siang' : j < 18 ? 'sore' : 'malam'; })()}, ${(userName || '').split(' ')[0]}`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                <TombolTanya />
                <Button variant={editing ? 'secondary' : 'outline'} onClick={toggle} className="gap-2">
                  <LayoutGrid className="w-4 h-4" />
                  <span className="hidden sm:inline">{editing ? 'Selesai mengatur' : 'Atur dashboard'}</span>
                </Button>
                <Button onClick={handleExportAll} className="gap-2">
                  <Download className="w-4 h-4" />
                  <span className="hidden sm:inline">Export Semua Data</span>
                </Button>
              </div>
            }
          />
        )}
      />
    </MainLayout>
  );
};

export default Dashboard;
