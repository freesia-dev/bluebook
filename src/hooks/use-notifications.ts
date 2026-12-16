import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useEffect, useMemo, useState, useCallback } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import type { AppRole } from '@/lib/role-permissions';
import type { MLFRow } from '@/hooks/use-mlf-data';
import { getUnit } from '@/lib/produktif-utils';
import { tanggalAngsuran } from '@/lib/pipeline-segmen';
import { formatRupiah, formatPersen, formatAngka } from '@/lib/uang';

/* -------------------------------------------------------------------------- */
/*  Notifikasi Bluebook                                                       */
/*                                                                            */
/*  Prinsip:                                                                  */
/*  1. Satu notifikasi = satu kejadian (Joko turun KOL, surat untukmu, map    */
/*     lewat tenggat), bukan hitungan harian yang muncul ulang tiap hari.     */
/*  2. Notifikasi dibangun dari keadaan terkini. Kalau urusannya sudah beres  */
/*     (selisih diselesaikan, BA ditandatangani, map kembali) ia hilang       */
/*     sendiri tanpa perlu diklik.                                            */
/*  3. Yang merah (perlu tindakan) diingatkan lagi tiap 3 hari selama belum   */
/*     beres; yang lain cukup sekali.                                         */
/*  4. Isinya mengikuti peran. Officer yang mengisi Kode AO hanya menerima    */
/*     debitur kelolaannya.                                                   */
/*  5. Status "sudah dibaca" disimpan di server (tabel notif_dibaca) supaya   */
/*     sama di laptop dan HP; kalau tabelnya belum ada, jatuh ke browser.     */
/* -------------------------------------------------------------------------- */

export type NotifLevel = 'critical' | 'warning' | 'success' | 'info';

export type NotifCategory =
  | 'kredit_turun_kol'
  | 'kredit_menunggak'
  | 'kredit_angsuran'
  | 'kredit_jatuh_tempo'
  | 'kredit_membaik'
  | 'kredit_lunas'
  | 'mlf_baru'
  | 'mlf_terlambat'
  | 'surat_untukku'
  | 'surat_masuk_baru'
  | 'slik_menunggu'
  | 'arsip_tenggat'
  | 'atm_selisih'
  | 'atm_belum_isi'
  | 'cs_bilyet'
  | 'security_ba_ttd'
  | 'security_shift_lama'
  | 'security_komentar'
  | 'admin_pending_users'
  | 'admin_audit_token';

export type NotifIcon =
  | 'alert' | 'trend-down' | 'trend-up' | 'users' | 'sheet' | 'mail' | 'user-check' | 'calendar'
  | 'wa' | 'atm' | 'shield' | 'file' | 'briefcase' | 'card' | 'archive' | 'clock' | 'check';

export interface AppNotification {
  id: string;
  category: NotifCategory;
  level: NotifLevel;
  title: string;
  description?: string;
  /** baris rincian (mis. daftar nama) — tampil saat notifikasi dibuka */
  detail?: string[];
  href: string;
  icon: NotifIcon;
  ts?: string;
}

export interface RingkasanPagi {
  id: string;
  butir: { teks: string; href: string; nada: NotifLevel }[];
}

export const CATEGORY_LABELS: Record<NotifCategory, string> = {
  kredit_turun_kol: 'Debitur turun kolektibilitas',
  kredit_menunggak: 'Debitur baru menunggak',
  kredit_angsuran: 'Angsuran jatuh hari ini',
  kredit_jatuh_tempo: 'Kredit jatuh tempo ≤ 30 hari',
  kredit_membaik: 'Debitur membaik (KOL naik kelas)',
  kredit_lunas: 'Rekening lunas / top up',
  mlf_baru: 'MLF baru diunggah',
  mlf_terlambat: 'MLF belum diperbarui',
  surat_untukku: 'Surat yang didisposisikan ke saya',
  surat_masuk_baru: 'Surat masuk baru',
  slik_menunggu: 'Pengajuan SLIK menunggu',
  arsip_tenggat: 'Map arsip lewat tenggat pinjam',
  atm_selisih: 'Selisih ATM belum diselesaikan',
  atm_belum_isi: 'Pengisian ATM hari ini belum dicatat',
  cs_bilyet: 'Bilyet deposito jatuh tempo',
  security_ba_ttd: 'BA security menunggu tanda tangan',
  security_shift_lama: 'Shift belum diserahterimakan',
  security_komentar: 'Catatan Team Leader / Pemimpin',
  admin_pending_users: 'Akun menunggu persetujuan',
  admin_audit_token: 'Link audit akan kedaluwarsa',
};

export const CATEGORY_GROUPS: { label: string; items: NotifCategory[] }[] = [
  { label: 'Kredit', items: ['kredit_turun_kol', 'kredit_menunggak', 'kredit_angsuran', 'kredit_jatuh_tempo', 'kredit_membaik', 'kredit_lunas', 'mlf_baru', 'mlf_terlambat'] },
  { label: 'Surat & SLIK', items: ['surat_untukku', 'surat_masuk_baru', 'slik_menunggu'] },
  { label: 'Arsip', items: ['arsip_tenggat'] },
  { label: 'ATM & CS', items: ['atm_selisih', 'atm_belum_isi', 'cs_bilyet'] },
  { label: 'Security', items: ['security_ba_ttd', 'security_shift_lama', 'security_komentar'] },
  { label: 'Admin', items: ['admin_pending_users', 'admin_audit_token'] },
];

