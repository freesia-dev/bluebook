/* -------------------------------------------------------------------------- */
/*  Satu sumber untuk seluruh navigasi Bluebook                                */
/*                                                                            */
/*  Sidebar, dock bawah di HP, jejak halaman (breadcrumb), judul tab browser,  */
/*  dan pencarian Ctrl+K semuanya membaca daftar ini. Menambah halaman baru    */
/*  cukup di sini: otomatis muncul di menu (kalau `menu` tidak false) dan di   */
/*  pencarian, lengkap dengan aturan siapa yang boleh melihatnya.              */
/* -------------------------------------------------------------------------- */
import {
  Archive, Banknote, BarChart3, Calculator, Camera, ClipboardList, CreditCard, FileText,
  FolderOpen, Gauge, Headphones, HelpCircle, Info, LayoutDashboard, Mail, MessageCircle,
  Package, QrCode, Send, Settings, Shield, ShieldCheck, Sparkles, Tags, TrendingUp, Upload,
  Users, type LucideIcon,
} from 'lucide-react';
import type { RolePermissions } from './role-permissions';

export interface KonteksAkses {
  p: RolePermissions;
  isAdmin: boolean;
}

export interface HalamanNav {
  label: string;
  href: string;
  /** Kata lain yang dipakai orang untuk mencari halaman ini. */
  kata?: string[];
  /** Keterangan singkat (tampil di pencarian). */
  ket?: string;
  /** Sub-kelompok di dalam menu (mis. unit Telihan / Meranti). */
  subGrup?: string;
  /** false = tidak tampil di sidebar, tetap bisa dicari & tampil di jejak halaman. */
  menu?: boolean;
  boleh?: (k: KonteksAkses) => boolean;
}

export interface ItemNav {
  id: string;
  label: string;
  icon: LucideIcon;
  /** Item tunggal tanpa anak. */
  href?: string;
  anak?: HalamanNav[];
  kata?: string[];
  ket?: string;
  /** false = tidak tampil di sidebar (tetap bisa dicari). */
  menu?: boolean;
  boleh: (k: KonteksAkses) => boolean;
}

export interface SeksiNav {
  id: 'beranda' | 'kredit' | 'arsip' | 'layanan' | 'admin' | 'bantuan';
  label: string;
  icon: LucideIcon;
  item: ItemNav[];
}

const selalu = () => true;

