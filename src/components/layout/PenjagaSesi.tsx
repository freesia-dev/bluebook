import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import logoImage from '@/assets/logo_bluebook.png';
import { ambilKeluarSengaja } from '@/lib/sesi';

/**
 * Keluar sengaja (klik "Keluar" / logout otomatis) → ke /login tanpa tujuan.
 * Sesi tidak ada saat membuka/me-refresh halaman → ke /login?lanjut=<alamat>
 * supaya setelah masuk pengguna kembali ke halaman yang tadi dibuka.
 */

/** Status sesi yang aman dipakai penjaga rute: jangan memutuskan apa pun selama 'memuat'. */
export const useStatusSesi = (): 'memuat' | 'masuk' | 'keluar' => {
  const { isLoading, session, peranSiap, isAuthenticated } = useAuth();
  if (isLoading) return 'memuat';
  if (session && !peranSiap) return 'memuat';
  return isAuthenticated ? 'masuk' : 'keluar';
};

export const LayarMemeriksaSesi: React.FC = () => (
  <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background" role="status" aria-live="polite">
    <img src={logoImage} alt="" className="h-12 w-12 object-contain" />
    <div className="h-1 w-32 overflow-hidden rounded-full bg-muted">
      <div className="h-full w-1/2 animate-[sesi_1.1s_ease-in-out_infinite] rounded-full bg-primary motion-reduce:animate-none" />
    </div>
    <p className="text-sm text-muted-foreground">Memeriksa sesi…</p>
  </div>
);

/** Arahkan ke halaman login sambil membawa alamat yang sedang dibuka. */
export const KeLogin: React.FC = () => {
  const location = useLocation();
  if (ambilKeluarSengaja()) {
    return <Navigate to="/login" replace />;
  }
  const alamat = `${location.pathname}${location.search}${location.hash}`;
  const tujuan = alamat && alamat !== '/' && alamat !== '/login' ? `?lanjut=${encodeURIComponent(alamat)}` : '';
  return <Navigate to={`/login${tujuan}`} replace />;
};

/** Untuk halaman di luar MainLayout yang tetap butuh login. */
export const PenjagaSesi: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const status = useStatusSesi();
  if (status === 'memuat') return <LayarMemeriksaSesi />;
  if (status === 'keluar') return <KeLogin />;
  return <>{children}</>;
};