const KREDIT_PETUGAS: NotifCategory[] = [
  'kredit_turun_kol', 'kredit_menunggak', 'kredit_angsuran', 'kredit_jatuh_tempo', 'kredit_membaik',
  'kredit_lunas', 'mlf_baru', 'surat_untukku', 'arsip_tenggat',
];

/** Kategori bawaan tiap peran. Setiap orang tetap bisa mematikan sebagian. */
export const ROLE_DEFAULT_CATEGORIES: Record<AppRole, NotifCategory[]> = {
  admin: Object.keys(CATEGORY_LABELS) as NotifCategory[],
  pemimpin: ['kredit_turun_kol', 'kredit_membaik', 'kredit_lunas', 'mlf_baru', 'surat_untukku', 'security_ba_ttd', 'atm_selisih'],
  officer_rk: KREDIT_PETUGAS,
  officer_kredit: KREDIT_PETUGAS,
  user: KREDIT_PETUGAS,
  meranti: KREDIT_PETUGAS,
  staff_admin_kcp: ['surat_masuk_baru', 'surat_untukku', 'arsip_tenggat', 'atm_selisih', 'mlf_baru'],
  teller: ['atm_selisih', 'atm_belum_isi', 'surat_untukku'],
  cs: ['slik_menunggu', 'cs_bilyet', 'surat_untukku'],
  security: ['security_shift_lama', 'security_komentar'],
  team_leader_security: ['security_shift_lama', 'security_komentar'],
  kic: ['kredit_turun_kol', 'mlf_baru', 'atm_selisih', 'security_ba_ttd'],
  demo: ['kredit_turun_kol', 'mlf_baru'],
  ob: [],
};

/* ------------------------------------------------------------------ alat bantu */

const sb = supabase as any;
const BRCD = '143';
const HARI = 24 * 3600 * 1000;
const isoTgl = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const n = (x: unknown) => Number(x) || 0;
const tungg = (r: Pick<MLFRow, 'tungpk' | 'tungbg'>) => n(r.tungpk) + n(r.tungbg);
const tglId = (s: string) => new Date(s).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
/** Pengingat ulang tiap 3 hari: id berganti setiap 3 hari sejak kejadian. */
const ulang3 = (sejak: string | Date, sekarang: Date) => `r${Math.max(0, Math.floor((sekarang.getTime() - new Date(sejak).getTime()) / (3 * HARI)))}`;
const daftarNama = (nama: string[], maks = 3) => nama.length <= maks ? nama.join(', ') : `${nama.slice(0, maks).join(', ')} dan ${nama.length - maks} lainnya`;

/** Disposisi berupa teks bebas — cocokkan dengan nama orang atau sebutan perannya. */
const KATA_PERAN: Partial<Record<AppRole, RegExp>> = {
  pemimpin: /\b(pemimpin|pimpinan|kepala|pinca|pincapem)\b/i,
  officer_rk: /\b(officer|rco|relationship|kredit|ao)\b/i,
  officer_kredit: /\b(officer|kredit|ao|analis)\b/i,
  meranti: /\bmeranti\b/i,
  staff_admin_kcp: /\b(admin|administrasi|umum|staff|staf)\b/i,
  teller: /\b(teller|kasir)\b/i,
  cs: /\b(cs|customer service|pelayanan)\b/i,
  security: /\b(security|satpam|keamanan)\b/i,
  team_leader_security: /\b(security|satpam|keamanan)\b/i,
};
export const disposisiUntuk = (teks: string | null | undefined, namaSaya: string, peran: AppRole) => {
  const t = (teks || '').toLowerCase();
  if (!t.trim()) return false;
  const depan = namaSaya.trim().split(/\s+/)[0]?.toLowerCase();
  if (depan && depan.length >= 3 && t.includes(depan)) return true;
  return !!KATA_PERAN[peran]?.test(t);
};

type BarisNotif = Pick<MLFRow, 'l0lnno' | 'l0name' | 'l0narr' | 'kol' | 'baki' | 'tungpk' | 'tungbg' | 'l0usid' | 'date' | 'date1' | 'tglbyrak'>;
const KOLOM = 'l0lnno,l0name,l0narr,kol,baki,tungpk,tungbg,l0usid,date,date1,tglbyrak';

/** Baris MLF satu unggahan (tidak berubah setelah diunggah → disimpan selamanya di cache). */
const barisMlf = (qc: QueryClient, uploadId: string) =>
  qc.fetchQuery({
    queryKey: ['notif-mlf', uploadId],
    staleTime: Infinity,
    gcTime: 30 * 60_000,
    queryFn: async (): Promise<BarisNotif[]> => {
      const hasil: BarisNotif[] = [];
      for (let dari = 0; ; dari += 1000) {
        const { data, error } = await sb.from('mlf_data').select(KOLOM).eq('upload_id', uploadId).eq('brcd', BRCD).range(dari, dari + 999);
        if (error) throw error;
        hasil.push(...((data || []) as BarisNotif[]));
        if (!data || data.length < 1000) break;
      }
      return hasil;
    },
  });

const npl = (rows: BarisNotif[]) => {
  let dasar = 0; let buruk = 0;
  for (const r of rows) { const k = n(r.kol); if (!k) continue; dasar += n(r.baki); if (k >= 3) buruk += n(r.baki); }
  return dasar ? (buruk / dasar) * 100 : 0;
};