export const NAVIGASI: SeksiNav[] = [
  {
    id: 'beranda',
    label: 'Beranda',
    icon: LayoutDashboard,
    item: [
      { id: 'executive', label: 'Executive Dashboard', icon: Gauge, href: '/executive', kata: ['pimpinan', 'pemimpin', 'kpi', 'ringkasan bank'], boleh: ({ p }) => p.executiveDashboard },
      { id: 'security-dashboard', label: 'Dashboard Security', icon: ShieldCheck, href: '/security/dashboard', kata: ['satpam'], boleh: ({ p }) => p.securityDashboard },
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, href: '/dashboard', kata: ['beranda', 'home', 'bento'], boleh: ({ p }) => p.dashboard },
    ],
  },
  {
    id: 'kredit',
    label: 'Kredit',
    icon: CreditCard,
    item: [
      {
        id: 'agenda-kredit',
        label: 'Agenda Kredit',
        icon: CreditCard,
        boleh: ({ p }) => p.agendaKredit,
        anak: [
          { label: 'Agenda Kredit', href: '/agenda-kredit/agenda-kredit', subGrup: 'Semua unit', kata: ['agenda pengajuan', 'surat permohonan kredit'] },
          { label: 'Nomor Loan', href: '/agenda-kredit/nomor-loan', subGrup: 'Semua unit', kata: ['no loan', 'nomor rekening pinjaman'] },
          { label: 'SPPK Telihan', href: '/agenda-kredit/sppk-telihan', subGrup: 'Telihan', kata: ['sppk', 'surat penawaran'] },
          { label: 'PK Telihan', href: '/agenda-kredit/pk-telihan', subGrup: 'Telihan', kata: ['pk', 'perjanjian kredit'] },
          { label: 'KK & MPAK Telihan', href: '/agenda-kredit/kk-mpak-telihan', subGrup: 'Telihan', kata: ['kk', 'mpak', 'komite kredit'] },
          { label: 'SPPK Meranti', href: '/agenda-kredit/sppk-meranti', subGrup: 'Meranti', kata: ['sppk', 'surat penawaran'] },
          { label: 'PK Meranti', href: '/agenda-kredit/pk-meranti', subGrup: 'Meranti', kata: ['pk', 'perjanjian kredit'] },
          { label: 'Agenda & MPAK Meranti', href: '/agenda-kredit/agenda-mpak-meranti', subGrup: 'Meranti', kata: ['mpak', 'agenda meranti'] },
        ],
      },
      {
        id: 'simulasi',
        label: 'Simulasi Kredit',
        icon: Calculator,
        boleh: ({ p }) => p.loanCalc,
        anak: [
          { label: 'Kalkulator Kredit', href: '/kalkulator', kata: ['simulasi', 'angsuran', 'hitung kredit'] },
          { label: 'Kalkulator Produktif', href: '/kalkulator/produktif', menu: false, kata: ['simulasi produktif', 'modal kerja'] },
          { label: 'Riwayat Simulasi', href: '/kalkulator/riwayat', kata: ['simulasi tersimpan'] },
          { label: 'Pipeline Kredit', href: '/kalkulator/pipeline', kata: ['calon debitur'] },
          { label: 'Konfigurasi Kalkulator', href: '/konfigurasi/kalkulator', kata: ['tampilan jpg', 'tema simulasi', 'kartu jpg'], boleh: ({ isAdmin }) => isAdmin },
          { label: 'Tampilan Kartu JPG', href: '/konfigurasi/kalkulator?tab=tampilan', kata: ['tema simulasi', 'kartu jpg'], boleh: ({ isAdmin }) => !isAdmin },
          { label: 'Daftar AO', href: '/konfigurasi/daftar-ao', menu: false, kata: ['account officer'], boleh: ({ isAdmin }) => isAdmin },
          { label: 'Produk Kalkulator', href: '/konfigurasi/produk-kalkulator', menu: false, kata: ['suku bunga', 'produk kredit'], boleh: ({ isAdmin }) => isAdmin },
          { label: 'Usia Pensiun', href: '/konfigurasi/usia-pensiun', menu: false, kata: ['batas usia'], boleh: ({ isAdmin }) => isAdmin },
          { label: 'Program Cerdas', href: '/konfigurasi/program-cerdas', menu: false, boleh: ({ isAdmin }) => isAdmin },
          { label: 'Promo Kalkulator', href: '/konfigurasi/promo-kalkulator', menu: false, kata: ['promo bunga'], boleh: ({ isAdmin }) => isAdmin },
        ],
      },
      {
        id: 'monitoring',
        label: 'Loan Monitoring',
        icon: TrendingUp,
        boleh: ({ p }) => p.monitoring,
        anak: [
          { label: 'Dashboard Monitoring', href: '/monitoring/dashboard', kata: ['npl', 'kol', 'kolektibilitas', 'tunggakan', 'mlf'] },
          { label: 'Laporan Kredit', href: '/monitoring/kredit-produktif', subGrup: 'Laporan & analisa', kata: ['kredit produktif', 'pipeline', 'laporan pipeline', 'laporan bulanan'] },
          { label: 'Laporan Bulanan', href: '/monitoring/laporan-bulanan', menu: false, kata: ['laporan bulanan'] },
          { label: 'Export PDF', href: '/monitoring/export-pdf', subGrup: 'Laporan & analisa', kata: ['unduh laporan', 'cetak laporan'] },
          { label: 'Kirim Pesan', href: '/monitoring/reminder', subGrup: 'WA Blaster', kata: ['wa blaster', 'reminder tunggakan', 'whatsapp'], boleh: ({ p }) => !p.monitoringDashboardOnly },
          { label: 'Kontak Debitur', href: '/monitoring/kontak', subGrup: 'WA Blaster', kata: ['nomor hp debitur'], boleh: ({ p }) => !p.monitoringDashboardOnly },
          { label: 'Upload Data MLF', href: '/monitoring/upload', menu: false, kata: ['mlf', 'excel', 'unggah'], boleh: ({ p }) => p.canUpload && !p.monitoringDashboardOnly },
          { label: 'Cetak Call Memo', href: '/monitoring/call-memo/print', menu: false, kata: ['call memo penagihan'] },
        ],
      },
    ],
  },
  {
    id: 'arsip',
    label: 'Arsip',
    icon: Archive,
    item: [
      {
        id: 'arsip',
        label: 'Arsip & Khasanah',
        icon: Archive,
        boleh: ({ p }) => p.monitoring,
        anak: [
          { label: 'Peta Kabinet', href: '/arsip', kata: ['laci', 'kabinet', 'berkas kredit', 'map'] },
          { label: 'Sortir Berkas', href: '/arsip/sortir', kata: ['catat map', 'sortir laci'] },
          { label: 'Peminjaman', href: '/arsip/pinjam', kata: ['pinjam map', 'kembalikan map'] },
          { label: 'Daftar Berkas', href: '/arsip/daftar', menu: false, kata: ['semua map'] },
          { label: 'Kardus Berkas Lunas', href: '/arsip/kardus', menu: false, kata: ['kardus', 'map lunas', 'boks'] },
          { label: 'Polis Asuransi', href: '/arsip/polis', menu: false, kata: ['polis', 'asuransi'] },
          { label: 'Map Polis Baru', href: '/arsip/polis/baru', menu: false, kata: ['catat polis', 'foto daftar polis'] },
          { label: 'Pindai QR', href: '/arsip/pindai', menu: false, kata: ['scan', 'qr', 'kamera'] },
          { label: 'Opname Arsip', href: '/arsip/opname', menu: false, kata: ['cek fisik', 'stock opname'] },
          { label: 'Cetak Label', href: '/arsip/label', menu: false, kata: ['label map', 'label laci', 'stiker', 'qr'] },
          { label: 'Debitur & CIF', href: '/arsip/debitur', menu: false, kata: ['cif', 'debitur dobel', 'nama kembar', 'gabung debitur', 'mlf lama'] },
        ],
      },
    ],
  },
  {
    id: 'layanan',
    label: 'Layanan',
    icon: Headphones,
    item: [
      {
        id: 'surat',
        label: 'Surat',
        icon: Mail,
        boleh: ({ p }) => p.surat,
        anak: [
          { label: 'Surat Masuk', href: '/surat-masuk', kata: ['disposisi', 'agenda surat'] },
          { label: 'Surat Keluar', href: '/surat-keluar', kata: ['kirim surat', 'nomor surat'] },
        ],
      },
      {
        id: 'cs',
        label: 'Customer Service',
        icon: Headphones,
        boleh: ({ p }) => p.customerService,
        anak: [
          { label: 'CIF Nasabah', href: '/cs/cif', kata: ['cif', 'nasabah'] },
          { label: 'Simpeda', href: '/cs/rekening/simpeda', subGrup: 'Register rekening', kata: ['rekening simpeda', 'tabungan'] },
          { label: 'Simpeda IB', href: '/cs/rekening/simpeda-ib', subGrup: 'Register rekening', kata: ['rekening simpeda ib'] },
          { label: 'Prama', href: '/cs/rekening/prama', subGrup: 'Register rekening', kata: ['rekening prama'] },
          { label: 'Simpel', href: '/cs/rekening/simpel', subGrup: 'Register rekening', kata: ['rekening simpel', 'pelajar'] },
          { label: 'TabunganKu', href: '/cs/rekening/tabunganku', subGrup: 'Register rekening', kata: ['rekening tabunganku'] },
          { label: 'Giro', href: '/cs/rekening/giro', subGrup: 'Register rekening', kata: ['rekening giro'] },
          { label: 'Al-Amin', href: '/cs/rekening/alamin', subGrup: 'Register rekening', kata: ['rekening al amin', 'asuransi al-amin'] },
          { label: 'Taspen', href: '/cs/rekening/taspen', subGrup: 'Register rekening', kata: ['rekening taspen', 'pensiun'] },
          { label: 'Standing Instruction', href: '/cs/si', kata: ['si', 'autodebet'] },
          { label: 'Logbook Kartu ATM', href: '/cs/kartu-atm', kata: ['kartu atm', 'kartu tertelan'] },
          { label: 'Buku Tabungan', href: '/cs/buku-tabungan', kata: ['register buku tabungan'] },
          { label: 'Bilyet Deposito', href: '/cs/bilyet-deposito', kata: ['deposito', 'bilyet'] },
        ],
      },
      {
        id: 'atm',
        label: 'ATM Telihan',
        icon: Banknote,
        boleh: ({ p }) => p.atmTelihan,
        anak: [
          { label: 'Database Pengisian ATM', href: '/atm-telihan/database-pengisian', kata: ['isi atm', 'kaset', 'rekon atm'] },
          { label: 'Penyelesaian Selisih', href: '/atm-telihan/penyelesaian-selisih', kata: ['selisih atm', 'kurang', 'lebih'] },
          { label: 'Berita Acara ATM', href: '/atm-telihan/ba-pengisian', kata: ['ba atm', 'cetak berita acara'] },
          { label: 'Konfigurasi ATM', href: '/atm-telihan/konfigurasi', kata: ['pengaturan atm'] },
        ],
      },
      {
        id: 'security',
        label: 'Log Security',
        icon: Shield,
        boleh: ({ p }) => p.securityLog,
        anak: [
          { label: 'Log Harian', href: '/security/log', kata: ['log security', 'shift', 'satpam'] },
          { label: 'Link Audit', href: '/security/audit-links', kata: ['audit security'], boleh: ({ p }) => p.canManageSecurityAudit },
          { label: 'Cetak BA Harian', href: '/security/log/cetak', menu: false, kata: ['berita acara security'] },
          { label: 'Cetak BA Massal', href: '/security/log/cetak-bulk', menu: false },
        ],
      },
      { id: 'ob', label: 'OB', icon: Sparkles, href: '/ob', boleh: ({ p }) => p.comingSoonOB },
    ],
  },
  {
    id: 'admin',
    label: 'Admin',
    icon: Settings,
    item: [
      {
        id: 'pengguna',
        label: 'Pengguna & Peran',
        icon: Users,
        boleh: ({ isAdmin }) => isAdmin,
        anak: [
          { label: 'Pengaturan User', href: '/konfigurasi/users', kata: ['pengguna', 'akun', 'reset password', 'setujui user'] },
          { label: 'User Online', href: '/konfigurasi/online-users', kata: ['siapa online', 'realtime'] },
          { label: 'Menu per Role', href: '/konfigurasi/menu-role', kata: ['hak akses', 'izin', 'peran'] },
        ],
      },
      {
        id: 'konfigurasi',
        label: 'Konfigurasi',
        icon: Settings,
        boleh: ({ isAdmin }) => isAdmin,
        anak: [
          { label: 'Jenis Kredit', href: '/konfigurasi/jenis-kredit', subGrup: 'Data referensi' },
          { label: 'Jenis Debitur', href: '/konfigurasi/jenis-debitur', subGrup: 'Data referensi' },
          { label: 'Jenis Penggunaan', href: '/konfigurasi/jenis-penggunaan', subGrup: 'Data referensi' },
          { label: 'Sektor Ekonomi', href: '/konfigurasi/sektor-ekonomi', subGrup: 'Data referensi' },
          { label: 'Asal Instansi', href: '/konfigurasi/asal-instansi', subGrup: 'Data referensi' },
          { label: 'Template Kondisi Kantor', href: '/konfigurasi/kondisi-kantor', kata: ['kondisi kantor', 'security'], boleh: ({ isAdmin }) => isAdmin },
          { label: 'Layar Sapaan', href: '/konfigurasi/sapaan', kata: ['greeting', 'sapaan', 'reset sapaan', 'quotes', 'ayat'], boleh: ({ isAdmin }) => isAdmin },
          { label: 'Kamera Lokasi', href: '/konfigurasi/kamera', menu: false, kata: ['kamera', 'foto', 'gps', 'geotag', 'timestamp'], boleh: ({ isAdmin }) => isAdmin },
          { label: 'Activity Log', href: '/activity-log', kata: ['audit', 'riwayat perubahan', 'log aktivitas'], boleh: ({ isAdmin }) => isAdmin },
          { label: 'Recycle Bin', href: '/recycle-bin', kata: ['sampah', 'data terhapus', 'pulihkan'], boleh: ({ isAdmin }) => isAdmin },
        ],
      },
    ],
  },
  {
    id: 'bantuan',
    label: 'Bantuan',
    icon: HelpCircle,
    item: [
      { id: 'panduan', label: 'Panduan', icon: HelpCircle, href: '/panduan', kata: ['bantuan', 'help', 'cara pakai'], boleh: selalu },
      { id: 'wrapped', label: 'Bluebook Wrapped', icon: Sparkles, href: '/wrapped', menu: false, kata: ['rangkuman', 'setahun', 'statistik saya'], boleh: selalu },
      { id: 'install', label: 'Pasang Aplikasi', icon: Package, href: '/install', menu: false, kata: ['install', 'pwa', 'aplikasi hp'], boleh: selalu },
      { id: 'about', label: 'Tentang Bluebook', icon: Info, href: '/about', kata: ['about', 'versi', 'changelog'], boleh: selalu },
    ],
  },
];

