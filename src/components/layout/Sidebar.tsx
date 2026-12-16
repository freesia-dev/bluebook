import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ChevronDown, ChevronRight, KeyRound, LogOut, MoreHorizontal, X } from 'lucide-react';
import { LatarUkirDayak } from '@/components/ornamen/UkirDayak';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { useIsMobile } from '@/hooks/use-mobile';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { ROLE_LABELS } from '@/lib/role-permissions';
import { menuUntuk, type HalamanNav, type ItemNav } from '@/lib/navigasi';
import { UbahPasswordDialog } from '@/components/akun/UbahPasswordDialog';
import logoImage from '@/assets/logo_bluebook.png';

/* -------------------------------------------------------------------------- */
/*  Sidebar — dibaca dari src/lib/navigasi.ts (5 kelompok: Beranda, Kredit,    */
/*  Arsip, Layanan, Admin + Bantuan).                                          */
/* -------------------------------------------------------------------------- */

const cocok = (pathname: string, search: string, href: string) => {
  const [p, q] = href.split('?');
  if (pathname !== p) return false;
  // "Tampilan Kartu JPG" (?tab=tampilan) dan "Konfigurasi Kalkulator" berbagi alamat
  return q ? search.includes(q) : true;
};

/** Kelompokkan anak per sub-grup (mis. Semua unit / Telihan / Meranti). */
const kelompokkan = (anak: HalamanNav[]) => {
  const hasil: { judul?: string; isi: HalamanNav[] }[] = [];
  anak.forEach((a) => {
    const terakhir = hasil[hasil.length - 1];
    if (terakhir && terakhir.judul === a.subGrup) terakhir.isi.push(a);
    else hasil.push({ judul: a.subGrup, isi: [a] });
  });
  return hasil;
};

/** Garis oranye di kiri menu yang sedang dibuka. */
const PenandaAktif: React.FC<{ pendek?: boolean }> = ({ pendek }) => (
  <span aria-hidden className={cn('absolute left-0 top-1/2 w-[3px] -translate-y-1/2 rounded-r-full bg-sidebar-primary', pendek ? 'h-6' : 'h-7')} />
);

/** Panel melayang saat kursor di atas ikon (mode sidebar ciut). */
const Flyout: React.FC<{
  item: ItemNav;
  pos: { top: number; left: number };
  visible: boolean;
  onNavigate?: () => void;
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}> = ({ item, pos, visible, onNavigate, onMouseEnter, onMouseLeave }) => {
  const { pathname, search } = useLocation();
  return createPortal(
    <div
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      style={{ top: pos.top, left: pos.left }}
      className={cn(
        'fixed z-[100] max-h-[75vh] min-w-[240px] origin-left overflow-y-auto scrollbar-thin',
        'transition-[opacity,transform] duration-200 ease-out',
        visible ? 'pointer-events-auto translate-x-0 opacity-100' : 'pointer-events-none -translate-x-2 opacity-0',
      )}
      role="menu"
      aria-label={item.label}
    >
      <div className="rounded-2xl border border-sidebar-border bg-sidebar p-2 shadow-2xl">
        <p className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/70">{item.label}</p>
        {!item.anak && item.href && (
          <Link to={item.href} onClick={onNavigate} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-sidebar-foreground hover:bg-white/10">
            <ChevronRight className="h-4 w-4 opacity-60" aria-hidden /> Buka {item.label}
          </Link>
        )}
        {item.anak &&
          kelompokkan(item.anak).map((g, gi) => (
            <div key={`${g.judul}-${gi}`} className={cn(gi > 0 && 'mt-1')}>
              {g.judul && <p className="px-3 pb-0.5 pt-1.5 text-xs font-medium text-sidebar-foreground/60">{g.judul}</p>}
              {g.isi.map((a) => {
                const aktif = cocok(pathname, search, a.href);
                return (
                  <Link
                    key={a.href}
                    to={a.href}
                    onClick={onNavigate}
                    aria-current={aktif ? 'page' : undefined}
                    className={cn(
                      'flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-sidebar-foreground/90 hover:bg-white/10 hover:text-sidebar-foreground',
                      aktif && 'bg-white/10 font-semibold text-sidebar-foreground',
                    )}
                  >
                    <span className={cn('h-1.5 w-1.5 rounded-full', aktif ? 'bg-sidebar-primary' : 'bg-current opacity-40')} aria-hidden />
                    {a.label}
                  </Link>
                );
              })}
            </div>
          ))}
      </div>
    </div>,
    document.body,
  );
};

