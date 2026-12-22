import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { samakanNama } from '@/hooks/use-arsip';
import { cn } from '@/lib/utils';
import { useArsipKonteks } from '@/hooks/use-arsip-konteks';
import { LabelLaci, LabelLaciBesar, LabelMap, LabelPaket, TINGGI_PAKET } from '@/components/arsip/Label';
import { KABINET, LACI_PER_KABINET, jenisDominan, kodeLaci, nomor, type Ruang } from '@/lib/arsip';
import { Printer, ArrowLeft, Search, X, Plus, Layers, UserCheck } from 'lucide-react';
import '@/components/arsip/arsip.css';

type Tata = 'paket' | 'a4' | 'gulung';
type Cara = 'laci' | 'nama';
const PER_LEMBAR: Record<Tata, number> = { paket: 15, a4: 27, gulung: 1 };

/**
 * Cetak label QR untuk map dan muka laci. Tiga tata letak:
 * - paket: kertas stiker A4 polos, tiap map dapat stiker QR + tab lipat (12 map/lembar);
 * - a4: lembar label 3 × 9 (62 × 29 mm), QR saja;
 * - gulung: printer label 62 mm.
 */
const CetakLabelPage: React.FC = () => {
  const navigate = useNavigate();
  const k = useArsipKonteks();
  const [sp] = useSearchParams();
  const [ruang, setRuang] = useState<Ruang>(sp.get('laci')?.startsWith('J') ? 'khasanah' : 'berkas');
  const [laci, setLaci] = useState<string[]>(sp.get('laci') ? [sp.get('laci')!] : []);
  const [denganLaci, setDenganLaci] = useState(!!sp.get('laci'));
  const [denganMap, setDenganMap] = useState(true);
  const [tata, setTata] = useState<Tata>('paket');
  const mapTunggal = sp.get('map');
  const [cara, setCara] = useState<Cara>('laci');
  /** map di laci terpilih yang TIDAK ikut dicetak (cara "per laci") */
  const [dilewati, setDilewati] = useState<Set<string>>(new Set());
  /** map yang dipilih satu per satu (cara "pilih nama") */
  const [keranjang, setKeranjang] = useState<string[]>([]);
  const [kata, setKata] = useState('');
  /** kotak stiker yang sudah terpakai di lembar pertama — dilewati supaya sisa kertas bisa dipakai */
  const [kosongAwal, setKosongAwal] = useState(0);

  const mapLaci = useMemo(
    () => laci.flatMap((l) => (k.perLaci.get(l) ?? []).filter((m) => !m.diserahkan_at)),
    [k.perLaci, laci],
  );
  const perId = useMemo(() => new Map(k.maps.map((m) => [m.id, m])), [k.maps]);

  const maps = useMemo(() => {
    if (mapTunggal) return k.maps.filter((m) => m.id === mapTunggal);
    if (cara === 'nama') return keranjang.map((id) => perId.get(id)).filter((m): m is NonNullable<typeof m> => !!m);
    return mapLaci.filter((m) => !dilewati.has(m.id));
  }, [k.maps, mapTunggal, cara, keranjang, perId, mapLaci, dilewati]);

  const hasilCari = useMemo(() => {
    const q = samakanNama(kata);
    const polos = kata.trim().toUpperCase();
    if (polos.length < 2) return [];
    const sudah = new Set(keranjang);
    return k.maps
      .filter((m) => !m.diserahkan_at && !sudah.has(m.id))
      .filter((m) => samakanNama(m.nama_debitur).includes(q)
        || (m.nomor_pk || '').toUpperCase().includes(polos)
        || (m.no_rekening || '').includes(polos)
        || m.kode_map.toUpperCase().includes(polos))
      .slice(0, 30);
  }, [k.maps, kata, keranjang]);

  const tambah = (ids: string[]) => setKeranjang((k0) => [...k0, ...ids.filter((id) => !k0.includes(id))]);
  const buang = (id: string) => setKeranjang((k0) => k0.filter((x) => x !== id));
  const gantiLewati = (id: string) => setDilewati((d) => { const n = new Set(d); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  const label = [
    ...(denganLaci && !mapTunggal && cara === 'laci' ? laci.map((l) => ({ jenis: 'laci' as const, kode: l })) : []),
    ...(denganMap ? maps.map((m) => ({ jenis: 'map' as const, m })) : []),
  ];

  // ukuran halaman ikut tata letak yang dipilih
  useEffect(() => {
    const el = document.createElement('style');
    el.textContent = tata === 'gulung'
      ? '@page { size: 62mm 29mm; margin: 0; }'
      : tata === 'paket'
        ? '@page { size: A4 portrait; margin: 7mm 6mm; }'
        : '@page { size: A4 portrait; margin: 8mm 6mm; }';
    document.head.appendChild(el);
    return () => { el.remove(); };
  }, [tata]);

  const gantiLaci = (kode: string) => setLaci((l) => (l.includes(kode) ? l.filter((x) => x !== kode) : [...l, kode]));

  return (
    <MainLayout>
      <button type="button" onClick={() => navigate('/arsip')} className="text-sm text-muted-foreground flex items-center gap-1 mb-2 hover:text-foreground">
        <ArrowLeft className="w-4 h-4" /> Peta kabinet
      </button>
      <div>
        <PageHeader
          title="Cetak Label"
          description="QR di label hanya berisi kode tetap. Merapikan laci tidak perlu mencetak ulang label."
          actions={<Button onClick={() => window.print()} disabled={!label.length}><Printer className="w-4 h-4 mr-2" />Cetak {tata === 'paket' ? `${maps.length} map` : `${label.length} label`}</Button>}
        />
        <Card className="mb-4">
          <CardContent className="p-4 space-y-3">
            {mapTunggal ? (
              <p className="text-sm">Label untuk satu map: <b>{maps[0]?.nama_debitur ?? '…'}</b></p>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex rounded-lg border overflow-hidden" role="tablist" aria-label="Cara memilih map">
                    {([['laci', 'Per laci', Layers], ['nama', 'Pilih nama', UserCheck]] as const).map(([c, l, Ikon]) => (
                      <button key={c} type="button" role="tab" aria-selected={cara === c} onClick={() => setCara(c)}
                        className={cn('px-4 h-9 text-sm font-semibold flex items-center gap-1.5', cara === c ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                        <Ikon className="w-4 h-4" aria-hidden />{l}
                      </button>
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground">
                    {cara === 'laci' ? 'Pilih laci, lalu hilangkan centang map yang tidak perlu dicetak.' : 'Cari nama dari laci mana pun, kumpulkan, lalu cetak sekaligus.'}
                  </span>
                </div>

                {cara === 'laci' ? (
                  <>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex rounded-lg border overflow-hidden">
                        {(['berkas', 'khasanah'] as Ruang[]).map((r) => (
                          <button key={r} type="button" onClick={() => setRuang(r)} className={cn('px-4 h-9 text-sm font-semibold', ruang === r ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                            {r === 'berkas' ? 'Berkas' : 'Khasanah'}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {KABINET[ruang].flatMap((kb) => LACI_PER_KABINET.map((l) => {
                        const kode = kodeLaci(ruang, kb, l);
                        const n = (k.perLaci.get(kode) ?? []).length;
                        return (
                          <button key={kode} type="button" onClick={() => gantiLaci(kode)} aria-pressed={laci.includes(kode)}
                            className={cn('h-12 min-w-[72px] rounded-lg border px-2 text-left', laci.includes(kode) ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>
                            <div className="font-mono text-sm font-bold text-primary">{kode.slice(1)}</div>
                            <div className="text-xs text-muted-foreground">{n} map</div>
                          </button>
                        );
                      }))}
                    </div>
                    {mapLaci.length > 0 && (
                      <div className="rounded-lg border">
                        <div className="flex flex-wrap items-center gap-2 px-3 py-2 border-b bg-muted/40 text-sm">
                          <b>{mapLaci.length - dilewati.size} dari {mapLaci.length} map akan dicetak</b>
                          <button type="button" className="ml-auto text-xs font-semibold text-primary hover:underline" onClick={() => setDilewati(new Set())}>Pilih semua</button>
                          <button type="button" className="text-xs font-semibold text-primary hover:underline" onClick={() => setDilewati(new Set(mapLaci.map((m) => m.id)))}>Kosongkan</button>
                        </div>
                        <div className="max-h-64 overflow-y-auto grid sm:grid-cols-2 lg:grid-cols-3 gap-x-4 px-3 py-1">
                          {mapLaci.map((m) => (
                            <label key={m.id} className="flex items-center gap-2 py-1.5 text-sm cursor-pointer min-w-0">
                              <Checkbox checked={!dilewati.has(m.id)} onCheckedChange={() => gantiLewati(m.id)} />
                              <span className="font-mono text-xs text-muted-foreground shrink-0">{m.kode_laci.slice(1)}-{nomor(m.nomor_urut)}</span>
                              <span className="truncate">{m.nama_debitur}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="grid gap-3 lg:grid-cols-2">
                    <div className="space-y-2">
                      <div className="relative">
                        <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden />
                        <Input value={kata} onChange={(e) => setKata(e.target.value)} placeholder="Ketik nama debitur, nomor PK, rekening, atau kode map" className="pl-9" aria-label="Cari map" />
                      </div>
                      {hasilCari.length > 0 && (
                        <div className="rounded-lg border divide-y max-h-64 overflow-y-auto">
                          {hasilCari.length > 1 && (
                            <button type="button" onClick={() => tambah(hasilCari.map((m) => m.id))} className="w-full text-left px-3 py-2 text-xs font-semibold text-primary hover:bg-muted">
                              + Tambah semua ({hasilCari.length})
                            </button>
                          )}
                          {hasilCari.map((m) => (
                            <button key={m.id} type="button" onClick={() => tambah([m.id])} className="w-full flex items-center gap-2 px-3 py-2 text-left text-sm hover:bg-muted">
                              <Plus className="w-4 h-4 text-primary shrink-0" aria-hidden />
                              <span className="truncate flex-1">{m.nama_debitur}</span>
                              <span className="font-mono text-xs text-muted-foreground shrink-0">{m.kode_laci ? `${m.kode_laci.slice(1)}-${nomor(m.nomor_urut)}` : m.kode_map}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {kata.trim().length >= 2 && hasilCari.length === 0 && <p className="text-xs text-muted-foreground">Tidak ada map yang cocok (atau sudah dipilih).</p>}
                    </div>
                    <div className="rounded-lg border">
                      <div className="flex items-center gap-2 px-3 py-2 border-b bg-muted/40 text-sm">
                        <b>Dipilih: {keranjang.length} map</b>
                        {keranjang.length > 0 && <button type="button" className="ml-auto text-xs font-semibold text-primary hover:underline" onClick={() => setKeranjang([])}>Kosongkan</button>}
                      </div>
                      {keranjang.length === 0 ? (
                        <p className="px-3 py-4 text-sm text-muted-foreground">Belum ada. Cari nama di sebelah kiri lalu klik untuk menambahkan.</p>
                      ) : (
                        <ol className="max-h-64 overflow-y-auto divide-y">
                          {maps.map((m, i) => (
                            <li key={m.id} className="flex items-center gap-2 px-3 py-1.5 text-sm">
                              <span className="w-6 text-xs text-muted-foreground tabular-nums">{i + 1}.</span>
                              <span className="truncate flex-1">{m.nama_debitur}</span>
                              <span className="font-mono text-xs text-muted-foreground shrink-0">{m.kode_laci ? `${m.kode_laci.slice(1)}-${nomor(m.nomor_urut)}` : ''}</span>
                              <button type="button" onClick={() => buang(m.id)} aria-label={`Buang ${m.nama_debitur}`} className="p-1 rounded hover:bg-muted"><X className="w-4 h-4" /></button>
                            </li>
                          ))}
                        </ol>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <label className="flex items-center gap-2"><Checkbox checked={denganMap} onCheckedChange={(v) => setDenganMap(!!v)} /> Label map</label>
              {!mapTunggal && cara === 'laci' && <label className="flex items-center gap-2"><Checkbox checked={denganLaci} onCheckedChange={(v) => setDenganLaci(!!v)} /> Label muka laci{tata !== 'gulung' && <span className="text-xs text-muted-foreground">(96 × 50 mm, 10 per lembar)</span>}</label>}
              <span className="w-px h-5 bg-border" />
              {(['paket', 'a4', 'gulung'] as Tata[]).map((t) => (
                <button key={t} type="button" onClick={() => setTata(t)} className={cn('h-8 px-3 rounded-full text-xs font-semibold', tata === t ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                  {t === 'paket' ? 'Stiker A4: tab + QR (15 map)' : t === 'a4' ? 'Lembar A4 (27 label)' : 'Printer label 62 mm'}
                </button>
              ))}
            </div>
            {tata !== 'gulung' && (
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <label htmlFor="kosong-awal" className="font-medium">Kertas bekas pakai: lewati</label>
                <Input id="kosong-awal" type="number" inputMode="numeric" min={0} max={PER_LEMBAR[tata] - 1} value={kosongAwal}
                  onChange={(e) => setKosongAwal(Math.max(0, Math.min(PER_LEMBAR[tata] - 1, Number(e.target.value) || 0)))} className="w-20 h-9" />
                <span className="text-xs text-muted-foreground">kotak pertama di lembar pertama (yang sudah terpakai). Urutan kotak: kiri ke kanan, atas ke bawah.</span>
              </div>
            )}
          </CardContent>
        </Card>
        {tata === 'paket' && (
          <Card className="mb-4 border-secondary/40 bg-secondary/5">
            <CardContent className="p-4 text-sm space-y-1.5">
              <p className="font-semibold">Cara pakai stiker paket</p>
              <ol className="list-decimal pl-5 space-y-1 text-muted-foreground">
                <li>Cetak di kertas stiker A4 polos, skala <b>100%</b> (matikan “Fit to page”). Gunting di garis putus-putus abu.</li>
                <li>Satu stiker per map: <b>tab nama di atas, QR di bawahnya</b> — sekali tempel.</li>
                <li>Lipat di garis oranye (jadi puncak tab), buka perekatnya, lalu tempel dengan garis titik-titik pas di tepi atas sampul depan. Dua muka tab saling menempel jadi tab kaku; panel QR menempel di sampul depan, potongan kecil paling atas masuk ke sisi dalam sampul.</li>
                <li>Posisi tab ikut nomor urut: 1, 4, 7… kiri · 2, 5, 8… tengah · 3, 6, 9… kanan. Petunjuknya tercetak kecil di bagian yang masuk ke dalam sampul.</li>
              </ol>
            </CardContent>
          </Card>
        )}
        <p className="text-xs text-muted-foreground mb-2">
          Pratinjau ({tata === 'paket' ? `${maps.length} map` : `${label.length} label`}
          {tata === 'a4' && `, ${Math.ceil((label.length + kosongAwal) / 27)} lembar`}
          {tata === 'paket' && `, ${Math.ceil((maps.length + kosongAwal) / 15) + (denganLaci && !mapTunggal && cara === 'laci' ? Math.ceil(laci.length / 10) : 0)} lembar`})
        </p>
      </div>

      {(() => {
        const besar = tata !== 'gulung';
        const kartu = (x: (typeof label)[number], i: number) => (
          <div key={i}>
            {x.jenis === 'laci'
              ? (besar
                ? <LabelLaciBesar kode={x.kode} jenis={jenisDominan(k.perLaci.get(x.kode) ?? []) ?? undefined} unit={k.perLaci.get(x.kode)?.[0]?.unit} />
                : <LabelLaci kode={x.kode} jenis={jenisDominan(k.perLaci.get(x.kode) ?? []) ?? undefined} />)
              : tata === 'paket'
                ? <LabelPaket map={{ ...x.m, lunas: x.m.kredit === 'lunas' || x.m.kredit === 'topup' }} />
                : <LabelMap map={x.m} />}
          </div>
        );
        // label laci besar (96 × 50 mm) dicetak di lembar sendiri, 2 kolom
        const laciL = besar ? label.filter((x) => x.jenis === 'laci') : [];
        const mapL = besar ? label.filter((x) => x.jenis !== 'laci') : label;
        const kosong = tata === 'gulung' ? 0 : kosongAwal;
        const tinggiKotak = tata === 'paket' ? `${TINGGI_PAKET}mm` : '29mm';
        const pengisi = Array.from({ length: kosong }, (_, i) => (
          <div key={`kosong-${i}`} aria-hidden style={{ width: '62mm', height: tinggiKotak }} className="ab-kotak-kosong" />
        ));
        const kelasMap = tata === 'gulung' ? 'ab-hal-gulung' : tata === 'paket' ? 'ab-hal-paket' : 'ab-hal-a4';
        return (
          <>
            {laciL.length > 0 && (
              <div className="grid gap-2 justify-start items-start overflow-x-auto mb-3" style={{ gridTemplateColumns: 'repeat(auto-fill, 96mm)' }}>{laciL.map(kartu)}</div>
            )}
            <div className="grid gap-2 justify-start items-start overflow-x-auto" style={{ gridTemplateColumns: 'repeat(auto-fill, 62mm)' }}>{pengisi}{mapL.map(kartu)}</div>
            {createPortal(
              <div className="ab-lembar-cetak">
                {laciL.length > 0 && <div className="ab-hal-laci">{laciL.map(kartu)}</div>}
                {mapL.length > 0 && <div className={cn(kelasMap, laciL.length > 0 && 'ab-hal-baru')}>{pengisi}{mapL.map(kartu)}</div>}
              </div>,
              document.body,
            )}
          </>
        );
      })()}
      {label.length === 0 && <p className="text-sm text-muted-foreground">{cara === 'nama' ? 'Belum ada map dipilih. Cari nama di atas.' : 'Belum ada label. Pilih laci di atas.'}</p>}
      {maps.length > 0 && !mapTunggal && cara === 'laci' && (
        <p className="text-xs text-muted-foreground mt-3">
          Urutan label mengikuti nomor map: {maps.slice(0, 3).map((m) => `${m.kode_laci.slice(1)}-${nomor(m.nomor_urut)}`).join(', ')}{maps.length > 3 ? ', …' : ''}
        </p>
      )}
    </MainLayout>
  );
};

export default CetakLabelPage;
