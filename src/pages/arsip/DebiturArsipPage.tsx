import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { supabase } from '@/integrations/supabase/client';
import { useArsipKonteks, type MapLengkap } from '@/hooks/use-arsip-konteks';
import { useDebiturArsip, samakanNama, type DebiturArsip } from '@/hooks/use-arsip';
import { useAuth } from '@/contexts/AuthContext';
import { IsiCifMlfLama } from '@/components/arsip/IsiCifMlfLama';
import { nomor } from '@/lib/arsip';
import { fmtNum } from '@/lib/mlf-utils';
import { toast } from 'sonner';
import { ArrowLeft, GitMerge, UserX, Search, Save, Fingerprint } from 'lucide-react';

interface Anggota { d: DebiturArsip; maps: MapLengkap[] }

const posisi = (m: MapLengkap) => (m.kode_laci ? `${m.kode_laci.slice(1)}-${nomor(m.nomor_urut)}` : m.kode_map);

/** Satu kelompok debitur bernama sama yang perlu diputuskan: digabung atau memang beda orang. */
const KelompokTinjau: React.FC<{ anggota: Anggota[]; selesai: () => void }> = ({ anggota, selesai }) => {
  const awal = [...anggota].sort((a, b) => Number(!!b.d.cif) - Number(!!a.d.cif) || b.maps.length - a.maps.length)[0];
  const [tujuan, setTujuan] = useState(awal.d.id);
  const [sibuk, setSibuk] = useState(false);
  const cifBeda = new Set(anggota.map((a) => a.d.cif?.trim()).filter(Boolean)).size > 1;

  const gabung = async () => {
    setSibuk(true);
    const asal = anggota.map((a) => a.d.id).filter((id) => id !== tujuan);
    const { data, error } = await (supabase as any).rpc('arsip_gabung_debitur', { p_tujuan: tujuan, p_asal: asal });
    setSibuk(false);
    if (error) { toast.error('Gagal menggabungkan', { description: error.message }); return; }
    toast.success(`Digabung: ${fmtNum(Number(data) || 0)} map dipindah`);
    selesai();
  };
  const beda = async () => {
    setSibuk(true);
    const { error } = await (supabase as any).from('arsip_debitur').update({ tinjau_beda_at: new Date().toISOString() }).in('id', anggota.map((a) => a.d.id));
    setSibuk(false);
    if (error) { toast.error('Gagal menyimpan', { description: error.message }); return; }
    toast.success('Ditandai sebagai orang yang berbeda');
    selesai();
  };

  return (
    <Card>
      <CardContent className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-semibold">{anggota[0].d.nama}</h3>
          <Badge variant="secondary">{anggota.length} data debitur</Badge>
          {cifBeda && <Badge variant="outline" className="border-destructive/50 text-destructive">CIF berbeda</Badge>}
        </div>
        <fieldset className="space-y-2">
          <legend className="text-xs text-muted-foreground mb-1">Pilih data yang dipertahankan bila digabung:</legend>
          {anggota.map((a) => (
            <label key={a.d.id} className="flex items-start gap-3 rounded-lg border p-2.5 cursor-pointer has-[:checked]:border-primary has-[:checked]:bg-primary/5">
              <input type="radio" name={`tujuan-${anggota[0].d.id}`} className="mt-1 accent-primary" checked={tujuan === a.d.id} onChange={() => setTujuan(a.d.id)} disabled={cifBeda} />
              <span className="min-w-0 flex-1 text-sm">
                <span className="font-medium">{a.d.nama}</span>
                <span className="text-muted-foreground"> · CIF {a.d.cif || <i>belum ada</i>} · {a.maps.length} map</span>
                <span className="block text-xs text-muted-foreground truncate">
                  {a.maps.slice(0, 4).map((m) => `${posisi(m)} (${m.nomor_pk || m.no_rekening || 'tanpa PK'})`).join(' · ') || 'belum ada map'}
                </span>
              </span>
            </label>
          ))}
        </fieldset>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" onClick={gabung} disabled={sibuk || cifBeda}><GitMerge className="w-4 h-4 mr-1.5" />Gabungkan jadi satu</Button>
          <Button size="sm" variant="outline" onClick={beda} disabled={sibuk}><UserX className="w-4 h-4 mr-1.5" />Bukan orang yang sama</Button>
          {cifBeda && <span className="text-xs text-muted-foreground self-center">CIF-nya berbeda, jadi ini pasti dua orang.</span>}
        </div>
      </CardContent>
    </Card>
  );
};

/** Isi CIF satu debitur secara manual (dari sampul map / CIF di sistem). */
const BarisCif: React.FC<{ a: Anggota; simpan: (id: string, cif: string) => Promise<void> }> = ({ a, simpan }) => {
  const [cif, setCif] = useState('');
  return (
    <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-sm">
      <div className="min-w-0 flex-1">
        <p className="font-medium truncate">{a.d.nama}</p>
        <p className="text-xs text-muted-foreground truncate">{a.maps.map((m) => `${posisi(m)} · ${m.nomor_pk || m.no_rekening || 'tanpa PK'}`).join('  |  ')}</p>
      </div>
      <Input value={cif} onChange={(e) => setCif(e.target.value.replace(/\s/g, ''))} placeholder="Nomor CIF" className="w-36 h-9" aria-label={`CIF ${a.d.nama}`} />
      <Button size="sm" variant="outline" disabled={cif.length < 3} onClick={() => simpan(a.d.id, cif)}><Save className="w-4 h-4 mr-1" />Simpan</Button>
    </div>
  );
};

