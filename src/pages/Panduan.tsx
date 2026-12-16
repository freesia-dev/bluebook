import React, { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { BAB_PANDUAN, type BlokPanduan, type GambarPanduan } from '@/lib/panduan-isi';
import { Printer, Search, Lightbulb, AlertTriangle, Smartphone, ClipboardCheck, Mail } from 'lucide-react';

const Html: React.FC<{ h: string; as?: 'p' | 'span' | 'li' | 'td' | 'dd'; className?: string }> = ({ h, as = 'span', className }) =>
  React.createElement(as, { className, dangerouslySetInnerHTML: { __html: h } });

const polos = (h: string) => h.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&');

const Bulatan: React.FC<{ n: number; className?: string; style?: React.CSSProperties }> = ({ n, className, style }) => (
  <span style={style} className={cn('inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 border-white bg-secondary text-xs font-extrabold text-secondary-foreground shadow', className)}>{n}</span>
);

const Gambar: React.FC<{ g: GambarPanduan; tanda?: number; maks?: string }> = ({ g, tanda = 0, maks }) => (
  <div className="relative mx-auto overflow-hidden rounded-lg border bg-muted shadow-sm" style={{ aspectRatio: `${g.w} / ${g.h}`, maxWidth: maks }}>
    <img src={`/panduan/${g.id}.jpg`} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
    {g.kotak.slice(0, tanda).map((k, i) => k && (
      <React.Fragment key={i}>
        <span aria-hidden className="absolute rounded-md border-2 border-secondary" style={{ left: `${k[0]}%`, top: `${k[1]}%`, width: `${k[2]}%`, height: `${k[3]}%` }} />
        <Bulatan n={i + 1} className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: `${k[0]}%`, top: `${k[1]}%` }} />
      </React.Fragment>
    ))}
  </div>
);

