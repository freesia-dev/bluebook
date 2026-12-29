// Suasana Desember: salju dan kembang api.
//
// Aktif otomatis setiap bulan Desember (jam perangkat), mati sendiri tanggal
// 1 Januari, dan berulang tiap tahun tanpa perlu diatur. Pengguna bisa
// mematikannya dari menu Tampilan; perangkat dengan "kurangi gerakan" hanya
// mendapat versi diam.

import { useEffect, useState } from 'react';

const KUNCI = 'bluebook-hiasan-desember';
const PERISTIWA = 'bluebook:hiasan-desember';

export const bulanDesember = (d = new Date()) => d.getMonth() === 11;

export const hiasanDimatikan = () => {
  try { return localStorage.getItem(KUNCI) === 'mati'; } catch { return false; }
};

export const setHiasanDesember = (nyala: boolean) => {
  try { localStorage.setItem(KUNCI, nyala ? 'nyala' : 'mati'); } catch { /* abaikan */ }
  window.dispatchEvent(new Event(PERISTIWA));
};

export const kurangiGerakan = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/** true selama Desember dan pengguna tidak mematikannya. */
export const useHiasanDesember = () => {
  const hitung = () => bulanDesember() && !hiasanDimatikan();
  const [aktif, setAktif] = useState(hitung);
  useEffect(() => {
    const segarkan = () => setAktif(hitung());
    window.addEventListener(PERISTIWA, segarkan);
    window.addEventListener('storage', segarkan);
    // cek tiap jam: pergantian bulan saat aplikasi dibiarkan terbuka
    const id = window.setInterval(segarkan, 3_600_000);
    return () => {
      window.removeEventListener(PERISTIWA, segarkan);
      window.removeEventListener('storage', segarkan);
      window.clearInterval(id);
    };
  }, []);
  return aktif;
};

/* ======================================================================= */
/*  Mesin gambar                                                            */
/* ======================================================================= */

export interface OpsiMusim {
  salju: boolean;
  kembangApi: boolean;
  /** latar gelap: kembang api memakai pencampuran cahaya */
  gelap: boolean;
  /** pengali jumlah salju, 1 = normal */
  kepadatan?: number;
}

type Salju = { x: number; y: number; r: number; vy: number; fase: number; ayun: number; a: number; kristal: boolean; putar: number; vPutar: number };
type Roket = { x: number; y: number; vx: number; vy: number; tY: number; w: string; jejak: [number, number][]; bentuk: Bentuk };
type Percik = { x: number; y: number; vx: number; vy: number; hidup: number; susut: number; w: string; kedip: boolean; r: number };
type Bentuk = 'bulat' | 'bintang' | 'hati';

const WARNA_GELAP = ['#f6d98b', '#d9a441', '#f28a3c', '#ffffff', '#7fb3e6', '#5fbf8f'];
const WARNA_TERANG = ['#0a4e8a', '#f28a3c', '#c0392b', '#1d7a52', '#b8860b'];
const WARNA_HATI = ['#ff6b8b', '#ff8fa8', '#e8466a'];

/** Titik-titik keliling bintang lima sudut (satuan, pusat 0,0). */
const titikBintang = (n: number) => {
  const sudut: [number, number][] = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 1 : 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    sudut.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  const hasil: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * 10;
    const k = Math.floor(t);
    const f = t - k;
    const [x1, y1] = sudut[k];
    const [x2, y2] = sudut[(k + 1) % 10];
    hasil.push([x1 + (x2 - x1) * f, y1 + (y2 - y1) * f]);
  }
  return hasil;
};

/** Titik-titik keliling hati (satuan). */
const titikHati = (n: number) => {
  const hasil: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const t = (i / n) * Math.PI * 2;
    const x = 16 * Math.sin(t) ** 3;
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    hasil.push([x / 17, y / 17]);
  }
  return hasil;
};

/**
 * Jalankan animasi di sebuah kanvas. Mengembalikan fungsi untuk menghentikan.
 * Kanvas mengikuti ukuran elemen induknya.
 */
