import React, { useState } from 'react';
import { MainLayout } from '@/components/layout/MainLayout';
import { PageHeader } from '@/components/ui/page-header';
import { DataTable } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { KeyRound, Check, X, UserPlus, Mail, Copy, RefreshCw, Eye, EyeOff, Loader2 } from 'lucide-react';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { 
  useUsersData, 
  useAddUserRole, 
  useUpdateUserRole, 
  useDeleteUserRole,
  useApproveUser,
  useRejectUser,
  useInfoAkun,
  UserRoleDisplay,
  PendingUser
} from '@/hooks/use-users-data';
import { ROLE_LABELS, AppRole } from '@/lib/role-permissions';

const ROLE_OPTIONS: AppRole[] = [
  'user', 'admin', 'demo', 'kic', 'meranti', 'officer_rk', 'officer_kredit',
  'staff_admin_kcp', 'pemimpin', 'teller', 'cs', 'security', 'team_leader_security', 'ob',
];

const UsersPage: React.FC = () => {
  const { toast } = useToast();
  
  // React Query hooks
  const { data: usersData, isLoading } = useUsersData();
  const addRoleMutation = useAddUserRole();
  const updateRoleMutation = useUpdateUserRole();
  const deleteRoleMutation = useDeleteUserRole();
  const approveMutation = useApproveUser();
  const rejectMutation = useRejectUser();

  const { isAdmin } = useAuth();
  const dataMentah = usersData?.rolesWithProfile || [];
  const pendingUsers = usersData?.pendingUsers || [];
  const tanpaPeran = usersData?.tanpaPeran || [];
  const { data: infoAkun = {}, isFetching: memuatEmail } = useInfoAkun(dataMentah.map((d) => d.userId), isAdmin);
  // Email dilengkapi dari fungsi admin (bukan kode UUID); juga ikut dicari di kotak cari
  const data = dataMentah.map((d) => ({ ...d, email: infoAkun[d.userId]?.email ?? d.email, terakhirMasuk: infoAkun[d.userId]?.terakhirMasuk }));
  const [lihatPw, setLihatPw] = useState(false);
  const [mengirimTautan, setMengirimTautan] = useState(false);

  const buatPasswordAcak = () => {
    const huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const acak = new Uint32Array(12);
    crypto.getRandomValues(acak);
    setNewPassword(Array.from(acak, (n) => huruf[n % huruf.length]).join(''));
    setLihatPw(true);
  };

  const kirimTautanReset = async () => {
    const email = selectedItem?.email;
    if (!email) {
      toast({ title: 'Email belum diketahui', description: 'Tunggu sebentar sampai email akun termuat, lalu coba lagi.', variant: 'destructive' });
      return;
    }
    setMengirimTautan(true);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      if (error) throw error;
      toast({ title: 'Tautan terkirim', description: `Tautan untuk membuat password baru dikirim ke ${email}.` });
      setIsResetPasswordOpen(false);
    } catch (error: unknown) {
      toast({ title: 'Gagal mengirim tautan', description: error instanceof Error ? error.message : 'Coba lagi nanti.', variant: 'destructive' });
    } finally {
      setMengirimTautan(false);
    }
  };

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isResetPasswordOpen, setIsResetPasswordOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState<UserRoleDisplay | null>(null);
  const [formData, setFormData] = useState({ userId: '', role: 'user' as AppRole });
  const [editFormData, setEditFormData] = useState({ role: 'user' as AppRole });
  const [newPassword, setNewPassword] = useState('');
  const [isResetting, setIsResetting] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [viewLoading, setViewLoading] = useState(false);
  const [viewDetail, setViewDetail] = useState<Record<string, unknown> | null>(null);
  
  // Create user form
  const [isCreateUserOpen, setIsCreateUserOpen] = useState(false);
  const [isCreatingUser, setIsCreatingUser] = useState(false);
  const [createUserForm, setCreateUserForm] = useState({ 
    email: '', 
    password: '', 
    nama: '', 
    role: 'user' as AppRole
  });

  const resetForm = () => setFormData({ userId: '', role: 'user' });

  const handleAdd = async () => {
    if (!formData.userId) {
      toast({ title: 'Pilih pengguna dulu', description: 'Pilih akun yang akan diberi peran.', variant: 'destructive' });
      return;
    }
    try {
      await addRoleMutation.mutateAsync({ userId: formData.userId, role: formData.role });
      toast({ title: 'Berhasil', description: 'Role user berhasil ditambahkan.' });
      setIsAddOpen(false);
      resetForm();
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Gagal menambahkan role user.';
      toast({ title: 'Error', description: errorMessage, variant: 'destructive' });
    }
  };

  const handleEdit = async () => {
    if (!selectedItem) return;
    try {
      await updateRoleMutation.mutateAsync({ id: selectedItem.id, role: editFormData.role });
      toast({ title: 'Berhasil', description: 'Role user berhasil diperbarui.' });
      setIsEditOpen(false);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Gagal memperbarui role user.';
      toast({ title: 'Error', description: errorMessage, variant: 'destructive' });
    }
  };

  const handleDelete = async () => {
    if (!selectedItem) return;
    try {
      await deleteRoleMutation.mutateAsync(selectedItem.id);
      toast({ title: 'Berhasil', description: 'Role user berhasil dihapus.' });
      setIsDeleteOpen(false);
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Gagal menghapus role user.';
      toast({ title: 'Error', description: errorMessage, variant: 'destructive' });
    }
  };

  const handleResetPassword = async () => {
    if (!selectedItem || !newPassword) return;
    
    if (newPassword.length < 8) {
      toast({ title: 'Error', description: 'Password minimal 8 karakter.', variant: 'destructive' });
      return;
    }

    setIsResetting(true);
    try {
      const { data, error } = await supabase.functions.invoke('admin-reset-password', {
        body: { userId: selectedItem.userId, newPassword }
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({ title: 'Berhasil', description: 'Password berhasil direset.' });
      setIsResetPasswordOpen(false);
      setNewPassword('');
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Gagal reset password.';
      toast({ title: 'Error', description: errorMessage, variant: 'destructive' });
    } finally {
      setIsResetting(false);
    }
  };

  const handleApproveUser = async (userId: string) => {
    try {
      await approveMutation.mutateAsync(userId);
      toast({ title: 'Berhasil', description: 'User berhasil diapprove.' });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Gagal approve user.';
      toast({ title: 'Error', description: errorMessage, variant: 'destructive' });
    }
  };

  const handleRejectUser = async (userId: string) => {
    try {
      await rejectMutation.mutateAsync(userId);
      toast({ title: 'Berhasil', description: 'User berhasil ditolak.' });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Gagal menolak user.';
      toast({ title: 'Error', description: errorMessage, variant: 'destructive' });
    }
  };

  const handleCreateUser = async () => {
    if (!createUserForm.email || !createUserForm.password || !createUserForm.nama) {
      toast({ title: 'Error', description: 'Email, password, dan nama wajib diisi.', variant: 'destructive' });
      return;
    }

    if (createUserForm.password.length < 8) {
      toast({ title: 'Error', description: 'Password minimal 8 karakter.', variant: 'destructive' });
      return;
    }

    setIsCreatingUser(true);
    try {
      const { data, error } = await supabase.functions.invoke('admin-create-user', {
        body: createUserForm
      });

      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      toast({ title: 'Berhasil', description: 'User berhasil dibuat.' });
      setIsCreateUserOpen(false);
      setCreateUserForm({ email: '', password: '', nama: '', role: 'user' });
    } catch (error: unknown) {
      const errorMessage = error instanceof Error ? error.message : 'Gagal membuat user.';
      toast({ title: 'Error', description: errorMessage, variant: 'destructive' });
    } finally {
      setIsCreatingUser(false);
    }
  };

  const openEditDialog = (item: UserRoleDisplay) => {
    setSelectedItem(item);
    setEditFormData({ role: item.role });
    setIsEditOpen(true);
  };

  const openViewDialog = async (item: UserRoleDisplay) => {
    setSelectedItem(item);
    setViewDetail(null);
    setIsViewOpen(true);
    setViewLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke('admin-get-user', {
        body: { userId: item.userId }
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      setViewDetail(data);
    } catch (error: unknown) {
      const msg = error instanceof Error ? error.message : 'Gagal memuat detail user.';
      toast({ title: 'Error', description: msg, variant: 'destructive' });
    } finally {
      setViewLoading(false);
    }
  };

  const openResetPasswordDialog = (item: UserRoleDisplay) => {
    setSelectedItem(item);
    setNewPassword('');
    setIsResetPasswordOpen(true);
  };

  const inisial = (nama?: string) =>
    (nama || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase()).join('');

  const columns = [
    {
      key: 'nama',
      header: 'Pengguna',
      render: (item: UserRoleDisplay & { terakhirMasuk?: string }) => (
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary" aria-hidden>
            {inisial(item.nama)}
          </span>
          <div className="min-w-0">
            <div className="truncate font-medium">{item.nama || 'Tanpa nama'}</div>
            <div className="truncate text-sm text-muted-foreground">
              {item.email || (memuatEmail ? 'memuat email…' : 'email tidak tersedia')}
            </div>
          </div>
        </div>
      ),
    },
    { key: 'email', header: 'Email', className: 'hidden', render: (item: UserRoleDisplay) => item.email || '-' },
    {
      key: 'role',
      header: 'Peran',
      render: (item: UserRoleDisplay) => (
        <Badge variant={item.role === 'admin' ? 'default' : (item.role === 'demo' || item.role === 'pemimpin') ? 'outline' : 'secondary'}>
          {ROLE_LABELS[item.role] ?? item.role}
        </Badge>
      ),
    },
    {
      key: 'terakhirMasuk',
      header: 'Terakhir masuk',
      render: (item: UserRoleDisplay & { terakhirMasuk?: string }) =>
        item.terakhirMasuk ? new Date(item.terakhirMasuk).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-',
    },
  ];

  const pendingColumns = [
    { key: 'nama', header: 'Nama', render: (item: PendingUser) => <span className="font-medium">{item.nama || '-'}</span> },
    { key: 'createdAt', header: 'Tanggal Daftar', render: (item: PendingUser) => item.createdAt.toLocaleDateString('id-ID') },
    {
      key: 'actions',
      header: 'Aksi',
      render: (item: PendingUser) => (
        <div className="flex gap-1">
          <Button
            variant="default"
            size="sm"
            onClick={() => handleApproveUser(item.userId)}
            className="bg-success text-success-foreground hover:bg-success/90"
            disabled={approveMutation.isPending}
          >
            <Check className="h-4 w-4 mr-1" />
            Setujui
          </Button>
          <Button
            variant="destructive"
            size="sm"
            onClick={() => handleRejectUser(item.userId)}
            disabled={rejectMutation.isPending}
          >
            <X className="h-4 w-4 mr-1" />
            Tolak
          </Button>
        </div>
      )
    }
  ];

  if (isLoading) {
    return (
      <MainLayout>
        <PageHeader title="Pengaturan User" description="Kelola pengguna sistem" />
        <div className="flex items-center justify-center h-64">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <PageHeader
        title="Pengguna & peran"
        description="Akun, peran, persetujuan, dan reset password"
        actions={
          <Button onClick={() => setIsCreateUserOpen(true)} className="gap-2">
            <UserPlus className="w-4 h-4" aria-hidden />
            Buat akun baru
          </Button>
        }
      />
      <Tabs defaultValue="roles" className="w-full">
        <TabsList className="mb-4">
          <TabsTrigger value="roles">Role User ({data.length})</TabsTrigger>
          <TabsTrigger value="pending">
            Menunggu Approval 
            {pendingUsers.length > 0 && (
              <Badge variant="destructive" className="ml-2">{pendingUsers.length}</Badge>
            )}
          </TabsTrigger>
        </TabsList>

        <TabsContent value="roles">
          <DataTable 
            data={data} 
            columns={columns} 
            onAdd={tanpaPeran.length > 0 ? () => { resetForm(); setIsAddOpen(true); } : undefined}
            onView={(item) => openViewDialog(item)}
            onEdit={(item) => openEditDialog(item)}
            onDelete={(item) => { setSelectedItem(item); setIsDeleteOpen(true); }}
            rowMenuItems={(item) => (
              <DropdownMenuItem onClick={() => openResetPasswordDialog(item)}>
                <KeyRound className="mr-2 h-4 w-4" aria-hidden /> Reset password
              </DropdownMenuItem>
            )}
            searchPlaceholder="Cari nama, email, atau peran..."
            addLabel="Beri peran"
          />
        </TabsContent>

        <TabsContent value="pending">
          {pendingUsers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              Tidak ada user yang menunggu approval.
            </div>
          ) : (
            <DataTable 
              data={pendingUsers} 
              columns={pendingColumns} 
              searchPlaceholder="Cari user..." 
            />
          )}
        </TabsContent>
      </Tabs>
      
      {/* Add Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Beri peran ke pengguna</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="beri-peran-pengguna">Pengguna <span className="text-destructive">*</span></Label>
              <Select value={formData.userId} onValueChange={(v) => setFormData({ ...formData, userId: v })}>
                <SelectTrigger id="beri-peran-pengguna"><SelectValue placeholder="Pilih pengguna yang belum punya peran" /></SelectTrigger>
                <SelectContent>
                  {tanpaPeran.map((u) => (
                    <SelectItem key={u.userId} value={u.userId}>{u.nama}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">Hanya akun yang sudah disetujui dan belum punya peran.</p>
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={formData.role} onValueChange={(v: AppRole) => setFormData({...formData, role: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map(r => (
                    <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsAddOpen(false)}>Batal</Button>
            <Button onClick={handleAdd} disabled={addRoleMutation.isPending}>
              {addRoleMutation.isPending ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Ubah peran</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>User</Label>
              <div className="p-2 bg-muted rounded-md">
                <div className="font-medium">{selectedItem?.nama || '-'}</div>
                {selectedItem?.email && <div className="text-sm text-muted-foreground">{selectedItem.email}</div>}
              </div>
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={editFormData.role} onValueChange={(v: AppRole) => setEditFormData({...editFormData, role: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map(r => (
                    <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)}>Batal</Button>
            <Button onClick={handleEdit} disabled={updateRoleMutation.isPending}>
              {updateRoleMutation.isPending ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reset Password Dialog */}
      <Dialog open={isResetPasswordOpen} onOpenChange={(o) => { setIsResetPasswordOpen(o); if (!o) setLihatPw(false); }}>
        <DialogContent className="max-w-lg">
          <DialogHeader><DialogTitle>Reset password</DialogTitle></DialogHeader>
          <div className="space-y-5 py-2">
            <div className="rounded-lg bg-muted p-3">
              <div className="font-medium">{selectedItem?.nama || '-'}</div>
              <div className="text-sm text-muted-foreground">{selectedItem?.email || 'email belum termuat'}</div>
            </div>

            <section className="space-y-2" aria-labelledby="reset-cara-1">
              <h3 id="reset-cara-1" className="text-sm font-semibold">Cara 1 · Kirim tautan ke email pengguna</h3>
              <p className="text-sm text-muted-foreground">Pengguna membuat password sendiri lewat tautan di email. Paling aman.</p>
              <Button variant="outline" onClick={kirimTautanReset} disabled={mengirimTautan || !selectedItem?.email} className="gap-2">
                {mengirimTautan ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Mail className="h-4 w-4" aria-hidden />} Kirim tautan reset
              </Button>
            </section>

            <section className="space-y-2 border-t pt-4" aria-labelledby="reset-cara-2">
              <h3 id="reset-cara-2" className="text-sm font-semibold">Cara 2 · Atur password baru sekarang</h3>
              <Label htmlFor="reset-pw-baru">Password baru</Label>
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Input
                    id="reset-pw-baru"
                    type={lihatPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    aria-describedby="reset-pw-ket"
                    className="pr-10"
                  />
                  <button type="button" onClick={() => setLihatPw((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground" aria-label={lihatPw ? 'Sembunyikan password' : 'Tampilkan password'}>
                    {lihatPw ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
                  </button>
                </div>
                <Button type="button" variant="outline" onClick={buatPasswordAcak} className="gap-1.5"><RefreshCw className="h-4 w-4" aria-hidden /> Buat acak</Button>
                {newPassword && (
                  <Button type="button" variant="outline" size="icon" aria-label="Salin password" onClick={() => { navigator.clipboard?.writeText(newPassword); toast({ title: 'Password disalin' }); }}>
                    <Copy className="h-4 w-4" aria-hidden />
                  </Button>
                )}
              </div>
              <p id="reset-pw-ket" className="text-xs text-muted-foreground">Minimal 8 karakter. Sampaikan langsung ke pengguna, lalu minta ia menggantinya lewat menu akun → Ubah password.</p>
            </section>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsResetPasswordOpen(false)}>Tutup</Button>
            <Button onClick={handleResetPassword} disabled={isResetting || newPassword.length < 8}>
              {isResetting ? 'Menyimpan…' : 'Simpan password baru'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Dialog */}
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Role User?</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus role untuk {selectedItem?.nama || selectedItem?.userId}? User tidak akan bisa mengakses sistem.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Create User Dialog */}
      <Dialog open={isCreateUserOpen} onOpenChange={setIsCreateUserOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Buat User Baru</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Email <span className="text-destructive">*</span></Label>
              <Input 
                type="email"
                value={createUserForm.email} 
                onChange={(e) => setCreateUserForm({...createUserForm, email: e.target.value})} 
                placeholder="email@example.com"
              />
            </div>
            <div className="space-y-2">
              <Label>Nama Lengkap <span className="text-destructive">*</span></Label>
              <Input 
                value={createUserForm.nama} 
                onChange={(e) => setCreateUserForm({...createUserForm, nama: e.target.value})} 
                placeholder="Nama lengkap user"
              />
            </div>
            <div className="space-y-2">
              <Label>Password <span className="text-destructive">*</span></Label>
              <Input 
                type="password"
                value={createUserForm.password} 
                onChange={(e) => setCreateUserForm({...createUserForm, password: e.target.value})} 
                placeholder="Minimal 8 karakter"
              />
            </div>
            <div className="space-y-2">
              <Label>Role</Label>
              <Select value={createUserForm.role} onValueChange={(v: AppRole) => setCreateUserForm({...createUserForm, role: v})}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {ROLE_OPTIONS.map(r => (
                    <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsCreateUserOpen(false)}>Batal</Button>
            <Button onClick={handleCreateUser} disabled={isCreatingUser}>
              {isCreatingUser ? 'Membuat...' : 'Buat User'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Detail Dialog */}
      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent>
          <DialogHeader><DialogTitle>Detail User</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2 text-sm">
            {viewLoading && <div className="text-muted-foreground">Memuat detail...</div>}
            {!viewLoading && viewDetail && (
              <>
                <div><span className="text-muted-foreground">Nama:</span> <span className="font-medium">{selectedItem?.nama || '-'}</span></div>
                <div><span className="text-muted-foreground">Email:</span> <span className="font-medium">{String(viewDetail.email ?? '-')}</span></div>
                <div><span className="text-muted-foreground">Telepon:</span> <span className="font-medium">{String(viewDetail.phone ?? '-')}</span></div>
                <div><span className="text-muted-foreground">Role:</span> <Badge className="ml-1">{ROLE_LABELS[selectedItem?.role as AppRole] ?? selectedItem?.role}</Badge></div>
                <div><span className="text-muted-foreground">Email Terverifikasi:</span> <span className="font-medium">{viewDetail.email_confirmed_at ? new Date(String(viewDetail.email_confirmed_at)).toLocaleString('id-ID') : 'Belum'}</span></div>
                <div><span className="text-muted-foreground">Login Terakhir:</span> <span className="font-medium">{viewDetail.last_sign_in_at ? new Date(String(viewDetail.last_sign_in_at)).toLocaleString('id-ID') : '-'}</span></div>
                <div><span className="text-muted-foreground">Terdaftar:</span> <span className="font-medium">{viewDetail.created_at ? new Date(String(viewDetail.created_at)).toLocaleString('id-ID') : '-'}</span></div>
                <div className="mt-3 p-3 rounded-md bg-amber-500/10 border border-amber-500/30 text-xs text-amber-700 dark:text-amber-400">
                  Password tersimpan dalam bentuk terenkripsi (hash) di sistem dan tidak dapat ditampilkan/dilihat oleh siapapun — termasuk admin. Jika user lupa password, gunakan tombol <strong>Reset Password</strong> untuk mengatur password baru.
                </div>
              </>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsViewOpen(false)}>Tutup</Button>
            {selectedItem && (
              <Button onClick={() => { setIsViewOpen(false); openResetPasswordDialog(selectedItem); }} className="gap-2">
                <KeyRound className="w-4 h-4" /> Reset Password
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
};

export default UsersPage;
