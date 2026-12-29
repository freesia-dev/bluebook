import React, { ReactNode, useState, useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useStatusSesi, LayarMemeriksaSesi, KeLogin } from './PenjagaSesi';
import { Sidebar } from './Sidebar';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Menu, Eye, Pin, PinOff, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { TampilanMenu } from '@/components/TampilanMenu';
import { bukaPencarian, catatHalamanTerakhir, diMac } from '@/components/search/CommandPalette';
import { DockBawah } from './DockBawah';
import { KembangApiIstirahat, SaljuLayar } from '@/components/musim/HiasanDesember';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { isRouteAllowedFor } from '@/lib/role-permissions';

import { NotificationBell } from '@/components/notifications/NotificationBell';
import { PresenceBar } from '@/components/presence/PresenceBar';
import { ErrorBoundary, PageErrorFallback, SilentBoundary } from '@/components/ErrorBoundary';
import { HeaderBreadcrumb } from './HeaderBreadcrumb';
import { AppTour } from '@/components/tour/AppTour';
import { WhatsNewDialog } from '@/components/WhatsNewDialog';
import { catatBukaHarian } from '@/lib/wrapped-events';

interface MainLayoutProps {
  children: ReactNode;
}

/** Sidebar menutup otomatis setelah 5 detik tanpa interaksi (desktop). */
const AUTO_COLLAPSE_MS = 5000;
const PIN_KEY = 'bluebook-sidebar-pinned';

