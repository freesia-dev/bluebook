// Kamera Lokasi — alat bantu menggambar cap (lokasi, waktu, peta mini) di foto.
// Peta mini dari ubin OpenStreetMap, alamat dari Nominatim (OSM). Keduanya
// gratis untuk pemakaian ringan seperti ini.

export interface Posisi {
  lat: number;
  lon: number;
  akurasi: number;
}

export interface Alamat {
  /** baris besar, mis. "Telihan, Bontang Barat" */
  judul: string;
  /** alamat lengkap satu baris */
  lengkap: string;
}

// ------------------------------------------------------------------ waktu
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

export const zonaWaktu = (d = new Date()) => {
  const menit = -d.getTimezoneOffset();
  if (menit === 420) return 'WIB';
  if (menit === 480) return 'WITA';
  if (menit === 540) return 'WIT';
  const j = menit / 60;
  return `GMT${j >= 0 ? '+' : ''}${j}`;
};

const dua = (n: number) => String(n).padStart(2, '0');

export const teksWaktu = (d = new Date()) =>
  `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()} · ${dua(d.getHours())}:${dua(d.getMinutes())}:${dua(d.getSeconds())} ${zonaWaktu(d)}`;

export const namaBerkas = (d = new Date()) =>
  `BB-Lokasi-${d.getFullYear()}${dua(d.getMonth() + 1)}${dua(d.getDate())}-${dua(d.getHours())}${dua(d.getMinutes())}${dua(d.getSeconds())}.jpg`;

export const teksKoordinat = (p: Posisi) =>
  `Lat ${p.lat.toFixed(6)}°  Long ${p.lon.toFixed(6)}°`;

// ------------------------------------------------------------------ alamat
export async function ambilAlamat(p: Posisi, sinyal?: AbortSignal): Promise<Alamat | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=18&addressdetails=1&accept-language=id&lat=${p.lat}&lon=${p.lon}`;
  const res = await fetch(url, { signal: sinyal, headers: { Accept: 'application/json' } });
  if (!res.ok) return null;
  const j = (await res.json()) as { display_name?: string; address?: Record<string, string> };
  const a = j.address || {};
  const kecil = a.village || a.suburb || a.neighbourhood || a.quarter || a.hamlet || '';
  const sedang = a.city_district || a.district || a.municipality || a.county || '';
  const kota = a.city || a.town || a.regency || a.state_district || '';
  const judul = [kecil, sedang, kota].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i).slice(0, 3).join(', ') || kota || 'Lokasi';
  const lengkap = (j.display_name || '').replace(/,\s*Indonesia$/, '').replace(/,\s*\d{5}(?=,|$)/, '');
  return { judul, lengkap };
}

// ------------------------------------------------------------------ peta mini
const UKURAN_UBIN = 256;

const muatGambar = (src: string) =>
  new Promise<HTMLImageElement>((ok, gagal) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => ok(img);
    img.onerror = gagal;
    img.src = src;
  });

/**
 * Gambar peta mini persegi berpusat di posisi, dengan penanda. Mengembalikan
 * canvas siap ditempel ke foto, atau null kalau ubin gagal dimuat (offline).
 */
export async function buatPetaMini(p: Posisi, sisi = 512, zoom = 17): Promise<HTMLCanvasElement | null> {
  const n = 2 ** zoom;
  const xf = ((p.lon + 180) / 360) * n;
  const latRad = (p.lat * Math.PI) / 180;
  const yf = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  const skala = sisi / (UKURAN_UBIN * 1.5); // tampilkan ±1,5 ubin
  const px = xf * UKURAN_UBIN;
  const py = yf * UKURAN_UBIN;
  const kiri = px - sisi / skala / 2;
  const atas = py - sisi / skala / 2;
  const tx0 = Math.floor(kiri / UKURAN_UBIN);
  const ty0 = Math.floor(atas / UKURAN_UBIN);
  const tx1 = Math.floor((kiri + sisi / skala) / UKURAN_UBIN);
  const ty1 = Math.floor((atas + sisi / skala) / UKURAN_UBIN);

  const c = document.createElement('canvas');
  c.width = sisi;
  c.height = sisi;
  const g = c.getContext('2d');
  if (!g) return null;
  g.fillStyle = '#e5e7eb';
  g.fillRect(0, 0, sisi, sisi);

  const tugas: Promise<void>[] = [];
  let berhasil = 0;
  for (let tx = tx0; tx <= tx1; tx++) {
    for (let ty = ty0; ty <= ty1; ty++) {
      const x = ((tx % n) + n) % n;
      tugas.push(
        muatGambar(`https://tile.openstreetmap.org/${zoom}/${x}/${ty}.png`)
          .then((img) => {
            g.drawImage(img, (tx * UKURAN_UBIN - kiri) * skala, (ty * UKURAN_UBIN - atas) * skala, UKURAN_UBIN * skala, UKURAN_UBIN * skala);
            berhasil++;
          })
          .catch(() => undefined),
      );
    }
  }
  await Promise.all(tugas);
  if (!berhasil) return null;

  // penanda di tengah
  const cx = sisi / 2;
  const cy = sisi / 2;
  const r = sisi * 0.045;
  g.save();
  g.shadowColor = 'rgba(0,0,0,.35)';
  g.shadowBlur = r * 0.8;
  g.fillStyle = '#e11d48';
  g.beginPath();
  g.arc(cx, cy - r * 1.6, r, Math.PI, 0);
  g.lineTo(cx, cy);
  g.closePath();
  g.fill();
  g.restore();
  g.fillStyle = '#fff';
  g.beginPath();
  g.arc(cx, cy - r * 1.6, r * 0.42, 0, Math.PI * 2);
  g.fill();

  // atribusi wajib OSM, sekecil mungkin
  g.font = `${Math.round(sisi * 0.04)}px Inter, Arial, sans-serif`;
  g.fillStyle = 'rgba(255,255,255,.8)';
  const t = '© OpenStreetMap';
  const w = g.measureText(t).width;
  g.fillRect(sisi - w - sisi * 0.03, sisi - sisi * 0.06, w + sisi * 0.03, sisi * 0.06);
  g.fillStyle = '#334155';
  g.fillText(t, sisi - w - sisi * 0.015, sisi - sisi * 0.017);
  return c;
}

