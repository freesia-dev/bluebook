import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { useArsipKonteks, type MapLengkap } from '@/hooks/use-arsip-konteks';
import { useKardus, useBuatKardus, usePindahMap } from '@/hooks/use-arsip-ekstra';
import { KAPASITAS_KARDUS, adalahKardus, labelTempat, nomor, tglPanjang } from '@/lib/arsip';
import { toast } from 'sonner';
import { ArrowLeft, Box, PackagePlus, ArrowRight, Lock, CheckCircle2 } from 'lucide-react';

/**
 * Kardus berkas lunas.
 *
 * Alur sortir lunas:
 *  1. Buka kardus (K1, K2, …) dan tempel labelnya.
 *  2. Map lunas yang SUDAH tercatat di laci → centang di daftar bawah, pindahkan.
 *     Daftarnya diurutkan per laci supaya tinggal ambil laci demi laci.
 *  3. Map lunas yang BELUM tercatat (tidak ada di laci / tidak ada di MLF) →
 *     buka kardusnya, cari atau catat dari sampul.
 *  4. Kardus penuh → tutup, catat lokasinya, cetak daftar isi.
 */
const KardusPage: React.FC = () => {
  const navigate = useNavigate();
  const k = useArsipKonteks();
  const { data: kardus = [], error: galatKardus } = useKardus();
  const buat = useBuatKardus();
  const pindah = usePindahMap();
  const [lokasiBaru, setLokasiBaru] = useState('');
  const [pilih, setPilih] = useState<Set<string>>(new Set());
  const [tujuan, setTujuan] = useState<string | null>(null);

  const isiPerKardus = useMemo(() => {
    const m = new Map<string, MapLengkap[]>();
    kardus.forEach((x) => m.set(x.kode, k.perLaci.get(x.kode) ?? []));
    return m;
  }, [kardus, k.perLaci]);

  const terbuka = kardus.filter((x) => !x.ditutup_at);
  const kardusTujuan = kardus.find((x) => x.kode === tujuan) ?? terbuka[terbuka.length - 1] ?? null;

  /** Map lunas / ter-top up yang masih di laci berkas (bukan jaminan/polis). */
  const lunasDiLaci = useMemo(() => k.maps
    .filter((m) => (m.jenis_laci === 'produktif' || m.jenis_laci === 'konsumtif')
      && !adalahKardus(m.kode_laci) && !m.pinjam && !m.diserahkan_at
      && (m.kredit === 'lunas' || m.kredit === 'topup'))
    .sort((a, b) => a.kode_laci.localeCompare(b.kode_laci) || a.nomor_urut - b.nomor_urut), [k.maps]);

  const perLaci = useMemo(() => {
    const g = new Map<string, MapLengkap[]>();
    lunasDiLaci.forEach((m) => g.set(m.kode_laci, [...(g.get(m.kode_laci) ?? []), m]));
    return [...g.entries()];
  }, [lunasDiLaci]);

  const bukaBaru = async () => {
    const n = (kardus.reduce((x, y) => Math.max(x, y.nomor), 0) || 0) + 1;
    try {
      const kd = await buat.mutateAsync({ nomor: n, lokasi: lokasiBaru.trim() || null });
      setLokasiBaru('');
      toast.success(`Kardus ${n} dibuka`, { description: 'Cetak labelnya dari halaman kardus.' });
      navigate(`/arsip/kardus/${kd.kode}`);
    } catch (e) {
      toast.error((e as Error)?.message || 'Gagal membuat kardus. Sudah jalankan SQL 2026-12-10?');
    }
  };

  const pindahkan = async () => {
    if (!kardusTujuan || pilih.size === 0) return;
    const isi = isiPerKardus.get(kardusTujuan.kode) ?? [];
    let urut = isi.length ? Math.max(...isi.map((m) => m.nomor_urut)) : 0;
    const daftar = lunasDiLaci.filter((m) => pilih.has(m.id));
    let ok = 0;
    for (const m of daftar) {
      urut += 1;
      try {
        await pindah.mutateAsync({ id: m.id, kode_laci: kardusTujuan.kode, nomor_urut: urut, status_kredit: 'lunas' });
        ok += 1;
      } catch (e) {
        toast.error(`${m.nama_debitur}: ${(e as Error)?.message || 'gagal dipindah'}`);
        break;
      }
    }
    setPilih(new Set());
    if (ok) toast.success(`${ok} map dipindah ke Kardus ${kardusTujuan.nomor}`, { description: 'Nomor urut di laci asal boleh dirapikan nanti lewat Opname.' });
  };

  const ganti = (id: string) => setPilih((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  return (
    <MainLayout>
      <button type="button" onClick={() => navigate('/arsip')} className="text-sm text-muted-foreground flex items-center gap-1 mb-2 hover:text-foreground">
        <ArrowLeft className="w-4 h-4" /> Peta kabinet
      </button>
      <PageHeader
        title="Kardus Berkas Lunas"
        description="Map kredit yang sudah lunas dikeluarkan dari laci dan disimpan di kardus bernomor. Setiap map tetap bisa dicari dan dipindai."
      />

      {galatKardus && (
        <Card className="mb-4 border-destructive/40"><CardContent className="p-4 text-sm">
          Tabel kardus belum ada. Jalankan SQL <code>2026-12-10_arsip_polis_kardus.sql</code> di Supabase dulu.
        </CardContent></Card>
      )}

      {/* langkah */}
      <div className="grid gap-3 md:grid-cols-4 mb-5">
        {[
          ['1', 'Buka kardus', 'Beri nomor, cetak & tempel label QR di sisi kardus.'],
          ['2', 'Pindah dari laci', 'Map lunas yang sudah tercatat di laci: centang di bawah, ambil fisiknya, masukkan.'],
          ['3', 'Catat yang belum', 'Map lunas yang belum tercatat: buka kardus, cari di MLF atau catat dari sampul.'],
          ['4', 'Tutup kardus', 'Penuh (±60 map): tutup, isi lokasi, cetak daftar isi untuk ditaruh di dalam.'],
        ].map(([n, j, t]) => (
          <div key={n} className="rounded-xl border bg-card p-3">
            <div className="flex items-center gap-2 font-semibold text-sm"><span className="w-6 h-6 rounded-full bg-secondary text-secondary-foreground text-xs flex items-center justify-center">{n}</span>{j}</div>
            <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{t}</p>
          </div>
        ))}
      </div>

      {/* daftar kardus */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        {kardus.map((x) => {
          const isi = isiPerKardus.get(x.kode) ?? [];
          const penuh = Math.min(100, Math.round((isi.length / KAPASITAS_KARDUS) * 100));
          return (
            <button key={x.id} type="button" onClick={() => navigate(`/arsip/kardus/${x.kode}`)}
              className={cn('text-left rounded-xl border bg-card p-4 hover:border-primary/50 hover:shadow-md transition-all', kardusTujuan?.id === x.id && !x.ditutup_at && 'border-secondary')}>
              <div className="flex items-center gap-2">
                <Box className="w-5 h-5 text-muted-foreground" />
                <span className="font-display text-xl font-bold">Kardus {x.nomor}</span>
                {x.ditutup_at
                  ? <span className="ml-auto text-[10px] rounded-full bg-muted px-2 py-0.5 flex items-center gap-1"><Lock className="w-3 h-3" />ditutup</span>
                  : <span className="ml-auto text-[10px] rounded-full bg-success/15 text-success px-2 py-0.5">terbuka</span>}
              </div>
              <div className="text-sm mt-1">{isi.length} map</div>
              <div className="h-1.5 rounded-full bg-muted mt-2 overflow-hidden"><div className="h-full bg-secondary" style={{ width: `${penuh}%` }} /></div>
              <div className="text-xs text-muted-foreground mt-2 truncate">{x.lokasi || 'lokasi belum diisi'}</div>
            </button>
          );
        })}
        <Card className="border-dashed">
          <CardContent className="p-4 space-y-2">
            <div className="font-semibold text-sm flex items-center gap-2"><PackagePlus className="w-4 h-4" />Kardus baru</div>
            <Input value={lokasiBaru} onChange={(e) => setLokasiBaru(e.target.value)} placeholder="Lokasi (mis. gudang, rak 2)" className="h-10" />
            <Button className="w-full h-10" onClick={bukaBaru} disabled={buat.isPending}>
              Buka Kardus {(kardus.reduce((x, y) => Math.max(x, y.nomor), 0) || 0) + 1}
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* map lunas yang masih di laci */}
      <Card>
        <CardContent className="p-4">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <h2 className="font-semibold">Map lunas yang masih di laci · {lunasDiLaci.length}</h2>
            <span className="text-xs text-muted-foreground">diurutkan per laci, dari belakang ke depan</span>
            <div className="ml-auto flex flex-wrap items-center gap-2">
              {terbuka.length > 1 && (
                <select className="h-9 rounded-lg border bg-background px-2 text-sm" value={kardusTujuan?.kode ?? ''} onChange={(e) => setTujuan(e.target.value)}>
                  {terbuka.map((x) => <option key={x.kode} value={x.kode}>Kardus {x.nomor}</option>)}
                </select>
              )}
              <Button className="h-9" disabled={!kardusTujuan || pilih.size === 0 || pindah.isPending} onClick={pindahkan}>
                Pindah {pilih.size || ''} ke {kardusTujuan ? `Kardus ${kardusTujuan.nomor}` : 'kardus'} <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
          {!kardusTujuan && <p className="text-sm text-muted-foreground mb-3">Buka kardus dulu supaya ada tujuan.</p>}
          {lunasDiLaci.length === 0 && (
            <p className="text-sm text-muted-foreground py-6 text-center flex items-center justify-center gap-2"><CheckCircle2 className="w-4 h-4 text-success" />Tidak ada map lunas tersisa di laci.</p>
          )}
          <div className="space-y-4">
            {perLaci.map(([laci, isi]) => (
              <div key={laci}>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="font-mono font-bold text-primary">{labelTempat(laci)}</span>
                  <span className="text-xs text-muted-foreground">{isi.length} map lunas</span>
                  <button type="button" className="ml-auto text-xs underline underline-offset-2"
                    onClick={() => setPilih((p) => { const n = new Set(p); const semua = isi.every((m) => n.has(m.id)); isi.forEach((m) => (semua ? n.delete(m.id) : n.add(m.id))); return n; })}>
                    {isi.every((m) => pilih.has(m.id)) ? 'batal pilih' : 'pilih semua'}
                  </button>
                </div>
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {isi.map((m) => (
                    <label key={m.id} className={cn('flex items-center gap-3 rounded-lg border px-3 py-2 cursor-pointer', pilih.has(m.id) ? 'border-primary bg-accent' : 'hover:bg-muted/50')}>
                      <Checkbox checked={pilih.has(m.id)} onCheckedChange={() => ganti(m.id)} />
                      <span className="font-mono text-xs rounded bg-primary/10 text-primary px-1.5 py-0.5">{nomor(m.nomor_urut)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-sm font-semibold truncate">{m.nama_debitur}</span>
                        <span className="block text-[11px] text-muted-foreground">
                          {m.kredit === 'topup' ? 'ter-top up' : 'lunas'} · akad {m.tanggal_akad ? tglPanjang(m.tanggal_akad) : '?'}
                        </span>
                      </span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </MainLayout>
  );
};

export default KardusPage;
