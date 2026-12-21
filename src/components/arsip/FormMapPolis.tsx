import React, { useMemo, useRef, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useArsipKonteks } from '@/hooks/use-arsip-konteks';
import { bacaFotoDaftar, usePolis, useSimpanMapPolis, useTambahPolis, type BarisBacaan } from '@/hooks/use-arsip-ekstra';
import { JENIS_POLIS, bacaExcel, cocokkan, keBarisPolis, perkecilFoto, type BarisKonfirmasi } from '@/lib/polis';
import { KABINET, LACI_PER_KABINET, kodeLaci as buatKodeLaci, labelTempat, nomor, rupiahPendek } from '@/lib/arsip';
import { toast } from 'sonner';
import { Camera, FileSpreadsheet, Plus, Loader2, X, Undo2, FolderOpen } from 'lucide-react';

const KUNCI_LACI = 'arsip-laci-polis';
const bacaLokal = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const tulisLokal = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* abaikan */ } };
const tgl = (s: string | null | undefined) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}` : '—');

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
  const [jenis, setJenis] = useState<string>(tambahKe?.jenis ?? 'Jiwa');
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [laciPilih, setLaci] = useState(() => bacaLokal(KUNCI_LACI) || 'B5.1');
  const laci = kodeLaci ?? laciPilih;
  const [baris, setBaris] = useState<BarisKonfirmasi[]>([]);
  const [membaca, setMembaca] = useState(0);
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

  const pilihFoto = async (files: FileList | null) => {
    if (!files?.length) return;
    setGalatBaca(null);
    for (const f of Array.from(files)) {
      setMembaca((n) => n + 1);
      try {
        const gambar = await perkecilFoto(f);
        const { baris: b, kepala } = await bacaFotoDaftar(gambar);
        // kop dokumen mengisi kolom yang masih kosong saja
        if (!tambahKe && kepala) {
          if (kepala.asuransi) setAsuransi((a) => a || kepala.asuransi!);
          if (kepala.jenis && (JENIS_POLIS as readonly string[]).includes(kepala.jenis)) setJenis(kepala.jenis);
          if (kepala.tanggal) setTanggal(kepala.tanggal);
        }
        tambahBacaan(b);
        toast.success(`${b.length} polis terbaca dari foto`);
      } catch (e) {
        setGalatBaca((e as Error).message);
      } finally {
        setMembaca((n) => n - 1);
      }
    }
    if (foto.current) foto.current.value = '';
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
      const b = cocok({ nama: x.nama, nomor_polis: x.nomor_polis, no_rekening: x.no_rekening_daftar, nomor_pk: x.nomor_pk_daftar, nomor_ol: x.nomor_ol, masa_awal: x.masa_awal, masa_akhir: x.masa_akhir, uang_pertanggungan: x.uang_pertanggungan });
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
                <Label>Jenis</Label>
                <div role="radiogroup" aria-label="Jenis polis" className="grid grid-cols-4 rounded-md border p-0.5 h-11 bg-muted/40">
                  {JENIS_POLIS.map((j) => (
                    <button key={j} type="button" role="radio" aria-checked={jenis === j} onClick={() => setJenis(j)}
                      className={cn('rounded-[5px] text-xs sm:text-sm font-medium transition-colors',
                        jenis === j ? 'bg-primary text-primary-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground hover:bg-background/60')}>
                      {j}
                    </button>
                  ))}
                </div>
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
        <div className="grid grid-cols-3 gap-2">
          {[
            { ikon: Camera, label: 'Foto dokumen', klik: () => foto.current?.click() },
            { ikon: FileSpreadsheet, label: 'Excel / CSV', klik: () => excel.current?.click() },
            { ikon: Plus, label: 'Ketik manual', klik: tambahManual },
          ].map(({ ikon: Ikon, label, klik }) => (
            <button key={label} type="button" onClick={klik} disabled={membaca > 0 && label === 'Foto dokumen'}
              className="flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 rounded-md border bg-card min-h-[64px] sm:min-h-[44px] px-2 text-sm font-medium hover:bg-muted transition-colors disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <Ikon className="w-5 h-5 sm:w-4 sm:h-4 text-muted-foreground" />
              <span>{label}</span>
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-2">
          Foto bisa berupa daftar kiriman atau satu lembar polis, boleh beberapa halaman. Bluebook mencari nama, nomor polis,
          nomor PK, offering letter, dan rekening, lalu menyambungkannya ke kredit. Foto tidak disimpan.
        </p>
        <input ref={foto} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => pilihFoto(e.target.files)} />
        <input ref={excel} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => pilihExcel(e.target.files?.[0])} />
      </div>

      {membaca > 0 && (
        <div role="status" className="flex items-center gap-2 rounded-md border bg-muted/40 px-3 py-2.5 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" />Membaca {membaca} foto… biasanya 10–30 detik.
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
                          <div>
                            <Label htmlFor={`pk-${x.kunci}`}>No. PK</Label>
                            <InputNomor id={`pk-${x.kunci}`} value={x.nomor_pk_daftar} onChange={(e) => ubah(x.kunci, { nomor_pk_daftar: e.target.value })} onBlur={() => cocokUlang(x.kunci)} />
                          </div>
                          <div>
                            <Label htmlFor={`ol-${x.kunci}`}>No. offering letter</Label>
                            <InputNomor id={`ol-${x.kunci}`} value={x.nomor_ol} onChange={(e) => ubah(x.kunci, { nomor_ol: e.target.value })} />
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
                    <th className="p-2 font-medium">No. PK / OL</th>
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
                        <td className="p-2 space-y-1.5">
                          <InputNomor aria-label="Nomor PK" placeholder="PK" value={x.nomor_pk_daftar} onChange={(e) => ubah(x.kunci, { nomor_pk_daftar: e.target.value })} onBlur={() => cocokUlang(x.kunci)} />
                          <InputNomor aria-label="Nomor offering letter" placeholder="OL" value={x.nomor_ol} onChange={(e) => ubah(x.kunci, { nomor_ol: e.target.value })} />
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
