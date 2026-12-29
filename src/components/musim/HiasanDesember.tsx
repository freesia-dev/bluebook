import React, { useEffect, useRef, useState } from 'react';
import { useTheme } from 'next-themes';
import { cn } from '@/lib/utils';
import { jalankanMusim, kurangiGerakan, useHiasanDesember, type OpsiMusim } from '@/lib/musim-desember';

/**
 * Kanvas animasi yang memenuhi elemen induknya (induk harus `relative`).
 * Tidak menangkap klik, tidak dibaca pembaca layar.
 */
export const KanvasMusim: React.FC<OpsiMusim & { className?: string }> = ({ salju, kembangApi, gelap, kepadatan, className }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    if (!ref.current) return;
    return jalankanMusim(ref.current, { salju, kembangApi, gelap, kepadatan });
  }, [salju, kembangApi, gelap, kepadatan]);
  return <canvas ref={ref} aria-hidden className={cn('pointer-events-none absolute inset-0 h-full w-full', className)} />;
};

/** Salju yang terus turun di seluruh layar selama Desember. */
export const SaljuLayar: React.FC<{ kepadatan?: number; paksaGelap?: boolean }> = ({ kepadatan = 1, paksaGelap }) => {
  const aktif = useHiasanDesember();
  const { resolvedTheme } = useTheme();
  if (!aktif) return null;
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[45]">
      <KanvasMusim salju kembangApi={false} gelap={paksaGelap ?? resolvedTheme === 'dark'} kepadatan={kepadatan} />
    </div>
  );
};

/** Kembang api di dalam satu bagian berlatar gelap (panel login, hero landing). */
export const KembangApiBagian: React.FC<{ terang?: boolean }> = ({ terang = false }) => {
  const aktif = useHiasanDesember();
  if (!aktif) return null;
  return <KanvasMusim salju={false} kembangApi gelap={!terang} />;
};

/* --------------------------------------------------------------------------
 * Kembang api saat Bluebook didiamkan
 * -------------------------------------------------------------------------- */

const DIAM_DETIK = 15;
const AKTIVITAS = ['pointermove', 'pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'] as const;

/** Jangan muncul saat orang sedang mengetik atau ada jendela dialog terbuka. */
const sedangSibuk = () => {
  if (document.hidden) return true;
  const el = document.activeElement as HTMLElement | null;
  if (el && (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName))) return true;
  return !!document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');
};

export const KembangApiIstirahat: React.FC = () => {
  const aktif = useHiasanDesember();
  const [tampil, setTampil] = useState(false);
  const [jam, setJam] = useState(() => new Date());

  useEffect(() => {
    if (!aktif) { setTampil(false); return; }
    let diam = 0;
    const reset = () => { diam = 0; setTampil(false); };
    AKTIVITAS.forEach((ev) => window.addEventListener(ev, reset, { passive: true, capture: true }));
    const id = window.setInterval(() => {
      if (sedangSibuk()) { diam = 0; return; }
      diam += 1;
      if (diam >= DIAM_DETIK) { setJam(new Date()); setTampil(true); }
    }, 1000);
    const sembunyi = () => { if (document.hidden) reset(); };
    document.addEventListener('visibilitychange', sembunyi);
    return () => {
      AKTIVITAS.forEach((ev) => window.removeEventListener(ev, reset, { capture: true }));
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', sembunyi);
    };
  }, [aktif]);

  // jam & hitung mundur diperbarui tiap 20 detik selama tampil
  useEffect(() => {
    if (!tampil) return;
    const id = window.setInterval(() => setJam(new Date()), 20_000);
    return () => window.clearInterval(id);
  }, [tampil]);

  if (!aktif) return null;

  const tahunDepan = jam.getFullYear() + 1;
  const sisa = new Date(tahunDepan, 0, 1).getTime() - jam.getTime();
  const hari = Math.floor(sisa / 86_400_000);
  const j = Math.floor(sisa / 3_600_000) % 24;
  const m = Math.floor(sisa / 60_000) % 60;

  return (
    <div aria-hidden className={cn(
      'pointer-events-none fixed inset-0 z-[60] transition-opacity duration-700',
      tampil ? 'opacity-100' : 'opacity-0',
    )}>
      {tampil && (
        <>
          <div className="absolute inset-0" style={{ background: 'radial-gradient(ellipse at 50% 110%, rgba(10,78,138,.82), rgba(4,20,40,.9) 70%)' }} />
          {!kurangiGerakan() && <KanvasMusim salju kembangApi gelap kepadatan={0.8} />}
          <div className="absolute left-1/2 top-[16%] -translate-x-1/2 text-center text-white">
            <div className="font-display text-6xl sm:text-8xl font-bold tabular-nums leading-none tracking-tight">
              {jam.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}
            </div>
            <div className="mt-2 text-sm sm:text-base text-white/75">
              {jam.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
            </div>
            <div className="mt-5 inline-flex flex-wrap justify-center gap-x-2 rounded-full border border-white/20 bg-white/10 px-4 py-2 text-sm">
              Menuju {tahunDepan}
              <b className="tabular-nums text-[#f6d98b]">{hari} hari {j} jam {m} menit</b>
            </div>
          </div>
          <p className="absolute inset-x-0 bottom-8 text-center text-sm text-white/60">Gerakkan mouse atau ketuk layar untuk kembali bekerja</p>
        </>
      )}
    </div>
  );
};