/** Ikon tambahan dipakai komponen lain (supaya impor tetap satu pintu). */
export const IKON_NAV = { Camera, ClipboardList, FileText, FolderOpen, MessageCircle, QrCode, Send, Tags, Upload, BarChart3 };

export interface EntriHalaman {
  label: string;
  href: string;
  seksi: string;
  grup: string;
  subGrup?: string;
  kata: string[];
  ket?: string;
  menu: boolean;
  icon: LucideIcon;
}

/** Semua halaman (termasuk yang tidak tampil di menu), tanpa memandang izin. */
export const SEMUA_HALAMAN: EntriHalaman[] = NAVIGASI.flatMap((s) =>
  s.item.flatMap((it): EntriHalaman[] =>
    it.anak
      ? it.anak.map((a) => ({
          label: a.label, href: a.href, seksi: s.label, grup: it.label, subGrup: a.subGrup,
          kata: [...(a.kata ?? []), ...(it.kata ?? [])], ket: a.ket, menu: a.menu !== false, icon: it.icon,
        }))
      : [{ label: it.label, href: it.href!, seksi: s.label, grup: s.label, kata: it.kata ?? [], ket: it.ket, menu: it.menu !== false, icon: it.icon }],
  ),
);

/** Halaman yang boleh dibuka pengguna ini. */
export const halamanBoleh = (k: KonteksAkses): EntriHalaman[] =>
  NAVIGASI.flatMap((s) =>
    s.item.filter((it) => it.boleh(k)).flatMap((it): EntriHalaman[] =>
      it.anak
        ? it.anak.filter((a) => !a.boleh || a.boleh(k)).map((a) => ({
            label: a.label, href: a.href, seksi: s.label, grup: it.label, subGrup: a.subGrup,
            kata: [...(a.kata ?? []), ...(it.kata ?? [])], ket: a.ket, menu: a.menu !== false, icon: it.icon,
          }))
        : [{ label: it.label, href: it.href!, seksi: s.label, grup: s.label, kata: it.kata ?? [], ket: it.ket, menu: it.menu !== false, icon: it.icon }],
    ),
  );

