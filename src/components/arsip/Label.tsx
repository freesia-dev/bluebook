import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { QR_KARDUS, QR_LACI, QR_MAP, namaKabinet } from '@/lib/arsip';
import type { BerkasArsip } from '@/hooks/use-arsip';

/**
 * Label sampul map, 62 × 29 mm. QR hanya berisi kode map yang tidak pernah
 * berubah, dan label tidak menuliskan lokasi — jadi merapikan laci tidak
 * perlu mencetak ulang label.
 */
export const LabelMap: React.FC<{ map: Pick<BerkasArsip, 'kode_map' | 'nama_debitur' | 'nomor_pk'>; skala?: number }> = ({ map, skala = 1 }) => (
  <div
    style={{ width: `${62 * skala}mm`, height: `${29 * skala}mm`, padding: `${2 * skala}mm`, gap: `${2.5 * skala}mm` }}
    className="flex items-center bg-white text-[#06284d] border border-dashed border-slate-300 rounded-[2mm] overflow-hidden break-inside-avoid"
  >
    <QRCodeSVG value={QR_MAP(map.kode_map)} level="M" style={{ width: `${24 * skala}mm`, height: `${24 * skala}mm`, flex: 'none' }} />
    <div className="min-w-0 flex-1 leading-tight">
      <div style={{ fontSize: `${2 * skala}mm`, letterSpacing: '0.12em' }} className="font-extrabold text-[#c2621c]">
        BLUEBOOK · KCP TELIHAN
      </div>
      <div style={{ fontSize: `${3.4 * skala}mm` }} className="font-extrabold uppercase line-clamp-2 mt-[0.5mm]">
        {map.nama_debitur}
      </div>
      <div style={{ fontSize: `${2 * skala}mm` }} className="font-mono text-slate-500 break-all line-clamp-2 mt-[0.5mm]">
        {map.nomor_pk || '—'}
      </div>
      <div style={{ fontSize: `${2.4 * skala}mm` }} className="font-mono font-bold mt-[0.8mm] bg-slate-100 rounded px-[1mm] inline-block">
        {map.kode_map}
      </div>
    </div>
  </div>
);

/** Label muka laci. Laci tidak pernah pindah, jadi QR ini benar selamanya. */
export const LabelLaci: React.FC<{ kode: string; jenis?: string; skala?: number }> = ({ kode, jenis, skala = 1 }) => (
  <div
    style={{ width: `${62 * skala}mm`, height: `${29 * skala}mm`, padding: `${2 * skala}mm`, gap: `${3 * skala}mm` }}
    className="flex items-center bg-white text-[#06284d] border border-dashed border-slate-300 rounded-[2mm] overflow-hidden break-inside-avoid"
  >
    <QRCodeSVG value={QR_LACI(kode)} level="M" style={{ width: `${24 * skala}mm`, height: `${24 * skala}mm`, flex: 'none' }} />
    <div className="leading-none">
      <div style={{ fontSize: `${2 * skala}mm`, letterSpacing: '0.14em' }} className="font-extrabold text-[#c2621c] uppercase">
        {namaKabinet(kode)}
      </div>
      <div style={{ fontSize: `${12 * skala}mm` }} className="font-mono font-extrabold mt-[1mm]">{kode.slice(1)}</div>
      {jenis && (
        <div style={{ fontSize: `${2.4 * skala}mm`, letterSpacing: '0.12em' }} className="font-bold uppercase mt-[1mm] text-slate-500">
          {jenis}
        </div>
      )}
    </div>
  </div>
);

/* ------------------------------------------------------------------ paket map */

const WARNA_JENIS: Record<string, string> = { produktif: '#0a4d8c', konsumtif: '#15803d', jaminan: '#e0752a', polis: '#6d3fc0' };
const POSISI_TAB = ['KIRI', 'TENGAH', 'KANAN'] as const;

type MapPaket = Pick<BerkasArsip, 'kode_map' | 'nama_debitur' | 'nomor_pk' | 'jenis_laci' | 'tanggal_akad' | 'kode_laci' | 'nomor_urut'> & {
  lunas?: boolean;
};

/** Posisi tab ikut nomor urut: 1, 4, 7… kiri · 2, 5, 8… tengah · 3, 6, 9… kanan. */
export const posisiTab = (nomorUrut: number) => POSISI_TAB[(Math.max(1, nomorUrut) - 1) % 3];

/** Tinggi satu label paket (mm) — dipakai tata letak lembar A4. */
export const TINGGI_PAKET = 55;

