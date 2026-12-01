import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertTriangle, Archive, ArrowRight, Banknote, Bell, CalendarClock, CheckCircle2, ChevronRight, ClipboardCheck,
  FileBarChart, Landmark, Mail, Phone, Send, ShieldCheck, TrendingDown, TrendingUp, Wallet,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn } from '@/lib/utils';
import { OjkReportDialog } from '@/components/ojk/OjkReportDialog';
import { bukaTanya, useBolehTanya } from '@/components/tanya/TanyaBluebook';
import kepala from '@/assets/tanya/maskot-kepala.webp';
import { useDashboardBento, useRingkasArsip, useRingkasATM, type UnitDash } from '@/hooks/use-dashboard-bento';

// ------------------------------------------------------------------ format
const rp = (x: number) => {
  const a = Math.abs(x);
  if (a >= 1e9) return `Rp ${(x / 1e9).toLocaleString('id-ID', { maximumFractionDigits: 2 })} M`;
  if (a >= 1e6) return `Rp ${(x / 1e6).toLocaleString('id-ID', { maximumFractionDigits: 1 })} jt`;
  if (a >= 1e3) return `Rp ${Math.round(x / 1e3).toLocaleString('id-ID')} rb`;
  return `Rp ${Math.round(x).toLocaleString('id-ID')}`;
};
const pct = (x: number) => `${x.toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`;
const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const bln = (s: string) => BLN[Number(s.slice(5, 7)) - 1] ?? '';
const tgl = (s: string) => `${Number(s.slice(8, 10))} ${bln(s)}`;

