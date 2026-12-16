import React, { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { supabase } from '@/integrations/supabase/client';
import { sinkronCif } from '@/hooks/use-arsip';
import { fmtNum } from '@/lib/mlf-utils';
import { toast } from 'sonner';
import { History, Loader2, Upload, CheckCircle2 } from 'lucide-react';

interface Pasangan { rek: string | null; pk: string | null; cif: string }

const norm = (s: string) => s.toLowerCase().replace(/[\s_\-./]/g, '');

/** Baca satu berkas MLF lama: hanya nomor rekening, nomor PK, dan CIF. */
async function bacaBerkas(file: File): Promise<Pasangan[]> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: false });
  const nama = wb.SheetNames.includes('Master_Loan_Filter') ? 'Master_Loan_Filter' : wb.SheetNames[0];
  const aoa: unknown[][] = XLSX.utils.sheet_to_json(wb.Sheets[nama], { header: 1, defval: null, blankrows: false });
  if (aoa.length < 2) return [];
  const kepala = (aoa[0] as unknown[]).map((h) => norm(String(h ?? '')));
  const cari = (...n: string[]) => { for (const x of n) { const i = kepala.indexOf(norm(x)); if (i >= 0) return i; } return -1; };
  const iRek = cari('L0LNNO'); const iPk = cari('L0NARR'); const iCif = cari('L0FISN', 'CIF', 'CIFNO', 'NOCIF');
  if (iCif < 0) throw new Error(`${file.name}: kolom L0FISN (CIF) tidak ada`);
  const teks = (v: unknown) => (v === null || v === undefined ? null : String(v).trim() || null);
  const hasil: Pasangan[] = [];
  for (const baris of aoa.slice(1) as unknown[][]) {
    const cif = teks(baris[iCif]);
    if (!cif) continue;
    const rek = iRek >= 0 ? teks(baris[iRek]) : null;
    const pk = iPk >= 0 ? teks(baris[iPk]) : null;
    if (rek || pk) hasil.push({ rek, pk, cif });
  }
  return hasil;
}

/**
 * Mengisi CIF dari berkas MLF lama tanpa mengunggah ulang datanya. Yang dikirim
 * ke database hanya pasangan nomor rekening / nomor PK → CIF; baris yang sudah
 * punya CIF tidak ditimpa.
 */
export const IsiCifMlfLama: React.FC = () => {
  const qc = useQueryClient();
  const ref = useRef<HTMLInputElement>(null);
  const [jalan, setJalan] = useState(false);
  const [maju, setMaju] = useState({ ke: 0, dari: 0, tahap: '' });
  const [hasil, setHasil] = useState<string | null>(null);

  const proses = async (files: File[]) => {
    if (!files.length) return;
    setJalan(true); setHasil(null);
    try {
      const unik = new Map<string, Pasangan>();
      let gagal: string[] = [];
      for (let i = 0; i < files.length; i++) {
        setMaju({ ke: i, dari: files.length, tahap: `Membaca ${files[i].name}` });
        try {
          for (const p of await bacaBerkas(files[i])) unik.set(`${p.rek ?? ''}|${p.pk ?? ''}`, p);
        } catch (e) { gagal = [...gagal, (e as Error).message]; }
      }
      const semua = [...unik.values()];
      if (!semua.length) throw new Error(gagal[0] || 'Tidak ada pasangan rekening–CIF yang terbaca.');
      const POTONG = 1500;
      let mlf = 0; let deb = 0;
      for (let i = 0; i < semua.length; i += POTONG) {
        setMaju({ ke: i, dari: semua.length, tahap: 'Mengisi CIF' });
        const { data, error } = await (supabase as any).rpc('mlf_isi_cif', { p_brcd: '143', p_data: semua.slice(i, i + POTONG) });
        if (error) {
          if (/mlf_isi_cif/.test(error.message || '')) throw new Error('Fungsi database belum ada — jalankan SQL update Desember dulu.');
          throw error;
        }
        const b = Array.isArray(data) ? data[0] : data;
        mlf += Number(b?.mlf_diisi) || 0; deb += Number(b?.debitur_diisi) || 0;
      }
      setMaju({ ke: semua.length, dari: semua.length, tahap: 'Menggabungkan debitur dobel' });
      const s = await sinkronCif('143');
      ['arsip-debitur', 'arsip-berkas', 'arsip-master'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
      setHasil(`${fmtNum(files.length - gagal.length)} berkas dibaca · ${fmtNum(semua.length)} pasangan CIF · ${fmtNum(mlf)} baris MLF diisi · ${fmtNum(deb + (s?.diisi ?? 0))} debitur arsip mendapat CIF · ${fmtNum(s?.digabung ?? 0)} map pindah karena debitur dobel digabung.${gagal.length ? ` Dilewati: ${gagal.join('; ')}` : ''}`);
      toast.success('CIF dari MLF lama selesai diisi');
    } catch (e) {
      toast.error('Gagal mengisi CIF', { description: (e as Error).message });
    } finally {
      setJalan(false);
      if (ref.current) ref.current.value = '';
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center gap-2"><History className="w-4 h-4 text-primary" aria-hidden />Isi CIF dari MLF lama</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">
          Pilih satu atau banyak berkas MLF lama (.xls/.xlsx) sekaligus. Bluebook hanya membaca kolom nomor rekening (L0LNNO), nomor PK (L0NARR), dan CIF (L0FISN),
          lalu mengisi CIF yang masih kosong — data lain tidak diunggah dan tidak ada yang ditimpa. Map lama yang kreditnya sudah lunas ikut tersambung lewat nomor rekening atau nomor PK.
        </p>
        <input ref={ref} type="file" multiple accept=".xls,.xlsx" className="hidden" onChange={(e) => proses(Array.from(e.target.files ?? []))} />
        <Button onClick={() => ref.current?.click()} disabled={jalan}>
          {jalan ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Upload className="w-4 h-4 mr-2" />}
          {jalan ? maju.tahap : 'Pilih berkas MLF lama'}
        </Button>
        {jalan && maju.dari > 0 && <Progress value={(maju.ke / maju.dari) * 100} aria-label="Kemajuan" />}
        {hasil && (
          <p className="flex gap-2 rounded-lg border border-success/40 bg-success/10 p-3 text-success-foreground">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-success" aria-hidden /><span className="text-foreground">{hasil}</span>
          </p>
        )}
      </CardContent>
    </Card>
  );
};