export const jalankanMusim = (kanvas: HTMLCanvasElement, opsi: OpsiMusim): (() => void) => {
  const ctx = kanvas.getContext('2d');
  if (!ctx) return () => undefined;
  const diam = kurangiGerakan();
  let W = 0;
  let H = 0;

  const salju: Salju[] = [];
  const roket: Roket[] = [];
  const percik: Percik[] = [];
  let jedaRoket = 0.4;

  const buatSalju = (atas: boolean): Salju => {
    const kristal = Math.random() < 0.3;
    return {
      x: Math.random() * W,
      y: atas ? -12 : Math.random() * H,
      r: kristal ? 4 + Math.random() * 3.5 : 1.5 + Math.random() * 2.4,
      vy: 12 + Math.random() * 22,
      fase: Math.random() * 6.28,
      ayun: 8 + Math.random() * 16,
      a: opsi.gelap ? 0.55 + Math.random() * 0.4 : 0.8 + Math.random() * 0.2,
      kristal,
      putar: Math.random() * 6.28,
      vPutar: (Math.random() - 0.5) * 0.8,
    };
  };

  const isiSalju = () => {
    const target = Math.round(Math.min(110, (W * H) / 16000) * (opsi.kepadatan ?? 1));
    while (salju.length < target) salju.push(buatSalju(false));
    salju.length = Math.min(salju.length, target);
  };

  const ukur = () => {
    const induk = kanvas.parentElement;
    const rect = induk ? induk.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    W = Math.max(1, rect.width);
    H = Math.max(1, rect.height);
    kanvas.width = Math.round(W * dpr);
    kanvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    isiSalju();
  };

  const warnaAcak = () => {
    const daftar = opsi.gelap ? WARNA_GELAP : WARNA_TERANG;
    return daftar[Math.floor(Math.random() * daftar.length)];
  };

  const luncur = () => {
    const acak = Math.random();
    const bentuk: Bentuk = acak < 0.4 ? 'bulat' : acak < 0.72 ? 'bintang' : 'hati';
    roket.push({
      x: W * (0.15 + Math.random() * 0.7),
      y: H + 10,
      vx: (Math.random() - 0.5) * 30,
      vy: -Math.sqrt(2 * 160 * H * (0.5 + Math.random() * 0.25)),
      tY: H * (0.15 + Math.random() * 0.3),
      w: bentuk === 'hati' ? WARNA_HATI[Math.floor(Math.random() * WARNA_HATI.length)] : warnaAcak(),
      jejak: [],
      bentuk,
    });
  };

  const ledak = (r: Roket) => {
    const skala = Math.min(W, H) * (0.12 + Math.random() * 0.06);
    if (r.bentuk === 'bulat') {
      const n = 80 + Math.floor(Math.random() * 40);
      const kuat = skala * 1.7;
      const kedua = Math.random() < 0.4 ? warnaAcak() : r.w;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.random() * 0.1;
        const v = kuat * (0.55 + Math.random() * 0.45);
        percik.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, hidup: 1, susut: 0.4 + Math.random() * 0.3, w: i % 2 ? r.w : kedua, kedip: Math.random() < 0.3, r: 2 });
      }
      return;
    }
    // bintang & hati: kecepatan tiap percik = titik di bentuknya, jadi bentuk
    // itu "mengembang" dari pusat ledakan dan terbaca jelas
    const titik = r.bentuk === 'bintang' ? titikBintang(90) : titikHati(90);
    const kuat = skala * 1.6;
    for (const [px, py] of titik) {
      percik.push({ x: r.x, y: r.y, vx: px * kuat, vy: py * kuat, hidup: 1, susut: 0.42 + Math.random() * 0.12, w: r.w, kedip: Math.random() < 0.15, r: 2.2 });
    }
    // sedikit percik dalam supaya terisi
    for (let i = 0; i < 18; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = kuat * 0.35 * Math.random();
      percik.push({ x: r.x, y: r.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, hidup: 0.8, susut: 0.6, w: opsi.gelap ? '#ffffff' : r.w, kedip: true, r: 1.5 });
    }
  };

  const gambarKristal = (s: Salju, x: number) => {
    ctx.save();
    ctx.translate(x, s.y);
    ctx.rotate(s.putar);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const cx = Math.cos(a) * s.r;
      const cy = Math.sin(a) * s.r;
      ctx.moveTo(0, 0);
      ctx.lineTo(cx, cy);
      // ranting kecil
      const bx = Math.cos(a) * s.r * 0.6;
      const by = Math.sin(a) * s.r * 0.6;
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a + 0.7) * s.r * 0.3, by + Math.sin(a + 0.7) * s.r * 0.3);
      ctx.moveTo(bx, by);
      ctx.lineTo(bx + Math.cos(a - 0.7) * s.r * 0.3, by + Math.sin(a - 0.7) * s.r * 0.3);
    }
    if (!opsi.gelap) {
      // garis bayangan tipis supaya terlihat di latar terang
      ctx.strokeStyle = 'rgba(10,78,138,0.55)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
    }
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  };

  const gambarSalju = (dt: number) => {
    for (const s of salju) {
      s.y += s.vy * dt;
      s.fase += dt * 0.9;
      s.putar += s.vPutar * dt;
      if (s.y > H + 10) Object.assign(s, buatSalju(true));
      const x = s.x + Math.sin(s.fase) * s.ayun;
      ctx.globalAlpha = s.a;
      if (s.kristal) { gambarKristal(s, x); continue; }
      ctx.beginPath();
      ctx.arc(x, s.y, s.r, 0, 6.283);
      ctx.fillStyle = opsi.gelap ? '#ffffff' : '#eef5fc';
      ctx.fill();
      if (!opsi.gelap) {
        // di latar terang butiran putih tak terlihat: beri tepi biru tipis
        ctx.strokeStyle = 'rgba(10,78,138,0.5)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
  };

  const gambarKembangApi = (dt: number) => {
    jedaRoket -= dt;
    if (jedaRoket <= 0 && roket.length < 3) { luncur(); jedaRoket = 0.8 + Math.random() * 1.4; }
    if (opsi.gelap) ctx.globalCompositeOperation = 'lighter';
    for (let i = roket.length - 1; i >= 0; i--) {
      const r = roket[i];
      r.jejak.push([r.x, r.y]);
      if (r.jejak.length > 10) r.jejak.shift();
      r.x += r.vx * dt;
      r.y += r.vy * dt;
      r.vy += 160 * dt;
      ctx.strokeStyle = r.w;
      ctx.lineWidth = 2;
      ctx.globalAlpha = 0.8;
      ctx.beginPath();
      r.jejak.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.lineTo(r.x, r.y);
      ctx.stroke();
      if (r.y <= r.tY || r.vy >= -20) { ledak(r); roket.splice(i, 1); }
    }
    for (let i = percik.length - 1; i >= 0; i--) {
      const p = percik[i];
      p.vx *= 1 - 1.4 * dt;
      p.vy = p.vy * (1 - 1.4 * dt) + 40 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.hidup -= p.susut * dt;
      if (p.hidup <= 0) { percik.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, p.hidup) * (p.kedip && Math.random() < 0.3 ? 0.35 : 1);
      ctx.fillStyle = p.w;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, 6.283);
      ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
  };

  let idRaf = 0;
  let akhir = performance.now();
  let berjalan = true;

  const putar = (t: number) => {
    if (!berjalan) return;
    idRaf = requestAnimationFrame(putar);
    const dt = (t - akhir) / 1000;
    if (dt < 1 / 50) return; // ±50 fps cukup, hemat baterai
    akhir = t;
    const d = Math.min(0.05, dt);
    ctx.clearRect(0, 0, W, H);
    if (opsi.salju) gambarSalju(d);
    if (opsi.kembangApi) gambarKembangApi(d);
  };

  ukur();
  const ro = typeof ResizeObserver !== 'undefined' && kanvas.parentElement ? new ResizeObserver(ukur) : null;
  if (ro && kanvas.parentElement) ro.observe(kanvas.parentElement);
  else window.addEventListener('resize', ukur);

  const saatTersembunyi = () => {
    if (document.hidden) { berjalan = false; cancelAnimationFrame(idRaf); }
    else if (!diam && !berjalan) { berjalan = true; akhir = performance.now(); idRaf = requestAnimationFrame(putar); }
  };
  document.addEventListener('visibilitychange', saatTersembunyi);

  if (diam) {
    // versi diam: satu bingkai salju saja
    berjalan = false;
    if (opsi.salju) gambarSalju(0);
  } else {
    idRaf = requestAnimationFrame(putar);
  }

  return () => {
    berjalan = false;
    cancelAnimationFrame(idRaf);
    document.removeEventListener('visibilitychange', saatTersembunyi);
    if (ro) ro.disconnect();
    else window.removeEventListener('resize', ukur);
    ctx.clearRect(0, 0, W, H);
  };
};
