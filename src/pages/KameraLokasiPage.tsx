import { useStatusSesi, KeLogin } from '@/components/layout/PenjagaSesi';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, Loader2, LocateFixed, RefreshCw, RotateCcw, Share2, SwitchCamera } from 'lucide-react';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';
import { downloadBlob } from '@/lib/download';
import {
  ambilAlamat, buatPetaMini, capFoto, namaBerkas, teksKoordinat, teksWaktu,
  type Alamat, type Posisi,
} from '@/lib/kamera-lokasi';

/** Jarak kasar dua titik (meter) — untuk memutuskan perlu ambil alamat/peta baru. */
const jarak = (a: Posisi, b: Posisi) => {
  const R = 6371000;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const x = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
};

/**
 * Kamera Lokasi — fitur tersembunyi khusus admin (tidak ada di sidebar).
 * Dibuka dari /konfigurasi/kamera, Ctrl+K "kamera", atau ketuk logo
 * Bluebook di sidebar 5 kali. Foto diberi cap: lokasi, waktu, peta mini.
 */
const KameraLokasiPage: React.FC = () => {
  const { isAuthenticated, isAdmin, peranSiap } = useAuth();
  const statusSesi = useStatusSesi();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [hadap, setHadap] = useState<'environment' | 'user'>('environment');
  const [kameraGagal, setKameraGagal] = useState<string | null>(null);
  const [posisi, setPosisi] = useState<Posisi | null>(null);
  const [gpsGagal, setGpsGagal] = useState<string | null>(null);
  const [alamat, setAlamat] = useState<Alamat | null>(null);
  const [peta, setPeta] = useState<HTMLCanvasElement | null>(null);
  const [petaUrl, setPetaUrl] = useState<string | null>(null);
  const [kini, setKini] = useState(new Date());
  const [hasil, setHasil] = useState<{ url: string; blob: Blob; nama: string } | null>(null);
  const [memotret, setMemotret] = useState(false);
  const acuanRef = useRef<Posisi | null>(null);

  // ------------------------------------------------------------------ jam
  useEffect(() => {
    const t = window.setInterval(() => setKini(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);

  // ------------------------------------------------------------------ kamera
  const nyalakanKamera = useCallback(async () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    setKameraGagal(null);
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: hadap }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      });
      streamRef.current = s;
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        await videoRef.current.play().catch(() => undefined);
      }
    } catch (e) {
      setKameraGagal(e instanceof Error && e.name === 'NotAllowedError' ? 'Izin kamera ditolak. Izinkan kamera di pengaturan browser lalu muat ulang.' : 'Kamera tidak bisa dibuka di perangkat ini.');
    }
  }, [hadap]);

  useEffect(() => {
    if (!isAdmin || hasil) return;
    void nyalakanKamera();
    return () => streamRef.current?.getTracks().forEach((t) => t.stop());
  }, [isAdmin, hasil, nyalakanKamera]);

  // ------------------------------------------------------------------ GPS
  useEffect(() => {
    if (!isAdmin) return;
    if (!('geolocation' in navigator)) {
      setGpsGagal('Perangkat tidak mendukung GPS.');
      return;
    }
    const id = navigator.geolocation.watchPosition(
      (p) => {
        setGpsGagal(null);
        setPosisi({ lat: p.coords.latitude, lon: p.coords.longitude, akurasi: p.coords.accuracy });
      },
      (e) => setGpsGagal(e.code === 1 ? 'Izin lokasi ditolak. Izinkan lokasi lalu muat ulang.' : 'Lokasi belum terbaca. Pastikan GPS menyala.'),
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 20000 },
    );
    return () => navigator.geolocation.clearWatch(id);
  }, [isAdmin]);

  // alamat & peta hanya diambil ulang kalau pindah lebih dari 25 m
  useEffect(() => {
    if (!posisi) return;
    if (acuanRef.current && jarak(acuanRef.current, posisi) < 25) return;
    acuanRef.current = posisi;
    const ac = new AbortController();
    ambilAlamat(posisi, ac.signal).then((a) => a && setAlamat(a)).catch(() => undefined);
    buatPetaMini(posisi).then((c) => {
      if (ac.signal.aborted) return;
      setPeta(c);
      try {
        setPetaUrl(c ? c.toDataURL('image/png') : null);
      } catch {
        setPetaUrl(null);
      }
    });
    return () => ac.abort();
  }, [posisi]);

  // ------------------------------------------------------------------ potret
  const potret = async () => {
    const v = videoRef.current;
    if (!v || !v.videoWidth) return;
    setMemotret(true);
    try {
      const c = document.createElement('canvas');
      c.width = v.videoWidth;
      c.height = v.videoHeight;
      const g = c.getContext('2d')!;
      if (hadap === 'user') {
        g.translate(c.width, 0);
        g.scale(-1, 1);
      }
      g.drawImage(v, 0, 0, c.width, c.height);
      g.setTransform(1, 0, 0, 1, 0, 0);
      const waktu = new Date();
      capFoto(c, { posisi, alamat, waktu, peta });
      const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.92));
      if (!blob) throw new Error('Gagal membuat foto');
      setHasil({ url: URL.createObjectURL(blob), blob, nama: namaBerkas(waktu) });
      streamRef.current?.getTracks().forEach((t) => t.stop());
    } catch (e) {
      toast.error('Foto gagal diambil', { description: e instanceof Error ? e.message : undefined });
    } finally {
      setMemotret(false);
    }
  };

  const ulangi = () => {
    if (hasil) URL.revokeObjectURL(hasil.url);
    setHasil(null);
  };

  const bagikan = async () => {
    if (!hasil) return;
    const file = new File([hasil.blob], hasil.nama, { type: 'image/jpeg' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] });
      else downloadBlob(hasil.blob, hasil.nama);
    } catch {
      /* dibatalkan */
    }
  };

  // ------------------------------------------------------------------ penjaga
  if (statusSesi === 'memuat' || !peranSiap) {
    return <div className="flex h-[100dvh] items-center justify-center bg-black text-white"><Loader2 className="h-6 w-6 animate-spin" /></div>;
  }
  if (!isAuthenticated) return <KeLogin />;
  if (!isAdmin) return <Navigate to="/dashboard" replace />;

  const tombolBulat = 'flex h-11 w-11 items-center justify-center rounded-full bg-black/45 text-white backdrop-blur active:scale-95';

  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-black text-white">
      {/* layar */}
      <div className="relative flex-1 overflow-hidden">
        {hasil ? (
          <img src={hasil.url} alt="Hasil foto" className="h-full w-full object-contain" />
        ) : (
          <>
            <video ref={videoRef} playsInline muted autoPlay className={`h-full w-full object-cover ${hadap === 'user' ? '-scale-x-100' : ''}`} />
            {kameraGagal && <div className="absolute inset-0 flex items-center justify-center p-8 text-center text-sm">{kameraGagal}</div>}

            {/* pratinjau cap */}
            <div className="pointer-events-none absolute inset-x-3 bottom-3 flex gap-2">
              {petaUrl && <img src={petaUrl} alt="" className="h-[92px] w-[92px] flex-none rounded-xl border-2 border-white/85 object-cover shadow-lg" />}
              <div className="min-w-0 flex-1 rounded-xl bg-black/50 px-3 py-2 leading-snug">
                <div className="truncate text-[15px] font-bold">{alamat?.judul || (posisi ? 'Lokasi' : 'Mencari lokasi…')}</div>
                {alamat?.lengkap && <div className="line-clamp-2 text-[11px] text-white/90">{alamat.lengkap}</div>}
                {posisi && <div className="text-[11px] text-white/90">{teksKoordinat(posisi)}</div>}
                <div className="text-[11px] font-semibold">{teksWaktu(kini)}</div>
              </div>
            </div>
          </>
        )}

        {/* atas */}
        <div className="absolute inset-x-0 top-0 flex items-center gap-2 p-3 pt-[max(12px,env(safe-area-inset-top))]">
          <button type="button" className={tombolBulat} onClick={() => navigate(-1)} aria-label="Kembali"><ArrowLeft className="h-5 w-5" /></button>
          {!hasil && (
            <span className={`ml-auto flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold backdrop-blur ${posisi ? 'bg-emerald-500/80' : 'bg-black/45'}`}>
              <LocateFixed className="h-3.5 w-3.5" />
              {gpsGagal ? 'GPS mati' : posisi ? `±${Math.round(posisi.akurasi)} m` : 'Mencari GPS…'}
            </span>
          )}
        </div>
        {gpsGagal && !hasil && <div className="absolute inset-x-3 top-16 rounded-xl bg-red-600/85 px-3 py-2 text-xs">{gpsGagal}</div>}
      </div>

      {/* bawah */}
      <div className="flex items-center justify-around bg-black px-6 py-5 pb-[max(20px,env(safe-area-inset-bottom))]">
        {hasil ? (
          <>
            <button type="button" onClick={ulangi} className="flex flex-col items-center gap-1 text-xs"><span className={tombolBulat}><RotateCcw className="h-5 w-5" /></span>Ulangi</button>
            <button type="button" onClick={() => downloadBlob(hasil.blob, hasil.nama)} className="flex flex-col items-center gap-1 text-xs">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-black"><Download className="h-7 w-7" /></span>Simpan
            </button>
            <button type="button" onClick={() => void bagikan()} className="flex flex-col items-center gap-1 text-xs"><span className={tombolBulat}><Share2 className="h-5 w-5" /></span>Bagikan</button>
          </>
        ) : (
          <>
            <button type="button" onClick={() => { acuanRef.current = null; if (posisi) setPosisi({ ...posisi }); }} className={tombolBulat} aria-label="Muat ulang lokasi"><RefreshCw className="h-5 w-5" /></button>
            <button
              type="button"
              onClick={() => void potret()}
              disabled={memotret || !!kameraGagal}
              aria-label="Ambil foto"
              className="flex h-[74px] w-[74px] items-center justify-center rounded-full border-4 border-white/90 disabled:opacity-50"
            >
              <span className="h-[58px] w-[58px] rounded-full bg-white transition active:scale-90">{memotret && <Loader2 className="m-auto mt-4 h-6 w-6 animate-spin text-black" />}</span>
            </button>
            <button type="button" onClick={() => setHadap((h) => (h === 'environment' ? 'user' : 'environment'))} className={tombolBulat} aria-label="Ganti kamera"><SwitchCamera className="h-5 w-5" /></button>
          </>
        )}
      </div>
    </div>
  );
};

export default KameraLokasiPage;