export const MainLayout: React.FC<MainLayoutProps> = ({ children }) => {
  const { isAuthenticated, isDemo, permissions } = useAuth();
  const statusSesi = useStatusSesi();
  const location = useLocation();
  const [pinned, setPinned] = useState(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(PIN_KEY) === '1';
  });
  // Default open on desktop (lg+), closed on mobile
  const [sidebarOpen, setSidebarOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth >= 1024;
    }
    return false;
  });
  const [sidebarHovered, setSidebarHovered] = useState(false);

  const togglePin = () => {
    setPinned((v) => {
      const next = !v;
      try { window.localStorage.setItem(PIN_KEY, next ? '1' : '0'); } catch { /* noop */ }
      if (next) setSidebarOpen(true);
      return next;
    });
  };

  // Catat sekali per hari bahwa user membuka Bluebook (bahan runtutan hari di Wrapped)
  useEffect(() => {
    if (isAuthenticated) catatBukaHarian();
  }, [isAuthenticated]);

  // Catat halaman untuk daftar "Terakhir dibuka" di pencarian
  useEffect(() => {
    if (statusSesi === 'masuk') catatHalamanTerakhir(location.pathname);
  }, [location.pathname, statusSesi]);

  // Update sidebar state on window resize
  useEffect(() => {
    const handleResize = () => {
      // Di bawah lg sidebar jadi panel melayang yang menutupi isi halaman,
      // jadi saat layar mengecil (putar HP / perkecil jendela) ia ditutup.
      setSidebarOpen(window.innerWidth >= 1024);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Auto-collapse: tutup sidebar 5 detik setelah dibuka jika tidak di-pin & kursor tidak di atasnya
  useEffect(() => {
    if (pinned || !sidebarOpen || sidebarHovered) return;
    if (typeof window !== 'undefined' && window.innerWidth < 1024) return;
    const t = setTimeout(() => setSidebarOpen(false), AUTO_COLLAPSE_MS);
    return () => clearTimeout(t);
  }, [pinned, sidebarOpen, sidebarHovered, location.pathname]);

  // Jangan memutuskan apa pun sebelum sesi & peran selesai dibaca — dulu
  // halaman yang di-refresh langsung dilempar ke /login lalu ke /dashboard.
  if (statusSesi === 'memuat') return <LayarMemeriksaSesi />;
  if (statusSesi === 'keluar') return <KeLogin />;

  // Role-based route guard: redirect to /dashboard if current route isn't allowed
  if (!isRouteAllowedFor(location.pathname, permissions)) {
    return <Navigate to="/dashboard" replace />;
  }


  return (
    <div className="min-h-screen bg-background overflow-x-clip">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onHoverChange={setSidebarHovered}
      />
      
      {/* Header with menu button */}
      <header className={cn(
        "fixed top-0 right-0 z-30 bg-background/95 backdrop-blur-sm border-b border-border px-2 sm:px-4 pb-3 pt-[calc(0.75rem+env(safe-area-inset-top))] flex items-center justify-between gap-2 transition-all duration-300",
        // Di HP sidebar berupa panel melayang, jadi header tidak ikut bergeser
        sidebarOpen ? "left-0 lg:left-64" : "left-0 lg:left-[76px]"
      )}>
        <div className="flex min-w-0 items-center gap-1 sm:gap-3">
          <Button
            variant="ghost"
            size="icon"
            className="h-10 w-10"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={sidebarOpen ? 'Ciutkan menu' : 'Buka menu'}
            aria-expanded={sidebarOpen}
          >
            <Menu className="w-5 h-5" aria-hidden />
          </Button>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={pinned ? 'secondary' : 'ghost'}
                size="icon"
                onClick={togglePin}
                aria-pressed={pinned}
                aria-label={pinned ? 'Lepas pin sidebar' : 'Pin sidebar'}
                className="hidden lg:inline-flex"
              >
                {pinned ? <Pin className="w-5 h-5 text-primary" aria-hidden /> : <PinOff className="w-5 h-5" aria-hidden />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>
              {pinned ? 'Sidebar dipin (tidak auto-tutup)' : 'Pin sidebar agar tidak auto-tutup'}
            </TooltipContent>
          </Tooltip>
          {/* Layar lebar: jejak halaman. HP/tablet: judul aplikasi saja. */}
          <p className="truncate font-display text-base font-bold sm:text-lg lg:hidden">Bluebook Telihan</p>
          <HeaderBreadcrumb />
        </div>

        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <span data-tur="presence" className="hidden sm:inline-flex">
            <SilentBoundary name="presence-bar"><PresenceBar /></SilentBoundary>
          </span>
          <span data-tur="cari">
            {/* Satu pintu pencarian: halaman, data, aksi, dan Tanya Bluebook */}
            <button
              type="button"
              onClick={() => bukaPencarian()}
              aria-label="Cari di seluruh Bluebook"
              className="flex h-10 w-10 items-center justify-center gap-2 rounded-lg text-sm text-muted-foreground transition-colors hover:bg-muted md:w-64 md:justify-start md:border md:border-border md:bg-muted/40 md:px-3"
            >
              <Search className="h-4 w-4 shrink-0" aria-hidden />
              <span className="hidden flex-1 truncate text-left md:inline">Cari halaman, nasabah, map…</span>
              <kbd className="hidden rounded border bg-background px-1.5 py-0.5 font-sans text-xs font-medium text-muted-foreground md:inline">
                {diMac() ? '⌘K' : 'Ctrl K'}
              </kbd>
            </button>
          </span>
          <span data-tur="notifikasi">
            <NotificationBell />
          </span>
          <span data-tur="tampilan" className="flex items-center">
            <TampilanMenu />
          </span>
        </div>
      </header>

      {/* Main Content - shifts when sidebar is open on desktop */}
      <main className={cn(
        // pb: ruang untuk dock menu bawah di HP/tablet
        "min-h-screen min-w-0 overflow-x-clip pt-[calc(4rem+env(safe-area-inset-top))] pb-[calc(5.5rem+env(safe-area-inset-bottom))] lg:pb-[env(safe-area-inset-bottom)] transition-all duration-300",
        sidebarOpen ? "lg:ml-64" : "ml-0 lg:ml-[76px]"
      )}>
        <div className="min-w-0 px-3 py-4 sm:p-4 md:p-6">
          {isDemo && (
            <Alert className="mb-4 border-amber-500/50 bg-amber-500/10">
              <Eye className="h-4 w-4 text-amber-700 dark:text-amber-400" />
              <AlertDescription className="text-amber-700 dark:text-amber-400">
                Anda login sebagai <strong>Demo User</strong> (View Only). Anda hanya dapat melihat data, tidak dapat menambah, mengubah, atau menghapus.
              </AlertDescription>
            </Alert>
          )}
          <ErrorBoundary
            name="page"
            resetKey={location.pathname}
            fallback={(error, reset) => <PageErrorFallback error={error} onRetry={reset} />}
          >
            {children}
          </ErrorBoundary>
        </div>
      </main>

      <DockBawah onBukaMenu={() => setSidebarOpen(true)} />

      {/* Tur pengenalan (pegawai baru) & ringkasan pembaruan — keduanya
          menampilkan diri sendiri hanya kalau memang perlu. */}
      <SilentBoundary name="tur"><AppTour /></SilentBoundary>
      <SilentBoundary name="apa-yang-baru"><WhatsNewDialog /></SilentBoundary>
      {/* Desember: salju terus turun, kembang api saat Bluebook didiamkan */}
      <SilentBoundary name="hiasan-desember"><SaljuLayar kepadatan={0.8} /><KembangApiIstirahat /></SilentBoundary>
    </div>
  );
};