const DebiturArsipPage: React.FC = () => {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [sp, setSp] = useSearchParams();
  const { isAdmin } = useAuth();
  const k = useArsipKonteks();
  const qDeb = useDebiturArsip();
  const [kata, setKata] = useState('');

  const anggota = useMemo(() => {
    const perDeb = new Map<string, MapLengkap[]>();
    k.maps.forEach((m) => { if (m.debitur_id) perDeb.set(m.debitur_id, [...(perDeb.get(m.debitur_id) ?? []), m]); });
    return (qDeb.data ?? []).map((d) => ({ d, maps: perDeb.get(d.id) ?? [] }));
  }, [qDeb.data, k.maps]);

  const kelompok = useMemo(() => {
    const g = new Map<string, Anggota[]>();
    anggota.forEach((a) => { const kunci = samakanNama(a.d.nama); g.set(kunci, [...(g.get(kunci) ?? []), a]); });
    return [...g.values()].filter((x) => {
      if (x.length < 2) return false;
      if (x.every((a) => a.d.tinjau_beda_at)) return false;
      const cif = x.map((a) => a.d.cif?.trim()).filter(Boolean);
      return cif.length < x.length; // ada yang belum ber-CIF → belum pasti
    }).sort((a, b) => a[0].d.nama.localeCompare(b[0].d.nama));
  }, [anggota]);

  const tanpaCif = useMemo(() => {
    const q = samakanNama(kata);
    return anggota.filter((a) => !a.d.cif?.trim() && a.maps.length > 0 && (!q || samakanNama(a.d.nama).includes(q)));
  }, [anggota, kata]);
  const berCif = anggota.filter((a) => a.d.cif?.trim()).length;

  const segarkan = () => { qc.invalidateQueries({ queryKey: ['arsip-debitur'] }); qc.invalidateQueries({ queryKey: ['arsip-berkas'] }); };
  const simpanCif = async (id: string, cif: string) => {
    const { error } = await (supabase as any).from('arsip_debitur').update({ cif }).eq('id', id);
    if (error) { toast.error('Gagal menyimpan CIF', { description: error.message }); return; }
    toast.success('CIF tersimpan');
    segarkan();
  };

  const tab = sp.get('tab') || 'tinjau';
  return (
    <MainLayout>
      <button type="button" onClick={() => navigate('/arsip')} className="text-sm text-muted-foreground flex items-center gap-1 mb-2 hover:text-foreground">
        <ArrowLeft className="w-4 h-4" /> Peta kabinet
      </button>
      <PageHeader title="Debitur & CIF" description="Satu CIF = satu orang. Rapikan debitur yang tercatat dobel dan lengkapi CIF yang masih kosong." />

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        {[
          ['Debitur arsip', fmtNum(anggota.length)],
          ['Sudah ber-CIF', fmtNum(berCif)],
          ['Belum ber-CIF (punya map)', fmtNum(anggota.filter((a) => !a.d.cif?.trim() && a.maps.length).length)],
          ['Perlu ditinjau', fmtNum(kelompok.length)],
        ].map(([l, v]) => (
          <Card key={l}><CardContent className="p-3"><p className="text-xs text-muted-foreground">{l}</p><p className="text-xl font-bold tabular-nums">{v}</p></CardContent></Card>
        ))}
      </div>

      <Tabs value={tab} onValueChange={(v) => setSp({ tab: v }, { replace: true })}>
        <TabsList className="mb-3 flex-wrap h-auto">
          <TabsTrigger value="tinjau">Nama kembar · {kelompok.length}</TabsTrigger>
          <TabsTrigger value="cif">Belum ber-CIF · {tanpaCif.length}</TabsTrigger>
          {isAdmin && <TabsTrigger value="mlf">Isi dari MLF lama</TabsTrigger>}
        </TabsList>

        <TabsContent value="tinjau" className="space-y-3">
          <p className="text-sm text-muted-foreground">Debitur bernama sama yang salah satunya belum punya CIF. Gabungkan kalau orangnya sama, atau tandai bukan orang yang sama supaya tidak muncul lagi.</p>
          {kelompok.length === 0
            ? <Card><CardContent className="p-6 text-sm text-muted-foreground text-center">Tidak ada nama kembar yang perlu ditinjau.</CardContent></Card>
            : kelompok.map((g) => <KelompokTinjau key={g.map((a) => a.d.id).join()} anggota={g} selesai={segarkan} />)}
        </TabsContent>

        <TabsContent value="cif" className="space-y-3">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={kata} onChange={(e) => setKata(e.target.value)} placeholder="Cari nama" className="pl-9" aria-label="Cari nama debitur" />
          </div>
          <Card>
            <CardContent className="p-0 divide-y">
              {tanpaCif.length === 0
                ? <p className="p-6 text-sm text-muted-foreground text-center flex items-center justify-center gap-2"><Fingerprint className="w-4 h-4" />Semua debitur yang punya map sudah ber-CIF.</p>
                : tanpaCif.slice(0, 100).map((a) => <BarisCif key={a.d.id} a={a} simpan={simpanCif} />)}
            </CardContent>
          </Card>
          {tanpaCif.length > 100 && <p className="text-xs text-muted-foreground">Menampilkan 100 dari {fmtNum(tanpaCif.length)}. Persempit dengan pencarian, atau isi otomatis lewat tab "Isi dari MLF lama".</p>}
        </TabsContent>

        {isAdmin && <TabsContent value="mlf"><IsiCifMlfLama /></TabsContent>}
      </Tabs>
    </MainLayout>
  );
};

export default DebiturArsipPage;
