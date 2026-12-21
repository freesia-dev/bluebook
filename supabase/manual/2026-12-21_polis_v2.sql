-- ============================================================================
-- Polis asuransi v2: nomor offering letter, uang pertanggungan, dan sambungan
-- langsung ke map berkas kredit (untuk kredit yang sudah tidak ada di MLF).
-- Aman dijalankan berulang kali.
-- ============================================================================

ALTER TABLE public.arsip_polis ADD COLUMN IF NOT EXISTS nomor_ol           text;
ALTER TABLE public.arsip_polis ADD COLUMN IF NOT EXISTS uang_pertanggungan numeric(18,2);
ALTER TABLE public.arsip_polis ADD COLUMN IF NOT EXISTS berkas_kredit_id   uuid
  REFERENCES public.arsip_berkas(id) ON DELETE SET NULL;

-- Pencarian polis lewat nomor PK (huruf & angka saja, tanpa titik/garis miring)
CREATE INDEX IF NOT EXISTS idx_arsip_polis_pk
  ON public.arsip_polis (brcd, (upper(regexp_replace(coalesce(nomor_pk, ''), '[^A-Za-z0-9]', '', 'g'))));
CREATE INDEX IF NOT EXISTS idx_arsip_polis_kredit ON public.arsip_polis (berkas_kredit_id);

NOTIFY pgrst, 'reload schema';

-- Cek: harus muncul 3 baris
SELECT column_name, data_type
  FROM information_schema.columns
 WHERE table_schema = 'public' AND table_name = 'arsip_polis'
   AND column_name IN ('nomor_ol', 'uang_pertanggungan', 'berkas_kredit_id')
 ORDER BY column_name;
