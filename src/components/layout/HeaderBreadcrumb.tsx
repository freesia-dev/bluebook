import React, { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home } from 'lucide-react';
import { halamanDariPath } from '@/lib/navigasi';

/**
 * Jejak halaman di header: "Bluebook / <kelompok> / <menu> / <halaman>".
 * Diambil dari src/lib/navigasi.ts — sumber yang sama dengan sidebar dan
 * pencarian — jadi bentuknya seragam di semua halaman. Sekalian mengatur
 * judul tab browser.
 */
export const HeaderBreadcrumb: React.FC = () => {
  const { pathname } = useLocation();
  const halaman = halamanDariPath(pathname);
  const diDashboard = pathname === '/' || pathname === '/dashboard';

  useEffect(() => {
    document.title = halaman && !diDashboard ? `${halaman.label} · Bluebook Telihan` : 'Bluebook Telihan';
  }, [halaman?.label, diDashboard]); // eslint-disable-line react-hooks/exhaustive-deps

  const potongan = halaman
    ? [halaman.seksi, ...(halaman.grup !== halaman.seksi && halaman.grup !== halaman.label ? [halaman.grup] : []), halaman.label]
    : [];

  return (
    <nav aria-label="Jejak halaman" className="hidden min-w-0 items-center gap-1.5 text-sm text-muted-foreground lg:flex">
      <Link to="/dashboard" className="flex shrink-0 items-center gap-1.5 rounded px-1 transition-colors hover:text-foreground">
        <Home className="h-4 w-4" aria-hidden />
        <span className="font-medium">Bluebook</span>
      </Link>
      {!diDashboard &&
        potongan.map((p, i) => (
          <React.Fragment key={`${p}-${i}`}>
            <span aria-hidden className="text-muted-foreground/50">/</span>
            <span
              className={i === potongan.length - 1 ? 'truncate font-semibold text-foreground' : 'shrink-0 truncate'}
              aria-current={i === potongan.length - 1 ? 'page' : undefined}
            >
              {p}
            </span>
          </React.Fragment>
        ))}
    </nav>
  );
};

export default HeaderBreadcrumb;
