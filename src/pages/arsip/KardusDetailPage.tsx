import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { useArsipKonteks, type MapLengkap } from '@/hooks/use-arsip-konteks';
import {
  useSimpanBerkas, useHapusBerkas, cariRekening, debiturUntuk, rapikanCif, unitRekening,
  type RekeningMaster,
} from '@/hooks/use-arsip';
import { useKardus, useUbahKardus, usePindahMap } from '@/hooks/use-arsip-ekstra';
import { KAPASITAS_KARDUS, labelTempat, nomor, tglPanjang } from '@/lib/arsip';
import { LabelKardus } from '@/components/arsip/Label';
import { DetailMapDialog } from '@/components/arsip/DetailMap';
import { toast } from 'sonner';
import { ArrowLeft, Search, Printer, Lock, Unlock, Check, ArrowRight, Trash2, MapPin } from 'lucide-react';
import '@/components/arsip/arsip.css';

const produktif = (jenis: string | null | undefined) => {
  const j = (jenis || '').toLowerCase();
  return j.includes('modal kerja') || j.includes('investasi') || j.includes('kmk') || j.includes('produktif');
};
const tgl = (s: string | null | undefined) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : '—');

/** Isi satu kardus berkas lunas: catat map baru, pindah dari laci, cetak label & daftar isi. */
const KardusDetailPage: React.FC = () => {
  const { kode = '' } = useParams();
  const [sp, setSp] = useSearchParams();
  const navigate = useNavigate();
  const k = useArsipKonteks();
  const { data: daftarKardus = [] } = useKardus();
  const ubahKardus = useUbahKardus();
  const simpan = useSimpanBerkas();
  const hapus = useHapusBerkas();
  const pindah = usePindahMap();
  const kardus = daftarKardus.find((x) => x.kode === kode);

  const isi = useMemo(() => k.perLaci.get(kode) ?? [], [k.perLaci, kode]);
  const berikut = isi.length ? Math.max(...isi.map((m) => m.nomor_urut)) + 1 : 1;
  const akad = isi.map((m) => m.tanggal_akad).filter(Boolean).sort() as string[];

  const [kata, setKata] = useState('');
  const [manual, setManual] = useState(false);
  const [mNama, setMNama] = useState('');
  const [mCif, setMCif] = useState('');
  const [mPk, setMPk] = useState('');
  const [mAkad, setMAkad] = useState('');
  const [mJenis, setMJenis] = useState<'produktif' | 'konsumtif'>('konsumtif');
  const [lokasi, setLokasi] = useState('');
  const [cetak, setCetak] = useState<'label' | 'daftar' | null>(null);
  const kotak = useRef<HTMLInputElement>(null);
  const detail = sp.get('map');

  useEffect(() => { setLokasi(kardus?.lokasi ?? ''); }, [kardus?.lokasi]);

  // cetak: halaman A4
  useEffect(() => {
    if (!cetak) return;
    const el = document.createElement('style');
    el.textContent = '@page { size: A4 portrait; margin: 10mm; }';
    document.head.appendChild(el);
    const t = setTimeout(() => window.print(), 150);
    const selesai = () => setCetak(null);
    window.addEventListener('afterprint', selesai);
    return () => { clearTimeout(t); el.remove(); window.removeEventListener('afterprint', selesai); };
  }, [cetak]);

  const hasil = useMemo(() => cariRekening(k.master, kata, 25), [k.master, kata]);

  const catatRekening = async (r: RekeningMaster) => {
    const ada = r.no_rekening ? k.maps.find((m) => m.no_rekening === r.no_rekening) : undefined;
    try {
      if (ada) {
        if (ada.kode_laci === kode) { toast.message('Map ini sudah ada di kardus ini.'); return; }
        await pindah.mutateAsync({ id: ada.id, kode_laci: kode, nomor_urut: berikut, status_kredit: r.status === 'aktif' ? 'aktif' : 'lunas' });
        toast.success(`${nomor(berikut)} · ${r.nama_debitur}`, { description: `Dipindah dari ${labelTempat(ada.kode_laci)} #${nomor(ada.nomor_urut)}.` });
      } else {
        const d = debiturUntuk(r.nama_debitur, r.cif, k.debitur);
        const u = unitRekening(r);
        await simpan.mutateAsync({
          debitur: d ? { id: d.id, cif: r.cif } : { baru: r.nama_debitur, cif: r.cif },
          baris: {
            brcd: '143', kode_laci: kode, nomor_urut: berikut,
            jenis_laci: produktif(r.jenis_kredit) ? 'produktif' : 'konsumtif',
            unit: u === 'meranti' ? 'meranti' : 'telihan',
            nama_debitur: r.nama_debitur, nomor_pk: r.nomor_pk, no_rekening: r.no_rekening,
            tanggal_akad: r.tanggal_akad, jatuh_tempo: r.jatuh_tempo, plafon: r.plafon,
            jenis_kredit: r.jenis_kredit, status_kredit: r.status === 'aktif' ? 'aktif' : 'lunas',
            sumber: 'mlf', catatan: null,
          },
        });
        toast.success(`${nomor(berikut)} · ${r.nama_debitur}`, { description: r.status === 'aktif' ? 'Perhatian: kredit ini masih AKTIF di MLF.' : undefined });
      }
      setKata('');
      kotak.current?.focus();
    } catch (e) {
      toast.error((e as Error)?.message || 'Gagal menyimpan');
    }
  };

  const catatManual = async () => {
    const nama = mNama.trim().toUpperCase();
    if (!nama) return;
    const cif = rapikanCif(mCif);
    const d = debiturUntuk(nama, cif, k.debitur);
    try {
      await simpan.mutateAsync({
        debitur: d ? { id: d.id, cif } : { baru: nama, cif },
        baris: {
          brcd: '143', kode_laci: kode, nomor_urut: berikut, jenis_laci: mJenis, unit: 'telihan',
          nama_debitur: nama, nomor_pk: mPk.trim() || null, no_rekening: null,
          tanggal_akad: mAkad || null, jatuh_tempo: null, plafon: null, jenis_kredit: null,
          status_kredit: 'lunas', sumber: 'manual', catatan: 'lunas, tidak ada di MLF (dicatat dari sampul map)',
        },
      });
      toast.success(`${nomor(berikut)} · ${nama}`, { description: d ? `Tersambung ke riwayat ${d.nama}.` : 'Dicatat sebagai debitur baru.' });
      setMNama(''); setMCif(''); setMPk(''); setMAkad('');
    } catch (e) {
      toast.error((e as Error)?.message || 'Gagal menyimpan');
    }
  };

  // Hanya map yang BARU dicatat di kardus ini (≤ 30 menit) yang boleh dibatalkan;
  // map pindahan dari laci tidak dihapus supaya catatannya tidak hilang.
  const bolehBatal = (m: MapLengkap) =>
    m.nomor_urut === Math.max(...isi.map((x) => x.nomor_urut))
    && Date.now() - new Date(m.created_at).getTime() < 30 * 60 * 1000;

  const batal = async (m: MapLengkap) => {
    if (!bolehBatal(m)) return;
    try { await hapus.mutateAsync(m.id); toast.success(`Dibatalkan: ${m.nama_debitur}`); }
    catch (e) { toast.error((e as Error)?.message || 'Gagal'); }
  };

  const simpanLokasi = async () => {
    if (!kardus) return;
    try { await ubahKardus.mutateAsync({ id: kardus.id, lokasi: lokasi.trim() || null }); toast.success('Lokasi disimpan'); }
    catch (e) { toast.error((e as Error)?.message || 'Gagal'); }
  };

  const tutup = async () => {
    if (!kardus) return;
    try {
      await ubahKardus.mutateAsync({ id: kardus.id, ditutup_at: kardus.ditutup_at ? null : new Date().toISOString() });
      toast.success(kardus.ditutup_at ? 'Kardus dibuka lagi' : 'Kardus ditutup', { description: kardus.ditutup_at ? undefined : 'Cetak daftar isinya untuk ditaruh di dalam kardus.' });
    } catch (e) { toast.error((e as Error)?.message || 'Gagal'); }
  };

  if (!kardus && daftarKardus.length > 0) {
    return <MainLayout><p className="text-muted-foreground">Kardus {kode} belum dibuat. <button className="underline" onClick={() => navigate('/arsip/kardus')}>Lihat daftar kardus</button></p></MainLayout>;
  }

  const ditutup = !!kardus?.ditutup_at;

  return (
    <MainLayout>
      <button type="button" onClick={() => navigate('/arsip/kardus')} className="text-sm text-muted-foreground flex items-center gap-1 mb-2 hover:text-foreground">
        <ArrowLeft className="w-4 h-4" /> Semua kardus
      </button>
      <div className="flex flex-col sm:flex-row sm:items-start gap-3 mb-5">
        <div className="min-w-0">
          <h1 className="font-display text-3xl font-bold flex items-center gap-3">
            Kardus {kode.slice(1)}
            {ditutup && <span className="text-xs rounded-full bg-muted px-2 py-0.5 flex items-center gap-1"><Lock className="w-3 h-3" />ditutup</span>}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            Berkas kredit lunas · {isi.length} dari ±{KAPASITAS_KARDUS} map
            {akad.length > 0 && <> · akad {tglPanjang(akad[0])} sampai {tglPanjang(akad[akad.length - 1])}</>}
          </p>
        </div>
        <div className="sm:ml-auto flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setCetak('label')}><Printer className="w-4 h-4 mr-2" />Label kardus</Button>
          <Button variant="outline" onClick={() => setCetak('daftar')} disabled={!isi.length}><Printer className="w-4 h-4 mr-2" />Daftar isi</Button>
          <Button variant={ditutup ? 'outline' : 'default'} onClick={tutup} disabled={!kardus}>
            {ditutup ? <><Unlock className="w-4 h-4 mr-2" />Buka lagi</> : <><Lock className="w-4 h-4 mr-2" />Tutup kardus</>}
          </Button>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.1fr_1fr] items-start">
        <div className="space-y-4">
          <Card className="sticky top-[calc(4.5rem+env(safe-area-inset-top))] z-10">
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center gap-3">
                <div className="shrink-0">
                  <div className="text-[11px] text-muted-foreground">Map ke</div>
                  <div className="font-mono text-3xl font-bold text-primary leading-none">{nomor(berikut)}</div>
                </div>
                <div className={cn('relative flex-1', manual && 'invisible')}>
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                  <Input ref={kotak} value={kata} onChange={(e) => setKata(e.target.value)} disabled={ditutup}
                    placeholder={ditutup ? 'Kardus ditutup' : 'Nama / nomor PK / rekening / CIF…'} className="h-12 pl-9 text-base" autoComplete="off" />
                </div>
              </div>
              <div className="flex rounded-lg border overflow-hidden">
                {([[false, 'Cari di MLF'], [true, 'Isi manual (tidak ada di MLF)']] as const).map(([v, l]) => (
                  <button key={l} type="button" disabled={ditutup} onClick={() => setManual(v)}
                    className={cn('flex-1 h-9 text-xs font-semibold', manual === v ? 'bg-secondary text-secondary-foreground' : 'hover:bg-muted')}>{l}</button>
                ))}
              </div>
              {manual && !ditutup && (
                <div className="space-y-2">
                  <p className="text-xs text-muted-foreground">Untuk map lunas yang datanya sudah tidak ada di MLF. Isi dari sampul map; disambung ke debitur yang sama lewat CIF, atau nama yang persis sama.</p>
                  <Input value={mNama} onChange={(e) => setMNama(e.target.value)} placeholder="Nama di sampul (wajib)" className="h-11" />
                  <div className="grid grid-cols-2 gap-2">
                    <Input value={mCif} onChange={(e) => setMCif(e.target.value)} placeholder="CIF (kalau ada)" className="h-10 font-mono text-sm" inputMode="numeric" />
                    <Input value={mPk} onChange={(e) => setMPk(e.target.value)} placeholder="Nomor PK" className="h-10 font-mono text-sm" />
                    <Input type="date" value={mAkad} onChange={(e) => setMAkad(e.target.value)} className="h-10 text-sm" aria-label="Tanggal akad" />
                    <div className="flex rounded-lg border overflow-hidden">
                      {(['produktif', 'konsumtif'] as const).map((j) => (
                        <button key={j} type="button" onClick={() => setMJenis(j)} className={cn('flex-1 text-xs font-semibold', mJenis === j ? 'bg-secondary text-secondary-foreground' : 'hover:bg-muted')}>
                          {j === 'produktif' ? 'Produktif' : 'Konsumtif'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <Button className="w-full h-11" onClick={catatManual} disabled={!mNama.trim() || simpan.isPending}>Simpan sebagai map {nomor(berikut)}</Button>
                </div>
              )}
            </CardContent>
          </Card>

          <div className={cn('space-y-2', manual && 'hidden')}>
            {kata.trim().length >= 2 && hasil.length === 0 && (
              <Card className="border-dashed"><CardContent className="p-4 text-sm text-center text-muted-foreground">Tidak ketemu di MLF. Pakai <b>Isi manual</b>.</CardContent></Card>
            )}
            {hasil.map((r) => {
              const ada = r.no_rekening ? k.maps.find((m) => m.no_rekening === r.no_rekening) : undefined;
              const sudahDiSini = ada?.kode_laci === kode;
              return (
                <Card key={r.no_rekening} className={cn(sudahDiSini ? 'opacity-55' : 'cursor-pointer hover:border-primary/50')} onClick={() => !sudahDiSini && !ditutup && catatRekening(r)}>
                  <CardContent className="p-3.5 flex items-start gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold">{r.nama_debitur}</span>
                        <span className={cn('text-[10px] rounded-full px-2 py-0.5 font-semibold', r.status === 'aktif' ? 'bg-warning/20' : 'bg-info/15 text-info')}>{r.status === 'aktif' ? 'masih aktif' : 'lunas'}</span>
                        {r.cif && <span className="text-[10px] font-mono text-primary">CIF {r.cif}</span>}
                      </div>
                      <div className="text-xs text-muted-foreground font-mono mt-0.5">{r.nomor_pk || '(tanpa nomor PK)'}</div>
                      <div className="text-xs text-muted-foreground">Akad {tgl(r.tanggal_akad)} · terakhir di MLF {tgl(r.terakhir_lihat)}</div>
                      {ada && !sudahDiSini && (
                        <div className="mt-1.5 text-xs rounded-lg bg-secondary/15 px-2.5 py-1 flex items-center gap-1">
                          <MapPin className="w-3 h-3" /> Sekarang di {labelTempat(ada.kode_laci)} #{nomor(ada.nomor_urut)} — akan dipindah ke sini
                        </div>
                      )}
                      {sudahDiSini && <div className="mt-1.5 text-xs">Sudah di kardus ini #{nomor(ada!.nomor_urut)}</div>}
                    </div>
                    {!sudahDiSini && !ditutup && (
                      <Button size="sm" className="shrink-0 h-9" onClick={(e) => { e.stopPropagation(); catatRekening(r); }}>
                        {ada ? <><ArrowRight className="w-4 h-4 mr-1" />Pindah</> : <><Check className="w-4 h-4 mr-1" />Catat</>}
                      </Button>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>

        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 space-y-2">
              <div className="text-sm font-semibold">Lokasi kardus</div>
              <div className="flex gap-2">
                <Input value={lokasi} onChange={(e) => setLokasi(e.target.value)} placeholder="mis. gudang belakang, rak 2" className="h-10" />
                <Button variant="outline" className="h-10" onClick={simpanLokasi} disabled={!kardus || lokasi === (kardus?.lokasi ?? '')}>Simpan</Button>
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-4">
              <div className="flex items-center mb-2"><h2 className="font-semibold">Isi kardus</h2><span className="ml-auto text-xs text-muted-foreground">{isi.length} map</span></div>
              {isi.length === 0 && <p className="text-sm text-muted-foreground py-6 text-center">Belum ada map. Cari di kiri, atau pindahkan dari halaman Kardus.</p>}
              <div className="space-y-1">
                {[...isi].reverse().map((m) => (
                  <div key={m.id} className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-muted/50">
                    <span className="font-mono text-xs font-bold rounded-md px-1.5 py-1 bg-primary/10 text-primary">{nomor(m.nomor_urut)}</span>
                    <button type="button" className="min-w-0 flex-1 text-left" onClick={() => setSp({ map: m.id }, { replace: true })}>
                      <span className="block text-sm font-semibold truncate">{m.nama_debitur}</span>
                      <span className="block text-[11px] text-muted-foreground">akad {tgl(m.tanggal_akad)} · {m.jenis_laci}{m.sumber === 'manual' ? ' · dari sampul' : ''}</span>
                    </button>
                    {bolehBatal(m) && (
                      <button type="button" className="p-1.5 text-muted-foreground hover:text-destructive" title="Batalkan catatan ini" onClick={() => batal(m)}>
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {detail && <DetailMapDialog id={detail} onClose={() => setSp({}, { replace: true })} />}

      {cetak && createPortal(
        <div className="ab-lembar-cetak">
          {cetak === 'label' ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 96mm)', gap: '4mm' }}>
              {[0, 1].map((i) => (
                <LabelKardus key={i} kode={kode} jumlah={isi.length} lokasi={kardus?.lokasi}
                  dari={akad[0]?.slice(0, 4)} sampai={akad[akad.length - 1]?.slice(0, 4)} />
              ))}
            </div>
          ) : (
            <div style={{ fontFamily: 'Inter, sans-serif', color: '#06284d', fontSize: '9.5pt' }}>
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', borderBottom: '0.5mm solid #06284d', paddingBottom: '2mm', marginBottom: '3mm' }}>
                <div>
                  <div style={{ fontSize: '8pt', letterSpacing: '0.12em', color: '#c2621c', fontWeight: 800 }}>BLUEBOOK · KCP TELIHAN</div>
                  <div style={{ fontSize: '18pt', fontWeight: 800 }}>Daftar isi Kardus {kode.slice(1)}</div>
                  <div style={{ fontSize: '9pt', color: '#475569' }}>Berkas kredit lunas · {isi.length} map{kardus?.lokasi ? ` · ${kardus.lokasi}` : ''}</div>
                </div>
                <div style={{ fontSize: '8pt', color: '#64748b' }}>Dicetak {new Date().toLocaleDateString('id-ID')}</div>
              </div>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead><tr style={{ background: '#eef2f7' }}>
                  {['No', 'Nama debitur', 'Nomor PK', 'Akad', 'Jenis', 'Kode map'].map((h) => <th key={h} style={{ textAlign: 'left', padding: '1.5mm 2mm', fontSize: '8pt' }}>{h}</th>)}
                </tr></thead>
                <tbody>
                  {isi.map((m) => (
                    <tr key={m.id} style={{ borderBottom: '0.2mm solid #e2e8f0' }}>
                      <td style={{ padding: '1.3mm 2mm', fontFamily: 'monospace' }}>{nomor(m.nomor_urut)}</td>
                      <td style={{ padding: '1.3mm 2mm', fontWeight: 700 }}>{m.nama_debitur}</td>
                      <td style={{ padding: '1.3mm 2mm', fontFamily: 'monospace', fontSize: '7.5pt' }}>{m.nomor_pk || '—'}</td>
                      <td style={{ padding: '1.3mm 2mm' }}>{tgl(m.tanggal_akad)}</td>
                      <td style={{ padding: '1.3mm 2mm' }}>{m.jenis_laci}</td>
                      <td style={{ padding: '1.3mm 2mm', fontFamily: 'monospace', fontSize: '7.5pt' }}>{m.kode_map}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>,
        document.body,
      )}
    </MainLayout>
  );
};

export default KardusDetailPage;
