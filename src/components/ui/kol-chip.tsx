import React from 'react';
import { cn } from '@/lib/utils';
import { KOL_COLOR, KOL_LABEL, kolDisplay } from '@/lib/mlf-utils';

/**
 * Penanda kolektibilitas yang aman dibaca: titik berwarna + teks gelap.
 * (Dulu teks putih di atas kuning/oranye — kontras 1,9–2,8:1.)
 */
export const KolChip: React.FC<{ kol: number; label?: boolean; className?: string }> = ({ kol, label = false, className }) => (
  <span
    className={cn('inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-border bg-background px-2 py-0.5 text-xs font-semibold text-foreground', className)}
  >
    <span aria-hidden className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: KOL_COLOR[kol] ?? KOL_COLOR[0] }} />
    KOL {kolDisplay(kol)}
    {label && <span className="font-normal text-muted-foreground">{KOL_LABEL[kol] ?? ''}</span>}
  </span>
);

export default KolChip;
