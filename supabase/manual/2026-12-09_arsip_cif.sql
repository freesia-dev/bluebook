-- ============================================================================
-- CIF sebagai pengikat debitur (kolom L0FISN di MLF)
-- Aman dijalankan berulang kali.
-- ============================================================================

-- 1. MLF menyimpan CIF
ALTER TABLE public.mlf_data ADD COLUMN IF NOT EXISTS l0fisn text;
CREATE INDEX IF NOT EXISTS idx_mlf_data_brcd_fisn ON public.mlf_data (brcd, l0fisn);

-- 2. Debitur arsip punya CIF
ALTER TABLE public.arsip_debitur ADD COLUMN IF NOT EXISTS cif text;
CREATE INDEX IF NOT EXISTS idx_arsip_debitur_cif ON public.arsip_debitur (brcd, cif);
COMMENT ON COLUMN public.arsip_debitur.cif IS 'Nomor CIF (L0FISN di MLF). Satu CIF = satu orang.';

-- 3. Daftar induk rekening ikut membawa CIF (tipe hasil berubah → drop dulu)
DROP FUNCTION IF EXISTS public.arsip_master(text);
CREATE FUNCTION public.arsip_master(p_brcd text DEFAULT '143')
RETURNS TABLE (
  no_rekening   text,
  nama_debitur  text,
  nomor_pk      text,
  tanggal_akad  date,
  jatuh_tempo   date,
  plafon        numeric,
  baki          numeric,
  kol           integer,
  jenis_kredit  text,
  produk        text,
  status        text,
  terakhir_lihat date,
  cif           text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  jd_terakhir date;
BEGIN
  IF NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'tidak berwenang';
  END IF;

  SELECT max(m.jobdate) INTO jd_terakhir FROM public.mlf_data m WHERE m.brcd = p_brcd;
  IF jd_terakhir IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  WITH ringkas AS (
    SELECT
      m.l0lnno                                                   AS rek,
      max(m.jobdate)                                             AS jd_akhir,
      (array_agg(m.l0name  ORDER BY m.jobdate DESC))[1]          AS nama,
      (array_agg(m.l0narr  ORDER BY m.jobdate DESC))[1]          AS pk,
      (array_agg(m.date    ORDER BY m.jobdate DESC))[1]          AS akad,
      (array_agg(m.date1   ORDER BY m.jobdate DESC))[1]          AS tempo,
      (array_agg(m.pla     ORDER BY m.jobdate DESC))[1]          AS pla,
      (array_agg(m.baki    ORDER BY m.jobdate DESC))[1]          AS bak,
      (array_agg(m.kol     ORDER BY m.jobdate DESC))[1]          AS kolek,
      (array_agg(m.group2  ORDER BY m.jobdate DESC))[1]          AS gol,
      (array_agg(m.lytitl  ORDER BY m.jobdate DESC))[1]          AS prd,
      (array_agg(NULLIF(btrim(m.l0fisn), '') ORDER BY m.jobdate DESC)
         FILTER (WHERE NULLIF(btrim(m.l0fisn), '') IS NOT NULL))[1] AS fisn
    FROM public.mlf_data m
    WHERE m.brcd = p_brcd
      AND m.l0lnno IS NOT NULL
      AND m.l0lnno <> ''
    GROUP BY m.l0lnno
  )
  SELECT
    r.rek, r.nama, r.pk, r.akad::date, r.tempo::date, r.pla, r.bak, r.kolek::integer,
    r.gol, r.prd,
    CASE WHEN r.jd_akhir = jd_terakhir THEN 'aktif' ELSE 'lunas' END,
    r.jd_akhir::date,
    r.fisn
  FROM ringkas r
  ORDER BY r.akad NULLS LAST, r.nama;
END;
$$;

REVOKE ALL ON FUNCTION public.arsip_master(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.arsip_master(text) TO authenticated;

-- 4. Sinkron CIF: isi CIF debitur dari rekening di map-mapnya, lalu gabungkan
--    debitur yang CIF-nya sama (map dipindah ke debitur tertua, sisanya dihapus).
--    Dipanggil otomatis setelah upload MLF; boleh juga dijalankan manual.
CREATE OR REPLACE FUNCTION public.arsip_sinkron_cif(p_brcd text DEFAULT '143')
RETURNS TABLE (diisi integer, digabung integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_isi integer := 0;
  v_gabung integer := 0;
BEGIN
  IF NOT public.is_approved_user() THEN
    RAISE EXCEPTION 'tidak berwenang';
  END IF;

  -- CIF tiap rekening (nilai terbaru yang tidak kosong)
  CREATE TEMP TABLE IF NOT EXISTS _rek_cif (rek text PRIMARY KEY, cif text) ON COMMIT DROP;
  TRUNCATE _rek_cif;
  INSERT INTO _rek_cif
  SELECT m.l0lnno,
         (array_agg(btrim(m.l0fisn) ORDER BY m.jobdate DESC))[1]
  FROM public.mlf_data m
  WHERE m.brcd = p_brcd AND m.l0lnno <> '' AND NULLIF(btrim(m.l0fisn), '') IS NOT NULL
  GROUP BY m.l0lnno;

  -- debitur tanpa CIF: ambil dari rekening map-mapnya, hanya kalau CIF-nya tunggal
  WITH calon AS (
    SELECT b.debitur_id AS id, min(rc.cif) AS cif
    FROM public.arsip_berkas b
    JOIN _rek_cif rc ON rc.rek = b.no_rekening
    WHERE b.brcd = p_brcd AND b.debitur_id IS NOT NULL
    GROUP BY b.debitur_id
    HAVING count(DISTINCT rc.cif) = 1
  )
  UPDATE public.arsip_debitur d
     SET cif = c.cif
    FROM calon c
   WHERE d.id = c.id AND (d.cif IS NULL OR d.cif = '');
  GET DIAGNOSTICS v_isi = ROW_COUNT;

  -- gabungkan debitur ber-CIF sama
  WITH grup AS (
    SELECT d.id, d.cif,
           first_value(d.id) OVER (PARTITION BY d.cif ORDER BY d.created_at, d.id) AS tujuan
    FROM public.arsip_debitur d
    WHERE d.brcd = p_brcd AND d.cif IS NOT NULL AND d.cif <> ''
  ), pindah AS (
    UPDATE public.arsip_berkas b
       SET debitur_id = g.tujuan
      FROM grup g
     WHERE b.debitur_id = g.id AND g.id <> g.tujuan
    RETURNING b.id
  )
  SELECT count(*) INTO v_gabung FROM pindah;

  -- hapus debitur yang sudah tidak punya map setelah digabung
  DELETE FROM public.arsip_debitur d
   WHERE d.brcd = p_brcd AND d.cif IS NOT NULL AND d.cif <> ''
     AND NOT EXISTS (SELECT 1 FROM public.arsip_berkas b WHERE b.debitur_id = d.id)
     AND EXISTS (
       SELECT 1 FROM public.arsip_debitur o
        WHERE o.brcd = d.brcd AND o.cif = d.cif AND o.id <> d.id
          AND (o.created_at, o.id) < (d.created_at, d.id)
     );

  RETURN QUERY SELECT v_isi, v_gabung;
END;
$$;

REVOKE ALL ON FUNCTION public.arsip_sinkron_cif(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.arsip_sinkron_cif(text) TO authenticated;

NOTIFY pgrst, 'reload schema';

-- Cek: kolom baru ada
SELECT table_name, column_name FROM information_schema.columns
 WHERE (table_name = 'mlf_data' AND column_name = 'l0fisn')
    OR (table_name = 'arsip_debitur' AND column_name = 'cif');
