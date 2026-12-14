import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTheme } from 'next-themes';
import {
  ArrowRight, Clock, ExternalLink, KeyRound, Loader2, LogOut, Moon, Pencil, Sparkles, Sun,
} from 'lucide-react';
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from '@/components/ui/command';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import { isRouteAllowedFor } from '@/lib/role-permissions';
import { halamanBoleh, halamanDariPath, type EntriHalaman } from '@/lib/navigasi';
import { useGlobalDataSearch } from '@/hooks/use-global-data-search';
import { SEARCH_HIDDEN_FIELDS, SEARCH_LABELS, formatSearchValue, type SearchResult } from '@/lib/global-search-specs';
import { catatKejadian } from '@/lib/wrapped-events';
import { bukaTanya, useBolehTanya } from '@/components/tanya/buka';
import { UbahPasswordDialog } from '@/components/akun/UbahPasswordDialog';
import { cn } from '@/lib/utils';

/* -------------------------------------------------------------------------- */
/*  Pencarian global Bluebook (Ctrl+K / tombol Cari / dock "Cari").           */
/*  Mencakup: semua halaman & sub-halaman (dari src/lib/navigasi.ts, jadi     */
/*  menu baru otomatis ikut), aksi cepat, data di semua modul, dan            */
/*  pertanyaan langsung ke Tanya Bluebook.                                    */
/* -------------------------------------------------------------------------- */

const BUKA_CARI = 'bluebook:buka-cari';
export const bukaPencarian = () => window.dispatchEvent(new Event(BUKA_CARI));

const KUNCI_TERAKHIR = 'bluebook:halaman-terakhir';
/** Simpan halaman yang baru dibuka (untuk daftar "Terakhir dibuka"). */
export const catatHalamanTerakhir = (path: string) => {
  try {
    const lama: string[] = JSON.parse(localStorage.getItem(KUNCI_TERAKHIR) || '[]');
    const baru = [path, ...lama.filter((p) => p !== path)].slice(0, 6);
    localStorage.setItem(KUNCI_TERAKHIR, JSON.stringify(baru));
  } catch {
    /* penyimpanan browser tidak tersedia */
  }
};
const bacaTerakhir = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(KUNCI_TERAKHIR) || '[]');
  } catch {
    return [];
  }
};

/** Normalisasi supaya "kk-mpak", "KK & MPAK", "kkmpak" sama-sama ketemu. */
const normal = (t: string) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Skor kecocokan halaman: semua kata harus ada; judul lebih berbobot dari kata kunci. */
const skorHalaman = (h: EntriHalaman, kata: string[]) => {
  const judul = normal(h.label);
  const lain = normal([h.grup, h.seksi, h.subGrup ?? '', ...h.kata].join(' '));
  const rapat = (judul + ' ' + lain).replace(/ /g, '');
  let skor = 0;
  for (const k of kata) {
    if (judul.startsWith(k)) skor += 6;
    else if (judul.includes(k)) skor += 4;
    else if (lain.includes(k)) skor += 2;
    else if (rapat.includes(k)) skor += 1;
    else return 0;
  }
  return skor;
};

const Kbd: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="rounded border bg-muted px-1.5 py-0.5 font-sans text-xs font-medium text-foreground">{children}</kbd>
);

