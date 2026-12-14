import React, { useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Menu, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { menuUntuk, type SeksiNav } from '@/lib/navigasi';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { bukaPencarian } from '@/components/search/CommandPalette';

/**
 * Dock menu di bawah layar untuk HP & tablet (< 1024 px), seperti aplikasi
 * enterprise: Beranda · kelompok menu · Cari · Menu. Mengetuk kelompok
 * membuka lembar berisi halaman-halaman di kelompok itu.
 */
export const DockBawah: React.FC<{ onBukaMenu: () => void }> = ({ onBukaMenu }) => {
  const { permissions, isAdmin } = useAuth();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [lembar, setLembar] = useState<SeksiNav | null>(null);

  const seksi = useMemo(() => menuUntuk({ p: permissions, isAdmin }), [permissions, isAdmin]);
  const beranda = seksi.find((s) => s.id === 'beranda')?.item[0];
  // Maksimal 3 kelompok kerja di dock; sisanya lewat tombol Menu
  const kerja = seksi.filter((s) => ['kredit', 'arsip', 'layanan'].includes(s.id)).slice(0, 3);

  const aktifDi = (s: SeksiNav) =>
    s.item.some((it) => (it.href ? pathname === it.href : it.anak?.some((a) => pathname === a.href.split('?')[0])));

  const Tombol: React.FC<{ aktif?: boolean; label: string; icon: React.ElementType; onClick?: () => void; to?: string }> = ({ aktif, label, icon: Icon, onClick, to }) => {
    const isi = (
      <>
        <span className={cn('flex h-8 w-12 items-center justify-center rounded-full transition-colors', aktif && 'bg-primary/10 text-primary')}>
          <Icon className="h-5 w-5" aria-hidden />
        </span>
        <span className={cn('max-w-[72px] truncate text-xs', aktif ? 'font-semibold text-primary' : 'font-medium')}>{label}</span>
      </>
    );
    const kelas = 'flex min-h-[56px] flex-1 flex-col items-center justify-center gap-0.5 text-muted-foreground';
    return to ? (
      <Link to={to} className={kelas} aria-current={aktif ? 'page' : undefined}>{isi}</Link>
    ) : (
      <button type="button" onClick={onClick} className={kelas} aria-pressed={aktif}>{isi}</button>
    );
  };

  return (
    <>
      <nav
        aria-label="Menu cepat"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-[backdrop-filter]:bg-card/85 lg:hidden"
      >
        <div className="mx-auto flex max-w-2xl items-stretch px-1">
          {beranda && <Tombol to={beranda.href} label="Beranda" icon={beranda.icon} aktif={pathname === beranda.href} />}
          {kerja.map((s) => (
            <Tombol key={s.id} label={s.label} icon={s.icon} aktif={aktifDi(s)} onClick={() => setLembar(s)} />
          ))}
          <Tombol label="Cari" icon={Search} onClick={() => bukaPencarian()} />
          <Tombol label="Menu" icon={Menu} onClick={onBukaMenu} />
        </div>
      </nav>

      <Sheet open={!!lembar} onOpenChange={(o) => !o && setLembar(null)}>
        <SheetContent side="bottom" className="max-h-[80dvh] overflow-y-auto rounded-t-2xl pb-[calc(1rem+env(safe-area-inset-bottom))]">
          <SheetHeader className="text-left">
            <SheetTitle>{lembar?.label}</SheetTitle>
            <SheetDescription>Pilih halaman</SheetDescription>
          </SheetHeader>
          <div className="mt-3 space-y-4">
            {lembar?.item.map((it) => (
              <div key={it.id}>
                <p className="mb-1.5 flex items-center gap-2 text-sm font-semibold text-foreground">
                  <it.icon className="h-4 w-4 text-primary" aria-hidden /> {it.label}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {(it.anak ?? [{ label: it.label, href: it.href!, subGrup: undefined }]).map((a) => {
                    const aktif = pathname === a.href.split('?')[0];
                    return (
                      <button
                        key={a.href}
                        type="button"
                        onClick={() => { setLembar(null); navigate(a.href); }}
                        className={cn(
                          'flex min-h-[48px] flex-col items-start justify-center rounded-xl border px-3 py-2 text-left text-sm transition-colors',
                          aktif ? 'border-primary bg-primary/10 font-semibold text-primary' : 'border-border bg-background hover:bg-muted',
                        )}
                      >
                        <span className="leading-tight">{a.label}</span>
                        {a.subGrup && <span className="mt-0.5 text-xs text-muted-foreground">{a.subGrup}</span>}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
};

export default DockBawah;
