import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/hooks/use-toast';

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}

/**
 * Ubah password akun sendiri. Password lama dicek dulu (masuk ulang dengan
 * password lama) supaya orang lain yang kebetulan memakai HP yang masih login
 * tidak bisa mengganti password begitu saja.
 */
export const UbahPasswordDialog: React.FC<Props> = ({ open, onOpenChange }) => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [lama, setLama] = useState('');
  const [baru, setBaru] = useState('');
  const [ulang, setUlang] = useState('');
  const [lihat, setLihat] = useState(false);
  const [proses, setProses] = useState(false);
  const [galat, setGalat] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!open) { setLama(''); setBaru(''); setUlang(''); setGalat({}); setLihat(false); }
  }, [open]);

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault();
    const g: Record<string, string> = {};
    if (!lama) g.lama = 'Isi password yang dipakai sekarang.';
    if (baru.length < 8) g.baru = 'Password baru minimal 8 karakter.';
    else if (baru === lama) g.baru = 'Password baru harus berbeda dari yang lama.';
    if (ulang !== baru) g.ulang = 'Ulangi password baru persis sama.';
    setGalat(g);
    if (Object.keys(g).length || !user?.email) return;

    setProses(true);
    try {
      const cek = await supabase.auth.signInWithPassword({ email: user.email, password: lama });
      if (cek.error) {
        setGalat({ lama: 'Password lama salah.' });
        return;
      }
      const { error } = await supabase.auth.updateUser({ password: baru });
      if (error) {
        setGalat({ baru: error.message.includes('weak') ? 'Password terlalu lemah, pakai kombinasi huruf dan angka.' : error.message });
        return;
      }
      toast({ title: 'Password diganti', description: 'Pakai password baru saat masuk berikutnya.' });
      onOpenChange(false);
    } finally {
      setProses(false);
    }
  };

  const ketik = lihat ? 'text' : 'password';

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><KeyRound className="h-5 w-5 text-primary" aria-hidden /> Ubah password</DialogTitle>
          <DialogDescription>Akun {user?.email}</DialogDescription>
        </DialogHeader>
        <form onSubmit={simpan} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <Label htmlFor="pw-lama">Password sekarang</Label>
            <Input id="pw-lama" type={ketik} autoComplete="current-password" value={lama} onChange={(e) => setLama(e.target.value)}
              aria-invalid={!!galat.lama} aria-describedby={galat.lama ? 'pw-lama-galat' : undefined} />
            {galat.lama && <p id="pw-lama-galat" className="text-sm text-destructive">{galat.lama}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pw-baru">Password baru</Label>
            <Input id="pw-baru" type={ketik} autoComplete="new-password" value={baru} onChange={(e) => setBaru(e.target.value)}
              aria-invalid={!!galat.baru} aria-describedby="pw-baru-ket" />
            <p id="pw-baru-ket" className={galat.baru ? 'text-sm text-destructive' : 'text-xs text-muted-foreground'}>
              {galat.baru || 'Minimal 8 karakter.'}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pw-ulang">Ulangi password baru</Label>
            <Input id="pw-ulang" type={ketik} autoComplete="new-password" value={ulang} onChange={(e) => setUlang(e.target.value)}
              aria-invalid={!!galat.ulang} aria-describedby={galat.ulang ? 'pw-ulang-galat' : undefined} />
            {galat.ulang && <p id="pw-ulang-galat" className="text-sm text-destructive">{galat.ulang}</p>}
          </div>
          <button type="button" onClick={() => setLihat((v) => !v)} className="flex items-center gap-1.5 text-sm font-medium text-primary">
            {lihat ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
            {lihat ? 'Sembunyikan password' : 'Tampilkan password'}
          </button>
          <DialogFooter className="gap-2 sm:gap-2">
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Batal</Button>
            <Button type="submit" disabled={proses}>
              {proses && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />} Simpan password
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};

export default UbahPasswordDialog;