interface Konteks {
  qc: QueryClient;
  has: (c: NotifCategory) => boolean;
  peran: AppRole;
  namaSaya: string;
  kodeAo: string | null;
  sekarang: Date;
}

/* ----------------------------------------------------------- penyusun notif */

async function notifKredit(k: Konteks, list: AppNotification[], pagi: RingkasanPagi['butir']) {
  const butuh: NotifCategory[] = ['kredit_turun_kol', 'kredit_menunggak', 'kredit_angsuran', 'kredit_jatuh_tempo', 'kredit_membaik', 'kredit_lunas', 'mlf_baru', 'mlf_terlambat'];
  if (!butuh.some(k.has)) return;
  const { data: up } = await sb.from('mlf_uploads').select('id, jobdate, filename, created_at').order('jobdate', { ascending: false }).limit(2);
  const [kini, lalu] = (up ?? []) as { id: string; jobdate: string; filename: string; created_at: string }[];
  if (!kini) return;

  if (k.has('mlf_terlambat')) {
    const umur = Math.floor((k.sekarang.getTime() - new Date(kini.created_at).getTime()) / HARI);
    if (umur >= 8) list.push({
      id: `mlf-terlambat-${kini.id}-${Math.floor(umur / 7)}`, category: 'mlf_terlambat', level: 'warning', icon: 'sheet',
      title: `MLF terakhir sudah ${umur} hari`, description: `Data per ${tglId(kini.jobdate)} — angka dashboard dan notifikasi kredit memakai data ini.`,
      href: '/monitoring/upload', ts: kini.created_at,
    });
  }

  const semuaKini = await barisMlf(k.qc, kini.id);
  const semuaLalu = lalu ? await barisMlf(k.qc, lalu.id) : [];
  // Meranti hanya unit Meranti; officer yang mengisi kode AO hanya kelolaannya
  const milikSaya = (r: BarisNotif) =>
    (k.peran !== 'meranti' || getUnit(r as MLFRow) === 'meranti') &&
    (!k.kodeAo || (r.l0usid || '').trim().toUpperCase() === k.kodeAo);
  const rowsKini = semuaKini.filter(milikSaya);
  const lama = new Map(semuaLalu.map((r) => [r.l0lnno, r]));
  const baru = new Set(semuaKini.map((r) => r.l0lnno));
  const label = k.kodeAo ? 'kelolaanmu' : k.peran === 'meranti' ? 'Meranti' : '';
  const tgl = tglId(kini.jobdate);

  if (k.has('mlf_baru') && k.sekarang.getTime() - new Date(kini.created_at).getTime() < 3 * HARI) {
    const sek = npl(semuaKini); const sebelum = lalu ? npl(semuaLalu) : null;
    list.push({
      id: `mlf-baru-${kini.id}`, category: 'mlf_baru', level: 'info', icon: 'sheet',
      title: `MLF ${tgl} sudah masuk`,
      description: `NPL KCP ${formatPersen(sek)}${sebelum !== null ? ` (sebelumnya ${formatPersen(sebelum)})` : ''} · ${formatAngka(semuaKini.length)} rekening`,
      href: '/monitoring/dashboard', ts: kini.created_at,
    });
  }

  // perubahan antar dua MLF
  if (lalu) {
    const turun: BarisNotif[] = []; const naik: BarisNotif[] = []; const nunggak: BarisNotif[] = [];
    for (const r of rowsKini) {
      const p = lama.get(r.l0lnno);
      if (!p) continue;
      const kNow = n(r.kol); const kThen = n(p.kol);
      if (kNow && kThen && kNow > kThen) turun.push(r);
      else if (kNow && kThen && kNow < kThen) naik.push(r);
      else if (tungg(r) > 0 && tungg(p) <= 0) nunggak.push(r);
    }
    const urut = (a: BarisNotif, b: BarisNotif) => n(b.baki) - n(a.baki);
    if (k.has('kredit_turun_kol') && turun.length) {
      turun.sort(urut);
      if (turun.length <= 3) {
        turun.forEach((r) => list.push({
          id: `kol-${kini.id}-${r.l0lnno}`, category: 'kredit_turun_kol', level: n(r.kol) >= 3 ? 'critical' : 'warning', icon: 'trend-down',
          title: `${r.l0name} turun KOL ${n(lama.get(r.l0lnno)?.kol)} → ${n(r.kol)}`,
          description: `Baki ${formatRupiah(r.baki)} · tunggakan ${formatRupiah(tungg(r))} · MLF ${tgl}`,
          href: `/monitoring/dashboard?cari=${encodeURIComponent(r.l0name ?? '')}`, ts: kini.created_at,
        }));
      } else {
        const jadiNpl = turun.filter((r) => n(r.kol) >= 3).length;
        list.push({
          id: `kol-${kini.id}-grup`, category: 'kredit_turun_kol', level: jadiNpl ? 'critical' : 'warning', icon: 'trend-down',
          title: `${turun.length} debitur ${label} turun kolektibilitas`,
          description: `${jadiNpl ? `${jadiNpl} masuk NPL · ` : ''}MLF ${tgl}`,
          detail: turun.slice(0, 12).map((r) => `${r.l0name} — KOL ${n(lama.get(r.l0lnno)?.kol)} → ${n(r.kol)}, tunggakan ${formatRupiah(tungg(r))}`),
          href: '/monitoring/dashboard', ts: kini.created_at,
        });
      }
    }
    if (k.has('kredit_menunggak') && nunggak.length) {
      nunggak.sort((a, b) => tungg(b) - tungg(a));
      list.push({
        id: `nunggak-${kini.id}`, category: 'kredit_menunggak', level: 'warning', icon: 'clock',
        title: nunggak.length === 1 ? `${nunggak[0].l0name} mulai menunggak` : `${nunggak.length} debitur ${label} mulai menunggak`,
        description: nunggak.length === 1 ? `Tunggakan ${formatRupiah(tungg(nunggak[0]))} · MLF ${tgl}` : `Total tunggakan ${formatRupiah(nunggak.reduce((s, r) => s + tungg(r), 0))} · ingatkan lewat WA`,
        detail: nunggak.length > 1 ? nunggak.slice(0, 12).map((r) => `${r.l0name} — ${formatRupiah(tungg(r))}`) : undefined,
        href: '/monitoring/reminder', ts: kini.created_at,
      });
    }
    if (k.has('kredit_membaik') && naik.length) {
      list.push({
        id: `membaik-${kini.id}`, category: 'kredit_membaik', level: 'success', icon: 'trend-up',
        title: `${naik.length} debitur ${label} membaik`,
        description: daftarNama(naik.map((r) => `${r.l0name} (KOL ${n(lama.get(r.l0lnno)?.kol)} → ${n(r.kol)})`)),
        href: '/monitoring/dashboard', ts: kini.created_at,
      });
    }
    if (k.has('kredit_lunas')) {
      const hilang = semuaLalu.filter((r) => milikSaya(r) && !baru.has(r.l0lnno) && n(r.baki) > 0);
      if (hilang.length) list.push({
        id: `lunas-${kini.id}`, category: 'kredit_lunas', level: 'success', icon: 'check',
        title: `${hilang.length} rekening ${label} tidak ada lagi di MLF`,
        description: `Lunas atau top up sejak ${tglId(lalu.jobdate)}: ${daftarNama(hilang.map((r) => r.l0name ?? ''))}`,
        href: '/arsip/kardus', ts: kini.created_at,
      });
    }
  }

  // jadwal dari MLF terakhir
  const hariIni = k.sekarang.getDate();
  const angsuranHariIni = rowsKini.filter((r) => n(r.kol) && n(r.baki) > 0 && tanggalAngsuran(r).hari === hariIni);
  if (angsuranHariIni.length) {
    pagi.push({ teks: `${angsuranHariIni.length} angsuran jatuh hari ini`, href: '/monitoring/dashboard', nada: 'info' });
    if (k.has('kredit_angsuran')) list.push({
      id: `angsuran-${isoTgl(k.sekarang)}`, category: 'kredit_angsuran', level: 'info', icon: 'calendar',
      title: `${angsuranHariIni.length} debitur ${label} mengangsur hari ini`,
      description: daftarNama(angsuranHariIni.map((r) => r.l0name ?? '')),
      detail: angsuranHariIni.length > 3 ? angsuranHariIni.slice(0, 15).map((r) => `${r.l0name}${tungg(r) > 0 ? ` — sudah menunggak ${formatRupiah(tungg(r))}` : ''}`) : undefined,
      href: '/monitoring/reminder',
    });
  }
  if (k.has('kredit_jatuh_tempo')) {
    const batas = new Date(k.sekarang.getTime() + 30 * HARI);
    const jt = rowsKini.filter((r) => r.date1 && new Date(r.date1) >= k.sekarang && new Date(r.date1) <= batas && n(r.kol) === 1);
    if (jt.length) list.push({
      id: `jt-${kini.id}`, category: 'kredit_jatuh_tempo', level: 'info', icon: 'briefcase',
      title: `${jt.length} kredit ${label} lunas jatuh tempo ≤ 30 hari`,
      description: `Calon perpanjangan / top up: ${daftarNama(jt.map((r) => r.l0name ?? ''))}`,
      href: '/monitoring/dashboard#akan-lunas', ts: kini.created_at,
    });
  }
}

