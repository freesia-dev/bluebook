import React, { useMemo, useRef, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useArsipKonteks } from '@/hooks/use-arsip-konteks';
import { bacaFotoDaftar, usePolis, useSimpanMapPolis, useTambahPolis, type BarisBacaan } from '@/hooks/use-arsip-ekstra';
import { JENIS_POLIS, PILIHAN_JENIS_POLIS, bacaExcel, cocokkan, keBarisPolis, perkecilFoto, type BarisKonfirmasi } from '@/lib/polis';
import { KABINET, LACI_PER_KABINET, kodeLaci as buatKodeLaci, labelTempat, nomor, rupiahPendek } from '@/lib/arsip';
import { toast } from 'sonner';
import { Camera, FileSpreadsheet, Plus, Loader2, X, Undo2, FolderOpen, Images, ScanText, CheckCircle2, AlertCircle } from 'lucide-react';

const KUNCI_LACI = 'arsip-laci-polis';
const bacaLokal = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const tulisLokal = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* abaikan */ } };
const tgl = (s: string | null | undefined) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}` : '—');

type Foto = { id: string; file: File; url: string; status: 'menunggu' | 'membaca' | 'selesai' | 'gagal'; pesan?: string };
let urutFoto = 0;

const TITIK: Record<BarisKonfirmasi['status'], string> = { cocok: 'bg-success', pilih: 'bg-warning', tidak: 'bg-destructive' };
const KET: Record<BarisKonfirmasi['status'], string> = { cocok: 'Tersambung', pilih: 'Perlu dipilih', tidak: 'Tanpa kredit' };

/** Status efektif baris: tersambung kalau ada rekening atau map kredit yang dipilih. */
const statusBaris = (x: BarisKonfirmasi): BarisKonfirmasi['status'] =>
  x.pilihan || x.mapKredit ? (x.status === 'pilih' && !x.pilihan ? 'pilih' : 'cocok') : x.status === 'pilih' ? 'pilih' : 'tidak';

const Label: React.FC<{ htmlFor?: string; children: React.ReactNode }> = ({ htmlFor, children }) => (
  <label htmlFor={htmlFor} className="block text-xs font-medium text-muted-foreground mb-1.5">{children}</label>
);

/** Kolom input nomor: huruf besar, tanpa koreksi otomatis, monospace. */
const InputNomor: React.FC<React.ComponentProps<typeof Input>> = ({ className, ...p }) => (
  <Input autoCapitalize="characters" autoCorrect="off" autoComplete="off" spellCheck={false}
    className={cn('h-11 md:h-9 font-mono text-base md:text-sm', className)} {...p} />
);

/**
 * Form isi map polis (satu kiriman asuransi):
 *  1. asuransi, jenis, tanggal kiriman, laci
 *  2. foto dokumen (dibaca Workers AI) / Excel / ketik manual
 *  3. cek sambungan ke kredit (MLF atau map berkas di arsip), lalu simpan
 *
 * Dengan `tambahKe`, form menambah polis ke map yang sudah ada.
 */
export const FormMapPolis: React.FC<{
  /** laci tetap (dari Sortir Berkas); kosong = pengguna memilih laci sendiri */
  kodeLaci?: string;
  nomorUrut?: number;
  unit?: 'telihan' | 'meranti';
  onSimpan?: (id: string) => void;
  /** tambah ke map polis yang sudah ada */
  tambahKe?: { id: string; asuransi: string; jenis: string; urutanAwal: number };
  /** tampilkan polis sebagai kartu di semua lebar layar (untuk kolom sempit) */
  ringkas?: boolean;
}> = ({ kodeLaci, nomorUrut, unit = 'telihan', onSimpan, tambahKe, ringkas = false }) => {
  const k = useArsipKonteks();
  const { data: semuaPolis = [] } = usePolis();
  const simpanBaru = useSimpanMapPolis();
  const tambah = useTambahPolis();
  const sibuk = simpanBaru.isPending || tambah.isPending;
  const [asuransi, setAsuransi] = useState(tambahKe?.asuransi ?? '');
  const jenisAwal = tambahKe?.jenis ?? 'Jiwa';
  const awalBaku = (JENIS_POLIS as readonly string[]).includes(jenisAwal);
  const [pilihanJenis, setPilihanJenis] = useState<string>(awalBaku ? jenisAwal : 'Lainnya');
  const [jenisLain, setJenisLain] = useState(awalBaku ? '' : jenisAwal);
  const jenis = pilihanJenis === 'Lainnya' ? jenisLain.trim() : pilihanJenis;
  const setJenis = (j: string) => {
    if ((JENIS_POLIS as readonly string[]).includes(j)) { setPilihanJenis(j); return; }
    setPilihanJenis('Lainnya'); setJenisLain(j);
  };
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [laciPilih, setLaci] = useState(() => bacaLokal(KUNCI_LACI) || 'B5.1');
  const laci = kodeLaci ?? laciPilih;
  const [baris, setBaris] = useState<BarisKonfirmasi[]>([]);
  /** foto yang dikumpulkan dulu, baru dibaca sekaligus */
  const [antrian, setAntrian] = useState<Foto[]>([]);
  const membaca = antrian.filter((f) => f.status === 'membaca').length;
  const galeri = useRef<HTMLInputElement>(null);
  const [galatBaca, setGalatBaca] = useState<string | null>(null);
  const foto = useRef<HTMLInputElement>(null);
  const excel = useRef<HTMLInputElement>(null);

  const semuaLaci = useMemo(() => (['berkas', 'khasanah'] as const).flatMap((r) => KABINET[r].flatMap((kb) => LACI_PER_KABINET.map((l) => buatKodeLaci(r, kb, l)))), []);
  const daftarAsuransi = useMemo(() => [...new Set(semuaPolis.map((p) => (p.asuransi || '').trim()).filter(Boolean))].sort(), [semuaPolis]);
  const mapsKredit = useMemo(() => k.maps.filter((m) => m.jenis_laci !== 'polis'), [k.maps]);
  const isiLaci = k.perLaci.get(laci) ?? [];
  const urutBerikut = nomorUrut ?? (isiLaci.length ? Math.max(...isiLaci.map((m) => m.nomor_urut)) + 1 : 1);

  const cocok = (b: BarisBacaan) => cocokkan(b, k.master, mapsKredit);

  const tambahBacaan = (b: BarisBacaan[]) => {
    setBaris((lama) => {
      const adaPolis = new Set(lama.map((x) => x.nomor_polis).filter(Boolean));
      return [...lama, ...b.filter((x) => !x.nomor_polis || !adaPolis.has(x.nomor_polis)).map(cocok)];
    });
  };

  /** Tambah foto ke antrian (belum dibaca). */
  const kumpulkanFoto = (files: FileList | null) => {
    if (!files?.length) return;
    setGalatBaca(null);
    const baru = Array.from(files).map((file) => ({ id: `f${++urutFoto}`, file, url: URL.createObjectURL(file), status: 'menunggu' as const }));
    setAntrian((l) => [...l, ...baru]);
    if (foto.current) foto.current.value = '';
    if (galeri.current) galeri.current.value = '';
  };
  const buangFoto = (id: string) => setAntrian((l) => {
    const f = l.find((x) => x.id === id);
    if (f) URL.revokeObjectURL(f.url);
    return l.filter((x) => x.id !== id);
  });
  const ubahFoto = (id: string, u: Partial<Foto>) => setAntrian((l) => l.map((x) => (x.id === id ? { ...x, ...u } : x)));

  /** Baca semua foto yang menunggu, tiga sekaligus. */
  const bacaSemua = async () => {
    const tunggu = antrian.filter((f) => f.status === 'menunggu' || f.status === 'gagal');
    if (!tunggu.length) return;
    setGalatBaca(null);
    tunggu.forEach((f) => ubahFoto(f.id, { status: 'membaca', pesan: undefined }));
    let total = 0;
    let gagal = 0;
    const kerjakan = async (f: Foto) => {
      try {
        const gambar = await perkecilFoto(f.file);
        const { baris: b, kepala } = await bacaFotoDaftar(gambar);
        // kop dokumen mengisi kolom yang masih kosong saja
        if (!tambahKe && kepala) {
          if (kepala.asuransi) setAsuransi((a) => a || kepala.asuransi!);
          if (kepala.jenis) setJenis(kepala.jenis);
          if (kepala.tanggal) setTanggal(kepala.tanggal);
        }
        tambahBacaan(b);
        total += b.length;
        ubahFoto(f.id, { status: 'selesai', pesan: `${b.length} polis` });
      } catch (e) {
        gagal++;
        ubahFoto(f.id, { status: 'gagal', pesan: (e as Error).message });
      }
    };
    const sisa = [...tunggu];
    await Promise.all(Array.from({ length: Math.min(3, sisa.length) }, async () => {
      while (sisa.length) await kerjakan(sisa.shift()!);
    }));
    if (total) toast.success(`${total} polis terbaca dari ${tunggu.length - gagal} foto`);
    if (gagal) setGalatBaca(`${gagal} foto belum terbaca. Ketuk "Baca ulang" atau foto ulang lebih tegak dan terang.`);
  };

  const pilihExcel = async (f: File | undefined) => {
    if (!f) return;
    try {
      const b = await bacaExcel(f);
      if (!b.length) { toast.error('Kolom “nama” tidak ditemukan di file ini.'); return; }
      tambahBacaan(b);
      toast.success(`${b.length} baris dari ${f.name}`);
    } catch (e) {
      toast.error((e as Error).message || 'File tidak bisa dibaca');
    }
    if (excel.current) excel.current.value = '';
  };

  const ubah = (kunci: string, ubahan: Partial<BarisKonfirmasi>) =>
    setBaris((l) => l.map((x) => (x.kunci === kunci ? { ...x, ...ubahan } : x)));

  /** Cocokkan lagi setelah nama / nomor diubah tangan. */
  const cocokUlang = (kunci: string) =>
    setBaris((l) => l.map((x) => {
      if (x.kunci !== kunci) return x;
      const b = cocok({ nama: x.nama, nomor_polis: x.nomor_polis, no_rekening: x.no_rekening_daftar, nomor_pk: x.nomor_pk_daftar, masa_awal: x.masa_awal, masa_akhir: x.masa_akhir, uang_pertanggungan: x.uang_pertanggungan });
      return { ...b, kunci: x.kunci, lewati: x.lewati };
    }));

  const pilihKredit = (x: BarisKonfirmasi, rek: string) =>
    ubah(x.kunci, {
      pilihan: rek || null,
      mapKredit: rek ? mapsKredit.find((m) => m.no_rekening === rek)?.id ?? null : null,
      status: rek ? 'cocok' : x.kandidat.length ? 'pilih' : 'tidak',
    });

  const tambahManual = () => setBaris((l) => [...l, cocok({ nama: '', nomor_polis: null, no_rekening: null, nomor_pk: null })]);

  const dipakai = baris.filter((x) => !x.lewati);
  const hitung = {
    cocok: dipakai.filter((x) => statusBaris(x) === 'cocok').length,
    pilih: dipakai.filter((x) => statusBaris(x) === 'pilih').length,
    tidak: dipakai.filter((x) => statusBaris(x) === 'tidak').length,
  };

  const simpanSemua = async () => {
    if (!asuransi.trim()) { toast.error('Isi nama asuransi dulu'); return; }
    if (!jenis) { toast.error('Tulis jenis asuransinya'); return; }
    if (!dipakai.length) { toast.error('Belum ada polis'); return; }
    if (dipakai.some((x) => !x.nama.trim())) { toast.error('Ada baris tanpa nama tertanggung'); return; }
    const awal = tambahKe?.urutanAwal ?? 0;
    const polis = dipakai.map((x, i) => keBarisPolis(
      x, awal + i + 1,
      x.pilihan ? k.masterPerRek.get(x.pilihan) : undefined,
      x.mapKredit ? k.perId.get(x.mapKredit) : undefined,
      jenis, asuransi.trim(),
    ));
    try {
      if (tambahKe) {
        await tambah.mutateAsync({ berkas_id: tambahKe.id, polis });
        toast.success(`${polis.length} polis ditambahkan ke map`);
        setBaris([]);
        onSimpan?.(tambahKe.id);
        return;
      }
      if (!kodeLaci) tulisLokal(KUNCI_LACI, laci);
      const judul = `POLIS ${jenis.toUpperCase()} · ${asuransi.trim().toUpperCase()} · ${tgl(tanggal)}`;
      const map = await simpanBaru.mutateAsync({
        map: { kode_laci: laci, nomor_urut: urutBerikut, unit, judul, catatan: `Kiriman ${tanggal} · ${polis.length} polis` },
        polis,
      });
      toast.success(`Map polis tersimpan di ${labelTempat(laci)} · map ${nomor(urutBerikut)}`, { description: `${polis.length} polis. Cetak labelnya dari Cetak Label.` });
      setBaris([]);
      setAsuransi('');
      onSimpan?.(map.id);
    } catch (e) {
      toast.error((e as Error)?.message || 'Gagal menyimpan');
    }
  };

  /** Pilihan kredit: kandidat MLF, atau map kredit di arsip yang tersambung. */
  const kotakKredit = (x: BarisKonfirmasi, id: string) => {
    const mapK = x.mapKredit ? k.perId.get(x.mapKredit) : undefined;
    if (x.kandidat.length === 0) {
      return mapK ? (
        <div className="flex items-center gap-2 rounded-md border bg-background px-2.5 py-2 text-sm">
          <FolderOpen className="w-4 h-4 text-muted-foreground shrink-0" />
          <span className="min-w-0 truncate"><b>{mapK.nama_debitur}</b> · {labelTempat(mapK.kode_laci)} · map {nomor(mapK.nomor_urut)}</span>
        </div>
      ) : <div className="text-sm text-muted-foreground py-2">Belum tersambung</div>;
    }
    return (
      <select id={id} className="w-full h-11 md:h-9 rounded-md border bg-background px-2 text-base md:text-sm" value={x.pilihan ?? ''}
        onChange={(e) => pilihKredit(x, e.target.value)}>
        <option value="">Tidak disambung</option>
        {x.kandidat.map((r) => (
          <option key={r.no_rekening} value={r.no_rekening}>
            {r.nama_debitur} · akad {tgl(r.tanggal_akad)} · {rupiahPendek(r.plafon)} · {r.status}
          </option>
        ))}
      </select>
    );
  };

  return (
    <div className="space-y-4">
      {!tambahKe && (
        <Card>
          <CardContent className="p-4 space-y-4">
            <div className={cn('grid gap-4', ringkas ? 'sm:grid-cols-2' : 'md:grid-cols-[1.4fr_1fr_0.8fr]')}>
              <div className={cn(ringkas && 'sm:col-span-2')}>
                <Label htmlFor="polis-asuransi">Asuransi</Label>
                <Input id="polis-asuransi" list="daftar-asuransi" value={asuransi} onChange={(e) => setAsuransi(e.target.value)}
                  placeholder="Nama perusahaan asuransi" className="h-11 text-base md:text-sm" autoComplete="off" />
                <datalist id="daftar-asuransi">{daftarAsuransi.map((a) => <option key={a} value={a} />)}</datalist>
              </div>
              <div>
                <Label htmlFor="polis-jenis">Jenis asuransi</Label>
                <select id="polis-jenis" value={pilihanJenis} onChange={(e) => setPilihanJenis(e.target.value)}
                  className="w-full h-11 rounded-md border bg-background px-3 text-base md:text-sm">
                  {PILIHAN_JENIS_POLIS.map((j) => <option key={j} value={j}>{j === 'Lainnya' ? 'Lainnya (isi sendiri)' : j}</option>)}
                </select>
                {pilihanJenis === 'Lainnya' && (
                  <Input aria-label="Jenis asuransi lainnya" value={jenisLain} onChange={(e) => setJenisLain(e.target.value)}
                    placeholder="Tulis jenis asuransinya" className="h-11 mt-2 text-base md:text-sm" autoFocus />
                )}
              </div>
              <div>
                <Label htmlFor="polis-tanggal">Tanggal kiriman</Label>
                <Input id="polis-tanggal" type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="h-11 text-base md:text-sm" />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm border-t pt-3">
              <span className="text-muted-foreground">Disimpan di</span>
              {kodeLaci ? <b className="font-mono">{labelTempat(laci)}</b> : (
                <select aria-label="Laci" className="h-9 rounded-md border bg-background px-2 font-mono text-sm" value={laci} onChange={(e) => setLaci(e.target.value)}>
                  {semuaLaci.map((l) => <option key={l} value={l}>{labelTempat(l)}</option>)}
                </select>
              )}
              <span className="text-muted-foreground">sebagai map <b className="font-mono text-foreground">{nomor(urutBerikut)}</b></span>
            </div>
          </CardContent>
        </Card>
      )}

      <div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[
            { ikon: Camera, label: 'Ambil foto', klik: () => foto.current?.click() },
            { ikon: Images, label: 'Dari galeri', klik: () => galeri.current?.click() },
            { ikon: FileSpreadsheet, label: 'Excel / CSV', klik: () => excel.current?.click() },
            { ikon: Plus, label: 'Ketik manual', klik: tambahManual },
          ].map(({ ikon: Ikon, label, klik }) => (
            <button key={label} type="button" onClick={klik}
              className="flex items-center justify-center gap-2 rounded-md border bg-card h-12 sm:h-11 px-2 text-sm font-medium hover:bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Ikon className="w-4 h-4 text-muted-foreground" />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Foto semua halaman dulu — daftar kiriman atau lembar polis — lalu ketuk <b>Baca</b>. Bluebook mencari nama, nomor polis,
          nomor PK, dan rekening, lalu menyambungkannya ke kredit. Foto tidak disimpan.
        </p>
        <input ref={foto} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => kumpulkanFoto(e.target.files)} />
        <input ref={galeri} type="file" accept="image/*" multiple className="hidden" onChange={(e) => kumpulkanFoto(e.target.files)} />
        <input ref={excel} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => pilihExcel(e.target.files?.[0])} />
      </div>

      {antrian.length > 0 && (
        <Card>
          <CardContent className="p-3">
            <div className="flex items-center gap-2 mb-3">
              <span className="text-sm font-semibold">{antrian.length} foto</span>
              <span className="text-xs text-muted-foreground">
                {antrian.filter((f) => f.status === 'selesai').length} terbaca
                {membaca > 0 && ` · ${membaca} sedang dibaca`}
              </span>
              {antrian.every((f) => f.status === 'selesai') && (
                <Button type="button" variant="ghost" size="sm" className="ml-auto h-8 text-muted-foreground"
                  onClick={() => { antrian.forEach((f) => URL.revokeObjectURL(f.url)); setAntrian([]); }}>Bersihkan</Button>
              )}
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
              {antrian.map((f, i) => (
                <div key={f.id} className="relative shrink-0 w-20">
                  <div className="relative h-24 w-20 overflow-hidden rounded-md border bg-muted">
                    <img src={f.url} alt={`Foto ${i + 1}`} className={cn('h-full w-full object-cover', f.status === 'membaca' && 'opacity-50')} />
                    {f.status === 'membaca' && <Loader2 className="absolute inset-0 m-auto w-5 h-5 animate-spin" />}
                    {f.status === 'selesai' && <CheckCircle2 className="absolute bottom-1 right-1 w-4 h-4 text-success bg-background rounded-full" />}
                    {f.status === 'gagal' && <AlertCircle className="absolute bottom-1 right-1 w-4 h-4 text-destructive bg-background rounded-full" />}
                  </div>
                  {f.status !== 'membaca' && (
                    <button type="button" aria-label={`Buang foto ${i + 1}`} onClick={() => buangFoto(f.id)}
                      className="absolute -top-1.5 -right-1.5 grid h-6 w-6 place-items-center rounded-full border bg-background shadow-sm text-muted-foreground hover:text-foreground">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <div className="mt-1 text-[11px] text-muted-foreground truncate" title={f.pesan}>{f.pesan || `Foto ${i + 1}`}</div>
                </div>
              ))}
              <button type="button" onClick={() => foto.current?.click()}
                className="shrink-0 h-24 w-20 rounded-md border border-dashed grid place-items-center text-xs text-muted-foreground hover:bg-muted">
                <span className="flex flex-col items-center gap-1"><Plus className="w-4 h-4" />Foto lagi</span>
              </button>
            </div>
            {antrian.some((f) => f.status === 'menunggu' || f.status === 'gagal') && (
              <Button type="button" className="w-full h-11 mt-3" onClick={bacaSemua} disabled={membaca > 0}>
                <ScanText className="w-4 h-4 mr-2" />
                {antrian.some((f) => f.status === 'gagal') && !antrian.some((f) => f.status === 'menunggu')
                  ? 'Baca ulang yang gagal'
                  : `Baca ${antrian.filter((f) => f.status === 'menunggu' || f.status === 'gagal').length} foto`}
              </Button>
            )}
          </CardContent>
        </Card>
      )}

      {membaca > 0 && (
        <div role="status" className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2.5 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" />Membaca {membaca} foto bersamaan… biasanya 10–30 detik.
        </div>
      )}
      {galatBaca && (
        <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2.5 text-sm">
          <span className="flex-1">{galatBaca}</span>
          <button type="button" aria-label="Tutup pesan" className="text-muted-foreground hover:text-foreground" onClick={() => setGalatBaca(null)}><X className="w-4 h-4" /></button>
        </div>
      )}

      {baris.length > 0 && (
        <div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm mb-2">
            <b>{dipakai.length} polis</b>
            {(['cocok', 'pilih', 'tidak'] as const).map((s) => (
              <span key={s} className="flex items-center gap-1.5 text-muted-foreground"><i className={cn('w-2 h-2 rounded-full', TITIK[s])} />{hitung[s]} {KET[s].toLowerCase()}</span>
            ))}
          </div>

          {/* HP & tablet: satu kartu per polis */}
          <div className={cn('space-y-3', !ringkas && 'md:hidden')}>
            {baris.map((x, i) => {
              const st = statusBaris(x);
              return (
                <Card key={x.kunci} className={cn(x.lewati && 'opacity-50')}>
                  <CardContent className="p-3 space-y-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground w-5">{i + 1}</span>
                      <span className="flex items-center gap-1.5 text-xs font-medium"><i className={cn('w-2 h-2 rounded-full', TITIK[st])} />{KET[st]}</span>
                      <Button type="button" variant="ghost" size="sm" className="ml-auto h-9 px-2 text-muted-foreground"
                        onClick={() => ubah(x.kunci, { lewati: !x.lewati })}>
                        {x.lewati ? <><Undo2 className="w-4 h-4 mr-1" />Pakai lagi</> : <><X className="w-4 h-4 mr-1" />Lewati</>}
                      </Button>
                    </div>
                    {!x.lewati && (
                      <>
                        <div>
                          <Label htmlFor={`nm-${x.kunci}`}>Nama tertanggung</Label>
                          <Input id={`nm-${x.kunci}`} value={x.nama} onChange={(e) => ubah(x.kunci, { nama: e.target.value.toUpperCase() })}
                            onBlur={() => cocokUlang(x.kunci)} autoCapitalize="characters" autoComplete="off" className="h-11 text-base font-semibold" />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="col-span-2">
                            <Label htmlFor={`pl-${x.kunci}`}>No. polis / sertifikat</Label>
                            <InputNomor id={`pl-${x.kunci}`} value={x.nomor_polis} onChange={(e) => ubah(x.kunci, { nomor_polis: e.target.value })} />
                          </div>
                          <div className="col-span-2">
                            <Label htmlFor={`pk-${x.kunci}`}>No. PK</Label>
                            <InputNomor id={`pk-${x.kunci}`} value={x.nomor_pk_daftar} onChange={(e) => ubah(x.kunci, { nomor_pk_daftar: e.target.value })} onBlur={() => cocokUlang(x.kunci)} />
                          </div>
                          <div className="col-span-2">
                            <Label htmlFor={`rk-${x.kunci}`}>No. rekening pinjaman</Label>
                            <InputNomor id={`rk-${x.kunci}`} inputMode="numeric" value={x.no_rekening_daftar} onChange={(e) => ubah(x.kunci, { no_rekening_daftar: e.target.value })} onBlur={() => cocokUlang(x.kunci)} />
                          </div>
                        </div>
                        <div>
                          <Label htmlFor={`kr-${x.kunci}`}>Kredit yang dijamin</Label>
                          {kotakKredit(x, `kr-${x.kunci}`)}
                          <p className="text-xs text-muted-foreground mt-1">{x.alasan}</p>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          {/* Desktop: tabel */}
          <Card className={cn('hidden', !ringkas && 'md:block')}>
            <CardContent className="p-0 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-xs text-muted-foreground text-left border-b">
                    <th className="p-2 w-10 font-medium">#</th>
                    <th className="p-2 font-medium">Nama tertanggung</th>
                    <th className="p-2 font-medium">No. polis</th>
                    <th className="p-2 font-medium">No. PK</th>
                    <th className="p-2 font-medium">No. rekening</th>
                    <th className="p-2 font-medium min-w-[260px]">Kredit yang dijamin</th>
                    <th className="p-2 w-10"><span className="sr-only">Aksi</span></th>
                  </tr>
                </thead>
                <tbody>
                  {baris.map((x, i) => {
                    const st = statusBaris(x);
                    return (
                      <tr key={x.kunci} className={cn('border-t align-top', x.lewati && 'opacity-40')}>
                        <td className="p-2">
                          <span className="flex items-center gap-1.5 pt-2.5"><i className={cn('w-2 h-2 rounded-full', TITIK[st])} title={KET[st]} /><span className="font-mono text-xs text-muted-foreground">{i + 1}</span></span>
                        </td>
                        <td className="p-2"><Input aria-label="Nama tertanggung" value={x.nama} onChange={(e) => ubah(x.kunci, { nama: e.target.value.toUpperCase() })} onBlur={() => cocokUlang(x.kunci)} className="h-9 font-semibold" /></td>
                        <td className="p-2"><InputNomor aria-label="Nomor polis" value={x.nomor_polis} onChange={(e) => ubah(x.kunci, { nomor_polis: e.target.value })} /></td>
                        <td className="p-2">
                          <InputNomor aria-label="Nomor PK" value={x.nomor_pk_daftar} onChange={(e) => ubah(x.kunci, { nomor_pk_daftar: e.target.value })} onBlur={() => cocokUlang(x.kunci)} />
                        </td>
                        <td className="p-2"><InputNomor aria-label="Nomor rekening" inputMode="numeric" value={x.no_rekening_daftar} onChange={(e) => ubah(x.kunci, { no_rekening_daftar: e.target.value })} onBlur={() => cocokUlang(x.kunci)} /></td>
                        <td className="p-2">
                          {kotakKredit(x, `krd-${x.kunci}`)}
                          <div className="text-xs text-muted-foreground mt-1">{x.alasan}</div>
                        </td>
                        <td className="p-2">
                          <Button type="button" variant="ghost" size="icon" className="h-9 w-9 text-muted-foreground"
                            aria-label={x.lewati ? 'Pakai baris ini lagi' : 'Lewati baris ini'} onClick={() => ubah(x.kunci, { lewati: !x.lewati })}>
                            {x.lewati ? <Undo2 className="w-4 h-4" /> : <X className="w-4 h-4" />}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </CardContent>
          </Card>

          {/* Tombol simpan: menempel di atas dock di HP, di bawah tabel di desktop */}
          <div className="sticky bottom-[calc(4.75rem+env(safe-area-inset-bottom))] lg:bottom-3 z-20 mt-3">
            <div className="flex items-center gap-3 rounded-lg border bg-card/95 backdrop-blur px-3 py-2.5 shadow-md">
              <div className="min-w-0 text-sm">
                <div className="font-semibold">{dipakai.length} polis siap disimpan</div>
                {hitung.pilih + hitung.tidak > 0 && <div className="text-xs text-muted-foreground">{hitung.pilih + hitung.tidak} belum tersambung ke kredit</div>}
              </div>
              <Button className="ml-auto h-11 px-5 shrink-0" onClick={simpanSemua} disabled={sibuk || !dipakai.length}>
                {sibuk && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                {tambahKe ? 'Tambahkan' : 'Simpan map'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
