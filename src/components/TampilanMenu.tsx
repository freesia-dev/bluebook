import React, { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Check, Monitor, Moon, Palette, Snowflake, Sun, Type } from 'lucide-react';
import { bulanDesember, setHiasanDesember, useHiasanDesember } from '@/lib/musim-desember';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { terapkanHurufBesar } from '@/components/FontSizeToggle';

const KEY = 'bluebook-huruf-besar';
const bacaBesar = () => {
  try { return window.localStorage.getItem(KEY) === '1'; } catch { return false; }
};

/** Satu tombol "Tampilan" (tema + ukuran huruf) menggantikan dua ikon terpisah di header. */
export const TampilanMenu: React.FC = () => {
  const { theme, setTheme } = useTheme();
  const [besar, setBesar] = useState(bacaBesar);
  const hiasan = useHiasanDesember();

  useEffect(() => {
    terapkanHurufBesar(besar);
    try { window.localStorage.setItem(KEY, besar ? '1' : '0'); } catch { /* abaikan */ }
  }, [besar]);

  const Pilih: React.FC<{ nilai: string; label: string; icon: React.ElementType }> = ({ nilai, label, icon: Icon }) => (
    <DropdownMenuItem onSelect={() => setTheme(nilai)} className="gap-2">
      <Icon className="h-4 w-4" aria-hidden /> <span className="flex-1">{label}</span>
      {theme === nilai && <Check className="h-4 w-4 text-primary" aria-label="dipilih" />}
    </DropdownMenuItem>
  );

  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" aria-label="Tampilan: tema dan ukuran huruf" className="h-10 w-10">
              <Palette className="h-5 w-5" aria-hidden />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>Tampilan</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuLabel>Tema</DropdownMenuLabel>
        <Pilih nilai="light" label="Terang" icon={Sun} />
        <Pilih nilai="dark" label="Gelap" icon={Moon} />
        <Pilih nilai="system" label="Ikuti perangkat" icon={Monitor} />
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Ukuran huruf</DropdownMenuLabel>
        <DropdownMenuItem onSelect={(e) => { e.preventDefault(); setBesar((v) => !v); }} className="gap-2">
          <Type className="h-4 w-4" aria-hidden /> <span className="flex-1">Huruf besar</span>
          {besar && <Check className="h-4 w-4 text-primary" aria-label="aktif" />}
        </DropdownMenuItem>
        {bulanDesember() && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Desember</DropdownMenuLabel>
            <DropdownMenuItem onSelect={(e) => { e.preventDefault(); setHiasanDesember(!hiasan); }} className="gap-2">
              <Snowflake className="h-4 w-4" aria-hidden /> <span className="flex-1">Salju & kembang api</span>
              {hiasan && <Check className="h-4 w-4 text-primary" aria-label="aktif" />}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
};

export default TampilanMenu;
