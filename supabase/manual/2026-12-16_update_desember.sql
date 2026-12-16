-- ============================================================================
-- Update Desember 2026 (16 Des): Arsip CIF lanjutan & Notifikasi per peran
-- Jalankan sekali di Supabase → SQL Editor. Aman dijalankan berulang kali.
-- Butuh SQL 2026-12-09_arsip_cif.sql sudah pernah dijalankan.
-- ============================================================================

-- ─────────────────────────────────────────────────────────────────────────
-- A. ARSIP CIF LANJUTAN
-- ─────────────────────────────────────────────────────────────────────────

-- A1. Penanda "sudah ditinjau, memang orang berbeda" untuk nama kembar
ALTER TABLE public.arsip_debitur ADD COLUMN IF NOT EXISTS tinjau_beda_at timestamptz;

-- A2. Isi CIF dari berkas MLF lama (hanya nomor rekening, nomor PK, CIF yang dikirim).
--     Mengisi l0fisn yang masih kosong di mlf_data, lalu mengisi CIF debitur arsip
--     yang map-nya cocok lewat nomor rekening ATAU nomor PK (untuk map lama yang
--     kreditnya lunas sebelum Bluebook punya data MLF).
CREATE OR REPLACE FUNCTION public.mlf_isi_cif(p_brcd text, p_data jsonb)
RETURNS TABLE (mlf_diisi integer, debitur_diisi integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_mlf integer := 0;
  v_deb integer := 0;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::app_role) THEN
    RAISE EXCEPTION 'Hanya admin yang boleh mengisi CIF dari MLF lama';
  END IF;

  CREATE TEMP TABLE IF NOT EXISTS _cif_lama (rek text, pk text, cif text) ON COMMIT DROP;
  TRUNCATE _cif_lama;
  INSERT INTO _cif_lama
  SELECT NULLIF(btrim(x->>'rek'), ''), NULLIF(upper(btrim(x->>'pk')), ''), NULLIF(btrim(x->>'cif'), '')
  FROM jsonb_array_elements(p_data) x;
  DELETE FROM _cif_lama WHERE cif IS NULL;

  UPDATE public.mlf_data m
     SET l0fisn = p.cif
    FROM (SELECT DISTINCT ON (rek) rek, cif FROM _cif_lama WHERE rek IS NOT NULL ORDER BY rek) p
   WHERE m.brcd = p_brcd AND m.l0lnno = p.rek AND NULLIF(btrim(m.l0fisn), '') IS NULL;
  GET DIAGNOSTICS v_mlf = ROW_COUNT;

  WITH calon AS (
    SELECT b.debitur_id AS id, min(p.cif) AS cif
      FROM public.arsip_berkas b
      JOIN _cif_lama p
        ON (p.rek IS NOT NULL AND p.rek = b.no_rekening)
        OR (p.pk IS NOT NULL AND p.pk = upper(btrim(b.nomor_pk)))
     WHERE b.brcd = p_brcd AND b.debitur_id IS NOT NULL
     GROUP BY b.debitur_id
    HAVING count(DISTINCT p.cif) = 1
  )
  UPDATE public.arsip_debitur d
     SET cif = c.cif
    FROM calon c
   WHERE d.id = c.id AND NULLIF(btrim(d.cif), '') IS NULL;
  GET DIAGNOSTICS v_deb = ROW_COUNT;

  RETURN QUERY SELECT v_mlf, v_deb;
