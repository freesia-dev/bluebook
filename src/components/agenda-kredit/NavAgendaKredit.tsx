import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { NAVIGASI } from '@/lib/navigasi';

/**
 * Pindah cepat antar-buku Agenda Kredit. Tiap buku tetap halaman & datanya
 * sendiri (tidak digabung), tapi dikelompokkan per unit supaya jelas data
 * mana milik siapa:
 *   Semua unit : Agenda Kredit, Nomor Loan
 *   Telihan    : SPPK, PK, KK & MPAK
 *   Meranti    : SPPK, PK, Agenda & MPAK
 */
const AGENDA = NAVIGASI.find((s) => s.id === 'kredit')!.item.find((i) => i.id === 'agenda-kredit')!.anak!;
const GRUP = ['Semua unit', 'Telihan', 'Meranti'] as const;
const pendek = (label: string) => label.replace(/ (Telihan|Meranti)$/, '');

export const NavAgendaKredit: React.FC = () => {
  const { pathname } = useLocation();
  const aktif = AGENDA.find((a) => a.href === pathname);
  return (
    <nav aria-label="Buku agenda kredit" className="-mt-2 mb-5 sm:mb-6">
      <div className="flex flex-wrap gap-2 sm:gap-3">
        {GRUP.map((g) => (
          <div key={g} role="group" aria-label={`Unit ${g}`} className={cn('rounded-xl border bg-card p-1', aktif?.subGrup === g && 'border-primary/40')}>
            <p className="px-2 pb-1 pt-0.5 text-xs font-semibold text-muted-foreground">{g}</p>
            <div className="flex flex-wrap gap-1">
              {AGENDA.filter((a) => a.subGrup === g).map((a) => {
                const ya = a.href === pathname;
                return (
                  <Link
                    key={a.href}
                    to={a.href}
                    aria-current={ya ? 'page' : undefined}
                    className={cn(
                      'flex min-h-[36px] items-center whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors',
                      ya ? 'bg-primary text-primary-foreground' : 'text-foreground hover:bg-muted',
                    )}
                  >
                    {pendek(a.label)}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </nav>
  );
};

export default NavAgendaKredit;
