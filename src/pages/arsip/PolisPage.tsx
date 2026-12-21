import { exportToExcel } from '@/lib/export';
import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useArsipKonteks } from '@/hooks/use-arsip-konteks';
import { usePolis } from '@/hooks/use-arsip-ekstra';
import { samakanNama } from '@/hooks/use-arsip';
import { DetailMapDialog } from '@/components/arsip/DetailMap';
import { mapKreditUntukPolis, pkKunci, polisBelumDatang } from '@/lib/polis';
import { labelTempat, nomor, rupiahPendek } from '@/lib/arsip';
import { ArrowLeft, Plus, Search, Download, ChevronRight } from 'lucide-react';

type Tab = 'map' | 'belum' | 'cari';
const tgl = (s: string | null | undefined) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—');

/** Polis asuransi: map per kiriman, kredit yang polisnya belum datang, dan pencarian polis. */
const PolisPage: React.FC = () => {
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const k = useArsipKonteks();
  const { data: polis = [], error } = usePolis();
  const [tab, setTab] = useState<Tab>('map');
  const [bulan, setBulan] = useState(6);
  const [kata, setKata] = useState('');
  const buka = sp.get('map');
  const bukaMap = (id: string | null) => setSp(id ? { map: id } : {}, { replace: true });

  const mapPolis = useMemo(() => k.maps.filter((m) => m.jenis_laci === 'polis').sort((a, b) => b.created_at.localeCompare(a.created_at)), [k.maps]);
  const perMap = useMemo(() => {
    const g = new Map<string, typeof polis>();
    polis.forEach((p) => g.set(p.berkas_id, [...(g.get(p.berkas_id) ?? []), p]));
    return g;
  }, [polis]);
  const belum = useMemo(() => polisBelumDatang(k.master, polis, bulan), [k.master, polis, bulan]);
  const hasilCari = useMemo(() => {
    if (kata.trim().length < 2) return [];
    const q = samakanNama(kata);
    const kode = pkKunci(kata);
    return polis.filter((p) => samakanNama(p.nama_tertanggung).includes(q)
      || [p.nomor_polis, p.nomor_pk, p.nomor_ol, p.no_rekening, p.cif].some((v) => kode.length >= 3 && pkKunci(v).includes(kode)))
      .slice(0, 50);
  }, [polis, kata]);

  const unduhBelum = () => {
    void exportToExcel(belum.map(({ r, umur }) => ({
      Nama: r.nama_debitur, 'No. rekening': r.no_rekening, 'Nomor PK': r.nomor_pk, 'Tanggal akad': r.tanggal_akad,
      Plafon: r.plafon, 'Jenis kredit': r.jenis_kredit, 'Umur (hari)': umur,
    })), 'PolisBelumDatang', 'Polis Belum Datang', { keterangan: ['Kredit yang sudah cair tetapi polis asuransinya belum tercatat di map polis'] });
  };

  const TABS: [Tab, string, number | null][] = [['map', 'Map polis', mapPolis.length], ['belum', 'Belum datang', belum.length], ['cari', 'Cari', null]];

  return (
    <MainLayout>
      <button type="button" onClick={() => navigate('/arsip')} className="text-sm text-muted-foreground flex items-center gap-1 mb-2 hover:text-foreground">
        <ArrowLeft className="w-4 h-4" /> Peta kabinet
      </button>
      <PageHeader
        title="Polis Asuransi"
        description="Satu map per kiriman asuransi. Tiap polis tersambung ke kreditnya lewat nomor PK, rekening, atau nama."
        actions={<Button className="h-10" onClick={() => navigate('/arsip/polis/baru')}><Plus className="w-4 h-4 mr-2" />Map polis baru</Button>}
      />

      {error && (
        <Card className="mb-4 border-destructive/40"><CardContent className="p-4 text-sm">
          Tabel polis belum ada. Jalankan SQL <code>2026-12-10_arsip_polis_kardus.sql</code> di Supabase dulu.
        </CardContent></Card>
      )}

      <div role="tablist" aria-label="Bagian polis" className="grid grid-cols-3 sm:inline-grid rounded-md border p-0.5 bg-muted/40 h-10 mb-4">
        {TABS.map(([t, l, n]) => (
          <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={cn('rounded-[5px] px-4 text-sm font-medium transition-colors whitespace-nowrap',
              tab === t ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
            {l}{n != null && <span className="ml-1.5 tabular-nums text-muted-foreground">{n}</span>}
          </button>
        ))}
      </div>

      {tab === 'map' && (
        <Card>
          <CardContent className="p-0 divide-y">
            {mapPolis.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Belum ada map polis. Mulai dari <b>Map polis baru</b> saat kiriman berikutnya datang.</p>}
            {mapPolis.map((m) => {
              const isi = perMap.get(m.id) ?? [];
              const tersambung = isi.filter((p) => p.no_rekening || p.berkas_kredit_id).length;
              const asuransi = isi.find((p) => p.asuransi)?.asuransi;
              const jenis = isi.find((p) => p.jenis)?.jenis;
              return (
                <button key={m.id} type="button" onClick={() => bukaMap(m.id)}
                  className="w-full flex items-center gap-3 px-3 sm:px-4 py-3 text-left hover:bg-muted/50 focus-visible:outline-none focus-visible:bg-muted/60">
                  <span className="shrink-0 w-16 text-center rounded-md border py-1">
                    <span className="block font-mono text-xs font-semibold">{m.kode_laci}</span>
                    <span className="block font-mono text-[11px] text-muted-foreground">map {nomor(m.nomor_urut)}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-sm truncate">{asuransi || m.nama_debitur}</span>
                    <span className="block text-xs text-muted-foreground">
                      {jenis ? `${jenis.charAt(0).toUpperCase()}${jenis.slice(1).toLowerCase()} · ` : ''}{isi.length} polis · {tersambung} tersambung{m.pinjam ? ` · dipinjam ${m.pinjam.peminjam}` : ''}
                    </span>
                  </span>
                  <ChevronRight className="w-4 h-4 text-muted-foreground shrink-0" />
                </button>
              );
            })}
          </CardContent>
        </Card>
      )}

      {tab === 'belum' && (
        <Card>
          <CardContent className="p-0">
            <div className="flex flex-wrap items-center gap-2 p-3 border-b text-sm">
              <label htmlFor="polis-bulan" className="text-muted-foreground">Kredit aktif cair dalam</label>
              <select id="polis-bulan" className="h-9 rounded-md border bg-background px-2 text-sm" value={bulan} onChange={(e) => setBulan(Number(e.target.value))}>
                {[3, 6, 12, 24].map((b) => <option key={b} value={b}>{b} bulan</option>)}
              </select>
              <span className="text-muted-foreground">terakhir, polisnya belum tercatat.</span>
              <Button size="sm" variant="outline" className="h-9 ml-auto" onClick={unduhBelum} disabled={!belum.length}><Download className="w-4 h-4 mr-1.5" />Excel</Button>
            </div>
            <div className="divide-y">
              {belum.map(({ r, umur }) => (
                <div key={r.no_rekening} className="flex items-center gap-3 px-3 sm:px-4 py-2.5">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-sm">{r.nama_debitur}</span>
                    <span className="block text-xs text-muted-foreground">{r.jenis_kredit || 'Kredit'} · {rupiahPendek(r.plafon)} · cair {tgl(r.tanggal_akad)}</span>
                  </span>
                  <span className={cn('shrink-0 text-xs font-medium tabular-nums rounded px-2 py-0.5',
                    umur > 60 ? 'bg-destructive/10 text-destructive' : umur > 30 ? 'bg-warning/15 text-warning' : 'bg-muted text-muted-foreground')}>
                    {umur} hari
                  </span>
                </div>
              ))}
              {belum.length === 0 && <p className="p-6 text-center text-sm text-muted-foreground">Semua polis kredit dalam periode ini sudah tercatat.</p>}
            </div>
          </CardContent>
        </Card>
      )}

      {tab === 'cari' && (
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input value={kata} onChange={(e) => setKata(e.target.value)} placeholder="Nama, nomor polis, PK, OL, rekening, atau CIF" aria-label="Cari polis"
              className="h-11 pl-9 text-base sm:text-sm" autoFocus={typeof window !== 'undefined' && window.innerWidth >= 1024} />
          </div>
          {hasilCari.length > 0 && (
            <Card>
              <CardContent className="p-0 divide-y">
                {hasilCari.map((p) => {
                  const m = k.perId.get(p.berkas_id);
                  const mk = mapKreditUntukPolis(p, k.maps);
                  return (
                    <button key={p.id} type="button" onClick={() => bukaMap(p.berkas_id)}
                      className="w-full flex items-center gap-3 px-3 sm:px-4 py-2.5 text-left hover:bg-muted/50">
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold text-sm">{p.nama_tertanggung}</span>
                        <span className="block text-xs text-muted-foreground font-mono truncate">{p.nomor_polis || '—'}{p.nomor_pk ? ` · PK ${p.nomor_pk}` : ''}</span>
                        <span className="block text-xs text-muted-foreground">{p.asuransi || ''}{mk ? ` · kredit di ${labelTempat(mk.kode_laci)}, map ${nomor(mk.nomor_urut)}` : ''}</span>
                      </span>
                      {m && <span className="shrink-0 text-right font-mono text-xs"><span className="block font-semibold">{m.kode_laci}</span><span className="block text-muted-foreground">map {nomor(m.nomor_urut)}</span></span>}
                    </button>
                  );
                })}
              </CardContent>
            </Card>
          )}
          {kata.trim().length >= 2 && hasilCari.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Tidak ketemu.</p>}
        </div>
      )}

      <DetailMapDialog id={buka} onClose={() => bukaMap(null)} />
    </MainLayout>
  );
};

export default PolisPage;
