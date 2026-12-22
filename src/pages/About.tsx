import React, { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import {
  Flame, Instagram, Linkedin, ArrowRight, ArrowUpRight,
  Mail, CreditCard, Banknote, Calculator, TrendingUp, Shield, Archive, Users, Zap,
  Smartphone, UserSquare, Bell, Compass, Sparkles, PartyPopper, MessageCircle, ShieldCheck,
  LayoutDashboard, FolderOpen, Upload, FileText, Moon, History, Lock, Search,
} from 'lucide-react';
import logoImage from '@/assets/logo_bluebook.png';
import { AppUpdateCard } from '@/components/app-update/AppUpdateCard';
import { Button } from '@/components/ui/button';
import { mulaiTurLagi } from '@/lib/tur-state';
import { bukaApaYangBaru } from '@/components/WhatsNewDialog';
import { CHANGELOG } from '@/lib/changelog';
import { NAVIGASI } from '@/lib/navigasi';
import { cn } from '@/lib/utils';

type Modul = { icon: React.ElementType; judul: string; ket: string; href: string };

/** Modul per kelompok menu — urutannya sama dengan menu samping. */
const KELOMPOK: { id: string; label: string; ringkas: string; modul: Modul[] }[] = [
  {
    id: 'beranda', label: 'Beranda', ringkas: 'Gambaran hari ini dalam satu layar',
    modul: [
      { icon: LayoutDashboard, judul: 'Dashboard', ket: 'Ringkasan surat, kredit, dan tugas harian yang bisa disusun sendiri.', href: '/dashboard' },
      { icon: TrendingUp, judul: 'Executive Dashboard', ket: 'KKR, NPL, pertumbuhan, dan peringatan dini untuk pimpinan.', href: '/executive' },
      { icon: MessageCircle, judul: 'Tanya Bluebook', ket: 'Tanya pakai bahasa sehari-hari: siapa menunggak, simulasi kol, info debitur.', href: '/dashboard' },
    ],
  },
  {
    id: 'kredit', label: 'Kredit', ringkas: 'Dari permohonan sampai pemantauan',
    modul: [
      { icon: CreditCard, judul: 'Agenda Kredit', ket: 'SPPK, PK, KK/MPAK, dan Nomor Loan untuk Telihan dan Meranti.', href: '/agenda-kredit/agenda-kredit' },
      { icon: Calculator, judul: 'Simulasi Kredit', ket: 'Konsumtif, produktif, dan program promo; hasil siap kirim sebagai gambar atau PDF.', href: '/kalkulator' },
      { icon: TrendingUp, judul: 'Loan Monitoring', ket: 'KKR, NPL, tunggakan, pipeline mingguan, dan kredit produktif dari MLF.', href: '/monitoring/dashboard' },
      { icon: Upload, judul: 'Upload MLF', ket: 'Satu unggahan memperbarui monitoring, arsip, notifikasi, dan Tanya Bluebook.', href: '/monitoring/upload' },
    ],
  },
  {
    id: 'arsip', label: 'Arsip', ringkas: 'Setiap map punya alamat',
    modul: [
      { icon: FolderOpen, judul: 'Arsip & Khasanah', ket: 'Peta kabinet, posisi tiap map, QR di laci, pinjam-kembali, dan opname.', href: '/arsip' },
      { icon: ShieldCheck, judul: 'Polis Asuransi', ket: 'Map per kiriman, dibaca dari foto, tersambung ke kredit lewat nomor PK.', href: '/arsip/polis' },
      { icon: Archive, judul: 'Kardus Lunas', ket: 'Berkas lunas keluar dari laci tanpa kehilangan jejak.', href: '/arsip/kardus' },
    ],
  },
  {
    id: 'layanan', label: 'Layanan', ringkas: 'Pekerjaan harian kantor',
    modul: [
      { icon: Mail, judul: 'Surat', ket: 'Surat masuk dan keluar, penomoran otomatis, disposisi.', href: '/surat-masuk' },
      { icon: UserSquare, judul: 'Customer Service', ket: 'Kartu ATM, buku tabungan, bilyet, CIF, rekening, dan SI.', href: '/cs/cif' },
      { icon: Banknote, judul: 'ATM Telihan', ket: 'Pengisian, selisih, dan Berita Acara siap cetak.', href: '/atm-telihan/ba-pengisian' },
      { icon: Shield, judul: 'Log Security', ket: 'Shift, serah terima, BA harian, dan tanda tangan.', href: '/security/dashboard' },
    ],
  },
  {
    id: 'admin', label: 'Admin', ringkas: 'Kendali dan jejak',
    modul: [
      { icon: Users, judul: 'Pengguna & Peran', ket: 'Persetujuan akun, hak akses per peran, reset password.', href: '/konfigurasi/users' },
      { icon: History, judul: 'Log & Recycle Bin', ket: 'Siapa mengubah apa, kapan — dan data terhapus bisa dipulihkan.', href: '/activity-log' },
      { icon: Bell, judul: 'Notifikasi per peran', ket: 'Kejadian yang relevan untuk tiap peran, bukan hitungan yang sama tiap hari.', href: '/dashboard' },
    ],
  },
];

const KEUNGGULAN = [
  { icon: Search, label: 'Cari apa saja', ket: 'Ctrl + K menemukan halaman, debitur, surat, dan map.' },
  { icon: Smartphone, label: 'Terpasang di HP', ket: 'PWA dengan dock menu bawah, nyaman dipakai satu tangan.' },
  { icon: Lock, label: 'Akses per peran', ket: 'Setiap orang hanya melihat yang memang bagiannya.' },
  { icon: Zap, label: 'Pulih sendiri', ket: 'Versi baru terpasang otomatis tanpa perlu hapus cache.' },
  { icon: Moon, label: 'Mode gelap', ket: 'Nyaman untuk shift malam dan layar terang.' },
  { icon: FileText, label: 'Ekspor rapi', ket: 'Excel dan PDF berkop, angka 2 desimal, siap kirim.' },
];

const ALUR = [
  { no: '01', judul: 'Unggah MLF', ket: 'Data kredit harian masuk sekali.' },
  { no: '02', judul: 'Bluebook mengolah', ket: 'KKR, NPL, kol, tunggakan, dan sambungan ke arsip dihitung otomatis.' },
  { no: '03', judul: 'Semua halaman ikut segar', ket: 'Monitoring, arsip, notifikasi, dan Tanya Bluebook memakai angka yang sama.' },
  { no: '04', judul: 'Laporan siap', ket: 'Excel, PDF, dan Berita Acara berkop tinggal diunduh.' },
];

const tgl = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

const Judul: React.FC<{ kecil: string; besar: string; kanan?: React.ReactNode }> = ({ kecil, besar, kanan }) => (
  <div className="mb-5 flex items-end gap-4">
    <div>
      <div className="text-xs font-semibold uppercase tracking-[0.18em] text-secondary mb-1.5">{kecil}</div>
      <h2 className="font-display text-2xl sm:text-[1.7rem] font-semibold leading-tight text-foreground">{besar}</h2>
    </div>
    {kanan && <div className="ml-auto shrink-0">{kanan}</div>}
  </div>
);

const About: React.FC = () => {
  const navigate = useNavigate();

  const angka = useMemo(() => {
    const halaman = NAVIGASI.flatMap((s) => s.item.flatMap((i) => (i.anak ? i.anak.map((a) => a.href) : i.href ? [i.href] : [])))
      .filter((h) => !h.includes('/kamera'));
    const pertama = CHANGELOG[CHANGELOG.length - 1]?.tanggal ?? '2026-01-01';
    const hari = Math.max(1, Math.round((Date.now() - new Date(`${pertama}T00:00:00`).getTime()) / 86_400_000));
    return {
      halaman: new Set(halaman).size,
      modul: KELOMPOK.reduce((n, k) => n + k.modul.length, 0),
      rilis: CHANGELOG.length,
      hari,
    };
  }, []);

  return (
    <MainLayout>
      <div className="max-w-6xl mx-auto pb-8 space-y-14">
        {/* ------------------------------------------------------------ hero */}
        <section className="relative overflow-hidden rounded-2xl bg-primary text-primary-foreground">
          {/* garis kisi tipis, seperti halaman buku besar */}
          <div aria-hidden className="pointer-events-none absolute inset-0 opacity-[0.07]"
            style={{ backgroundImage: 'linear-gradient(to right, currentColor 1px, transparent 1px), linear-gradient(to bottom, currentColor 1px, transparent 1px)', backgroundSize: '32px 32px' }} />
          <div aria-hidden className="absolute left-0 top-0 h-full w-1.5 bg-secondary" />
          <div className="relative px-6 py-9 sm:px-10 sm:py-12">
            <div className="flex flex-col gap-7 lg:flex-row lg:items-center">
              <div className="flex h-20 w-20 sm:h-24 sm:w-24 shrink-0 items-center justify-center rounded-2xl bg-white p-3 shadow-lg ring-1 ring-black/5">
                <img src={logoImage} alt="Logo Bluebook Telihan" className="h-full w-full object-contain" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold uppercase tracking-[0.2em] text-primary-foreground/70">
                  Bankaltimtara · KCP Telihan & Unit Meranti
                </div>
                <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold leading-[1.05] tracking-tight">
                  Bluebook Telihan
                </h1>
                <p className="mt-3 max-w-2xl text-base sm:text-lg leading-relaxed text-primary-foreground/85">
                  Satu buku untuk seluruh pekerjaan kantor — surat, kredit, arsip, layanan, dan laporan —
                  dengan angka yang sama di setiap halaman.
                </p>
                <div className="mt-5 grid grid-cols-2 gap-2 sm:flex">
                  <Button className="h-10 bg-white text-primary hover:bg-white/90" onClick={mulaiTurLagi}>
                    <Compass className="mr-2 h-4 w-4" />Tur pengenalan
                  </Button>
                  <Button variant="outline" className="h-10 border-white/30 bg-white/10 text-primary-foreground hover:bg-white/20 hover:text-primary-foreground" onClick={() => navigate('/panduan')}>
                    Buka Panduan<ArrowRight className="ml-2 h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>

            <dl className="mt-9 grid grid-cols-2 sm:grid-cols-4 border-t border-white/15">
              {[
                [angka.halaman, 'halaman kerja'],
                [angka.modul, 'modul'],
                [angka.rilis, 'rilis pembaruan'],
                [angka.hari, 'hari melayani'],
              ].map(([n, l], i) => (
                <div key={l} className={cn('pt-5 pr-4', i > 0 && 'sm:border-l sm:border-white/15 sm:pl-5', i % 2 === 1 && 'border-l border-white/15 pl-5 sm:pl-5', i >= 2 && 'max-sm:mt-4')}>
                  <dt className="sr-only">{l}</dt>
                  <dd className="font-display text-3xl sm:text-4xl font-bold tabular-nums">{n}</dd>
                  <dd className="text-sm text-primary-foreground/70">{l}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>

        {/* ----------------------------------------------------------- alur */}
        <section>
          <Judul kecil="Cara kerjanya" besar="Data masuk sekali, dipakai di mana-mana" />
          <ol className="grid gap-px overflow-hidden rounded-xl border bg-border sm:grid-cols-2 lg:grid-cols-4">
            {ALUR.map((a, i) => (
              <li key={a.no} className="relative bg-card p-5">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-sm font-semibold text-secondary">{a.no}</span>
                  {i < ALUR.length - 1 && <span aria-hidden className="hidden lg:block h-px flex-1 bg-border" />}
                </div>
                <div className="mt-3 font-semibold text-foreground">{a.judul}</div>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{a.ket}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* ---------------------------------------------------------- modul */}
        <section>
          <Judul kecil="Isi Bluebook" besar="Lima kelompok, satu tempat" />
          <div className="space-y-3">
            {KELOMPOK.map((k) => (
              <div key={k.id} className="grid gap-3 rounded-xl border bg-card p-4 sm:p-5 lg:grid-cols-[200px_1fr]">
                <div>
                  <div className="font-display text-lg font-semibold text-foreground">{k.label}</div>
                  <div className="text-sm text-muted-foreground">{k.ringkas}</div>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                  {k.modul.map((m) => (
                    <button key={m.judul} type="button" onClick={() => navigate(m.href)}
                      className="group flex gap-3 rounded-lg border border-transparent p-3 text-left transition-colors hover:border-border hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                        <m.icon className="h-[18px] w-[18px]" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-1 font-semibold text-sm text-foreground">
                          {m.judul}
                          <ArrowUpRight className="h-3.5 w-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                        </span>
                        <span className="mt-0.5 block text-sm leading-snug text-muted-foreground">{m.ket}</span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ------------------------------------------------------ perjalanan */}
        <section className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
          <div>
            <Judul kecil="Perjalanan" besar="Terus diperbarui dari kebutuhan kantor"
              kanan={<Button variant="ghost" size="sm" className="h-9" onClick={bukaApaYangBaru}>Semua<ArrowRight className="ml-1.5 h-4 w-4" /></Button>} />
            <ol className="relative space-y-5 border-l pl-6">
              {CHANGELOG.slice(0, 5).map((c, i) => (
                <li key={c.id} className="relative">
                  <span aria-hidden className={cn('absolute -left-[31px] top-1 h-3 w-3 rounded-full border-2 border-background', i === 0 ? 'bg-secondary' : 'bg-muted-foreground/40')} />
                  <div className="text-xs text-muted-foreground">{tgl(c.tanggal)}{i === 0 && <span className="ml-2 rounded bg-secondary/15 px-1.5 py-0.5 font-medium text-secondary">terbaru</span>}</div>
                  <div className="mt-0.5 font-medium leading-snug text-foreground">{c.judul}</div>
                </li>
              ))}
            </ol>
          </div>
          <div>
            <Judul kecil="Platform" besar="Dibuat untuk dipakai setiap hari" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-px overflow-hidden rounded-xl border bg-border">
              {KEUNGGULAN.map((p) => (
                <div key={p.label} className="flex gap-3 bg-card p-4">
                  <p.icon className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <div className="text-sm font-semibold text-foreground">{p.label}</div>
                    <div className="mt-0.5 text-sm leading-snug text-muted-foreground">{p.ket}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ---------------------------------------------------- versi & bantuan */}
        <section className="grid gap-4 lg:grid-cols-[1.3fr_1fr] items-start">
          <AppUpdateCard />
          <div className="rounded-xl border bg-card p-5">
            <h3 className="font-display text-lg font-semibold text-foreground">Baru di Bluebook?</h3>
            <p className="mt-1 text-sm text-muted-foreground">Tur pengenalan bisa diulang, dan catatan pembaruan selalu bisa dibuka lagi.</p>
            <div className="mt-4 grid gap-2">
              <Button variant="outline" className="h-10 justify-start" onClick={mulaiTurLagi}><Compass className="mr-2 h-4 w-4" />Mulai tur pengenalan</Button>
              <Button variant="outline" className="h-10 justify-start" onClick={bukaApaYangBaru}><Sparkles className="mr-2 h-4 w-4" />Apa yang baru</Button>
              <Button variant="outline" className="h-10 justify-start" onClick={() => navigate('/wrapped')}><PartyPopper className="mr-2 h-4 w-4" />Bluebook Wrapped</Button>
            </div>
          </div>
        </section>

        {/* --------------------------------------------------------- pembuat */}
        <section className="rounded-2xl border bg-card px-6 py-8 sm:px-10">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
            <div className="min-w-0">
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                Dirancang dan dibangun dengan <Flame className="h-4 w-4 fill-orange-500 text-orange-700 dark:text-orange-400" /> oleh
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-foreground">Haris Fadilah</p>
              <p className="mt-1 text-sm text-muted-foreground">KCP Telihan, Bontang</p>
            </div>
            <div className="flex gap-2 sm:ml-auto">
              <a href="https://instagram.com/va.ys" aria-label="Instagram Haris Fadilah" target="_blank" rel="noopener noreferrer"
                className="flex h-11 w-11 items-center justify-center rounded-full border text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground hover:border-primary">
                <Instagram className="h-5 w-5" />
              </a>
              <a href="https://www.linkedin.com/in/harisf/" aria-label="LinkedIn Haris Fadilah" target="_blank" rel="noopener noreferrer"
                className="flex h-11 w-11 items-center justify-center rounded-full border text-muted-foreground transition-colors hover:bg-primary hover:text-primary-foreground hover:border-primary">
                <Linkedin className="h-5 w-5" />
              </a>
            </div>
          </div>
          <div className="mt-6 flex flex-col gap-3 border-t pt-5 text-xs text-muted-foreground sm:flex-row sm:items-center">
            <div className="flex flex-wrap gap-1.5">
              {['React', 'TypeScript', 'Vite', 'Tailwind', 'Supabase', 'Cloudflare', 'Workers AI', 'PWA'].map((t) => (
                <span key={t} className="rounded-md border bg-muted/50 px-2 py-0.5 font-medium">{t}</span>
              ))}
            </div>
            <span className="sm:ml-auto">© {new Date().getFullYear()} Bluebook Telihan · Aplikasi internal</span>
          </div>
        </section>
      </div>
    </MainLayout>
  );
};

export default About;
