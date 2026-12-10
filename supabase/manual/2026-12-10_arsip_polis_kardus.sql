-- ============================================================================
-- Arsip: map polis asuransi dan kardus berkas lunas
-- Aman dijalankan berulang kali.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Jenis laci baru: polis
--    Map polis = satu baris arsip_berkas (jenis_laci 'polis'), jadi ikut punya
--    kode map, QR, posisi laci, dan bisa dipinjam seperti map lain.
-- ----------------------------------------------------------------------------
ALTER TABLE public.arsip_berkas DROP CONSTRAINT IF EXISTS arsip_berkas_jenis_laci_check;
ALTER TABLE public.arsip_berkas ADD CONSTRAINT arsip_berkas_jenis_laci_check
  CHECK (jenis_laci IN ('produktif', 'konsumtif', 'jaminan', 'polis'));

-- ----------------------------------------------------------------------------
-- 2. Isi map polis: satu baris per polis
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.arsip_polis (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brcd              text NOT NULL DEFAULT '143',
  berkas_id         uuid NOT NULL REFERENCES public.arsip_berkas(id) ON DELETE CASCADE,
  urutan            integer NOT NULL DEFAULT 1,
  nama_tertanggung  text NOT NULL,
  nomor_polis       text,
  no_rekening       text,           -- l0lnno kredit yang dijamin (kalau cocok)
  nomor_pk          text,
  cif               text,
  jenis             text,           -- jiwa / kebakaran / kredit / lainnya
  asuransi          text,
  masa_awal         date,
  masa_akhir        date,
  catatan           text,
  dicatat_oleh      uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_arsip_polis_berkas ON public.arsip_polis (berkas_id, urutan);
CREATE INDEX IF NOT EXISTS idx_arsip_polis_rek    ON public.arsip_polis (brcd, no_rekening);
CREATE INDEX IF NOT EXISTS idx_arsip_polis_cif    ON public.arsip_polis (brcd, cif);

ALTER TABLE public.arsip_polis ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "arsip_polis_semua" ON public.arsip_polis;
CREATE POLICY "arsip_polis_semua" ON public.arsip_polis FOR ALL TO authenticated
  USING (public.is_approved_user()) WITH CHECK (public.is_approved_user());
DROP POLICY IF EXISTS "zz_demo_polis_tambah" ON public.arsip_polis;
DROP POLICY IF EXISTS "zz_demo_polis_ubah"   ON public.arsip_polis;
DROP POLICY IF EXISTS "zz_demo_polis_hapus"  ON public.arsip_polis;
CREATE POLICY "zz_demo_polis_tambah" ON public.arsip_polis AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.is_demo_user());
CREATE POLICY "zz_demo_polis_ubah"   ON public.arsip_polis AS RESTRICTIVE FOR UPDATE TO authenticated USING (NOT public.is_demo_user());
CREATE POLICY "zz_demo_polis_hapus"  ON public.arsip_polis AS RESTRICTIVE FOR DELETE TO authenticated USING (NOT public.is_demo_user());

-- ----------------------------------------------------------------------------
-- 3. Kardus berkas lunas
--    Map di kardus memakai kode_laci = kode kardus ('K1', 'K2', …) dan nomor
--    urut di dalam kardus, jadi semua fitur map (QR, pinjam, riwayat) tetap jalan.
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.arsip_kardus (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brcd         text NOT NULL DEFAULT '143',
  kode         text NOT NULL,                 -- K1, K2, …
  nomor        integer NOT NULL,
  lokasi       text,                          -- gudang belakang, rak 2, …
  catatan      text,
  ditutup_at   timestamptz,                   -- kardus penuh / disegel
  dibuat_oleh  uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_arsip_kardus_kode ON public.arsip_kardus (brcd, kode);

ALTER TABLE public.arsip_kardus ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "arsip_kardus_semua" ON public.arsip_kardus;
CREATE POLICY "arsip_kardus_semua" ON public.arsip_kardus FOR ALL TO authenticated
  USING (public.is_approved_user()) WITH CHECK (public.is_approved_user());
DROP POLICY IF EXISTS "zz_demo_kardus_tambah" ON public.arsip_kardus;
DROP POLICY IF EXISTS "zz_demo_kardus_ubah"   ON public.arsip_kardus;
DROP POLICY IF EXISTS "zz_demo_kardus_hapus"  ON public.arsip_kardus;
CREATE POLICY "zz_demo_kardus_tambah" ON public.arsip_kardus AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (NOT public.is_demo_user());
CREATE POLICY "zz_demo_kardus_ubah"   ON public.arsip_kardus AS RESTRICTIVE FOR UPDATE TO authenticated USING (NOT public.is_demo_user());
CREATE POLICY "zz_demo_kardus_hapus"  ON public.arsip_kardus AS RESTRICTIVE FOR DELETE TO authenticated USING (NOT public.is_demo_user());

NOTIFY pgrst, 'reload schema';

-- Cek: harus muncul 2 tabel
SELECT table_name FROM information_schema.tables
 WHERE table_schema = 'public' AND table_name IN ('arsip_polis', 'arsip_kardus');