// ------------------------------------------------------------------ cap pada foto
const bungkus = (g: CanvasRenderingContext2D, teks: string, lebar: number, maks: number) => {
  const kata = teks.split(/\s+/);
  const baris: string[] = [];
  let kini = '';
  for (const k of kata) {
    const coba = kini ? `${kini} ${k}` : k;
    if (g.measureText(coba).width > lebar && kini) {
      baris.push(kini);
      kini = k;
      if (baris.length === maks) break;
    } else kini = coba;
  }
  if (baris.length < maks && kini) baris.push(kini);
  if (baris.length === maks && kata.join(' ') !== baris.join(' ')) {
    let akhir = baris[maks - 1];
    while (g.measureText(`${akhir}…`).width > lebar && akhir.length) akhir = akhir.slice(0, -1);
    baris[maks - 1] = `${akhir}…`;
  }
  return baris;
};

/**
 * Tempel cap di bagian bawah foto: peta mini di kiri, lalu nama lokasi,
 * alamat, koordinat, dan waktu. Tidak ada tulisan lain.
 */
export function capFoto(
  foto: HTMLCanvasElement,
  isi: { posisi: Posisi | null; alamat: Alamat | null; waktu: Date; peta: HTMLCanvasElement | null },
) {
  const g = foto.getContext('2d');
  if (!g) return;
  const W = foto.width;
  const H = foto.height;
  const dasar = Math.min(W, H);
  const pad = dasar * 0.028;
  const tinggi = dasar * 0.27;
  const y0 = H - tinggi - pad;
  const rr = dasar * 0.018;

  // panel teks gelap transparan
  const px = pad + (isi.peta ? tinggi + pad * 0.6 : 0);
  const pw = W - pad - px;
  const kotak = (x: number, w: number) => {
    g.beginPath();
    if (g.roundRect) g.roundRect(x, y0, w, tinggi, rr);
    else g.rect(x, y0, w, tinggi);
  };
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.5)';
  kotak(px, pw);
  g.fill();
  g.restore();

  if (isi.peta) {
    g.save();
    kotak(pad, tinggi);
    g.clip();
    g.drawImage(isi.peta, pad, y0, tinggi, tinggi);
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.85)';
    g.lineWidth = Math.max(2, dasar * 0.003);
    kotak(pad, tinggi);
    g.stroke();
  }

  const tx = px + pad * 0.9;
  const lebar = pw - pad * 1.8;
  let y = y0 + pad * 0.9;
  g.fillStyle = '#fff';
  g.textBaseline = 'top';
  g.shadowColor = 'rgba(0,0,0,.4)';
  g.shadowBlur = dasar * 0.004;

  const fJudul = dasar * 0.037;
  g.font = `700 ${fJudul}px Inter, "Plus Jakarta Sans", Arial, sans-serif`;
  for (const b of bungkus(g, isi.alamat?.judul || (isi.posisi ? 'Lokasi' : 'Lokasi belum terbaca'), lebar, 1)) {
    g.fillText(b, tx, y);
    y += fJudul * 1.2;
  }
  const fIsi = dasar * 0.027;
  g.font = `400 ${fIsi}px Inter, Arial, sans-serif`;
  if (isi.alamat?.lengkap) {
    for (const b of bungkus(g, isi.alamat.lengkap, lebar, 2)) {
      g.fillText(b, tx, y);
      y += fIsi * 1.3;
    }
  }
  if (isi.posisi) {
    g.fillText(teksKoordinat(isi.posisi), tx, y);
    y += fIsi * 1.3;
  }
  g.font = `600 ${fIsi}px Inter, Arial, sans-serif`;
  g.fillText(teksWaktu(isi.waktu), tx, y);
  g.shadowBlur = 0;
}
