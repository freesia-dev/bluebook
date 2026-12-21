import React, { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import type { MapLengkap } from '@/hooks/use-arsip-konteks';
import { useArsipKonteks } from '@/hooks/use-arsip-konteks';
import { usePolis, useHapusPolis, useUbahPolis, type PolisArsip } from '@/hooks/use-arsip-ekstra';
import { FormMapPolis } from '@/components/arsip/FormMapPolis';
import { StripLaci } from '@/components/arsip/Kabinet';
import { KembaliDialog, PinjamDialog } from '@/components/arsip/DialogAksi';
import { cocokkan, mapKreditUntukPolis } from '@/lib/polis';
import { labelTempat, namaKabinet, nomor, rupiahPendek, tautanTempat, tglPanjang } from '@/lib/arsip';
import { fmtIDR } from '@/lib/mlf-utils';
import { toast } from 'sonner';
import { ArrowUpRight, FolderOpen, Loader2, MapPin, Pencil, Plus, Printer, Search, Undo2, Link2, Link2Off } from 'lucide-react';

const tgl = (s: string | null | undefined) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—');

type Saring = 'semua' | 'tersambung' | 'belum';

/**
 * Isi satu map polis asuransi. Berbeda dari map berkas kredit: map polis
 * berisi banyak polis dari satu kiriman, jadi yang ditampilkan adalah daftar
 * polis beserta kredit yang dijamin masing-masing.
 */
export const DetailMapPolis: React.FC<{
  map: MapLengkap;
  popup?: boolean;
  bukaMap: (id: string) => void;
  pindah: (ke: string) => void;
}> = ({ map, popup, bukaMap, pindah }) => {
  const k = useArsipKonteks();
  const { data: semua = [], isLoading } = usePolis();
  const [kata, setKata] = useState('');
  const [saring, setSaring] = useState<Saring>('semua');
  const [tambah, setTambah] = useState(false);
  const [ubah, setUbah] = useState<PolisArsip | null>(null);
  const [pinjam, setPinjam] = useState<MapLengkap | null>(null);
  const [kembali, setKembali] = useState<MapLengkap | null>(null);

  const isi = useMemo(() => semua.filter((p) => p.berkas_id === map.id).sort((a, b) => a.urutan - b.urutan), [semua, map.id]);
  const baris = useMemo(() => isi.map((p) => {
    const r = p.no_rekening ? k.masterPerRek.get(p.no_rekening) : undefined;
    const mk = mapKreditUntukPolis(p, k.maps);
    return { p, r, mk, tersambung: !!(r || mk) };
  }), [isi, k.masterPerRek, k.maps]);

  const jml = { semua: baris.length, tersambung: baris.filter((b) => b.tersambung).length, belum: baris.filter((b) => !b.tersambung).length };
  const tampil = baris.filter((b) => {
    if (saring === 'tersambung' && !b.tersambung) return false;
    if (saring === 'belum' && b.tersambung) return false;
    const q = kata.trim().toUpperCase();
    if (!q) return true;
    return [b.p.nama_tertanggung, b.p.nomor_polis, b.p.nomor_pk, b.p.nomor_ol, b.p.no_rekening].some((v) => (v || '').toUpperCase().includes(q));
  });

  const asuransi = isi.find((p) => p.asuransi)?.asuransi || '';
  const jenisMentah = isi.find((p) => p.jenis)?.jenis || 'Jiwa';
  const jenis = jenisMentah.charAt(0).toUpperCase() + jenisMentah.slice(1).toLowerCase();
  const kiriman = /Kiriman (\d{4}-\d{2}-\d{2})/.exec(map.catatan || '')?.[1];
  const isiLaci = k.perLaci.get(map.kode_laci) ?? [];
  const Judul = popup ? 'h2' : 'h1';

  return (
    <>
      <div className={cn('flex flex-col md:flex-row md:items-start gap-3', popup ? 'mb-4 pr-8' : 'mb-5')}>
        <div className="min-w-0">
          <div className="text-xs font-medium uppercase tracking-wide text-[#6d3fc0]">Map polis {jenis.toLowerCase()}</div>
          <Judul className={cn('font-display font-bold leading-tight mt-0.5', popup ? 'text-xl sm:text-2xl' : 'text-2xl sm:text-3xl')}>
            {asuransi || map.nama_debitur}
          </Judul>
          <p className="text-sm text-muted-foreground mt-1">
            {kiriman ? `Kiriman ${tglPanjang(kiriman)} · ` : ''}{isi.length} polis · {labelTempat(map.kode_laci)}, map {nomor(map.nomor_urut)}
            <span className="font-mono whitespace-nowrap"> · {map.kode_map}</span>
          </p>
        </div>
        <div className="md:ml-auto grid grid-cols-3 md:flex gap-2">
          {[
            { ikon: Plus, label: 'Tambah polis', pendek: 'Tambah', klik: () => setTambah(true), utama: false },
            { ikon: Printer, label: 'Cetak label', pendek: 'Label', klik: () => pindah(`/arsip/label?map=${map.id}`), utama: false },
            map.pinjam
              ? { ikon: Undo2, label: 'Kembalikan', pendek: 'Kembalikan', klik: () => setKembali(map), utama: true }
              : { ikon: ArrowUpRight, label: 'Pinjam', pendek: 'Pinjam', klik: () => setPinjam(map), utama: true },
          ].map(({ ikon: Ikon, label, pendek, klik, utama }) => (
            <Button key={label} variant={utama ? 'default' : 'outline'} onClick={klik}
              className="h-14 md:h-11 flex-col md:flex-row gap-1 md:gap-2 text-xs md:text-sm px-2 md:px-4">
              <Ikon className="w-4 h-4" />
              <span className="md:hidden">{pendek}</span><span className="hidden md:inline">{label}</span>
            </Button>
          ))}
        </div>
      </div>

      {map.pinjam && (
        <div className="mb-4 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2.5 text-sm">
          Map ini sedang dipegang <b>{map.pinjam.peminjam}</b> sejak {tglPanjang(map.pinjam.dipinjam_at)}.
        </div>
      )}

      <div className="flex flex-col sm:flex-row gap-2 mb-3">
        <div role="tablist" aria-label="Saring polis" className="grid grid-cols-3 rounded-md border p-0.5 bg-muted/40 h-10 sm:w-auto">
          {([['semua', 'Semua'], ['tersambung', 'Tersambung'], ['belum', 'Belum']] as [Saring, string][]).map(([s, l]) => (
            <button key={s} type="button" role="tab" aria-selected={saring === s} onClick={() => setSaring(s)}
              className={cn('rounded-[5px] px-3 text-sm font-medium transition-colors whitespace-nowrap',
                saring === s ? 'bg-background shadow-sm' : 'text-muted-foreground hover:text-foreground')}>
              {l} <span className="tabular-nums text-muted-foreground">{jml[s]}</span>
            </button>
          ))}
        </div>
        <div className="relative sm:ml-auto sm:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input value={kata} onChange={(e) => setKata(e.target.value)} placeholder="Cari nama atau nomor" aria-label="Cari polis di map ini" className="h-10 pl-9 text-base sm:text-sm" />
        </div>
      </div>

      <Card>
        <CardContent className="p-0 divide-y">
          {isLoading && <p className="p-4 text-sm text-muted-foreground">Memuat polis…</p>}
          {!isLoading && isi.length === 0 && (
            <div className="p-6 text-center text-sm text-muted-foreground">
              Map ini belum berisi polis. <button type="button" className="underline underline-offset-2 text-foreground" onClick={() => setTambah(true)}>Tambah polis</button>
            </div>
          )}
          {!isLoading && isi.length > 0 && tampil.length === 0 && <p className="p-4 text-sm text-muted-foreground text-center">Tidak ada polis yang cocok.</p>}
          {tampil.map(({ p, r, mk }) => (
            <div key={p.id} className="flex items-start gap-3 p-3 sm:px-4">
              <span className="font-mono text-xs text-muted-foreground w-6 pt-0.5 tabular-nums">{p.urutan}</span>
              <div className="min-w-0 flex-1">
                <div className="font-semibold text-sm">{p.nama_tertanggung}</div>
                <dl className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-muted-foreground font-mono">
                  <div><dt className="inline font-sans">Polis </dt><dd className="inline text-foreground/80">{p.nomor_polis || '—'}</dd></div>
                  {p.nomor_pk && <div><dt className="inline font-sans">PK </dt><dd className="inline text-foreground/80 break-all">{p.nomor_pk}</dd></div>}
                  {p.nomor_ol && <div><dt className="inline font-sans">OL </dt><dd className="inline text-foreground/80 break-all">{p.nomor_ol}</dd></div>}
                </dl>
                <div className="mt-2">
                  {mk ? (
                    <button type="button" onClick={() => bukaMap(mk.id)}
                      className="inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-xs hover:bg-muted">
                      <Link2 className="w-3.5 h-3.5 text-success shrink-0" />
                      <span className="truncate">Map kredit · {labelTempat(mk.kode_laci)}, map {nomor(mk.nomor_urut)}{r ? ` · ${rupiahPendek(r.plafon)}` : ''}</span>
                    </button>
                  ) : r ? (
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                      <Link2 className="w-3.5 h-3.5 text-success" />{r.jenis_kredit || 'Kredit'} · {rupiahPendek(r.plafon)} · akad {tgl(r.tanggal_akad)} · {r.status} · map kredit belum disortir
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs text-warning">
                      <Link2Off className="w-3.5 h-3.5" />Belum tersambung ke kredit
                    </span>
                  )}
                </div>
              </div>
              <Button type="button" variant="ghost" size="icon" className="h-10 w-10 shrink-0 text-muted-foreground" aria-label={`Ubah polis ${p.nama_tertanggung}`} onClick={() => setUbah(p)}>
                <Pencil className="w-4 h-4" />
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card className="mt-4">
        <CardContent className="p-4 flex flex-col md:flex-row md:items-center gap-4">
          <MapPin className="w-5 h-5 text-muted-foreground shrink-0 hidden md:block" />
          <div className="min-w-0">
            <div className="font-semibold text-sm">Posisi fisik: {namaKabinet(map.kode_laci)} › {labelTempat(map.kode_laci)} › Map {nomor(map.nomor_urut)}</div>
            <div className="text-xs text-muted-foreground">Dicatat {tglPanjang(map.created_at)}</div>
          </div>
          <div className="md:flex-1 md:max-w-sm"><StripLaci isi={isiLaci} pilih={map.id} tinggi={34} /></div>
          <Button variant="outline" className="h-11 md:w-44" onClick={() => pindah(tautanTempat(map.kode_laci, map.id))}><FolderOpen className="w-4 h-4 mr-2" />Buka laci</Button>
        </CardContent>
      </Card>

      <Dialog open={tambah} onOpenChange={setTambah}>
        <DialogContent className="max-w-5xl w-[calc(100vw-1rem)] max-h-[92dvh] overflow-y-auto p-4 sm:p-6">
          <DialogHeader>
            <DialogTitle>Tambah polis ke map ini</DialogTitle>
            <DialogDescription>{asuransi || 'Asuransi'} · {jenis}. Polis baru ditaruh setelah urutan {isi.length}.</DialogDescription>
          </DialogHeader>
          <FormMapPolis tambahKe={{ id: map.id, asuransi: asuransi || 'Asuransi', jenis, urutanAwal: isi.reduce((m, p) => Math.max(m, p.urutan), 0) }} onSimpan={() => setTambah(false)} />
        </DialogContent>
      </Dialog>

      <UbahPolisDialog polis={ubah} onClose={() => setUbah(null)} />
      <PinjamDialog map={pinjam} onClose={() => setPinjam(null)} namaTerakhir={[...new Set(k.pinjam.map((p) => p.peminjam))].slice(0, 20)} />
      <KembaliDialog map={kembali} isiLaci={isiLaci} onClose={() => setKembali(null)} />
    </>
  );
};

/* ------------------------------------------------------------- ubah polis */

const Kolom: React.FC<{ id: string; label: string; children: React.ReactNode; className?: string }> = ({ id, label, children, className }) => (
  <div className={className}>
    <label htmlFor={id} className="block text-xs font-medium text-muted-foreground mb-1.5">{label}</label>
    {children}
  </div>
);

const UbahPolisDialog: React.FC<{ polis: PolisArsip | null; onClose: () => void }> = ({ polis, onClose }) => {
  const k = useArsipKonteks();
  const ubah = useUbahPolis();
  const hapus = useHapusPolis();
  const [f, setF] = useState({ nama: '', nomor_polis: '', nomor_pk: '', nomor_ol: '', no_rekening: '', masa_awal: '', masa_akhir: '', up: '' });
  const [pilihRek, setPilihRek] = useState<string>('');
  const [yakinHapus, setYakinHapus] = useState(false);

  useEffect(() => {
    if (!polis) return;
    setF({
      nama: polis.nama_tertanggung, nomor_polis: polis.nomor_polis || '', nomor_pk: polis.nomor_pk || '', nomor_ol: polis.nomor_ol || '',
      no_rekening: polis.no_rekening || '', masa_awal: polis.masa_awal || '', masa_akhir: polis.masa_akhir || '',
      up: polis.uang_pertanggungan != null ? String(polis.uang_pertanggungan) : '',
    });
    setPilihRek(polis.no_rekening || '');
    setYakinHapus(false);
  }, [polis]);

  const mapsKredit = useMemo(() => k.maps.filter((m) => m.jenis_laci !== 'polis'), [k.maps]);
  // saran sambungan dari isian sekarang
  const saran = useMemo(() => cocokkan(
    { nama: f.nama, nomor_polis: f.nomor_polis, nomor_pk: f.nomor_pk, nomor_ol: f.nomor_ol, no_rekening: f.no_rekening },
    k.master, mapsKredit,
  ), [f.nama, f.nomor_polis, f.nomor_pk, f.nomor_ol, f.no_rekening, k.master, mapsKredit]);
  const kandidat = saran.kandidat.length ? saran.kandidat : (saran.pilihan ? [k.masterPerRek.get(saran.pilihan)].filter(Boolean) as typeof saran.kandidat : []);
  const mapSaran = saran.mapKredit ? k.perId.get(saran.mapKredit) : undefined;

  if (!polis) return null;
  const set = (kunci: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [kunci]: e.target.value }));

  const simpan = async () => {
    if (!f.nama.trim()) { toast.error('Nama tertanggung wajib diisi'); return; }
    const rek = pilihRek || saran.pilihan || '';
    const r = rek ? k.masterPerRek.get(rek) : undefined;
    const mk = mapsKredit.find((m) => rek && m.no_rekening === rek) ?? mapSaran;
    const up = Number(f.up.replace(/\./g, '').replace(',', '.'));
    try {
      await ubah.mutateAsync({
        id: polis.id,
        ubah: {
          nama_tertanggung: f.nama.trim().toUpperCase(),
          nomor_polis: f.nomor_polis.trim() || null,
          nomor_pk: r?.nomor_pk || mk?.nomor_pk || f.nomor_pk.trim() || null,
          nomor_ol: f.nomor_ol.trim() || null,
          no_rekening: r?.no_rekening || mk?.no_rekening || f.no_rekening.trim() || null,
          cif: r?.cif ?? polis.cif,
          masa_awal: f.masa_awal || null,
          masa_akhir: f.masa_akhir || null,
          uang_pertanggungan: f.up.trim() && Number.isFinite(up) ? up : null,
          berkas_kredit_id: mk?.id ?? null,
          catatan: r || mk ? null : 'tidak tersambung ke kredit',
        },
      });
      toast.success('Polis diperbarui');
      onClose();
    } catch (e) {
      toast.error((e as Error)?.message || 'Gagal menyimpan');
    }
  };

  const buang = async () => {
    try { await hapus.mutateAsync(polis.id); toast.success(`Polis ${polis.nama_tertanggung} dihapus`); onClose(); }
    catch (e) { toast.error((e as Error)?.message || 'Gagal menghapus'); }
  };

  const nomorProps = { autoCapitalize: 'characters', autoCorrect: 'off', autoComplete: 'off', spellCheck: false, className: 'h-11 font-mono text-base sm:text-sm' } as const;

  return (
    <Dialog open={!!polis} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-lg w-[calc(100vw-1rem)] max-h-[92dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Ubah polis</DialogTitle>
          <DialogDescription>Urutan {polis.urutan} di map ini. Nomor PK dan rekening dipakai untuk menyambungkan ke kredit.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <Kolom id="up-nama" label="Nama tertanggung" className="col-span-2">
            <Input id="up-nama" value={f.nama} onChange={set('nama')} autoCapitalize="characters" className="h-11 text-base sm:text-sm font-semibold" />
          </Kolom>
          <Kolom id="up-polis" label="No. polis / sertifikat" className="col-span-2"><Input id="up-polis" value={f.nomor_polis} onChange={set('nomor_polis')} {...nomorProps} /></Kolom>
          <Kolom id="up-pk" label="No. PK"><Input id="up-pk" value={f.nomor_pk} onChange={set('nomor_pk')} {...nomorProps} /></Kolom>
          <Kolom id="up-ol" label="No. offering letter"><Input id="up-ol" value={f.nomor_ol} onChange={set('nomor_ol')} {...nomorProps} /></Kolom>
          <Kolom id="up-rek" label="No. rekening pinjaman" className="col-span-2"><Input id="up-rek" inputMode="numeric" value={f.no_rekening} onChange={set('no_rekening')} {...nomorProps} /></Kolom>
          <Kolom id="up-awal" label="Masa awal"><Input id="up-awal" type="date" value={f.masa_awal} onChange={set('masa_awal')} className="h-11 text-base sm:text-sm" /></Kolom>
          <Kolom id="up-akhir" label="Masa akhir"><Input id="up-akhir" type="date" value={f.masa_akhir} onChange={set('masa_akhir')} className="h-11 text-base sm:text-sm" /></Kolom>
          <Kolom id="up-up" label="Uang pertanggungan (Rp)" className="col-span-2">
            <Input id="up-up" inputMode="decimal" value={f.up} onChange={set('up')} placeholder="150000000,00" className="h-11 font-mono text-base sm:text-sm" />
            {f.up && Number.isFinite(Number(f.up.replace(/\./g, '').replace(',', '.'))) && <p className="text-xs text-muted-foreground mt-1">{fmtIDR(Number(f.up.replace(/\./g, '').replace(',', '.')))}</p>}
          </Kolom>
          <Kolom id="up-kredit" label="Kredit yang dijamin" className="col-span-2">
            {kandidat.length > 0 ? (
              <select id="up-kredit" className="w-full h-11 rounded-md border bg-background px-2 text-base sm:text-sm" value={pilihRek} onChange={(e) => setPilihRek(e.target.value)}>
                <option value="">{saran.pilihan ? 'Pakai saran Bluebook' : 'Tidak disambung'}</option>
                {kandidat.map((r) => <option key={r.no_rekening} value={r.no_rekening}>{r.nama_debitur} · akad {tgl(r.tanggal_akad)} · {rupiahPendek(r.plafon)} · {r.status}</option>)}
              </select>
            ) : mapSaran ? (
              <div className="rounded-md border px-3 py-2 text-sm">{mapSaran.nama_debitur} · {labelTempat(mapSaran.kode_laci)}, map {nomor(mapSaran.nomor_urut)}</div>
            ) : <div className="rounded-md border border-dashed px-3 py-2 text-sm text-muted-foreground">Belum ketemu. Isi nomor PK atau rekening.</div>}
            <p className="text-xs text-muted-foreground mt-1">{saran.alasan}</p>
          </Kolom>
        </div>
        <DialogFooter className="flex-col-reverse sm:flex-row sm:justify-between gap-2 pt-2">
          {yakinHapus ? (
            <div className="flex gap-2">
              <Button variant="destructive" className="h-11 flex-1" onClick={buang} disabled={hapus.isPending}>Ya, hapus polis</Button>
              <Button variant="ghost" className="h-11" onClick={() => setYakinHapus(false)}>Batal</Button>
            </div>
          ) : (
            <Button variant="ghost" className="h-11 text-destructive hover:text-destructive" onClick={() => setYakinHapus(true)}>Hapus polis</Button>
          )}
          <div className="flex gap-2">
            <Button variant="outline" className="h-11 flex-1 sm:flex-none" onClick={onClose}>Batal</Button>
            <Button className="h-11 flex-1 sm:flex-none" onClick={simpan} disabled={ubah.isPending}>
              {ubah.isPending && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}Simpan
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