async function notifSurat(k: Konteks, list: AppNotification[], pagi: RingkasanPagi['butir']) {
  if (k.has('surat_untukku') || k.has('surat_masuk_baru')) {
    const sejak = new Date(k.sekarang.getTime() - 14 * HARI).toISOString();
    const { data } = await sb.from('surat_masuk').select('id, nama_pengirim, perihal, tujuan_disposisi, status, created_at, nomor_agenda').gte('created_at', sejak).order('created_at', { ascending: false }).limit(200);
    const surat = (data ?? []) as { id: string; nama_pengirim: string; perihal: string; tujuan_disposisi: string; status: string; created_at: string; nomor_agenda: string }[];
    const belumSelesai = (s: { status: string }) => !/selesai|arsip/i.test(s.status || '');
    if (k.has('surat_untukku')) {
      const untukku = surat.filter((s) => belumSelesai(s) && disposisiUntuk(s.tujuan_disposisi, k.namaSaya, k.peran));
      if (untukku.length) pagi.push({ teks: `${untukku.length} surat didisposisikan ke kamu`, href: '/surat-masuk', nada: 'warning' });
      untukku.slice(0, 6).forEach((s) => list.push({
        id: `surat-${s.id}`, category: 'surat_untukku', level: 'warning', icon: 'mail',
        title: `Surat dari ${s.nama_pengirim}`, description: `${s.perihal} · ${s.nomor_agenda} · status ${s.status}`,
        href: `/surat-masuk?cari=${encodeURIComponent(s.nomor_agenda)}`, ts: s.created_at,
      }));
    }
    if (k.has('surat_masuk_baru')) {
      const baru = surat.filter((s) => k.sekarang.getTime() - new Date(s.created_at).getTime() < 2 * HARI);
      if (baru.length) list.push({
        id: `surat-baru-${baru[0].id}`, category: 'surat_masuk_baru', level: 'info', icon: 'mail',
        title: baru.length === 1 ? `Surat masuk dari ${baru[0].nama_pengirim}` : `${baru.length} surat masuk baru`,
        description: baru.length === 1 ? baru[0].perihal : daftarNama(baru.map((s) => s.nama_pengirim)),
        href: '/surat-masuk', ts: baru[0].created_at,
      });
      const belumDisposisi = surat.filter((s) => /belum disposisi/i.test(s.status || '')).length;
      if (belumDisposisi) pagi.push({ teks: `${belumDisposisi} surat belum didisposisi`, href: '/surat-masuk', nada: 'warning' });
    }
  }
  if (k.has('slik_menunggu')) {
    const { data } = await sb.from('surat_keluar').select('id, nama_penerima, perihal, ojk_status, ojk_status_updated_at, created_at').in('ojk_status', ['diajukan', 'diproses']).order('created_at', { ascending: true }).limit(50);
    const sl = (data ?? []) as { id: string; nama_penerima: string; ojk_status: string; ojk_status_updated_at: string | null; created_at: string }[];
    if (sl.length) {
      pagi.push({ teks: `${sl.length} pengajuan SLIK menunggu`, href: '/surat-keluar', nada: 'warning' });
      const tertua = sl[0];
      list.push({
        id: `slik-${sl.map((s) => `${s.id.slice(0, 6)}${s.ojk_status[0]}`).join('').slice(0, 60)}-${ulang3(tertua.created_at, k.sekarang)}`,
        category: 'slik_menunggu', level: 'warning', icon: 'file',
        title: `${sl.length} pengajuan SLIK menunggu diproses`,
        description: `Tertua: ${tertua.nama_penerima}, sejak ${tglId(tertua.created_at)}`,
        detail: sl.slice(0, 12).map((s) => `${s.nama_penerima} — ${s.ojk_status}`),
        href: '/surat-keluar', ts: tertua.created_at,
      });
    }
  }
}