const Blok: React.FC<{ b: BlokPanduan }> = ({ b }) => {
  switch (b.t) {
    case 'p': return <Html as="p" h={b.h} className="leading-relaxed text-foreground/90" />;
    case 'sub': return <h3 className="mt-6 border-l-4 border-primary pl-3 text-lg font-bold text-primary">{b.h}</h3>;
    case 'img':
      return (
        <figure className="space-y-2 break-inside-avoid">
          <Gambar g={b.g} tanda={b.leg.length} />
          <figcaption className="text-center text-xs italic text-muted-foreground">Gambar: {b.ket}</figcaption>
          {b.leg.length > 0 && (
            <ol className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
              {b.leg.map((l, i) => <li key={i} className="flex gap-2"><Bulatan n={i + 1} /><Html h={l} /></li>)}
            </ol>
          )}
        </figure>
      );
    case 'hp':
      return (
        <div className={cn('grid gap-4', b.item.length > 2 ? 'grid-cols-2 sm:grid-cols-3' : 'sm:grid-cols-2')}>
          {b.item.map((x) => (
            <figure key={x.g.id} className="space-y-1.5">
              <div className={cn(x.g.w < 600 && 'mx-auto max-w-[220px] rounded-[1.4rem] bg-foreground p-1.5')}>
                <Gambar g={x.g} />
              </div>
              <figcaption className="text-center text-xs italic text-muted-foreground">{x.ket}</figcaption>
            </figure>
          ))}
        </div>
      );
    case 'langkah':
      return (
        <div className="rounded-xl border bg-muted/40 p-4 break-inside-avoid">
          <p className="mb-2 font-semibold">{b.judul}</p>
          <ol className="space-y-2 text-sm">
            {b.isi.map((x, i) => (
              <li key={i} className="flex gap-3">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-primary text-xs font-bold text-primary-foreground">{i + 1}</span>
                <Html h={x} />
              </li>
            ))}
          </ol>
        </div>
      );
    case 'tips':
    case 'awas':
      return (
        <div className={cn('flex gap-3 rounded-xl border-l-4 p-3 text-sm break-inside-avoid', b.t === 'tips' ? 'border-success bg-success/10' : 'border-secondary bg-secondary/10')}>
          {b.t === 'tips' ? <Lightbulb className="h-4 w-4 shrink-0 text-success mt-0.5" aria-hidden /> : <AlertTriangle className="h-4 w-4 shrink-0 text-secondary mt-0.5" aria-hidden />}
          <div><p className="text-xs font-bold uppercase tracking-wide">{b.t === 'tips' ? 'Tips' : 'Perhatian'}</p><Html h={b.h} /></div>
        </div>
      );
    case 'tabel':
      return (
        <div className="overflow-x-auto rounded-xl border">
          <table className="w-full text-sm">
            <thead className="bg-primary text-primary-foreground"><tr>{b.kolom.map((k) => <th key={k} className="px-3 py-2 text-left font-semibold">{k}</th>)}</tr></thead>
            <tbody>{b.baris.map((r, i) => <tr key={i} className="border-t even:bg-muted/40">{r.map((c, j) => <Html key={j} as="td" h={c} className="px-3 py-2 align-top" />)}</tr>)}</tbody>
          </table>
        </div>
      );
    case 'istilah':
      return (
        <dl className="grid gap-2">
          {b.isi.map(([k, v]) => (
            <div key={k} className="grid gap-1 rounded-lg bg-muted/50 p-3 text-sm sm:grid-cols-[180px_1fr] sm:gap-4">
              <dt className="font-semibold text-primary">{k}</dt><Html as="dd" h={v} />
            </div>
          ))}
        </dl>
      );
    case 'install':
      return (
        <div className="space-y-3">
          <h3 className="mt-4 border-l-4 border-primary pl-3 text-lg font-bold text-primary flex items-center gap-2"><Smartphone className="h-4 w-4" aria-hidden />Memasang Bluebook di HP</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl border bg-muted/40 p-4 text-sm"><p className="mb-2 font-semibold">Android (Chrome)</p><ol className="list-decimal space-y-1 pl-5"><li>Buka <b>bluebook-tlh.my.id</b> di Chrome.</li><li>Ketuk menu <b>⋮</b> → <b>Instal aplikasi</b> / <b>Tambahkan ke layar utama</b>.</li><li>Buka Bluebook dari ikon di layar HP.</li></ol></div>
            <div className="rounded-xl border bg-muted/40 p-4 text-sm"><p className="mb-2 font-semibold">iPhone (Safari)</p><ol className="list-decimal space-y-1 pl-5"><li>Buka alamatnya di Safari.</li><li>Ketuk tombol <b>Bagikan</b> → <b>Tambah ke Layar Utama</b>.</li><li>Masuk sekali di Safari supaya QR label langsung terbuka.</li></ol></div>
          </div>
        </div>
      );
    case 'serah':
      return (
        <div className="space-y-3 break-inside-avoid">
          <h3 className="mt-4 border-l-4 border-primary pl-3 text-lg font-bold text-primary flex items-center gap-2"><ClipboardCheck className="h-4 w-4" aria-hidden />Daftar periksa serah terima</h3>
          <ul className="space-y-2 text-sm">
            {[
              'Akun penerima sudah dibuat dan disetujui, perannya sesuai jabatan (Bab 14).',
              'Penerima sudah masuk sendiri dan mengganti password-nya (Bab 2).',
              'Bluebook terpasang di HP penerima (Bab 1).',
              'Kode AO diisi di pengaturan notifikasi (khusus Officer, Bab 2).',
              'Sudah dicoba: mencatat 1 surat masuk dan 1 surat keluar (Bab 5).',
              'Sudah dicoba: menambah 1 data di buku agenda kredit unit yang benar (Bab 6).',
              'Sudah dicoba: 1 simulasi kredit dan unduh JPG-nya (Bab 7).',
              'Admin: unggah MLF bulanan dan memeriksa dashboard (Bab 8).',
              'Sudah dicoba: sortir 1 map ke laci, pinjam & kembalikan 1 map, cetak label pilihan (Bab 10).',
              'Sudah dicoba: bertanya ke Tanya Bluebook dan memakai pencarian Ctrl K (Bab 4).',
            ].map((x) => <li key={x} className="flex gap-3 border-b border-dashed pb-2"><span className="mt-0.5 h-4 w-4 shrink-0 rounded border-2 border-primary" aria-hidden />{x}</li>)}
          </ul>
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Mail className="h-4 w-4" aria-hidden />Bantuan: kcptlh.143@gmail.com atau admin IT kantor.</p>
        </div>
      );
    default:
      return null;
  }
};