/** Menu sidebar untuk pengguna ini: seksi → item → anak yang boleh & tampil. */
export const menuUntuk = (k: KonteksAkses): SeksiNav[] =>
  NAVIGASI.map((s) => ({
    ...s,
    item: s.item
      .filter((it) => it.boleh(k) && it.menu !== false)
      .map((it) => (it.anak ? { ...it, anak: it.anak.filter((a) => a.menu !== false && (!a.boleh || a.boleh(k))) } : it))
      .filter((it) => !it.anak || it.anak.length > 0),
  })).filter((s) => s.item.length > 0);

const tanpaQuery = (href: string) => href.split('?')[0];

/** Cari halaman untuk sebuah alamat (detail /arsip/map/123 → induk terdekat). */
export const halamanDariPath = (pathname: string): EntriHalaman | undefined => {
  const pas = SEMUA_HALAMAN.find((h) => tanpaQuery(h.href) === pathname);
  if (pas) return pas;
  if (pathname.startsWith('/arsip/laci/')) return { ...SEMUA_HALAMAN.find((h) => h.href === '/arsip')!, label: `Laci ${decodeURIComponent(pathname.split('/')[3] ?? '')}` };
  if (pathname.startsWith('/arsip/map/')) return { ...SEMUA_HALAMAN.find((h) => h.href === '/arsip')!, label: 'Detail map' };
  return [...SEMUA_HALAMAN]
    .filter((h) => tanpaQuery(h.href) !== '/' && pathname.startsWith(tanpaQuery(h.href) + '/'))
    .sort((a, b) => b.href.length - a.href.length)[0];
};

/** Judul untuk alamat — dipakai halaman login ("kembali ke …") dan judul tab. */
export const judulHalaman = (alamat: string): string => {
  const path = tanpaQuery(alamat).split('#')[0];
  return halamanDariPath(path)?.label ?? 'halaman yang tadi dibuka';
};