async function notifArsip(k: Konteks, list: AppNotification[], pagi: RingkasanPagi['butir']) {
  if (!k.has('arsip_tenggat')) return;
  const hari = isoTgl(k.sekarang);
  const { data, error } = await sb.from('arsip_pinjam').select('id, berkas_id, peminjam, tenggat, dipinjam_at').eq('brcd', BRCD).is('kembali_at', null).lt('tenggat', hari);
  if (error) return;
  const telat = (data ?? []) as { id: string; berkas_id: string; peminjam: string; tenggat: string }[];
  const semua = ['admin', 'staff_admin_kcp', 'pemimpin'].includes(k.peran);
  const depan = k.namaSaya.trim().split(/\s+/)[0]?.toLowerCase() || '#';
  const relevan = semua ? telat : telat.filter((p) => (p.peminjam || '').toLowerCase().includes(depan));
  if (!relevan.length) return;
  const { data: maps } = await sb.from('arsip_berkas').select('id, nama_debitur, kode_laci, nomor_urut').in('id', relevan.map((p) => p.berkas_id).slice(0, 100));
  const perId = new Map(((maps ?? []) as { id: string; nama_debitur: string; kode_laci: string; nomor_urut: number }[]).map((m) => [m.id, m]));
  pagi.push({ teks: `${relevan.length} map arsip lewat tenggat`, href: '/arsip/pinjam', nada: 'critical' });
  relevan.slice(0, 5).forEach((p) => {
    const m = perId.get(p.berkas_id);
    const lewat = Math.max(1, Math.round((k.sekarang.getTime() - new Date(p.tenggat).getTime()) / HARI));
    list.push({
      id: `pinjam-${p.id}-${ulang3(p.tenggat, k.sekarang)}`, category: 'arsip_tenggat', level: 'critical', icon: 'archive',
      title: `Map ${m?.nama_debitur ?? ''} lewat tenggat ${lewat} hari`,
      description: `Dipinjam ${p.peminjam}${m ? ` · laci ${m.kode_laci.slice(1)}-${String(m.nomor_urut).padStart(3, '0')}` : ''}`,
      href: '/arsip/pinjam', ts: p.tenggat,
    });
  });
  if (relevan.length > 5) list.push({
    id: `pinjam-sisa-${relevan.length}-${ulang3(relevan[5].tenggat, k.sekarang)}`, category: 'arsip_tenggat', level: 'critical', icon: 'archive',
    title: `${relevan.length - 5} map lain juga lewat tenggat`, href: '/arsip/pinjam',
  });
}

