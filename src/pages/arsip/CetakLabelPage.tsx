import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { useArsipKonteks } from '@/hooks/use-arsip-konteks';
import { LabelLaci, LabelLaciBesar, LabelMap, LabelPaket } from '@/components/arsip/Label';
import { KABINET, LACI_PER_KABINET, kodeLaci, nomor, type Ruang } from '@/lib/arsip';
import { Printer, ArrowLeft } from 'lucide-react';
import '@/components/arsip/arsip.css';

type Tata = 'paket' | 'a4' | 'gulung';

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

  const maps = useMemo(() => {
    if (mapTunggal) return k.maps.filter((m) => m.id === mapTunggal);
    return laci.flatMap((l) => (k.perLaci.get(l) ?? []).filter((m) => !m.diserahkan_at));
  }, [k.maps, k.perLaci, laci, mapTunggal]);

  const label = [
    ...(denganLaci && !mapTunggal ? laci.map((l) => ({ jenis: 'laci' as const, kode: l })) : []),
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
                  <div className="flex rounded-lg border overflow-hidden">
                    {(['berkas', 'khasanah'] as Ruang[]).map((r) => (
                      <button key={r} type="button" onClick={() => setRuang(r)} className={cn('px-4 h-9 text-sm font-semibold', ruang === r ? 'bg-primary text-primary-foreground' : 'hover:bg-muted')}>
                        {r === 'berkas' ? 'Berkas' : 'Khasanah'}
                      </button>
                    ))}
                  </div>
                  <span className="text-xs text-muted-foreground">Pilih laci yang labelnya mau dicetak</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {KABINET[ruang].flatMap((kb) => LACI_PER_KABINET.map((l) => {
                    const kode = kodeLaci(ruang, kb, l);
                    const n = (k.perLaci.get(kode) ?? []).length;
                    return (
                      <button key={kode} type="button" onClick={() => gantiLaci(kode)}
                        className={cn('h-12 min-w-[72px] rounded-lg border px-2 text-left', laci.includes(kode) ? 'border-primary bg-primary/10' : 'hover:bg-muted')}>
                        <div className="font-mono text-sm font-bold text-primary">{kode.slice(1)}</div>
                        <div className="text-[10px] text-muted-foreground">{n} map</div>
                      </button>
                    );
                  }))}
                </div>
              </>
            )}
            <div className="flex flex-wrap items-center gap-4 text-sm">
              <label className="flex items-center gap-2"><Checkbox checked={denganMap} onCheckedChange={(v) => setDenganMap(!!v)} /> Label map</label>
              {!mapTunggal && <label className="flex items-center gap-2"><Checkbox checked={denganLaci} onCheckedChange={(v) => setDenganLaci(!!v)} /> Label muka laci{tata !== 'gulung' && <span className="text-xs text-muted-foreground">(96 × 50 mm, 10 per lembar)</span>}</label>}
              <span className="w-px h-5 bg-border" />
              {(['paket', 'a4', 'gulung'] as Tata[]).map((t) => (
                <button key={t} type="button" onClick={() => setTata(t)} className={cn('h-8 px-3 rounded-full text-xs font-semibold', tata === t ? 'bg-primary text-primary-foreground' : 'bg-muted')}>
                  {t === 'paket' ? 'Stiker A4: tab + QR (15 map)' : t === 'a4' ? 'Lembar A4 (27 label)' : 'Printer label 62 mm'}
                </button>
              ))}
            </div>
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
          {tata === 'a4' && `, ${Math.ceil(label.length / 27)} lembar`}
          {tata === 'paket' && `, ${Math.ceil(maps.length / 15) + (denganLaci && !mapTunggal ? Math.ceil(laci.length / 10) : 0)} lembar`})
        </p>
      </div>

      {(() => {
        const besar = tata !== 'gulung';
        const kartu = (x: (typeof label)[number], i: number) => (
          <div key={i}>
            {x.jenis === 'laci'
              ? (besar
                ? <LabelLaciBesar kode={x.kode} jenis={k.perLaci.get(x.kode)?.[0]?.jenis_laci} unit={k.perLaci.get(x.kode)?.[0]?.unit} />
                : <LabelLaci kode={x.kode} jenis={k.perLaci.get(x.kode)?.[0]?.jenis_laci} />)
              : tata === 'paket'
                ? <LabelPaket map={{ ...x.m, lunas: x.m.kredit === 'lunas' || x.m.kredit === 'topup' }} />
                : <LabelMap map={x.m} />}
          </div>
        );
        // label laci besar (96 × 50 mm) dicetak di lembar sendiri, 2 kolom
        const laciL = besar ? label.filter((x) => x.jenis === 'laci') : [];
        const mapL = besar ? label.filter((x) => x.jenis !== 'laci') : label;
        const kelasMap = tata === 'gulung' ? 'ab-hal-gulung' : tata === 'paket' ? 'ab-hal-paket' : 'ab-hal-a4';
        return (
          <>
            {laciL.length > 0 && (
              <div className="grid gap-2 justify-start items-start overflow-x-auto mb-3" style={{ gridTemplateColumns: 'repeat(auto-fill, 96mm)' }}>{laciL.map(kartu)}</div>
            )}
            <div className="grid gap-2 justify-start items-start overflow-x-auto" style={{ gridTemplateColumns: 'repeat(auto-fill, 62mm)' }}>{mapL.map(kartu)}</div>
            {createPortal(
              <div className="ab-lembar-cetak">
                {laciL.length > 0 && <div className="ab-hal-laci">{laciL.map(kartu)}</div>}
                {mapL.length > 0 && <div className={cn(kelasMap, laciL.length > 0 && 'ab-hal-baru')}>{mapL.map(kartu)}</div>}
              </div>,
              document.body,
            )}
          </>
        );
      })()}
      {label.length === 0 && <p className="text-sm text-muted-foreground">Belum ada label. Pilih laci di atas.</p>}
      {maps.length > 0 && !mapTunggal && (
        <p className="text-[11px] text-muted-foreground mt-3">
          Urutan label mengikuti nomor map: {maps.slice(0, 3).map((m) => `${m.kode_laci.slice(1)}-${nomor(m.nomor_urut)}`).join(', ')}{maps.length > 3 ? ', …' : ''}
        </p>
      )}
    </MainLayout>
  );
};

export default CetakLabelPage;
