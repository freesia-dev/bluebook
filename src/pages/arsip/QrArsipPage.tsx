import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { bacaQR, labelTempat, namaKabinet } from '@/lib/arsip';
import logoImage from '@/assets/logo_bluebook.png';
import { Loader2, LogIn, ShieldCheck } from 'lucide-react';

/**
 * Tujuan QR label arsip: /q/BB-LACI-B1.3, /q/BB-M-XXXXXX, /q/BB-KRD-K4.
 *
 * Halaman ini publik tapi TIDAK menampilkan data apa pun dari database.
 * - Sudah login → langsung dialihkan ke laci / map / kardus.
 * - Belum login → halaman petunjuk + tombol masuk (kembali ke sini setelahnya).
 */
const QrArsipPage: React.FC = () => {
  const { kode = '' } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, isLoading, peranSiap } = useAuth();
  const isi = bacaQR(kode);
  const [galat, setGalat] = useState<string | null>(null);

  useEffect(() => {
    if (!isi || isLoading || !isAuthenticated || !peranSiap) return;
    if (isi.jenis === 'laci') { navigate(`/arsip/laci/${isi.kode}`, { replace: true }); return; }
    if (isi.jenis === 'kardus') { navigate(`/arsip/kardus/${isi.kode}`, { replace: true }); return; }
    // map: cari id-nya dulu (butuh login, jadi aman)
    (async () => {
      const { data, error } = await (supabase as any)
        .from('arsip_berkas').select('id, kode_laci, jenis_laci').eq('kode_map', isi.kode).maybeSingle();
      if (error || !data) { setGalat(`Kode ${isi.kode} tidak ditemukan di arsip.`); return; }
      if (data.jenis_laci === 'polis') navigate(`/arsip/polis?map=${data.id}`, { replace: true });
      else navigate(`/arsip/map/${data.id}`, { replace: true });
    })();
  }, [isi?.jenis, isi?.kode, isLoading, isAuthenticated, peranSiap, navigate]); // eslint-disable-line react-hooks/exhaustive-deps

  const menunggu = isLoading || (isAuthenticated && !galat && !!isi);

  let judulLabel = 'Label arsip';
  let nama = '';
  let sub = '';
  let pesan = 'Isi arsip hanya bisa dilihat pegawai KCP Telihan yang sudah masuk ke Bluebook.';
  if (isi?.jenis === 'laci') {
    judulLabel = 'Label arsip internal';
    nama = labelTempat(isi.kode);
    sub = namaKabinet(isi.kode);
  } else if (isi?.jenis === 'kardus') {
    judulLabel = 'Label arsip internal';
    nama = labelTempat(isi.kode);
    sub = 'Kardus berkas lunas';
  } else if (isi?.jenis === 'map') {
    judulLabel = 'Dokumen milik bank';
    nama = 'Map arsip kredit';
    sub = 'Bankaltimtara KCP Telihan';
    pesan = 'Kalau map ini ditemukan di luar kantor, mohon dikembalikan ke Bankaltimtara KCP Telihan, Bontang.';
  }

  return (
    <div className="min-h-[100dvh] bg-[linear-gradient(180deg,#05284a_0_220px,hsl(var(--background))_220px)] px-4 pt-[calc(1.5rem+env(safe-area-inset-top))] pb-8">
      <div className="mx-auto max-w-sm">
        <div className="flex items-center gap-3 text-white">
          <img src={logoImage} alt="" className="h-10 w-10 object-contain" />
          <div>
            <div className="font-display font-bold text-lg leading-tight">Bluebook Telihan</div>
            <div className="text-xs text-white/70">Bankaltimtara KCP Telihan</div>
          </div>
        </div>

        <div className="mt-10 rounded-2xl bg-card p-5 shadow-xl border">
          {menunggu ? (
            <div className="py-8 flex flex-col items-center gap-3 text-sm text-muted-foreground">
              <Loader2 className="w-7 h-7 animate-spin text-primary" />
              {isAuthenticated ? `Membuka ${nama || 'arsip'}…` : 'Memeriksa…'}
            </div>
          ) : !isi ? (
            <div className="py-4 text-sm">
              <p className="font-semibold">QR tidak dikenal.</p>
              <p className="text-muted-foreground mt-1">Kode ini bukan label arsip Bluebook.</p>
            </div>
          ) : (
            <>
              <div className="text-[11px] font-extrabold tracking-[0.14em] uppercase text-[#c2621c]">{judulLabel}</div>
              <div className="font-display text-3xl font-bold text-primary mt-1">{nama}</div>
              <div className="text-sm text-muted-foreground">{sub}</div>
              <p className="text-sm mt-4 leading-relaxed">{galat ?? pesan}</p>
              {!isAuthenticated && (
                <Link
                  to={`/login?lanjut=${encodeURIComponent(`/q/${kode}`)}`}
                  className="mt-5 flex h-11 items-center justify-center gap-2 rounded-xl bg-primary text-primary-foreground font-semibold"
                >
                  <LogIn className="w-4 h-4" /> {isi.jenis === 'map' ? 'Pegawai: masuk untuk melihat' : 'Masuk ke Bluebook'}
                </Link>
              )}
              {isAuthenticated && galat && (
                <Link to="/arsip" className="mt-5 flex h-11 items-center justify-center rounded-xl border font-semibold">Ke Peta Kabinet</Link>
              )}
            </>
          )}
        </div>

        <p className="mt-6 flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="w-4 h-4 shrink-0" />
          Label ini hanya berisi kode. Tanpa masuk ke Bluebook, tidak ada data nasabah yang bisa dilihat.
        </p>
      </div>
    </div>
  );
};

export default QrArsipPage;