const Panduan: React.FC = () => {
  const navigate = useNavigate();
  const { hash } = useLocation();
  const [kata, setKata] = useState('');
  const [aktif, setAktif] = useState(BAB_PANDUAN[0].kode);

  const teksBab = useMemo(() => BAB_PANDUAN.map((b) => polos([b.judul, b.ringkas, ...b.blok.map((x) => JSON.stringify(x))].join(' ')).toLowerCase()), []);
  const tampil = useMemo(() => {
    const q = kata.trim().toLowerCase();
    return BAB_PANDUAN.filter((_, i) => !q || q.split(/\s+/).every((w) => teksBab[i].includes(w)));
  }, [kata, teksBab]);

  useEffect(() => {
    if (!hash) return;
    const el = document.getElementById(hash.slice(1));
    if (el) setTimeout(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  }, [hash]);

  useEffect(() => {
    const amati = new IntersectionObserver((e) => {
      const terlihat = e.filter((x) => x.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
      if (terlihat) setAktif(terlihat.target.id.replace('bab-', ''));
    }, { rootMargin: '-80px 0px -70% 0px' });
    document.querySelectorAll('[id^="bab-"]').forEach((el) => amati.observe(el));
    return () => amati.disconnect();
  }, [tampil]);

  const ke = (kode: string) => { navigate(`#bab-${kode}`, { replace: true }); document.getElementById(`bab-${kode}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); };

  return (
    <MainLayout>
      <PageHeader
        title="Panduan Bluebook"
        description="Cara memakai setiap modul, langkah demi langkah. Semua nama dan angka pada gambar adalah data contoh."
        actions={<Button variant="outline" onClick={() => window.print()} className="gap-2 print:hidden"><Printer className="h-4 w-4" aria-hidden />Cetak / simpan PDF</Button>}
      />

      <div className="mb-4 flex flex-col gap-2 sm:flex-row print:hidden">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input value={kata} onChange={(e) => setKata(e.target.value)} placeholder="Cari di panduan, mis. label, CIF, password, NPL" className="pl-9" aria-label="Cari di panduan" />
        </div>
        <div className="lg:hidden">
          <Select value={aktif} onValueChange={ke}>
            <SelectTrigger className="w-full sm:w-64" aria-label="Lompat ke bab"><SelectValue /></SelectTrigger>
            <SelectContent>{BAB_PANDUAN.map((b) => <SelectItem key={b.kode} value={b.kode}>{b.kode}. {b.judul}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        <nav aria-label="Daftar isi panduan" className="hidden lg:block print:hidden">
          <ol className="sticky top-20 space-y-0.5 text-sm">
            {BAB_PANDUAN.map((b) => (
              <li key={b.kode}>
                <button type="button" onClick={() => ke(b.kode)} aria-current={aktif === b.kode ? 'true' : undefined}
                  className={cn('flex w-full gap-2 rounded-lg px-3 py-1.5 text-left hover:bg-muted', aktif === b.kode && 'bg-primary/10 font-semibold text-primary')}>
                  <span className="w-5 shrink-0 tabular-nums text-secondary font-bold">{b.kode}</span>{b.judul}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <div className="min-w-0 space-y-6">
          {tampil.length === 0 && <Card><CardContent className="p-6 text-center text-sm text-muted-foreground">Tidak ada bagian panduan yang cocok dengan "{kata}".</CardContent></Card>}
          {tampil.map((b) => (
            <section key={b.kode} id={`bab-${b.kode}`} className="scroll-mt-20 print:break-before-page">
              <Card>
                <CardContent className="space-y-4 p-5 sm:p-6">
                  <header className="border-b-[3px] border-secondary pb-3">
                    <p className="text-xs font-extrabold uppercase tracking-widest text-secondary">Bab {b.kode}</p>
                    <h2 className="text-2xl font-extrabold text-primary">{b.judul}</h2>
                    <p className="text-muted-foreground">{b.ringkas}</p>
                    <Badge variant="secondary" className="mt-2">Dipakai oleh: {b.siapa}</Badge>
                  </header>
                  {b.blok.map((x, i) => <Blok key={i} b={x} />)}
                </CardContent>
              </Card>
            </section>
          ))}
        </div>
      </div>
    </MainLayout>
  );
};

export default Panduan;