async function notifAtmCs(k: Konteks, list: AppNotification[], pagi: RingkasanPagi['butir']) {
  if (k.has('atm_selisih')) {
    const { data } = await sb.from('selisih_atm').select('id, tanggal, nominal, nama_nasabah, created_at').eq('status', 'Belum Diselesaikan').order('tanggal').limit(50);
    const sel = (data ?? []) as { id: string; tanggal: string; nominal: number; nama_nasabah: string | null; created_at: string }[];
    if (sel.length) {
      const total = sel.reduce((s, x) => s + n(x.nominal), 0);
      const tertua = sel[0];
      const umur = Math.floor((k.sekarang.getTime() - new Date(tertua.tanggal).getTime()) / HARI);
      pagi.push({ teks: `${sel.length} selisih ATM belum selesai`, href: '/atm-telihan/penyelesaian-selisih', nada: umur > 3 ? 'critical' : 'warning' });
      list.push({
        id: `selisih-${sel.length}-${tertua.id}-${ulang3(tertua.tanggal, k.sekarang)}`, category: 'atm_selisih', level: umur > 3 ? 'critical' : 'warning', icon: 'atm',
        title: `${sel.length} selisih ATM belum diselesaikan`,
        description: `Total ${formatRupiah(total)} · tertua ${tglId(tertua.tanggal)} (${umur} hari)`,
        href: '/atm-telihan/penyelesaian-selisih', ts: tertua.created_at,
      });
    }
  }
  if (k.has('atm_belum_isi')) {
    const h = k.sekarang.getDay();
    if (h >= 1 && h <= 5 && k.sekarang.getHours() >= 11) {
      const { count } = await sb.from('pengisian_atm').select('id', { count: 'exact', head: true }).eq('tanggal', isoTgl(k.sekarang));
      if (!count) list.push({
        id: `isi-atm-${isoTgl(k.sekarang)}`, category: 'atm_belum_isi', level: 'warning', icon: 'atm',
        title: 'Pengisian ATM hari ini belum dicatat', description: 'Abaikan kalau hari ini memang tidak ada pengisian.',
        href: '/atm-telihan/database-pengisian',
      });
    }
  }
  if (k.has('cs_bilyet')) {
    const batas = isoTgl(new Date(k.sekarang.getTime() + 7 * HARI));
    const { data } = await sb.from('cs_bilyet_deposito').select('id, nama, nominal, nomor_bilyet, tanggal_jatuh_tempo').eq('status', 'aktif').gte('tanggal_jatuh_tempo', isoTgl(k.sekarang)).lte('tanggal_jatuh_tempo', batas).order('tanggal_jatuh_tempo');
    const b = (data ?? []) as { id: string; nama: string; nominal: number; nomor_bilyet: string; tanggal_jatuh_tempo: string }[];
    if (b.length) {
      pagi.push({ teks: `${b.length} deposito jatuh tempo minggu ini`, href: '/cs/bilyet-deposito', nada: 'info' });
      b.slice(0, 5).forEach((x) => list.push({
        id: `bilyet-${x.id}`, category: 'cs_bilyet', level: 'warning', icon: 'card',
        title: `Deposito ${x.nama} jatuh tempo ${tglId(x.tanggal_jatuh_tempo)}`,
        description: `${x.nomor_bilyet} · ${formatRupiah(x.nominal)}`, href: '/cs/bilyet-deposito',
      }));
    }
  }
}

async function notifSecurity(k: Konteks, list: AppNotification[], pagi: RingkasanPagi['butir']) {
  if (k.has('security_ba_ttd')) {
    const { data } = await sb.from('security_shift').select('tanggal').is('ttd_pimpinan_at', null).lt('tanggal', isoTgl(k.sekarang)).order('tanggal', { ascending: false }).limit(60);
    const tgl = [...new Set(((data ?? []) as { tanggal: string }[]).map((r) => r.tanggal))];
    if (tgl.length) {
      pagi.push({ teks: `${tgl.length} BA security belum ditandatangani`, href: '/security/log', nada: 'critical' });
      list.push({
        id: `ba-${tgl.join('').slice(-40)}-${ulang3(tgl[tgl.length - 1], k.sekarang)}`, category: 'security_ba_ttd', level: 'critical', icon: 'shield',
        title: tgl.length === 1 ? `BA security ${tglId(tgl[0])} menunggu tanda tangan` : `${tgl.length} BA security menunggu tanda tangan`,
        description: tgl.length > 1 ? `${tglId(tgl[tgl.length - 1])} s/d ${tglId(tgl[0])}` : undefined,
        href: '/security/log',
      });
    }
  }
  if (k.has('security_shift_lama')) {
    const { data } = await sb.from('security_shift').select('id, nama_petugas, shift, jam_mulai, tanggal, created_at').eq('status', 'aktif').limit(10);
    ((data ?? []) as { id: string; nama_petugas: string; shift: string; created_at: string }[])
      .filter((s) => k.sekarang.getTime() - new Date(s.created_at).getTime() > 14 * 3600 * 1000)
      .forEach((s) => list.push({
        id: `shift-${s.id}`, category: 'security_shift_lama', level: 'critical', icon: 'shield',
        title: `Shift ${s.shift} ${s.nama_petugas} belum diserahterimakan`,
        description: `Dimulai ${new Date(s.created_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}`,
        href: '/security/log', ts: s.created_at,
      }));
  }
  if (k.has('security_komentar')) {
    const sejak = new Date(k.sekarang.getTime() - 3 * HARI).toISOString();
    const { data } = await sb.from('security_log_comment').select('id, komentar, created_by_nama, created_at').gte('created_at', sejak).order('created_at', { ascending: false }).limit(5);
    ((data ?? []) as { id: string; komentar: string; created_by_nama: string | null; created_at: string }[])
      .filter((c) => (c.created_by_nama || '').toLowerCase() !== k.namaSaya.toLowerCase())
      .forEach((c) => list.push({
        id: `komentar-${c.id}`, category: 'security_komentar', level: 'info', icon: 'shield',
        title: `Catatan dari ${c.created_by_nama ?? 'Team Leader'}`, description: c.komentar, href: '/security/log', ts: c.created_at,
      }));
  }
}