export const diMac = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export const CommandPalette: React.FC = () => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [detail, setDetail] = useState<SearchResult | null>(null);
  const [ubahPw, setUbahPw] = useState(false);
  const navigate = useNavigate();
  const { permissions, isAuthenticated, isAdmin, logout } = useAuth();
  const bolehTanya = useBolehTanya();
  const { resolvedTheme, setTheme } = useTheme();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 220);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => {
          if (!o) catatKejadian('command_palette');
          return !o;
        });
      }
    };
    const buka = () => { catatKejadian('command_palette'); setOpen(true); };
    document.addEventListener('keydown', down);
    window.addEventListener(BUKA_CARI, buka);
    return () => {
      document.removeEventListener('keydown', down);
      window.removeEventListener(BUKA_CARI, buka);
    };
  }, []);

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const { results: dataResults, groupedResults, isFetching } = useGlobalDataSearch(debounced);

  const halaman = useMemo(
    () => halamanBoleh({ p: permissions, isAdmin }).filter((h) => isRouteAllowedFor(h.href.split('?')[0], permissions)),
    [permissions, isAdmin],
  );

  const term = normal(query);
  const kata = term ? term.split(' ') : [];

  const halamanCocok = useMemo(() => {
    if (!kata.length) return [];
    return halaman
      .map((h) => ({ h, s: skorHalaman(h, kata) }))
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 12)
      .map((x) => x.h);
  }, [halaman, term]); // eslint-disable-line react-hooks/exhaustive-deps

  const terakhir = useMemo(() => {
    if (!open || kata.length) return [];
    return bacaTerakhir()
      .map((p) => halaman.find((h) => h.href.split('?')[0] === p) ?? halamanDariPath(p))
      .filter((h): h is EntriHalaman => !!h && halaman.some((x) => x.href === h.href))
      .slice(0, 5);
  }, [open, term, halaman]); // eslint-disable-line react-hooks/exhaustive-deps

  const aksi = useMemo(() => {
    const daftar = [
      { id: 'tema', label: resolvedTheme === 'dark' ? 'Pakai mode terang' : 'Pakai mode gelap', kata: 'tema gelap terang dark light mode malam', icon: resolvedTheme === 'dark' ? Sun : Moon, jalan: () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark') },
      { id: 'password', label: 'Ubah password saya', kata: 'ganti password kata sandi akun', icon: KeyRound, jalan: () => setUbahPw(true) },
      { id: 'keluar', label: 'Keluar dari Bluebook', kata: 'logout keluar sign out', icon: LogOut, jalan: () => logout() },
    ];
    if (!kata.length) return [];
    return daftar.filter((a) => kata.every((k) => normal(a.label + ' ' + a.kata).includes(k)));
  }, [term, resolvedTheme]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!isAuthenticated) return null;

  const tutupLalu = (fn: () => void) => { setOpen(false); fn(); };
  const pergi = (href: string) => tutupLalu(() => navigate(href));

  const ItemHalaman = (h: EntriHalaman, awalan: 'halaman' | 'terakhir') => {
    const Icon = awalan === 'terakhir' ? Clock : h.icon;
    return (
      <CommandItem key={`${awalan}-${h.href}`} value={`${awalan}-${h.href}`} onSelect={() => pergi(h.href)} className="gap-3">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"><Icon className="h-4 w-4" aria-hidden /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate">{h.label}</span>
          <span className="block truncate text-xs text-muted-foreground">{[h.seksi, h.grup !== h.seksi && h.grup !== h.label ? h.grup : null, h.subGrup].filter(Boolean).join(' · ')}</span>
        </span>
        <ArrowRight className="h-4 w-4 text-muted-foreground" aria-hidden />
      </CommandItem>
    );
  };

  const adaHasil = halamanCocok.length + dataResults.length + aksi.length > 0;

  return (
    <>
      <CommandDialog open={open} onOpenChange={setOpen} shouldFilter={false}>
        <CommandInput placeholder="Cari halaman, nasabah, nomor PK/SPPK, map, polis, atau tanya…" value={query} onValueChange={setQuery} />
        <CommandList className="max-h-[min(62vh,560px)]">
          {kata.length > 0 && !adaHasil && !isFetching && !bolehTanya && (
            <CommandEmpty>Tidak ada hasil. Coba kata kunci lain.</CommandEmpty>
          )}

          {terakhir.length > 0 && (
            <CommandGroup heading="Terakhir dibuka">{terakhir.map((h) => ItemHalaman(h, 'terakhir'))}</CommandGroup>
          )}
          {!kata.length && (
            <CommandGroup heading="Semua menu">
              {halaman.filter((h) => h.menu).slice(0, 60).map((h) => ItemHalaman(h, 'halaman'))}
            </CommandGroup>
          )}

          {halamanCocok.length > 0 && <CommandGroup heading="Halaman">{halamanCocok.map((h) => ItemHalaman(h, 'halaman'))}</CommandGroup>}

          {aksi.length > 0 && (
            <CommandGroup heading="Aksi">
              {aksi.map((a) => (
                <CommandItem key={a.id} value={`aksi-${a.id}`} onSelect={() => tutupLalu(a.jalan)} className="gap-3">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"><a.icon className="h-4 w-4" aria-hidden /></span>
                  <span className="flex-1">{a.label}</span>
                </CommandItem>
              ))}
            </CommandGroup>
          )}

          {bolehTanya && query.trim().length >= 3 && (
            <CommandGroup heading="Tanya Bluebook">
              <CommandItem value="tanya-bluebook" onSelect={() => tutupLalu(() => bukaTanya(query.trim()))} className="gap-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary"><Sparkles className="h-4 w-4" aria-hidden /></span>
                <span className="min-w-0 flex-1 truncate">Tanya: “{query.trim()}”</span>
                <span className="text-xs text-muted-foreground">angka dari data MLF</span>
              </CommandItem>
            </CommandGroup>
          )}

          {debounced.length >= 2 && (
            <CommandGroup heading="Data">
              {isFetching && dataResults.length === 0 ? (
                <div className="flex items-center gap-2 px-2 py-3 text-sm text-muted-foreground" role="status">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Mencari di seluruh Bluebook…
                </div>
              ) : dataResults.length === 0 ? (
                <p className="px-2 py-3 text-sm text-muted-foreground">Tidak ada data yang cocok.</p>
              ) : (
                Object.entries(groupedResults).map(([module, items]) =>
                  items.map((item) => {
                    const Icon = item.icon;
                    return (
                      <CommandItem key={item.id} value={`data-${item.id}`} onSelect={() => { setOpen(false); setDetail(item); }} className="gap-3">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground"><Icon className="h-4 w-4" aria-hidden /></span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate">{item.title}</span>
                          <span className="truncate text-xs text-muted-foreground">{item.subtitle}</span>
                        </span>
                        <Badge variant="secondary" className={cn('shrink-0 whitespace-nowrap text-xs', item.badgeColor)}>{module}</Badge>
                      </CommandItem>
                    );
                  }),
                )
              )}
            </CommandGroup>
          )}
        </CommandList>
        <div className="hidden items-center justify-between gap-3 border-t px-3 py-2 text-xs text-muted-foreground sm:flex">
          <span className="flex items-center gap-3">
            <span><Kbd>↑</Kbd> <Kbd>↓</Kbd> pilih</span>
            <span><Kbd>Enter</Kbd> buka</span>
            <span><Kbd>Esc</Kbd> tutup</span>
          </span>
          <span>{diMac() ? <><Kbd>⌘</Kbd> <Kbd>K</Kbd></> : <><Kbd>Ctrl</Kbd> + <Kbd>K</Kbd></>} dari mana saja</span>
        </div>
      </CommandDialog>

      <Dialog open={!!detail} onOpenChange={(o) => !o && setDetail(null)}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {detail && <detail.icon className="h-5 w-5 text-primary" aria-hidden />}
              {detail?.title}
            </DialogTitle>
            <p className="text-sm text-muted-foreground">{detail?.module}</p>
          </DialogHeader>
          {detail && (
            <dl className="grid grid-cols-2 gap-4 py-2">
              {Object.entries(detail.record)
                .filter(([k, v]) => !SEARCH_HIDDEN_FIELDS.has(k) && v !== null && v !== undefined && v !== '' && typeof v !== 'object' && !k.endsWith('_id'))
                .map(([k, v]) => (
                  <div key={k} className={cn(['perihal', 'keterangan', 'catatan', 'isi'].includes(k) && 'col-span-2')}>
                    <dt className="text-xs text-muted-foreground">{SEARCH_LABELS[k] || k.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())}</dt>
                    <dd className="break-words text-sm font-medium">{String(formatSearchValue(k, v))}</dd>
                  </div>
                ))}
            </dl>
          )}
          <DialogFooter className="gap-2 sm:gap-2">
            {detail?.tanya && bolehTanya && (
              <Button variant="outline" onClick={() => { const t = detail.tanya!; setDetail(null); bukaTanya(t); }} className="gap-1.5">
                <Sparkles className="h-4 w-4" aria-hidden /> Profil di Tanya Bluebook
              </Button>
            )}
            <Button variant="outline" onClick={() => { const h = detail!.href; setDetail(null); navigate(h); }} className="gap-1.5">
              <ExternalLink className="h-4 w-4" aria-hidden /> Buka halaman
            </Button>
            {detail?.editable && (
              <Button onClick={() => { const d = detail; setDetail(null); navigate(`${d.href}?edit=${d.recordId}`); }} className="gap-1.5">
                <Pencil className="h-4 w-4" aria-hidden /> Edit data
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <UbahPasswordDialog open={ubahPw} onOpenChange={setUbahPw} />
    </>
  );
};
