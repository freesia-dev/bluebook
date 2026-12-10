import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import * as XLSX from 'xlsx';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useArsipKonteks } from '@/hooks/use-arsip-konteks';
import { usePolis, useHapusPolis } from '@/hooks/use-arsip-ekstra';
import { samakanNama } from '@/hooks/use-arsip';
import { polisBelumDatang } from '@/lib/polis';
import { labelTempat, nomor, rupiahPendek } from '@/lib/arsip';
import { toast } from 'sonner';
import { ArrowLeft, Plus, Search, FolderOpen, Download, Trash2, ChevronDown, ChevronRight, Printer } from 'lucide-react';

type Tab = 'map' | 'belum' | 'cari';
const tgl = (s: string | null | undefined) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—');

/** Polis asuransi: map per kiriman, daftar polis yang belum datang, dan pencarian. */
const PolisPage: React.FC = () => {
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const k = useArsipKonteks();
  const { data: polis = [], error } = usePolis();
  const hapus = useHapusPolis();
  const [tab, setTab] = useState<Tab>(sp.get('map') ? 'map' : 'map');
  const [buka, setBuka] = useState<string | null>(sp.get('map'));
  const [bulan, setBulan] = useState(6);
  const [kata, setKata] = useState('');

  const mapPolis = useMemo(() => k.maps.filter((m) => m.jenis_laci === 'polis').sort((a, b) => b.created_at.localeCompare(a.created_at)), [k.maps]);
  const perMap = useMemo(() => {
    const g = new Map<string, typeof polis>();
    polis.forEach((p) => g.set(p.berkas_id, [...(g.get(p.berkas_id) ?? []), p]));
    return g;
  }, [polis]);
  const belum = useMemo(() => polisBelumDatang(k.master, polis, bulan), [k.master, polis, bulan]);
  const hasilCari = useMemo(() => {
    const q = samakanNama(kata);
    const angka = kata.replace(/\s/g, '').toUpperCase();
    if (kata.trim().length < 2) return [];
    return polis.filter((p) => samakanNama(p.nama_tertanggung).includes(q)
      || (p.nomor_polis || '').toUpperCase().includes(angka)
      || (p.cif || '') === angka).slice(0, 50);
  }, [polis, kata]);

  const unduhBelum = () => {
    const ws = XLSX.utils.json_to_sheet(belum.map(({ r, umur }) => ({
      Nama: r.nama_debitur, 'No. rekening': r.no_rekening, 'Nomor PK': r.nomor_pk, Akad: tgl(r.tanggal_akad),
      Plafon: r.plafon, 'Jenis kredit': r.jenis_kredit, 'Umur (hari)': umur,
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Polis belum datang');
    XLSX.writeFile(wb, `polis-belum-datang-${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const hapusPolis = async (id: string, nama: string) => {
    try { await hapus.mutateAsync(id); toast.success(`Dihapus: ${nama}`); }
    catch (e) { toast.error((e as Error)?.message || 'Gagal'); }
  };

  return (
    <MainLayout>
      <button type="button" onClick={() => navigate('/arsip')} className="text-sm text-muted-foreground flex items-center gap-1 mb-2 hover:text-foreground">
        <ArrowLeft className="w-4 h-4" /> Peta kabinet
      </button>
      <PageHeader
        title="Polis Asuransi"
        description="Satu map per kiriman asuransi. Polis di dalamnya tersambung ke kredit lewat nomor rekening / CIF."
        actions={<Button className="bg-[#6d3fc0] hover:bg-[#5b33a3]" onClick={() => navigate('/arsip/polis/baru')}><Plus className="w-4 h-4 mr-2" />Map polis baru</Button>}
      />

      {error && (
        <Card className="mb-4 border-destructive/40"><CardContent className="p-4 text-sm">
          Tabel polis belum ada. Jalankan SQL <code>2026-12-10_arsip_polis_kardus.sql</code> di Supabase dulu.
        </CardContent></Card>
      )}

      <div className="flex flex-wrap gap-2 mb-4">
        {([['map', `Map polis · ${mapPolis.length}`], ['belum', `Belum datang · ${belum.length}`], ['cari', 'Cari polis']] as [Tab, string][]).map(([t, l]) => (
          <button key={t} type="button" onClick={() => setTab(t)}
            className={cn('h-9 px-4 rounded-full text-sm font-semibold border', tab === t ? 'bg-[#6d3fc0] text-white border-transparent' : 'bg-background hover:bg-muted')}>{l}</button>
        ))}
      </div>

      {tab === 'map' && (
        <div className="space-y-2">
          {mapPolis.length === 0 && <Card className="border-dashed"><CardContent className="p-6 text-center text-sm text-muted-foreground">Belum ada map polis. Mulai dari <b>Map polis baru</b> saat kiriman berikutnya datang.</CardContent></Card>}
          {mapPolis.map((m) => {
            const isi = perMap.get(m.id) ?? [];
            const terbuka = buka === m.id;
            const tersambung = isi.filter((p) => p.no_rekening).length;
            return (
              <Card key={m.id} className={cn(terbuka && 'border-[#6d3fc0]/50')}>
                <CardContent className="p-0">
                  <button type="button" className="w-full flex items-center gap-3 p-3.5 text-left" onClick={() => { const v = terbuka ? null : m.id; setBuka(v); setSp(v ? { map: v } : {}, { replace: true }); }}>
                    {terbuka ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                    <span className="font-mono text-xs rounded bg-[#6d3fc0]/10 text-[#6d3fc0] px-1.5 py-0.5">{labelTempat(m.kode_laci)} · {nomor(m.nomor_urut)}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-sm truncate">{m.nama_debitur}</span>
                      <span className="block text-xs text-muted-foreground">{isi.length} polis · {tersambung} tersambung ke kredit{m.pinjam ? ` · dipinjam ${m.pinjam.peminjam}` : ''}</span>
                    </span>
                    <span className="font-mono text-[11px] text-muted-foreground hidden sm:inline">{m.kode_map}</span>
                  </button>
                  {terbuka && (
                    <div className="border-t">
                      <div className="flex flex-wrap gap-2 p-3">
                        <Button size="sm" variant="outline" onClick={() => navigate(`/arsip/label?map=${m.id}`)}><Printer className="w-4 h-4 mr-1" />Label map</Button>
                        <Button size="sm" variant="outline" onClick={() => navigate(`/arsip/map/${m.id}`)}><FolderOpen className="w-4 h-4 mr-1" />Detail & pinjam</Button>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead><tr className="text-xs text-muted-foreground text-left"><th className="px-3 py-1.5">#</th><th className="px-3 py-1.5">Tertanggung</th><th className="px-3 py-1.5">No. polis</th><th className="px-3 py-1.5">Kredit</th><th></th></tr></thead>
                          <tbody>
                            {isi.map((p) => {
                              const r = p.no_rekening ? k.masterPerRek.get(p.no_rekening) : undefined;
                              return (
                                <tr key={p.id} className="border-t">
                                  <td className="px-3 py-1.5 font-mono text-xs text-muted-foreground">{p.urutan}</td>
                                  <td className="px-3 py-1.5 font-semibold">{p.nama_tertanggung}</td>
                                  <td className="px-3 py-1.5 font-mono text-xs">{p.nomor_polis || '—'}</td>
                                  <td className="px-3 py-1.5 text-xs">{r ? `${r.jenis_kredit || ''} · ${rupiahPendek(r.plafon)} · akad ${tgl(r.tanggal_akad)}` : <span className="text-warning-foreground">tidak tersambung</span>}</td>
                                  <td className="px-2"><button type="button" className="p-1 text-muted-foreground hover:text-destructive" title="Hapus polis ini" onClick={() => hapusPolis(p.id, p.nama_tertanggung)}><Trash2 className="w-3.5 h-3.5" /></button></td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {tab === 'belum' && (
        <Card>
          <CardContent className="p-0">
            <div className="flex flex-wrap items-center gap-2 p-3 border-b text-sm">
              <span>Kredit aktif yang cair dalam</span>
              <select className="h-8 rounded-md border bg-background px-2" value={bulan} onChange={(e) => setBulan(Number(e.target.value))}>
                {[3, 6, 12, 24].map((b) => <option key={b} value={b}>{b} bulan</option>)}
              </select>
              <span>terakhir, tapi polisnya belum tercatat.</span>
              <Button size="sm" variant="outline" className="ml-auto" onClick={unduhBelum} disabled={!belum.length}><Download className="w-4 h-4 mr-1" />Excel</Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-xs text-muted-foreground text-left"><th className="px-3 py-2">Debitur</th><th className="px-3 py-2">Kredit</th><th className="px-3 py-2">Cair</th><th className="px-3 py-2">Umur</th></tr></thead>
                <tbody>
                  {belum.map(({ r, umur }) => (
                    <tr key={r.no_rekening} className="border-t">
                      <td className="px-3 py-2 font-semibold">{r.nama_debitur}</td>
                      <td className="px-3 py-2 text-xs">{r.jenis_kredit || '—'} · {rupiahPendek(r.plafon)}</td>
                      <td className="px-3 py-2 text-xs">{tgl(r.tanggal_akad)}</td>
                      <td className="px-3 py-2"><span className={cn('text-[11px] font-semibold rounded-full px-2 py-0.5', umur > 60 ? 'bg-destructive/15 text-destructive' : umur > 30 ? 'bg-warning/20' : 'bg-muted')}>{umur} hari</span></td>
                    </tr>
                  ))}
                  {belum.length === 0 && <tr><td colSpan={4} className="p-6 text-center text-muted-foreground">Semua polis kredit dalam periode ini sudah tercatat.</td></tr>}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === 'cari' && (
        <Card>
          <CardContent className="p-4">
            <div className="relative mb-3">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input value={kata} onChange={(e) => setKata(e.target.value)} placeholder="Nama tertanggung / nomor polis / CIF" className="h-11 pl-9" autoFocus />
            </div>
            <div className="space-y-1.5">
              {hasilCari.map((p) => {
                const m = k.perId.get(p.berkas_id);
                return (
                  <button key={p.id} type="button" onClick={() => { setTab('map'); setBuka(p.berkas_id); setSp({ map: p.berkas_id }, { replace: true }); }}
                    className="w-full flex items-center gap-3 rounded-lg border px-3 py-2 text-left hover:bg-muted/50">
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-sm">{p.nama_tertanggung}</span>
                      <span className="block text-xs text-muted-foreground font-mono">{p.nomor_polis || '—'} · {p.jenis || ''}</span>
                    </span>
                    {m && <span className="text-xs font-mono rounded bg-[#6d3fc0]/10 text-[#6d3fc0] px-1.5 py-0.5">{labelTempat(m.kode_laci)} · {nomor(m.nomor_urut)} · urutan {p.urutan}</span>}
                  </button>
                );
              })}
              {kata.trim().length >= 2 && hasilCari.length === 0 && <p className="text-sm text-muted-foreground text-center py-4">Tidak ketemu.</p>}
            </div>
          </CardContent>
        </Card>
      )}
    </MainLayout>
  );
};

export default PolisPage;