async function notifAdmin(k: Konteks, list: AppNotification[], pagi: RingkasanPagi['butir']) {
  if (k.has('admin_pending_users')) {
    const { data } = await sb.from('profiles').select('user_id, nama, created_at').eq('status', 'pending').limit(20);
    const p = (data ?? []) as { user_id: string; nama: string; created_at: string }[];
    if (p.length) {
      pagi.push({ teks: `${p.length} akun menunggu persetujuan`, href: '/konfigurasi/users', nada: 'warning' });
      list.push({
        id: `pending-${p.map((x) => x.user_id.slice(0, 4)).join('')}`, category: 'admin_pending_users', level: 'warning', icon: 'user-check',
        title: p.length === 1 ? `${p[0].nama} menunggu persetujuan` : `${p.length} akun menunggu persetujuan`,
        description: p.length > 1 ? daftarNama(p.map((x) => x.nama)) : 'Setujui lalu beri peran.', href: '/konfigurasi/users',
      });
    }
  }
  if (k.has('admin_audit_token')) {
    const segera = new Date(k.sekarang.getTime() + 3 * HARI).toISOString();
    const { data } = await sb.from('security_audit_token').select('token, expires_at, catatan').is('revoked_at', null).lte('expires_at', segera).gte('expires_at', k.sekarang.toISOString()).limit(3);
    ((data ?? []) as { token: string; expires_at: string; catatan: string | null }[]).forEach((t) => list.push({
      id: `audit-${t.token}`, category: 'admin_audit_token', level: 'info', icon: 'shield',
      title: `Link audit berakhir ${tglId(t.expires_at)}`, description: t.catatan ?? 'Perpanjang atau biarkan berakhir.', href: '/security/audit-links', ts: t.expires_at,
    }));
  }
}

async function buildNotifications(k: Konteks): Promise<{ list: AppNotification[]; pagi: RingkasanPagi | null }> {
  const list: AppNotification[] = [];
  const butir: RingkasanPagi['butir'] = [];
  // Setiap bagian berdiri sendiri: tabel yang belum ada / gagal dibaca tidak menggagalkan yang lain.
  await Promise.all([notifKredit, notifSurat, notifArsip, notifAtmCs, notifSecurity, notifAdmin].map((f) => f(k, list, butir).catch(() => undefined)));
  const urut: Record<NotifLevel, number> = { critical: 0, warning: 1, info: 2, success: 3 };
  butir.sort((a, b) => urut[a.nada] - urut[b.nada]);
  return { list, pagi: butir.length ? { id: `pagi-${isoTgl(k.sekarang)}`, butir: butir.slice(0, 5) } : null };
}

/* ------------------------------------------------------- status dibaca & pref */

const READ_KEY = (uid: string) => `bluebook-notif-read-${uid}`;
const PREFS_KEY = (uid: string) => `bluebook-notif-prefs-v2-${uid}`;
const bacaLokal = (kunci: string): string[] => { try { return JSON.parse(localStorage.getItem(kunci) || '[]'); } catch { return []; } };
const tulisLokal = (kunci: string, v: string[]) => { try { localStorage.setItem(kunci, JSON.stringify(v)); } catch { /* abaikan */ } };

