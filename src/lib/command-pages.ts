// Daftar halaman untuk Command Palette & penanda kehadiran. Sekarang diturunkan
// dari src/lib/navigasi.ts supaya halaman baru otomatis ikut tanpa daftar kedua.
import { SEMUA_HALAMAN } from './navigasi';

export interface CommandPage {
  label: string;
  path: string;
  group: string;
  keywords?: string[];
}

export const COMMAND_PAGES: CommandPage[] = SEMUA_HALAMAN.map((h) => ({
  label: h.label,
  path: h.href.split('?')[0],
  group: h.grup,
  keywords: h.kata,
}));
