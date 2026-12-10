import React, { useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useArsipKonteks } from '@/hooks/use-arsip-konteks';
import { bacaFotoDaftar, useSimpanMapPolis } from '@/hooks/use-arsip-ekstra';
import { JENIS_POLIS, bacaExcel, cocokkan, perkecilFoto, type BarisKonfirmasi } from '@/lib/polis';
import { KABINET, LACI_PER_KABINET, kodeLaci, labelTempat, nomor } from '@/lib/arsip';
import { toast } from 'sonner';
import { ArrowLeft, Camera, FileSpreadsheet, Plus, Loader2, Trash2 } from 'lucide-react';

const KUNCI_LACI = 'arsip-laci-polis';
const bacaLokal = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const tulisLokal = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* abaikan */ } };
const tgl = (s: string | null | undefined) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(2, 4)}` : '—');

const WARNA: Record<BarisKonfirmasi['status'], string> = {
  cocok: 'bg-success/10',
  pilih: 'bg-warning/15',
  tidak: 'bg-destructive/10',
};

/**
 * Map polis baru dari satu kiriman asuransi:
 *  1. isi asal kiriman + laci
 *  2. foto daftar kiriman (dibaca Workers AI) / unggah Excel / ketik manual
 *  3. konfirmasi hasil cocok ke MLF, lalu simpan sekaligus
 */
const PolisBaruPage: React.FC = () => {
  const navigate = useNavigate();
  const k = useArsipKonteks();
  const simpan = useSimpanMapPolis();
  const [asuransi, setAsuransi] = useState('');
  const [jenis, setJenis] = useState<string>('Jiwa');
  const [tanggal, setTanggal] = useState(() => new Date().toISOString().slice(0, 10));
  const [laci, setLaci] = useState(() => bacaLokal(KUNCI_LACI) || 'B5.1');
  const [baris, setBaris] = useState<BarisKonfirmasi[]>([]);
  const [membaca, setMembaca] = useState(0);
  const [galatBaca, setGalatBaca] = useState<string | null>(null);
  const foto = useRef<HTMLInputElement>(null);
  const excel = useRef<HTMLInputElement>(null);

  const semuaLaci = useMemo(() => (['berkas', 'khasanah'] as const).flatMap((r) => KABINET[r].flatMap((kb) => LACI_PER_KABINET.map((l) => kodeLaci(r, kb, l)))), []);
  const isiLaci = k.perLaci.get(laci) ?? [];
  const urutBerikut = isiLaci.length ? Math.max(...isiLaci.map((m) => m.nomor_urut)) + 1 : 1;
  const nomorMapPolis = k.maps.filter((m) => m.jenis_laci === 'polis').length + 1;

  const tambahBacaan = (b: { nama: string; nomor_polis: string | null; no_rekening: string | null; nomor_pk: string | null }[]) => {
    setBaris((lama) => {
      const adaPolis = new Set(lama.map((x) => x.nomor_polis).filter(Boolean));
      const baru = b.filter((x) => !x.nomor_polis || !adaPolis.has(x.nomor_polis)).map((x) => cocokkan(x, k.master));
      return [...lama, ...baru];
    });
  };

  const pilihFoto = async (files: FileList | null) => {
    if (!files?.length) return;
    setGalatBaca(null);
    for (const f of Array.from(files)) {
      setMembaca((n) => n + 1);
      try {
        const gambar = await perkecilFoto(f);
        const { baris: b } = await bacaFotoDaftar(gambar);
        tambahBacaan(b);
        toast.success(`${b.length} baris terbaca dari ${f.name}`);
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

  const cocokUlang = (x: BarisKonfirmasi) => {
    const b = cocokkan({ nama: x.nama, nomor_polis: x.nomor_polis, no_rekening: x.no_rekening_daftar, nomor_pk: x.nomor_pk_daftar }, k.master);
    ubah(x.kunci, { ...b, kunci: x.kunci });
  };

  const dipakai = baris.filter((x) => !x.lewati);
  const hitung = { cocok: dipakai.filter((x) => x.pilihan && x.status === 'cocok').length, pilih: dipakai.filter((x) => x.status === 'pilih').length, tidak: dipakai.filter((x) => !x.pilihan).length };

  const simpanSemua = async () => {
    if (!asuransi.trim()) { toast.error('Isi nama asuransi dulu'); return; }
    if (!dipakai.length) { toast.error('Belum ada polis'); return; }
    tulisLokal(KUNCI_LACI, laci);
    const judul = `POLIS ${jenis.toUpperCase()} · ${asuransi.trim().toUpperCase()} · ${tgl(tanggal)}`;
    try {
      const map = await simpan.mutateAsync({
        map: { kode_laci: laci, nomor_urut: urutBerikut, unit: 'telihan', judul, catatan: `Kiriman ${tanggal} · ${dipakai.length} polis` },
        polis: dipakai.map((x, i) => {
          const r = x.pilihan ? k.masterPerRek.get(x.pilihan) : undefined;
          return {
            urutan: i + 1,
            nama_tertanggung: x.nama,
            nomor_polis: x.nomor_polis || null,
            no_rekening: r?.no_rekening ?? null,
            nomor_pk: r?.nomor_pk ?? (x.nomor_pk_daftar || null),
            cif: r?.cif ?? null,
            jenis,
            asuransi: asuransi.trim(),
            masa_awal: r?.tanggal_akad ?? null,
            masa_akhir: r?.jatuh_tempo ?? null,
            catatan: x.pilihan ? null : 'tidak tersambung ke kredit',
          };
        }),
      });
      toast.success(`Map polis tersimpan di ${labelTempat(laci)} #${nomor(urutBerikut)}`, { description: `${dipakai.length} polis · cetak labelnya dari Cetak Label.` });
      navigate(`/arsip/polis?map=${map.id}`);
    } catch (e) {
      toast.error((e as Error)?.message || 'Gagal menyimpan. Sudah jalankan SQL 2026-12-10?');
    }
  };

  return (
    <MainLayout>
      <button type="button" onClick={() => navigate('/arsip/polis')} className="text-sm text-muted-foreground flex items-center gap-1 mb-2 hover:text-foreground">
        <ArrowLeft className="w-4 h-4" /> Polis asuransi
      </button>
      <PageHeader title="Map polis baru" description="Satu kiriman dari asuransi = satu map. Foto daftar kirimannya, cek hasil cocoknya, lalu simpan sekaligus." />

      <Card className="mb-4">
        <CardContent className="p-4 grid gap-3 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="text-xs text-muted-foreground mb-1">Asuransi</div>
            <Input value={asuransi} onChange={(e) => setAsuransi(e.target.value)} placeholder="Nama perusahaan asuransi" className="h-10" />
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1">Jenis</div>
            <div className="flex rounded-lg border overflow-hidden h-10">
              {JENIS_POLIS.map((j) => (
                <button key={j} type="button" onClick={() => setJenis(j)} className={cn('flex-1 text-xs font-semibold', jenis === j ? 'bg-[#6d3fc0] text-white' : 'hover:bg-muted')}>{j}</button>
              ))}
            </div>
          </div>
          <div>
            <div className="text-xs text-muted-foreground mb-1">Tanggal kiriman</div>
            <Input type="date" value={tanggal} onChange={(e) => setTanggal(e.target.value)} className="h-10" />
          </div>
          <div className="md:col-span-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Disimpan di</span>
            <select className="h-9 rounded-lg border bg-background px-2 font-mono" value={laci} onChange={(e) => setLaci(e.target.value)}>
              {semuaLaci.map((l) => <option key={l} value={l}>{labelTempat(l)}</option>)}
            </select>
            <span className="text-muted-foreground">sebagai map ke-<b className="font-mono text-foreground">{nomor(urutBerikut)}</b> · map polis ke-{nomorMapPolis}</span>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-3 md:grid-cols-3 mb-4">
        <button type="button" onClick={() => foto.current?.click()} className="rounded-xl border bg-card p-4 text-left hover:border-primary/50">
          <div className="flex items-center gap-2 font-semibold"><Camera className="w-5 h-5 text-[#6d3fc0]" />Foto daftar kiriman</div>
          <p className="text-xs text-muted-foreground mt-1">Boleh beberapa halaman. Dibaca Workers AI; foto tidak disimpan.</p>
        </button>
        <button type="button" onClick={() => excel.current?.click()} className="rounded-xl border bg-card p-4 text-left hover:border-primary/50">
          <div className="flex items-center gap-2 font-semibold"><FileSpreadsheet className="w-5 h-5 text-success" />Unggah Excel / CSV</div>
          <p className="text-xs text-muted-foreground mt-1">Kalau asuransi mengirim daftar digital — paling akurat.</p>
        </button>
        <button type="button" onClick={() => setBaris((l) => [...l, cocokkan({ nama: '', nomor_polis: null, no_rekening: null, nomor_pk: null }, [])])} className="rounded-xl border bg-card p-4 text-left hover:border-primary/50">
          <div className="flex items-center gap-2 font-semibold"><Plus className="w-5 h-5" />Ketik manual</div>
          <p className="text-xs text-muted-foreground mt-1">Tambah satu baris kosong untuk diisi sendiri.</p>
        </button>
        <input ref={foto} type="file" accept="image/*" capture="environment" multiple className="hidden" onChange={(e) => pilihFoto(e.target.files)} />
        <input ref={excel} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={(e) => pilihExcel(e.target.files?.[0])} />
      </div>

      {membaca > 0 && <p className="text-sm flex items-center gap-2 mb-3"><Loader2 className="w-4 h-4 animate-spin" />Membaca {membaca} foto… (bisa 10–30 detik)</p>}
      {galatBaca && <Card className="mb-3 border-destructive/40"><CardContent className="p-3 text-sm">{galatBaca}</CardContent></Card>}

      {baris.length > 0 && (
        <Card>
          <CardContent className="p-0">
            <div className="flex flex-wrap items-center gap-3 p-3 border-b text-sm">
              <b>{dipakai.length} polis</b>
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-success" />{hitung.cocok} cocok</span>
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-warning" />{hitung.pilih} perlu dipilih</span>
              <span className="flex items-center gap-1"><i className="w-2.5 h-2.5 rounded-full bg-destructive" />{hitung.tidak} tanpa kredit</span>
              <Button className="ml-auto h-9 bg-[#6d3fc0] hover:bg-[#5b33a3]" onClick={simpanSemua} disabled={simpan.isPending || !dipakai.length}>
                Simpan {dipakai.length} polis ke map
              </Button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-xs text-muted-foreground text-left">
                  <th className="p-2 w-8">#</th><th className="p-2">Nama di daftar</th><th className="p-2">No. polis</th><th className="p-2">No. rek / PK di daftar</th><th className="p-2 min-w-[260px]">Kredit di Bluebook</th><th className="p-2"></th>
                </tr></thead>
                <tbody>
                  {baris.map((x, i) => (
                    <tr key={x.kunci} className={cn('border-t align-top', x.lewati ? 'opacity-40' : WARNA[x.pilihan ? x.status : 'tidak'])}>
                      <td className="p-2 font-mono text-xs text-muted-foreground">{i + 1}</td>
                      <td className="p-2"><Input value={x.nama} onChange={(e) => ubah(x.kunci, { nama: e.target.value.toUpperCase() })} onBlur={() => cocokUlang(x)} className="h-8 text-sm font-semibold" /></td>
                      <td className="p-2"><Input value={x.nomor_polis} onChange={(e) => ubah(x.kunci, { nomor_polis: e.target.value })} className="h-8 text-xs font-mono" /></td>
                      <td className="p-2 text-xs font-mono">
                        <Input value={x.no_rekening_daftar} onChange={(e) => ubah(x.kunci, { no_rekening_daftar: e.target.value })} onBlur={() => cocokUlang(x)} placeholder="no. rekening" className="h-8 text-xs font-mono" />
                      </td>
                      <td className="p-2">
                        {x.kandidat.length > 0 ? (
                          <select className="w-full h-8 rounded-md border bg-background px-1.5 text-xs" value={x.pilihan ?? ''}
                            onChange={(e) => ubah(x.kunci, { pilihan: e.target.value || null, status: e.target.value ? 'cocok' : x.status })}>
                            <option value="">— tidak disambung —</option>
                            {x.kandidat.map((r) => (
                              <option key={r.no_rekening} value={r.no_rekening}>
                                {r.nama_debitur} · akad {tgl(r.tanggal_akad)} · {r.plafon ? `${Math.round(r.plafon / 1e6)} jt` : '—'} · {r.status}
                              </option>
                            ))}
                          </select>
                        ) : <span className="text-xs text-muted-foreground">—</span>}
                        <div className="text-[11px] text-muted-foreground mt-0.5">{x.alasan}</div>
                      </td>
                      <td className="p-2">
                        <button type="button" className="p-1.5 text-muted-foreground hover:text-destructive" title={x.lewati ? 'Pakai lagi' : 'Lewati baris ini'} onClick={() => ubah(x.kunci, { lewati: !x.lewati })}>
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </MainLayout>
  );
};

export default PolisBaruPage;