// ------------------------------------------------------------------ kerangka
const Kartu: React.FC<{
  judul: string;
  ikon: React.ElementType;
  warna?: string;
  ke?: { label: string; href: string };
  className?: string;
  children: React.ReactNode;
}> = ({ judul, ikon: Ikon, warna = 'text-primary', ke, className, children }) => {
  const navigate = useNavigate();
  return (
    <Card className={cn('flex h-full flex-1 flex-col p-4 shadow-card sm:p-5', className)}>
      <div className="mb-2 flex items-center gap-2">
        <Ikon className={cn('h-[18px] w-[18px]', warna)} />
        <h3 className="font-display text-[15px] font-bold text-foreground">{judul}</h3>
        {ke && (
          <button type="button" onClick={() => navigate(ke.href)} className="ml-auto flex items-center gap-0.5 text-xs font-semibold text-primary hover:underline">
            {ke.label} <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
      <div className="flex-1">{children}</div>
    </Card>
  );
};

const Kosong: React.FC<{ teks?: string }> = ({ teks = 'Memuat data MLF…' }) => (
  <div className="flex h-full min-h-[80px] items-center justify-center text-sm text-muted-foreground">{teks}</div>
);

const Spark: React.FC<{ nilai: number[]; warna: string; w?: number; h?: number }> = ({ nilai, warna, w = 90, h = 30 }) => {
  if (nilai.length < 2) return null;
  const mx = Math.max(...nilai);
  const mn = Math.min(...nilai);
  const rg = mx - mn || 1;
  const pts = nilai.map((v, i) => `${((i * w) / (nilai.length - 1)).toFixed(1)},${(h - 3 - ((v - mn) / rg) * (h - 8)).toFixed(1)}`).join(' ');
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="flex-none">
      <polygon points={`0,${h} ${pts} ${w},${h}`} fill={warna} fillOpacity={0.14} />
      <polyline points={pts} fill="none" stroke={warna} strokeWidth={2} strokeLinejoin="round" />
    </svg>
  );
};

const Batang: React.FC<{ data: { label: string; nilai: number }[]; tinggi?: number; terang?: boolean }> = ({ data, tinggi = 70, terang }) => {
  const mx = Math.max(...data.map((d) => d.nilai), 0) * 1.1 || 1;
  return (
    <div className="flex items-end gap-1.5" style={{ height: tinggi + 16 }}>
      {data.map((d, i) => {
        const akhir = i === data.length - 1;
        return (
          <div key={i} className="flex flex-1 flex-col items-center justify-end gap-1">
            <div
              className={cn('w-full rounded-t-md', akhir ? (terang ? 'bg-orange-400' : 'bg-primary') : terang ? 'bg-white/30' : 'bg-primary/20')}
              style={{ height: Math.max(3, (d.nilai / mx) * tinggi) }}
              title={`${d.label}`}
            />
            <span className={cn('text-[10px]', terang ? 'text-sky-100/80' : 'text-muted-foreground')}>{d.label}</span>
          </div>
        );
      })}
    </div>
  );
};

const Ikon: React.FC<{ ikon: React.ElementType; kelas: string }> = ({ ikon: I, kelas }) => (
  <span className={cn('flex h-8 w-8 flex-none items-center justify-center rounded-[10px]', kelas)}>
    <I className="h-4 w-4" />
  </span>
);

// ------------------------------------------------------------------ NPL (kartu bintang)
export const WidgetNPL: React.FC = () => {
  const [unit, setUnit] = useState<UnitDash>(() => {
    try {
      return (localStorage.getItem('dashboard:unit') as UnitDash) || 'telihan';
    } catch {
      return 'telihan';
    }
  });
  const { data, adaData } = useDashboardBento(unit);
  const navigate = useNavigate();
  const ganti = (u: UnitDash) => {
    setUnit(u);
    try {
      localStorage.setItem('dashboard:unit', u);
    } catch {
      /* abaikan */
    }
  };
  const selisih = data?.lalu ? data.kini.npl - data.lalu.npl : null;
  return (
    <div className="relative flex h-full flex-1 flex-col overflow-hidden rounded-2xl bg-gradient-to-br from-[#0a3a66] to-[#0f64a3] p-5 text-white shadow-card">
      <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/5" />
      <div className="relative flex items-center gap-2 text-xs font-semibold text-sky-100">
        <ShieldCheck className="h-4 w-4" /> Rasio NPL {data ? `· MLF ${tgl(data.jobdate)}` : ''}
        <div className="ml-auto flex rounded-lg bg-white/15 p-0.5">
          {(['telihan', 'kcp'] as UnitDash[]).map((u) => (
            <button key={u} type="button" onClick={() => ganti(u)} className={cn('rounded-md px-2 py-0.5 text-[11px]', unit === u ? 'bg-white text-[#0a3558]' : 'text-white/80')}>
              {u === 'telihan' ? 'Telihan' : 'KCP 143'}
            </button>
          ))}
        </div>
      </div>
      {!data ? (
        <Kosong teks={adaData ? 'Memuat data MLF…' : 'Belum ada data MLF'} />
      ) : (
        <>
          <div className="relative mt-2 flex items-end gap-3">
            <span className="font-display text-5xl font-extrabold tracking-tight">{pct(data.kini.npl)}</span>
            {selisih !== null && (
              <span className={cn('mb-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold', selisih <= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700')}>
                {selisih <= 0 ? <TrendingDown className="h-3 w-3" /> : <TrendingUp className="h-3 w-3" />}
                {pct(Math.abs(selisih))}
              </span>
            )}
          </div>
          <p className="relative mt-1 text-xs text-sky-100/90">
            {rp(data.kini.bermasalah)} dari {rp(data.kini.baki)}
            {unit === 'telihan' ? ` · KCP 143: ${pct(data.kcp.npl)}` : ''} · batas aman 2%
          </p>
          <div className="relative mt-auto pt-4">
            <Batang terang tinggi={80} data={data.tren.map((t) => ({ label: bln(t.bulan), nilai: t.npl }))} />
          </div>
          <button type="button" onClick={() => navigate('/monitoring/dashboard')} className="relative mt-3 flex items-center gap-1 self-start text-xs font-semibold text-sky-100 hover:text-white">
            Buka Loan Monitoring <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </>
      )}
    </div>
  );
};

// ------------------------------------------------------------------ Tanya Bluebook
export const WidgetTanya: React.FC = () => {
  const boleh = useBolehTanya();
  const [teks, setTeks] = useState('');
  const contoh = ['berapa NPL Telihan?', 'jatuh tempo bulan depan', 'calon top up', 'debitur kol 2 ke atas'];
  if (!boleh) return <Kartu judul="Tanya Bluebook!" ikon={Bell}><Kosong teks="Tanya Bluebook tersedia untuk peran yang bisa membuka Loan Monitoring." /></Kartu>;
  return (
    <Card className="flex h-full flex-1 flex-col justify-center p-4 shadow-card sm:p-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          bukaTanya(teks.trim() || undefined);
          setTeks('');
        }}
        className="flex items-center gap-2.5 rounded-2xl border-2 border-primary bg-background py-1.5 pl-2 pr-1.5 shadow-[0_6px_18px_rgba(10,80,138,0.12)]"
      >
        <img src={kepala} alt="" className="h-9 w-9 flex-none object-contain" />
        <input
          value={teks}
          onChange={(e) => setTeks(e.target.value)}
          placeholder='Tanya Bluebook apa saja… mis. "siapa yang jatuh tempo minggu ini?"'
          className="h-9 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-0 focus-visible:ring-offset-0"
        />
        <button type="submit" className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-primary text-primary-foreground" aria-label="Tanya">
          <Send className="h-4 w-4" />
        </button>
      </form>
      <div className="mt-2.5 flex flex-wrap gap-1.5">
        {contoh.map((c) => (
          <button key={c} type="button" onClick={() => bukaTanya(c)} className="rounded-full border border-primary/25 bg-primary/5 px-2.5 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10">
            {c}
          </button>
        ))}
      </div>
    </Card>
  );
};

// ------------------------------------------------------------------ angka mini
const AngkaMini: React.FC<{ judul: string; nilai: string; sub: string; ikon: React.ElementType; kelas: string; warna: string; seri?: number[]; href?: string }> = ({ judul, nilai, sub, ikon, kelas, warna, seri, href }) => {
  const navigate = useNavigate();
  return (
    <Card onClick={href ? () => navigate(href) : undefined} className={cn('flex h-full flex-1 flex-col justify-between gap-2 p-4 shadow-card', href && 'cursor-pointer transition hover:-translate-y-0.5')}>
      <div className="flex items-start">
        <span className="text-sm font-medium text-muted-foreground">{judul}</span>
        <span className="ml-auto"><Ikon ikon={ikon} kelas={kelas} /></span>
      </div>
      <div className="flex items-end gap-2">
        <div className="min-w-0">
          <div className="whitespace-nowrap font-display text-2xl font-extrabold tracking-tight text-foreground">{nilai}</div>
          <div className="text-[11px] text-muted-foreground">{sub}</div>
        </div>
        {seri && <span className="ml-auto"><Spark nilai={seri} warna={warna} /></span>}
      </div>
    </Card>
  );
};

export const WidgetBaki: React.FC = () => {
  const { data } = useDashboardBento('telihan');
  if (!data) return <AngkaMini judul="Baki Telihan" nilai="—" sub="memuat…" ikon={Wallet} kelas="bg-blue-100 text-blue-700" warna="#1d4ed8" />;
  const naik = data.lalu ? ((data.kini.baki - data.lalu.baki) / (data.lalu.baki || 1)) * 100 : null;
  return (
    <AngkaMini
      judul="Baki Telihan"
      nilai={rp(data.kini.baki)}
      sub={naik === null ? 'kol 1–5' : `${naik >= 0 ? '▲' : '▼'} ${Math.abs(naik).toLocaleString('id-ID', { maximumFractionDigits: 1 })}% dari bulan lalu`}
      ikon={Wallet}
      kelas="bg-blue-100 text-blue-700"
      warna="#1d4ed8"
      seri={data.tren.map((t) => t.baki)}
      href="/monitoring/dashboard"
    />
  );
};

export const WidgetKol2: React.FC = () => {
  const { data } = useDashboardBento('telihan');
  if (!data) return <AngkaMini judul="Kol 2 Telihan" nilai="—" sub="memuat…" ikon={AlertTriangle} kelas="bg-amber-100 text-amber-700" warna="#a16207" />;
  return (
    <AngkaMini
      judul="Kol 2 Telihan"
      nilai={`${data.kini.kol2} debitur`}
      sub={`baki ${rp(data.kini.bakiKol2)}`}
      ikon={AlertTriangle}
      kelas="bg-amber-100 text-amber-700"
      warna="#a16207"
      seri={data.tren.map((t) => t.kol2)}
      href="/monitoring/dashboard"
    />
  );
};

// ------------------------------------------------------------------ tugas hari ini
export const WidgetTugas: React.FC<{ slikMenunggu: number }> = ({ slikMenunggu }) => {
  const { data } = useDashboardBento('telihan');
  const { data: arsip } = useRingkasArsip();
  const navigate = useNavigate();
  const baris: { ikon: React.ElementType; kelas: string; judul: string; sub: string; aksi: string; href?: string; klik?: () => void }[] = [];
  if (data) {
    if (data.tugas.baruNunggak.length) {
      const t = data.tugas.baruNunggak;
      baris.push({ ikon: Phone, kelas: 'bg-red-100 text-red-700', judul: `${t.length} debitur baru menunggak`, sub: t.slice(0, 2).map((x) => x.nama).join(', ') + (t.length > 2 ? ` +${t.length - 2}` : ''), aksi: 'Kirim WA', href: '/monitoring/reminder' });
    }
    baris.push({ ikon: Banknote, kelas: 'bg-blue-100 text-blue-700', judul: `${data.tugas.jatuhHariIni} angsuran jatuh hari ini`, sub: `pokok ±${rp(data.tugas.angsuranHariIni)}`, aksi: 'Daftar', klik: () => bukaTanya(`yang bayar tanggal ${new Date().getDate()}`) });
    if (data.tugas.jtMinggu.length) {
      baris.push({ ikon: CalendarClock, kelas: 'bg-orange-100 text-orange-700', judul: `${data.tugas.jtMinggu.length} kredit jatuh tempo 7 hari ke depan`, sub: data.tugas.jtMinggu.slice(0, 2).map((x) => `${x.nama} ${tgl(x.tanggal)}`).join(' · '), aksi: 'Lihat', klik: () => bukaTanya('jatuh tempo minggu ini') });
    }
  }
  if (slikMenunggu > 0) baris.push({ ikon: Landmark, kelas: 'bg-violet-100 text-violet-700', judul: `${slikMenunggu} pengajuan SLIK menunggu`, sub: 'belum diproses', aksi: 'Buka', href: '/surat-keluar' });
  if (arsip?.lewat) baris.push({ ikon: Archive, kelas: 'bg-orange-100 text-orange-700', judul: `${arsip.lewat} map lewat tenggat pinjam`, sub: `${arsip.dipinjam} map sedang dipinjam`, aksi: 'Ingatkan', href: '/arsip/pinjam' });
  return (
    <Kartu judul="Tugas hari ini" ikon={ClipboardCheck} ke={{ label: `${baris.length} hal`, href: '/monitoring/dashboard' }}>
      {!data && !baris.length ? (
        <Kosong />
      ) : baris.length === 0 ? (
        <Kosong teks="Tidak ada yang mendesak hari ini." />
      ) : (
        <div className="divide-y">
          {baris.map((b, i) => (
            <div key={i} className="flex items-center gap-2.5 py-2">
              <Ikon ikon={b.ikon} kelas={b.kelas} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-semibold text-foreground">{b.judul}</div>
                <div className="truncate text-[11px] text-muted-foreground">{b.sub}</div>
              </div>
              <button
                type="button"
                onClick={() => (b.klik ? b.klik() : b.href && navigate(b.href))}
                className="flex-none rounded-lg border px-2.5 py-1 text-[11px] font-bold text-primary hover:bg-primary/5"
              >
                {b.aksi}
              </button>
            </div>
          ))}
        </div>
      )}
    </Kartu>
  );
};

// ------------------------------------------------------------------ pencairan
export const WidgetPencairan: React.FC = () => {
  const { data } = useDashboardBento('telihan');
  return (
    <Kartu judul={data ? `Pencairan ${BLN[Number(data.jobdate.slice(5, 7)) - 1]}` : 'Pencairan'} ikon={TrendingUp} ke={{ label: 'Pipeline', href: '/monitoring/laporan-bulanan' }}>
      {!data ? (
        <Kosong />
      ) : (
        <>
          <div className="flex items-end gap-2">
            <span className="whitespace-nowrap font-display text-2xl font-extrabold">{rp(data.kini.cair)}</span>
            {data.lalu && data.lalu.cair > 0 && (
              <span className={cn('mb-1 rounded-full px-2 py-0.5 text-[11px] font-bold', data.kini.cair >= data.lalu.cair ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700')}>
                {data.kini.cair >= data.lalu.cair ? '▲' : '▼'} {Math.abs(Math.round(((data.kini.cair - data.lalu.cair) / data.lalu.cair) * 100))}%
              </span>
            )}
            <span className="mb-1 text-[11px] text-muted-foreground">{data.kini.cairN} rekening</span>
          </div>
          <div className="mt-3">
            <Batang tinggi={60} data={data.tren.map((t) => ({ label: bln(t.bulan), nilai: t.cair }))} />
          </div>
          <p className="mt-1 text-[10.5px] text-muted-foreground">Dari tanggal akad kredit yang masih ada di MLF tiap bulan.</p>
        </>
      )}
    </Kartu>
  );
};

// ------------------------------------------------------------------ pantauan kol 2
export const WidgetPantauKol2: React.FC = () => {
  const { data } = useDashboardBento('telihan');
  return (
    <Kartu judul="Pantauan kol 2" ikon={AlertTriangle} warna="text-amber-600" ke={{ label: 'Semua', href: '/monitoring/dashboard' }}>
      {!data ? (
        <Kosong />
      ) : data.pantauKol2.length === 0 ? (
        <Kosong teks="Tidak ada debitur kol 2. Mantap!" />
      ) : (
        <table className="w-full text-[12px]">
          <thead>
            <tr className="text-left text-[10px] uppercase tracking-wide text-muted-foreground">
              <th className="py-1.5 font-semibold">Debitur</th>
              <th className="py-1.5 text-right font-semibold">Tunggakan</th>
              <th className="py-1.5 text-right font-semibold">Baki</th>
            </tr>
          </thead>
          <tbody>
            {data.pantauKol2.map((d) => (
              <tr key={d.nama} className="border-t">
                <td className="py-1.5">
                  <button type="button" onClick={() => bukaTanya(`info debitur atas nama "${d.nama}"`)} className="text-left font-semibold hover:text-primary hover:underline">{d.nama}</button>
                  <div className="text-[10px] text-muted-foreground">{d.produk}</div>
                </td>
                <td className="py-1.5 text-right font-semibold text-amber-700">{d.tunggakan ? rp(d.tunggakan) : '—'}</td>
                <td className="py-1.5 text-right">{rp(d.baki)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Kartu>
  );
};

// ------------------------------------------------------------------ kabar terbaru
export const WidgetKabar: React.FC<{ suratMasuk: { perihal?: string; namaPengirim?: string; createdAt: Date }[] }> = ({ suratMasuk }) => {
  const { data } = useDashboardBento('telihan');
  const { data: arsip } = useRingkasArsip();
  const kabar: { ikon: React.ElementType; kelas: string; isi: React.ReactNode; ket: string }[] = [];
  if (data) {
    const dari = data.kabar.dari ? `sejak MLF ${tgl(data.kabar.dari)}` : '';
    data.kabar.turunKol.slice(0, 3).forEach((k) => kabar.push({ ikon: AlertTriangle, kelas: 'bg-red-100 text-red-700', isi: <><b>{k.nama}</b> turun kol {k.dari} → {k.ke}</>, ket: dari }));
    if (data.kabar.baru.jumlah) kabar.push({ ikon: Banknote, kelas: 'bg-emerald-100 text-emerald-700', isi: <><b>{data.kabar.baru.jumlah} rekening baru</b> · plafon {rp(data.kabar.baru.plafon)}</>, ket: dari });
    if (data.kabar.lunas.jumlah) kabar.push({ ikon: CheckCircle2, kelas: 'bg-blue-100 text-blue-700', isi: <><b>{data.kabar.lunas.jumlah} rekening lunas/ditutup</b> · baki {rp(data.kabar.lunas.baki)}</>, ket: dari });
  }
  const surat = [...suratMasuk].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt))[0];
  if (surat) kabar.push({ ikon: Mail, kelas: 'bg-emerald-100 text-emerald-700', isi: <>Surat masuk dari <b>{surat.namaPengirim || '—'}</b></>, ket: surat.perihal || '' });
  arsip?.kembali.slice(0, 2).forEach((k) => kabar.push({ ikon: Archive, kelas: 'bg-orange-100 text-orange-700', isi: <>Map <b>{k.nama}</b> dikembalikan</>, ket: `oleh ${k.oleh} · ${tgl(k.kapan.slice(0, 10))}` }));
  return (
    <Kartu judul="Kabar terbaru" ikon={Bell}>
      {kabar.length === 0 ? (
        <Kosong teks={data ? 'Belum ada kabar baru.' : 'Memuat…'} />
      ) : (
        <div className="divide-y">
          {kabar.slice(0, 7).map((k, i) => (
            <div key={i} className="flex items-start gap-2.5 py-2">
              <Ikon ikon={k.ikon} kelas={k.kelas} />
              <div className="min-w-0 flex-1 text-[12px]">
                <div className="truncate">{k.isi}</div>
                <div className="truncate text-[10.5px] text-muted-foreground">{k.ket}</div>
              </div>
            </div>
          ))}
        </div>
      )}
    </Kartu>
  );
};

// ------------------------------------------------------------------ SLIK
export const WidgetSlik: React.FC<{ stats: { total: number; diajukan: number; diproses: number; selesai: number; ditolak: number }; userName: string; filter?: string }> = ({ stats, userName, filter }) => {
  const total = stats.total || 1;
  return (
    <Kartu judul="SLIK OJK" ikon={Landmark} warna="text-violet-600">
      <div className="flex items-end gap-2">
        <span className="font-display text-3xl font-extrabold">{stats.diajukan}</span>
        <span className="mb-1 text-[11px] text-muted-foreground">menunggu dari {stats.total}</span>
      </div>
      <div className="mt-2 flex h-2.5 overflow-hidden rounded-full bg-muted">
        <div className="bg-violet-600" style={{ width: `${(stats.diajukan / total) * 100}%` }} />
        <div className="bg-violet-300" style={{ width: `${(stats.diproses / total) * 100}%` }} />
        <div className="bg-emerald-500" style={{ width: `${(stats.selesai / total) * 100}%` }} />
        <div className="bg-slate-400" style={{ width: `${(stats.ditolak / total) * 100}%` }} />
      </div>
      <div className="mt-1.5 flex flex-wrap gap-x-3 text-[10.5px] text-muted-foreground">
        <span>Diproses {stats.diproses}</span>
        <span>Disetujui {stats.selesai}</span>
        <span>Ditolak {stats.ditolak}</span>
      </div>
      <OjkReportDialog
        generatedBy={userName}
        userInputFilter={filter}
        trigger={
          <button type="button" className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline">
            <FileBarChart className="h-3.5 w-3.5" /> Generate laporan
          </button>
        }
      />
    </Kartu>
  );
};

// ------------------------------------------------------------------ arsip
export const WidgetArsip: React.FC = () => {
  const { data, isError } = useRingkasArsip();
  const baris: [string, number | string, string][] = data
    ? [['Map dipinjam', data.dipinjam, 'bg-blue-100 text-blue-700'], ['Lewat tenggat', data.lewat, data.lewat ? 'bg-red-100 text-red-700' : 'bg-muted text-muted-foreground'], ['Perlu ditelusuri', data.telusur, data.telusur ? 'bg-orange-100 text-orange-700' : 'bg-muted text-muted-foreground']]
    : [];
  return (
    <Kartu judul="Arsip & Khasanah" ikon={Archive} warna="text-orange-600" ke={{ label: 'Buka', href: '/arsip' }}>
      {isError ? (
        <Kosong teks="Data arsip belum bisa dibaca." />
      ) : !data ? (
        <Kosong teks="Memuat…" />
      ) : (
        <div className="divide-y">
          {baris.map(([a, b, k]) => (
            <div key={a} className="flex items-center justify-between py-1.5 text-[12.5px]">
              <span>{a}</span>
              <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', k)}>{b}</span>
            </div>
          ))}
        </div>
      )}
    </Kartu>
  );
};

// ------------------------------------------------------------------ ATM
export const WidgetATM: React.FC = () => {
  const { data, isError } = useRingkasATM();
  const t = data?.terakhir;
  return (
    <Kartu judul="ATM Telihan" ikon={Banknote} warna="text-cyan-600" ke={{ label: 'Pengisian', href: '/atm-telihan/database-pengisian' }}>
      {isError ? (
        <Kosong teks="Data ATM belum bisa dibaca." />
      ) : !data ? (
        <Kosong teks="Memuat…" />
      ) : (
        <div className="space-y-2 text-[12.5px]">
          <div>
            <div className="text-[11px] text-muted-foreground">Pengisian terakhir</div>
            <div className="font-semibold">{t ? `${t.hari || ''} ${tgl(t.tanggal)} · ${t.jam?.slice(0, 5) ?? ''}` : '—'}</div>
            {t?.nama_teller && <div className="text-[11px] text-muted-foreground">oleh {t.nama_teller}</div>}
          </div>
          <div className="flex items-center justify-between border-t pt-2">
            <span>Selisih belum diselesaikan</span>
            <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', data.selisihTerbuka ? 'bg-red-100 text-red-700' : 'bg-emerald-100 text-emerald-700')}>
              {data.selisihTerbuka === null ? '—' : data.selisihTerbuka ? `${data.selisihTerbuka} · ${rp(data.nominalSelisih)}` : 'nihil'}
            </span>
          </div>
        </div>
      )}
    </Kartu>
  );
};

// ------------------------------------------------------------------ surat
export const WidgetSurat: React.FC<{
  masuk: { id: string; perihal?: string; namaPengirim?: string; createdAt: Date }[];
  keluar: { id: string; perihal?: string; tujuanSurat?: string; createdAt: Date }[];
}> = ({ masuk, keluar }) => {
  const bulanIni = (d: Date) => {
    const x = new Date(d);
    const k = new Date();
    return x.getMonth() === k.getMonth() && x.getFullYear() === k.getFullYear();
  };
  const daftar = [
    ...masuk.map((s) => ({ jenis: 'Masuk' as const, id: s.id, teks: `${s.perihal || '—'} · ${s.namaPengirim || ''}`, t: new Date(s.createdAt) })),
    ...keluar.map((s) => ({ jenis: 'Keluar' as const, id: s.id, teks: `${s.perihal || '—'} · ${s.tujuanSurat || ''}`, t: new Date(s.createdAt) })),
  ].sort((a, b) => +b.t - +a.t).slice(0, 4);
  const nMasuk = masuk.filter((s) => bulanIni(s.createdAt)).length;
  const nKeluar = keluar.filter((s) => bulanIni(s.createdAt)).length;
  return (
    <Kartu judul="Surat" ikon={Mail} warna="text-emerald-600" ke={{ label: `${nMasuk} masuk · ${nKeluar} keluar bulan ini`, href: '/surat-keluar' }}>
      {daftar.length === 0 ? (
        <Kosong teks="Belum ada surat." />
      ) : (
        <div className="divide-y">
          {daftar.map((s) => (
            <div key={`${s.jenis}-${s.id}`} className="flex items-center gap-2 py-1.5 text-[12px]">
              <span className={cn('flex-none rounded-full px-2 py-0.5 text-[10px] font-bold', s.jenis === 'Masuk' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700')}>{s.jenis}</span>
              <span className="min-w-0 flex-1 truncate">{s.teks}</span>
            </div>
          ))}
        </div>
      )}
    </Kartu>
  );
};