interface NavItemProps {
  item: ItemNav;
  collapsed: boolean;
  onNavigate?: () => void;
  openGroup: string | null;
  setOpenGroup: (id: string | null) => void;
}

const NavItem: React.FC<NavItemProps> = ({ item, collapsed, onNavigate, openGroup, setOpenGroup }) => {
  const { pathname, search } = useLocation();
  const Icon = item.icon;
  const anakAktif = item.anak?.some((a) => cocok(pathname, search, a.href)) ?? false;
  const aktif = item.href ? pathname === item.href : anakAktif;
  const terbuka = openGroup === item.id || (openGroup == null && anakAktif);

  const anchorRef = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const tutupT = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bukaT = useRef<ReturnType<typeof setTimeout> | null>(null);

  const bukaFlyout = () => {
    if (tutupT.current) clearTimeout(tutupT.current);
    if (bukaT.current) clearTimeout(bukaT.current);
    const r = anchorRef.current?.getBoundingClientRect();
    if (r) setPos({ top: Math.min(r.top - 4, window.innerHeight - 200), left: r.right + 10 });
    bukaT.current = setTimeout(() => setHover(true), 60);
  };
  const tutupFlyout = () => {
    if (bukaT.current) clearTimeout(bukaT.current);
    if (tutupT.current) clearTimeout(tutupT.current);
    tutupT.current = setTimeout(() => setHover(false), 180);
  };
  useEffect(() => () => {
    if (tutupT.current) clearTimeout(tutupT.current);
    if (bukaT.current) clearTimeout(bukaT.current);
  }, []);

  if (collapsed) {
    const kotak = (
      <span
        className={cn(
          'mx-auto flex h-11 w-11 items-center justify-center rounded-xl text-sidebar-foreground/80 transition-colors',
          'hover:bg-white/10 hover:text-sidebar-foreground',
          aktif && 'bg-white/10 text-sidebar-primary',
        )}
      >
        <Icon className="h-5 w-5" aria-hidden />
      </span>
    );
    return (
      <div ref={anchorRef} className="relative" onMouseEnter={bukaFlyout} onMouseLeave={tutupFlyout} onFocus={bukaFlyout} onBlur={tutupFlyout}>
        {aktif && <PenandaAktif pendek />}
        {item.anak ? (
          <button type="button" className="block w-full" aria-label={item.label} aria-haspopup="menu" aria-expanded={hover}>{kotak}</button>
        ) : (
          <Link to={item.href || '/'} onClick={onNavigate} className="block" aria-label={item.label} aria-current={aktif ? 'page' : undefined}>{kotak}</Link>
        )}
        <Flyout item={item} pos={pos} visible={hover} onNavigate={onNavigate} onMouseEnter={bukaFlyout} onMouseLeave={tutupFlyout} />
      </div>
    );
  }

  if (!item.anak) {
    return (
      <Link
        to={item.href || '/'}
        onClick={onNavigate}
        aria-current={aktif ? 'page' : undefined}
        className={cn(
          'relative flex min-h-[44px] items-center gap-3 rounded-xl px-3 text-sm text-sidebar-foreground/90 transition-colors hover:bg-white/10 hover:text-sidebar-foreground',
          aktif && 'bg-white/10 font-semibold text-sidebar-foreground',
        )}
      >
        {aktif && <PenandaAktif />}
        <Icon className={cn('h-5 w-5 shrink-0', aktif ? 'text-sidebar-primary' : 'opacity-85')} aria-hidden />
        <span className="truncate">{item.label}</span>
      </Link>
    );
  }

  const idPanel = `menu-${item.id}`;
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpenGroup(terbuka ? '' : item.id)}
        aria-expanded={terbuka}
        aria-controls={idPanel}
        className={cn(
          'relative flex min-h-[44px] w-full items-center gap-3 rounded-xl px-3 text-left text-sm text-sidebar-foreground/90 transition-colors hover:bg-white/10 hover:text-sidebar-foreground',
          anakAktif && 'text-sidebar-foreground',
        )}
      >
        {anakAktif && <PenandaAktif />}
        <Icon className={cn('h-5 w-5 shrink-0', anakAktif ? 'text-sidebar-primary' : 'opacity-85')} aria-hidden />
        <span className={cn('flex-1 truncate', anakAktif && 'font-semibold')}>{item.label}</span>
        <ChevronDown className={cn('h-4 w-4 opacity-60 transition-transform', terbuka && 'rotate-180')} aria-hidden />
      </button>
      {terbuka && (
        <div id={idPanel} className="mb-1 ml-[22px] mt-0.5 space-y-0.5 border-l border-white/10 pl-3">
          {kelompokkan(item.anak).map((g, gi) => (
            <div key={`${g.judul}-${gi}`} role="group" aria-label={g.judul}>
              {g.judul && <p className="px-2 pb-0.5 pt-2 text-xs font-medium text-sidebar-foreground/60">{g.judul}</p>}
              {g.isi.map((a) => {
                const ya = cocok(pathname, search, a.href);
                return (
                  <Link
                    key={a.href}
                    to={a.href}
                    onClick={onNavigate}
                    aria-current={ya ? 'page' : undefined}
                    className={cn(
                      'relative flex min-h-[40px] items-center gap-2.5 rounded-lg px-2.5 text-sm text-sidebar-foreground/80 transition-colors hover:bg-white/10 hover:text-sidebar-foreground',
                      ya && 'bg-white/10 font-semibold text-sidebar-foreground',
                    )}
                  >
                    <span className={cn('h-1.5 w-1.5 shrink-0 rounded-full', ya ? 'bg-sidebar-primary' : 'bg-current opacity-40')} aria-hidden />
                    <span className="truncate">{a.label}</span>
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

/** Inisial untuk avatar: "Haris Fadilah" → "HF". */
const inisial = (nama: string) =>
  nama.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('') || 'U';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  /** Dipanggil saat kursor masuk/keluar sidebar (dipakai untuk auto-collapse). */
  onHoverChange?: (hovered: boolean) => void;
}

export const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose, onHoverChange }) => {
  const { userName, userRole, logout, isAdmin, permissions } = useAuth();
  const navigate = useNavigate();
  const isMobile = useIsMobile();
  const collapsed = !isOpen && !isMobile;
  const [openGroup, setOpenGroup] = useState<string | null>(null);
  const [ubahPw, setUbahPw] = useState(false);
  const { pathname } = useLocation();

  // Ganti halaman → kembali ke perilaku "buka grup yang aktif saja"
  useEffect(() => { setOpenGroup(null); }, [pathname]);

  // Jalan rahasia admin: ketuk logo 5 kali dalam 2 detik → Kamera Lokasi.
  const ketukanRef = useRef<number[]>([]);
  const ketukLogo = () => {
    if (!isAdmin) return;
    const kini = Date.now();
    ketukanRef.current = [...ketukanRef.current.filter((t) => kini - t < 2000), kini];
    if (ketukanRef.current.length >= 5) {
      ketukanRef.current = [];
      navigate('/konfigurasi/kamera');
    }
  };

  const seksi = useMemo(() => menuUntuk({ p: permissions, isAdmin }), [permissions, isAdmin]);
  const navOnNavigate = isMobile ? onClose : undefined;

  return (
    <>
      {isOpen && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose} aria-hidden />}

      <aside
        data-tur="sidebar"
        aria-label="Menu utama"
        onMouseEnter={() => onHoverChange?.(true)}
        onMouseLeave={() => onHoverChange?.(false)}
        className={cn(
          'sidebar-glass fixed left-0 top-0 z-50 h-screen h-[100dvh] pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]',
          'transition-[width,transform] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]',
          isOpen ? 'w-[272px] translate-x-0 lg:w-64' : 'w-[272px] -translate-x-full lg:w-[76px] lg:translate-x-0',
        )}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden text-sidebar-foreground opacity-[0.05] dark:opacity-[0.07]">
          <LatarUkirDayak ukuran={112} />
        </div>

        <div className="relative flex h-full flex-col">
          {/* Logo */}
          <div className={cn('flex items-center border-b border-white/10 py-3.5', collapsed ? 'justify-center px-2' : 'justify-between px-4')}>
            <div className="flex min-w-0 items-center gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm ring-1 ring-black/5" onClick={ketukLogo}>
                <img src={logoImage} alt="Bluebook" className="h-full w-full object-contain" />
              </div>
              {!collapsed && (
                <div className="min-w-0">
                  <p className="font-display text-lg font-bold leading-tight text-sidebar-foreground">Bluebook</p>
                  <p className="text-xs font-medium uppercase tracking-[0.18em] text-sidebar-foreground/60">KCP Telihan</p>
                </div>
              )}
            </div>
            {!collapsed && (
              <Button variant="ghost" size="icon" onClick={onClose} aria-label="Tutup menu" className="h-10 w-10 rounded-xl text-sidebar-foreground hover:bg-white/10 hover:text-sidebar-foreground">
                <X className="h-5 w-5" aria-hidden />
              </Button>
            )}
          </div>

          {/* Navigasi */}
          <nav className={cn('flex-1 overflow-y-auto overscroll-contain py-2 scrollbar-thin', collapsed ? 'px-2' : 'px-3')}>
            {seksi.map((s, si) => (
              <div key={s.id} className={cn(si > 0 && (collapsed ? 'mt-2 border-t border-white/10 pt-2' : 'mt-1'))}>
                {!collapsed && (
                  <p className="px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-sidebar-foreground/55">{s.label}</p>
                )}
                <div className="space-y-0.5">
                  {s.item.map((it) => (
                    <NavItem key={it.id} item={it} collapsed={collapsed} onNavigate={navOnNavigate} openGroup={openGroup} setOpenGroup={setOpenGroup} />
                  ))}
                </div>
              </div>
            ))}
          </nav>

          {/* Profil ringkas — satu baris, tidak menutupi menu */}
          <div className={cn('border-t border-white/10 py-2.5', collapsed ? 'px-2' : 'px-3')}>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={`Menu akun ${userName}`}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-xl text-left text-sidebar-foreground transition-colors hover:bg-white/10',
                    collapsed ? 'justify-center p-1.5' : 'px-2 py-1.5',
                  )}
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-sm font-bold text-sidebar-primary-foreground">
                    {inisial(userName)}
                  </span>
                  {!collapsed && (
                    <>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold">{userName}</span>
                        <span className="block truncate text-xs text-sidebar-foreground/65">{ROLE_LABELS[userRole] ?? userRole}</span>
                      </span>
                      <MoreHorizontal className="h-4 w-4 shrink-0 opacity-70" aria-hidden />
                    </>
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent side={collapsed ? 'right' : 'top'} align="start" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <span className="block text-sm font-semibold">{userName}</span>
                  <span className="block text-xs text-muted-foreground">{ROLE_LABELS[userRole] ?? userRole}</span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => setUbahPw(true)}>
                  <KeyRound className="mr-2 h-4 w-4" aria-hidden /> Ubah password
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={() => logout()} className="text-destructive focus:text-destructive">
                  <LogOut className="mr-2 h-4 w-4" aria-hidden /> Keluar
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </aside>

      <UbahPasswordDialog open={ubahPw} onOpenChange={setUbahPw} />
    </>
  );
};