export const useAppNotifications = () => {
  const { user, userRole, userName, isAuthenticated } = useAuth();
  const uid = user?.id ?? '';
  const qc = useQueryClient();
  const bawaan = useMemo(() => ROLE_DEFAULT_CATEGORIES[userRole] ?? [], [userRole]);

  /* preferensi (server: profiles.notif_kategori & kode_ao; cadangan: browser) */
  const qPref = useQuery({
    queryKey: ['notif-pref', uid],
    enabled: !!uid,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<{ kategori: NotifCategory[] | null; kodeAo: string | null; server: boolean }> => {
      const { data, error } = await sb.from('profiles').select('notif_kategori, kode_ao').eq('user_id', uid).maybeSingle();
      if (error) {
        const lokal = localStorage.getItem(PREFS_KEY(uid));
        return { kategori: lokal ? bacaLokal(PREFS_KEY(uid)) as NotifCategory[] : null, kodeAo: null, server: false };
      }
      return { kategori: (data?.notif_kategori as NotifCategory[] | null) ?? null, kodeAo: (data?.kode_ao as string | null)?.trim().toUpperCase() || null, server: true };
    },
  });
  const enabledCats = useMemo(() => new Set<NotifCategory>((qPref.data?.kategori ?? bawaan).filter((c) => c in CATEGORY_LABELS)), [qPref.data, bawaan]);
  const kodeAo = qPref.data?.kodeAo ?? null;

  const simpanPref = useCallback(async (perubahan: { kategori?: NotifCategory[]; kodeAo?: string | null }) => {
    const lama = qc.getQueryData<{ kategori: NotifCategory[] | null; kodeAo: string | null; server: boolean }>(['notif-pref', uid]);
    const baru = { kategori: perubahan.kategori ?? lama?.kategori ?? null, kodeAo: perubahan.kodeAo !== undefined ? perubahan.kodeAo : lama?.kodeAo ?? null, server: lama?.server ?? false };
    qc.setQueryData(['notif-pref', uid], baru);
    if (perubahan.kategori) tulisLokal(PREFS_KEY(uid), perubahan.kategori);
    if (lama?.server) {
      await sb.rpc('notif_simpan_pref', {
        p_kategori: perubahan.kategori ?? null,
        p_kode_ao: perubahan.kodeAo ?? null,
        p_ubah_ao: perubahan.kodeAo !== undefined,
      });
    }
  }, [qc, uid]);

  const toggleCategory = useCallback((c: NotifCategory) => {
    const next = new Set(enabledCats);
    if (next.has(c)) next.delete(c); else next.add(c);
    void simpanPref({ kategori: [...next] });
  }, [enabledCats, simpanPref]);
  const savePrefs = useCallback((next: Set<NotifCategory>) => { void simpanPref({ kategori: [...next] }); }, [simpanPref]);
  const saveKodeAo = useCallback((v: string | null) => simpanPref({ kodeAo: v }), [simpanPref]);

  const catsKey = useMemo(() => [...enabledCats].sort().join('|'), [enabledCats]);
  const q = useQuery({
    queryKey: ['app-notifications', uid, catsKey, kodeAo, userRole],
    queryFn: () => buildNotifications({ qc, has: (c) => enabledCats.has(c), peran: userRole, namaSaya: userName, kodeAo, sekarang: new Date() }),
    enabled: isAuthenticated && !!uid && qPref.isFetched,
    refetchInterval: 5 * 60_000,
    staleTime: 2 * 60_000,
  });

  /* status dibaca */
  const qBaca = useQuery({
    queryKey: ['notif-dibaca', uid],
    enabled: !!uid,
    staleTime: 60_000,
    queryFn: async (): Promise<{ ids: string[]; server: boolean }> => {
      const sejak = new Date(Date.now() - 60 * HARI).toISOString();
      const { data, error } = await sb.from('notif_dibaca').select('notif_id').eq('user_id', uid).gte('dibaca_at', sejak).limit(2000);
      if (error) return { ids: bacaLokal(READ_KEY(uid)), server: false };
      return { ids: ((data ?? []) as { notif_id: string }[]).map((r) => r.notif_id), server: true };
    },
  });
  const readIds = useMemo(() => new Set(qBaca.data?.ids ?? []), [qBaca.data]);

  const tandai = useCallback(async (ids: string[]) => {
    const baru = ids.filter((id) => !readIds.has(id));
    if (!baru.length) return;
    const semua = [...readIds, ...baru];
    qc.setQueryData(['notif-dibaca', uid], { ids: semua, server: qBaca.data?.server ?? false });
    tulisLokal(READ_KEY(uid), semua.slice(-1500));
    if (qBaca.data?.server) await sb.from('notif_dibaca').upsert(baru.map((notif_id) => ({ user_id: uid, notif_id })), { onConflict: 'user_id,notif_id' });
  }, [readIds, qc, uid, qBaca.data]);

  const markRead = useCallback((id: string) => { void tandai([id]); }, [tandai]);
  const markAllRead = useCallback(() => { void tandai([...(q.data?.list ?? []).map((x) => x.id), ...(q.data?.pagi ? [q.data.pagi.id] : [])]); }, [q.data, tandai]);
  const clearRead = useCallback(async () => {
    qc.setQueryData(['notif-dibaca', uid], { ids: [], server: qBaca.data?.server ?? false });
    tulisLokal(READ_KEY(uid), []);
    if (qBaca.data?.server) await sb.from('notif_dibaca').delete().eq('user_id', uid);
  }, [qc, uid, qBaca.data]);

  const notifications = useMemo(() => {
    const rank: Record<NotifLevel, number> = { critical: 0, warning: 1, info: 2, success: 3 };
    return [...(q.data?.list ?? [])].sort((a, b) => {
      const ar = readIds.has(a.id) ? 1 : 0; const br = readIds.has(b.id) ? 1 : 0;
      if (ar !== br) return ar - br;
      if (rank[a.level] !== rank[b.level]) return rank[a.level] - rank[b.level];
      return (b.ts ?? '').localeCompare(a.ts ?? '');
    });
  }, [q.data, readIds]);

  // angka di lonceng hanya menghitung yang perlu tindakan atau dicek
  const unreadCount = notifications.filter((x) => !readIds.has(x.id) && (x.level === 'critical' || x.level === 'warning')).length;
  const unreadTotal = notifications.filter((x) => !readIds.has(x.id)).length;

  return {
    notifications,
    pagi: q.data?.pagi ?? null,
    unreadCount,
    unreadTotal,
    readIds,
    markRead,
    markAllRead,
    clearRead,
    isLoading: q.isLoading,
    refetch: q.refetch,
    enabledCategories: enabledCats,
    toggleCategory,
    savePrefs,
    kodeAo,
    saveKodeAo,
    simpanDiServer: !!qPref.data?.server && !!qBaca.data?.server,
    roleDefaults: bawaan,
  };
};