/**
 * Satu stiker per map, sekali tempel: tab nama + QR dalam satu potong
 * 62 × 55 mm untuk kertas stiker A4 polos.
 *
 * Urutan dari atas (seperti tercetak):
 *   5 mm  — masuk ke sisi dalam sampul (panduan posisi, terbalik)
 *  11 mm  — muka belakang tab (terbalik)
 *  ─ garis lipat = puncak tab ─
 *  11 mm  — muka depan tab: tanggal akad + nama
 *  28 mm  — panel QR, menempel di sampul depan tepat di bawah tab
 * Dua muka tab saling menempel (perekat ketemu perekat) sehingga tab berdiri
 * kaku di atas map; tepi atas sampul jatuh di garis titik-titik.
 */
export const LabelPaket: React.FC<{ map: MapPaket }> = ({ map }) => {
  const warna = map.lunas ? '#94a3b8' : (WARNA_JENIS[map.jenis_laci] ?? '#0a4d8c');
  const akad = map.tanggal_akad || '';
  const tgl = akad.length >= 10 ? `${akad.slice(8, 10)}/${akad.slice(5, 7)}` : '';
  const thn = akad.slice(2, 4);
  const panjang = map.nama_debitur.length > 16;
  const mukaTab = (
    <div style={{ height: '11mm', display: 'flex', alignItems: 'stretch', gap: '1.6mm', padding: '1.1mm 1.6mm' }}>
      <div style={{ width: '10.5mm', background: warna, color: '#fff', borderRadius: '0.8mm', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', lineHeight: 1, flex: 'none' }}>
        <span style={{ fontSize: '2mm', fontWeight: 700 }}>{tgl || 'akad'}</span>
        <span style={{ fontSize: '3.4mm', fontWeight: 800, marginTop: '0.4mm' }}>{thn || '—'}</span>
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'center' }}>
        <span style={{ fontSize: panjang ? '2.9mm' : '3.6mm', fontWeight: 800, color: '#06284d', lineHeight: 1.05, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' as const, textTransform: 'uppercase' }}>
          {map.nama_debitur}
        </span>
      </div>
    </div>
  );
  return (
    <div className="ab-paket" style={{ width: '62mm', height: `${TINGGI_PAKET}mm`, background: '#fff', border: '0.25mm dashed #94a3b8', borderRadius: '1.5mm', overflow: 'hidden', position: 'relative', breakInside: 'avoid' }}>
      {/* 5 mm: masuk ke sisi dalam sampul (terbalik) */}
      <div style={{ height: '5mm', transform: 'rotate(180deg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '1.6mm', color: '#64748b', gap: '1.5mm' }}>
        <span className="font-mono">{map.kode_laci}·{String(map.nomor_urut).padStart(3, '0')}</span>
        <span>tab <b style={{ color: '#06284d' }}>{posisiTab(map.nomor_urut)}</b> · sisi dalam sampul</span>
      </div>
      {/* 11 mm: muka belakang tab (terbalik) */}
      <div style={{ transform: 'rotate(180deg)' }}>{mukaTab}</div>
      {/* garis lipat = puncak tab */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: '16mm', borderTop: '0.3mm dashed #f28a3c' }} />
      <div style={{ position: 'absolute', right: '1mm', top: '15mm', fontSize: '1.4mm', color: '#c2621c', background: '#fff', padding: '0 0.6mm' }}>lipat di sini</div>
      {/* 11 mm: muka depan tab */}
      {mukaTab}
      {/* tepi atas sampul */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: '27mm', borderTop: '0.2mm dotted #94a3b8' }} />
      <div style={{ position: 'absolute', left: '1mm', top: '26.1mm', fontSize: '1.3mm', color: '#94a3b8', background: '#fff', padding: '0 0.5mm' }}>tepi atas sampul</div>
      {/* 28 mm: panel QR di sampul depan */}
      <div style={{ height: '28mm', display: 'flex', alignItems: 'center', gap: '2mm', padding: '1.6mm 1.8mm 1.6mm 0' }}>
        <div style={{ width: '2.4mm', alignSelf: 'stretch', background: warna, borderRadius: '0 0.6mm 0.6mm 0', flex: 'none' }} />
        <QRCodeSVG value={QR_MAP(map.kode_map)} level="M" style={{ width: '22mm', height: '22mm', flex: 'none' }} />
        <div style={{ minWidth: 0, flex: 1, lineHeight: 1.18, color: '#06284d' }}>
          <div style={{ fontSize: '1.7mm', letterSpacing: '0.1em', fontWeight: 800, color: '#c2621c', whiteSpace: 'nowrap' }}>BLUEBOOK · KCP TELIHAN</div>
          <div style={{ fontSize: '2.1mm', fontWeight: 800, color: warna, marginTop: '0.8mm', whiteSpace: 'nowrap' }}>
            {map.lunas ? 'LUNAS' : (map.jenis_laci || '').toUpperCase()}
          </div>
          <div style={{ fontSize: '1.8mm', color: '#334155', marginTop: '0.5mm', whiteSpace: 'nowrap' }}>
            Akad {akad ? `${akad.slice(8, 10)}/${akad.slice(5, 7)}/${akad.slice(0, 4)}` : '—'}
          </div>
          <div className="font-mono" style={{ fontSize: '1.45mm', color: '#64748b', marginTop: '0.5mm', wordBreak: 'break-all', lineHeight: 1.25 }}>{map.nomor_pk || '—'}</div>
          <div className="font-mono" style={{ fontSize: '2.3mm', fontWeight: 700, marginTop: '0.7mm', whiteSpace: 'nowrap' }}>{map.kode_map}</div>
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------- label laci besar */

const JENIS_LACI_LABEL: Record<string, string> = { produktif: 'PRODUKTIF', konsumtif: 'KONSUMTIF', jaminan: 'JAMINAN', polis: 'POLIS' };

/**
 * Label muka laci ukuran besar, 96 × 50 mm, untuk kertas stiker A4 (10 per
 * lembar). Laci tidak pernah pindah, jadi QR-nya benar selamanya; jenis dan
 * unit dibaca dari isi laci saat dicetak.
 */
export const LabelLaciBesar: React.FC<{ kode: string; jenis?: string; unit?: string; jumlah?: number }> = ({ kode, jenis, unit }) => {
  const u = /^([BJ])(\d+)\.(\d+)$/.exec(kode);
  const khasanah = u?.[1] === 'J';
  const kabinet = u?.[2] ?? '';
  const laci = Number(u?.[3] ?? 0);
  const j = jenis || (khasanah ? 'jaminan' : '');
  const warna = WARNA_JENIS[j] ?? '#0a4d8c';
  return (
    <div style={{ width: '96mm', height: '50mm', background: '#fff', border: '0.25mm dashed #94a3b8', borderRadius: '2.5mm', overflow: 'hidden', display: 'flex', breakInside: 'avoid', color: '#06284d' }}>
      {/* sisi kiri */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{
          height: '11mm', background: warna,
          color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 3mm',
        }}>
          <div style={{ lineHeight: 1.05 }}>
            <div style={{ fontSize: '1.8mm', letterSpacing: '0.16em', fontWeight: 700, opacity: 0.9 }}>{khasanah ? 'KHASANAH' : 'BERKAS KREDIT'}</div>
            <div style={{ fontSize: '3.2mm', fontWeight: 800 }}>{khasanah ? 'Lemari' : 'Kabinet'} {kabinet}</div>
          </div>
          <div style={{ fontSize: '2.6mm', fontWeight: 800, letterSpacing: '0.08em', background: '#ffffff', color: warna, borderRadius: '1mm', padding: '0.8mm 1.8mm' }}>
            {JENIS_LACI_LABEL[j] ?? '—'}
          </div>
        </div>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', padding: '0 3mm', gap: '3mm' }}>
          {/* kabinet mini: laci ini disorot */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.8mm', padding: '1mm', border: '0.35mm solid #cbd5e1', borderRadius: '1mm', flex: 'none' }}>
            {[1, 2, 3, 4].map((n) => (
              <div key={n} style={{ width: '6mm', height: '3.6mm', borderRadius: '0.5mm', background: n === laci ? '#f28a3c' : '#e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <div style={{ width: '2.4mm', height: '0.6mm', borderRadius: '0.3mm', background: n === laci ? '#fff' : '#94a3b8' }} />
              </div>
            ))}
          </div>
          <div style={{ lineHeight: 1 }}>
            <div style={{ fontSize: '2.2mm', letterSpacing: '0.2em', fontWeight: 700, color: '#64748b' }}>LACI</div>
            <div style={{ fontSize: '20mm', fontWeight: 800, letterSpacing: '-0.04em', marginTop: '0.5mm', fontFamily: "'Plus Jakarta Sans', Inter, sans-serif" }}>
              {kabinet}<span style={{ color: '#f28a3c' }}>.</span>{laci}
            </div>
          </div>
        </div>
        <div style={{ height: '7mm', borderTop: '0.25mm solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 3mm' }}>
          <span style={{ fontSize: '1.8mm', letterSpacing: '0.14em', fontWeight: 800, color: '#c2621c' }}>BLUEBOOK · KCP TELIHAN</span>
          {unit && (
            <span style={{ fontSize: '2mm', fontWeight: 800, color: unit === 'meranti' ? '#fff' : '#06284d', background: unit === 'meranti' ? '#f28a3c' : '#e8f0fa', borderRadius: '5mm', padding: '0.5mm 2mm' }}>
              {unit === 'meranti' ? 'MERANTI' : 'TELIHAN'}
            </span>
          )}
        </div>
      </div>
      {/* sisi kanan: QR */}
      <div style={{ width: '34mm', flex: 'none', background: '#f4f7fb', borderLeft: '0.25mm solid #e2e8f0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.2mm' }}>
        <div style={{ background: '#fff', padding: '1.2mm', borderRadius: '1.2mm', boxShadow: '0 0 0 0.25mm #cbd5e1' }}>
          <QRCodeSVG value={QR_LACI(kode)} level="M" style={{ width: '26mm', height: '26mm', display: 'block' }} />
        </div>
        <div style={{ fontSize: '1.9mm', fontWeight: 700 }}>Pindai dengan kamera HP</div>
        <div className="font-mono" style={{ fontSize: '1.6mm', color: '#64748b' }}>bluebook-tlh.my.id</div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------- label kardus */

/**
 * Label kardus berkas lunas, 96 × 50 mm — ditempel di sisi kardus yang
 * menghadap ke luar rak. QR membuka isi kardus di Bluebook.
 */
export const LabelKardus: React.FC<{ kode: string; jumlah: number; dari?: string | null; sampai?: string | null; lokasi?: string | null }> = ({ kode, jumlah, dari, sampai, lokasi }) => (
  <div style={{ width: '96mm', height: '50mm', background: '#fff', border: '0.25mm dashed #94a3b8', borderRadius: '2.5mm', overflow: 'hidden', display: 'flex', breakInside: 'avoid', color: '#06284d' }}>
    <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
      <div style={{ height: '11mm', background: '#475569', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 3mm' }}>
        <div style={{ lineHeight: 1.05 }}>
          <div style={{ fontSize: '1.8mm', letterSpacing: '0.16em', fontWeight: 700, opacity: 0.9 }}>ARSIP BERKAS</div>
          <div style={{ fontSize: '3.2mm', fontWeight: 800 }}>Kredit lunas</div>
        </div>
        <div style={{ fontSize: '2.6mm', fontWeight: 800, background: '#fff', color: '#475569', borderRadius: '1mm', padding: '0.8mm 1.8mm' }}>{jumlah} MAP</div>
      </div>
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', padding: '0 3mm' }}>
        <div style={{ lineHeight: 1 }}>
          <div style={{ fontSize: '2.2mm', letterSpacing: '0.2em', fontWeight: 700, color: '#64748b' }}>KARDUS</div>
          <div style={{ fontSize: '20mm', fontWeight: 800, letterSpacing: '-0.04em', marginTop: '0.5mm', fontFamily: "'Plus Jakarta Sans', Inter, sans-serif" }}>
            {kode.slice(1)}
          </div>
        </div>
        <div style={{ marginLeft: '3mm', fontSize: '2mm', lineHeight: 1.45, color: '#334155' }}>
          {dari && <div>Akad {dari}{sampai && sampai !== dari ? ` – ${sampai}` : ''}</div>}
          {lokasi && <div>{lokasi}</div>}
        </div>
      </div>
      <div style={{ height: '7mm', borderTop: '0.25mm solid #e2e8f0', display: 'flex', alignItems: 'center', padding: '0 3mm' }}>
        <span style={{ fontSize: '1.8mm', letterSpacing: '0.14em', fontWeight: 800, color: '#c2621c' }}>BLUEBOOK · KCP TELIHAN</span>
      </div>
    </div>
    <div style={{ width: '34mm', flex: 'none', background: '#f4f7fb', borderLeft: '0.25mm solid #e2e8f0', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '1.2mm' }}>
      <div style={{ background: '#fff', padding: '1.2mm', borderRadius: '1.2mm', boxShadow: '0 0 0 0.25mm #cbd5e1' }}>
        <QRCodeSVG value={QR_KARDUS(kode)} level="M" style={{ width: '26mm', height: '26mm', display: 'block' }} />
      </div>
      <div style={{ fontSize: '1.9mm', fontWeight: 700 }}>Pindai dengan kamera HP</div>
      <div className="font-mono" style={{ fontSize: '1.6mm', color: '#64748b' }}>bluebook-tlh.my.id</div>
    </div>
  </div>
);