END;
$$;
REVOKE ALL ON FUNCTION public.mlf_isi_cif(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mlf_isi_cif(text, jsonb) TO authenticated;

-- A3. Gabungkan debitur secara manual (dari layar Tinjau Debitur).
--     Semua map dipindah ke debitur tujuan; CIF/NIK tujuan diisi bila kosong.
CREATE OR REPLACE FUNCTION public.arsip_gabung_debitur(p_tujuan uuid, p_asal uuid[])
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_pindah integer := 0;
  v_cif_beda integer;
BEGIN
  IF NOT public.is_approved_user() OR public.is_demo_user() THEN
    RAISE EXCEPTION 'tidak berwenang';
  END IF;

  SELECT count(DISTINCT NULLIF(btrim(cif), '')) INTO v_cif_beda
    FROM public.arsip_debitur
   WHERE id = p_tujuan OR id = ANY (p_asal);
  IF v_cif_beda > 1 THEN
    RAISE EXCEPTION 'CIF berbeda — debitur ini orang yang berbeda dan tidak boleh digabung';
  END IF;

  UPDATE public.arsip_debitur t
     SET cif = COALESCE(NULLIF(btrim(t.cif), ''), (SELECT max(NULLIF(btrim(a.cif), '')) FROM public.arsip_debitur a WHERE a.id = ANY (p_asal)))
   WHERE t.id = p_tujuan;

  UPDATE public.arsip_berkas SET debitur_id = p_tujuan WHERE debitur_id = ANY (p_asal);
  GET DIAGNOSTICS v_pindah = ROW_COUNT;

  DELETE FROM public.arsip_debitur WHERE id = ANY (p_asal) AND id <> p_tujuan;
  RETURN v_pindah;
END;
$$;
REVOKE ALL ON FUNCTION public.arsip_gabung_debitur(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.arsip_gabung_debitur(uuid, uuid[]) TO authenticated;

-- ─────────────────────────────────────────────────────────────────────────
-- B. NOTIFIKASI PER PERAN
-- ─────────────────────────────────────────────────────────────────────────

-- B1. Preferensi notifikasi & kode AO tersimpan di akun (sama di semua perangkat)
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS notif_kategori text[];
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS kode_ao text;
COMMENT ON COLUMN public.profiles.kode_ao IS 'Kode AO di MLF (kolom L0USID) — notifikasi kredit hanya debitur kelolaan.';

-- B2. Status "sudah dibaca" per orang
CREATE TABLE IF NOT EXISTS public.notif_dibaca (
  user_id   uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  notif_id  text NOT NULL,
  dibaca_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, notif_id)
);
CREATE INDEX IF NOT EXISTS idx_notif_dibaca_waktu ON public.notif_dibaca (user_id, dibaca_at DESC);

ALTER TABLE public.notif_dibaca ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "notif_dibaca_milik_sendiri" ON public.notif_dibaca;
CREATE POLICY "notif_dibaca_milik_sendiri" ON public.notif_dibaca FOR ALL TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());

-- B3. Setiap orang boleh mengubah preferensi notifikasi & kode AO miliknya sendiri.
--     (Kolom lain di profiles tetap mengikuti kebijakan yang sudah ada.)
CREATE OR REPLACE FUNCTION public.notif_simpan_pref(p_kategori text[], p_kode_ao text, p_ubah_ao boolean)
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  UPDATE public.profiles
     SET notif_kategori = COALESCE(p_kategori, notif_kategori),
         kode_ao = CASE WHEN p_ubah_ao THEN NULLIF(upper(btrim(p_kode_ao)), '') ELSE kode_ao END
   WHERE user_id = auth.uid();
$$;
REVOKE ALL ON FUNCTION public.notif_simpan_pref(text[], text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.notif_simpan_pref(text[], text, boolean) TO authenticated;

-- B4. Bersihkan catatan dibaca yang sudah lebih dari 90 hari (aman dijalankan kapan saja)
DELETE FROM public.notif_dibaca WHERE dibaca_at < now() - interval '90 days';

NOTIFY pgrst, 'reload schema';

-- Cek: harus muncul 4 baris (tinjau_beda_at, notif_kategori, kode_ao, notif_dibaca)
SELECT 'arsip_debitur.tinjau_beda_at' AS ada FROM information_schema.columns WHERE table_name = 'arsip_debitur' AND column_name = 'tinjau_beda_at'
UNION ALL SELECT 'profiles.notif_kategori' FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'notif_kategori'
UNION ALL SELECT 'profiles.kode_ao' FROM information_schema.columns WHERE table_name = 'profiles' AND column_name = 'kode_ao'
UNION ALL SELECT 'tabel notif_dibaca' FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'notif_dibaca';
