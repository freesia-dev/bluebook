import React, { useState, useMemo, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MainLayout } from '@/components/layout/MainLayout';
import { NavAgendaKredit } from '@/components/agenda-kredit/NavAgendaKredit';
import { PageHeader } from '@/components/ui/page-header';
import { DataTable } from '@/components/ui/data-table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { CalendarIcon, CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { AgendaKreditEntry, KODE_SURAT_LIST } from '@/types';
import { 
  getAgendaKreditEntry, 
  addAgendaKreditEntry, 
  updateAgendaKreditEntry, 
  deleteAgendaKreditEntry,
  bulkUpdateAgendaKreditStatus 
} from '@/lib/supabase-store';
import BulkStatusAction from '@/components/BulkStatusAction';
import { exportToExcel } from '@/lib/export';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

const AgendaKreditPage: React.FC = () => {
  const { toast } = useToast();
  const { userName, isAdmin, canEdit } = useAuth();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const queryClient = useQueryClient();
  const agendaQuery = useQuery({
    queryKey: ['agenda-kredit-entry'],
    queryFn: getAgendaKreditEntry,
    staleTime: 1000 * 60 * 5,
  });
  const data = agendaQuery.data || [];
  const isLoading = agendaQuery.isLoading;
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isSuccessOpen, setIsSuccessOpen] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [selectedItem, setSelectedItem] = useState<AgendaKreditEntry | null>(null);
  
  // Form state
  const [formData, setFormData] = useState({
    kodeSurat: '',
    nomorSuratMasuk: '',
    namaPengirim: '',
    perihal: '',
    tujuanDisposisi: '',
    keterangan: '',
    tanggalMasuk: new Date(),
  });

  const refreshData = () => queryClient.invalidateQueries({ queryKey: ['agenda-kredit-entry'] });

  const resetForm = () => {
    setFormData({
      kodeSurat: '',
      nomorSuratMasuk: '',
      namaPengirim: '',
      perihal: '',
      tujuanDisposisi: '',
      keterangan: '',
      tanggalMasuk: new Date(),
    });
  };

  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get('action') === 'add') {
      setIsAddOpen(true);
      searchParams.delete('action');
      setSearchParams(searchParams, { replace: true });
    }
    const editId = searchParams.get('edit');
    if (editId && data.length) {
      const item = data.find(d => d.id === editId);
      if (item) {
        setSelectedItem(item);
        setFormData({
          kodeSurat: item.kodeSurat,
          nomorSuratMasuk: item.nomorSuratMasuk,
          namaPengirim: item.namaPengirim,
          perihal: item.perihal,
          tujuanDisposisi: item.tujuanDisposisi,
          keterangan: item.keterangan,
          tanggalMasuk: new Date(item.tanggalMasuk),
        });
        setIsEditOpen(true);
        searchParams.delete('edit');
        setSearchParams(searchParams, { replace: true });
      }
    }
  }, [searchParams, data, setSearchParams]);

  const handleAdd = async () => {
    if (isSubmitting) return;
    if (!formData.kodeSurat) {
      toast({ title: 'Validasi Gagal', description: 'Kode Surat wajib dipilih.', variant: 'destructive' });
      return;
    }
    if (!formData.namaPengirim) {
      toast({ title: 'Validasi Gagal', description: 'Nama Pengirim wajib diisi.', variant: 'destructive' });
      return;
    }
    if (!formData.perihal) {
      toast({ title: 'Validasi Gagal', description: 'Perihal wajib diisi.', variant: 'destructive' });
      return;
    }

    setIsSubmitting(true);
    try {
      const newItem = await addAgendaKreditEntry({
        kodeSurat: formData.kodeSurat,
        nomorSuratMasuk: '-',
        namaPengirim: formData.namaPengirim,
        perihal: formData.perihal,
        tujuanDisposisi: formData.tujuanDisposisi,
        status: 'Belum Disposisi',
        keterangan: formData.keterangan || '-',
        userInput: userName || 'Unknown',
        tanggalMasuk: formData.tanggalMasuk,
      });

      setSuccessMessage(`Data Berhasil Disimpan dengan nomor Agenda: ${newItem.nomorAgenda}`);
      setIsAddOpen(false);
      setIsSuccessOpen(true);
      resetForm();
      refreshData();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Gagal menyimpan data.', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEdit = async () => {
    if (isSubmitting) return;
    if (!selectedItem) return;

    setIsSubmitting(true);
    try {
      await updateAgendaKreditEntry(selectedItem.id, {
        kodeSurat: formData.kodeSurat,
        nomorSuratMasuk: formData.nomorSuratMasuk,
        namaPengirim: formData.namaPengirim,
        perihal: formData.perihal,
        tujuanDisposisi: formData.tujuanDisposisi,
        keterangan: formData.keterangan,
        tanggalMasuk: formData.tanggalMasuk,
      });

      toast({
        title: 'Berhasil',
        description: 'Data agenda kredit berhasil diperbarui.',
      });
      setIsEditOpen(false);
      refreshData();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Gagal memperbarui data.', variant: 'destructive' });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedItem) return;
    
    try {
      await deleteAgendaKreditEntry(selectedItem.id);
      toast({
        title: 'Berhasil',
        description: 'Data agenda kredit berhasil dihapus.',
      });
      setIsDeleteOpen(false);
      setSelectedItem(null);
      refreshData();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Gagal menghapus data.', variant: 'destructive' });
    }
  };

  const handleUpdateStatus = async (item: AgendaKreditEntry) => {
    const newStatus = item.status === 'Belum Disposisi' ? 'Sudah Disposisi' : 'Belum Disposisi';
    try {
      await updateAgendaKreditEntry(item.id, { status: newStatus });
      toast({
        title: 'Status Diperbarui',
        description: `Status diubah menjadi ${newStatus}.`,
      });
      refreshData();
    } catch (error: any) {
      toast({ title: 'Error', description: error.message || 'Gagal memperbarui status.', variant: 'destructive' });
    }
  };

  const handleExport = () => {
    const exportData = data.map(item => ({
      'No': item.nomor,
      'Nomor Agenda': item.nomorAgenda,
      'Kode Surat': item.kodeSurat,
      'Nomor Surat Masuk': item.nomorSuratMasuk,
      'Nama Pengirim': item.namaPengirim,
      'Perihal': item.perihal,
      'Tujuan Disposisi': item.tujuanDisposisi,
      'Status': item.status,
      'Keterangan': item.keterangan,
      'User Input': item.userInput,
      'Tanggal Masuk': new Date(item.tanggalMasuk).toLocaleDateString('id-ID'),
      'Tanggal Input': new Date(item.createdAt).toLocaleDateString('id-ID'),
    }));
    exportToExcel(exportData, 'Agenda_Kredit', 'Agenda Kredit');
    toast({
      title: 'Export Berhasil',
      description: 'Data agenda kredit berhasil diekspor.',
    });
  };

  const columns = [
    { key: 'nomor', header: 'No', className: 'w-[60px]' },
    { key: 'nomorAgenda', header: 'Nomor Agenda' },
    { key: 'kodeSurat', header: 'Kode Surat', className: 'w-[100px]' },
    { key: 'nomorSuratMasuk', header: 'Nomor Surat' },
    { key: 'namaPengirim', header: 'Pengirim' },
    { key: 'perihal', header: 'Perihal' },
    { 
      key: 'tanggalMasuk', 
      header: 'Tgl Masuk',
      render: (item: AgendaKreditEntry) => new Date(item.tanggalMasuk).toLocaleDateString('id-ID')
    },
    { 
      key: 'status', 
      header: 'Status',
      render: (item: AgendaKreditEntry) => (
        <Badge 
          variant={item.status === 'Sudah Disposisi' ? 'default' : 'secondary'}
          className="cursor-pointer"
          onClick={() => handleUpdateStatus(item)}
        >
          {item.status}
        </Badge>
      )
    },
  ];

  const groupedKodeSurat = KODE_SURAT_LIST.reduce((acc, item) => {
    if (!acc[item.kategori]) acc[item.kategori] = [];
    acc[item.kategori].push(item);
    return acc;
  }, {} as Record<string, typeof KODE_SURAT_LIST>);

  const bulkStatusOptions = useMemo(() => [
    {
      from: 'Belum Disposisi',
      to: 'Sudah Disposisi',
      count: data.filter(d => d.status === 'Belum Disposisi').length,
    },
    {
      from: 'Sudah Disposisi',
      to: 'Belum Disposisi',
      count: data.filter(d => d.status === 'Sudah Disposisi').length,
    },
  ], [data]);

  const DatePickerField = ({ label, value, onChange, required = false }: { label: string; value: Date; onChange: (date: Date) => void; required?: boolean }) => (
    <div className="space-y-2">
      <Label>{label} {required && <span className="text-destructive">*</span>}</Label>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className={cn(
              "w-full justify-start text-left font-normal",
              !value && "text-muted-foreground"
            )}
          >
            <CalendarIcon className="mr-2 h-4 w-4" />
            {value ? format(value, "PPP", { locale: id }) : <span>Pilih tanggal</span>}
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-auto p-0" align="start">
          <Calendar
            mode="single"
            selected={value}
            onSelect={(date) => date && onChange(date)}
            initialFocus
            className={cn("p-3 pointer-events-auto")}
          />
        </PopoverContent>
      </Popover>
    </div>
  );

  if (isLoading) {
    return (
      <MainLayout>
        <PageHeader title="Agenda Kredit" description="Semua unit (Telihan &amp; Meranti) — agenda pengajuan kredit" />
        <div className="flex items-center justify-center h-64">
          <div className="animate-pulse text-muted-foreground">Memuat data...</div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <PageHeader 
        title="Agenda Kredit" 
        description="Semua unit (Telihan &amp; Meranti) — agenda pengajuan kredit"
      />
      <NavAgendaKredit />

      <DataTable
        data={data}
        columns={columns}
        onAdd={() => setIsAddOpen(true)}
        onExport={handleExport}
        onView={(item) => { setSelectedItem(item); setIsViewOpen(true); }}
        onEdit={(item) => { 
          setSelectedItem(item); 
          setFormData({
            kodeSurat: item.kodeSurat,
            nomorSuratMasuk: item.nomorSuratMasuk,
            namaPengirim: item.namaPengirim,
            perihal: item.perihal,
            tujuanDisposisi: item.tujuanDisposisi,
            keterangan: item.keterangan,
            tanggalMasuk: new Date(item.tanggalMasuk),
          });
          setIsEditOpen(true); 
        }}
        onDelete={(item) => { setSelectedItem(item); setIsDeleteOpen(true); }}
        canDelete={isAdmin}
        canEdit={canEdit}
        searchPlaceholder="Cari agenda kredit..."
        addLabel="Tambah Agenda Kredit"
        toolbarActions={
          canEdit ? (
            <BulkStatusAction
              statusOptions={bulkStatusOptions}
              onBulkUpdate={bulkUpdateAgendaKreditStatus}
              onSuccess={refreshData}
            />
          ) : undefined
        }
      />

      {/* Add Dialog */}
      <Dialog open={isAddOpen} onOpenChange={setIsAddOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">Tambah Agenda Kredit</DialogTitle>
            <DialogDescription>
              Masukkan data agenda kredit baru
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <DatePickerField 
              label="Tanggal Masuk Surat" 
              value={formData.tanggalMasuk} 
              onChange={(date) => setFormData({...formData, tanggalMasuk: date})}
              required
            />
            <div className="space-y-2">
              <Label>Jenis Kode Surat <span className="text-destructive">*</span></Label>
              <Select value={formData.kodeSurat} onValueChange={(v) => setFormData({...formData, kodeSurat: v})}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih kode surat" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {Object.entries(groupedKodeSurat).map(([kategori, items]) => (
                    <React.Fragment key={kategori}>
                      <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground bg-muted">{kategori}</div>
                      {items.map((item) => (
                        <SelectItem key={item.kode} value={item.kode}>
                          {item.kode} - {item.uraian}
                        </SelectItem>
                      ))}
                    </React.Fragment>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Nama Pengirim <span className="text-destructive">*</span></Label>
              <Input 
                placeholder="Nama pengirim surat"
                value={formData.namaPengirim}
                onChange={(e) => setFormData({...formData, namaPengirim: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <Label>Perihal <span className="text-destructive">*</span></Label>
              <Input 
                placeholder="Perihal surat"
                value={formData.perihal}
                onChange={(e) => setFormData({...formData, perihal: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="agendakreditpage-tujuan-disposisi">Tujuan Disposisi</Label>
              <Input id="agendakreditpage-tujuan-disposisi" 
                placeholder="Tujuan disposisi surat"
                value={formData.tujuanDisposisi}
                onChange={(e) => setFormData({...formData, tujuanDisposisi: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="agendakreditpage-keterangan-lainnya">Keterangan Lainnya</Label>
              <Textarea id="agendakreditpage-keterangan-lainnya" 
                placeholder="Keterangan tambahan (opsional)"
                value={formData.keterangan}
                onChange={(e) => setFormData({...formData, keterangan: e.target.value})}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setIsAddOpen(false); resetForm(); }}>Batal</Button>
            <Button onClick={handleAdd} disabled={isSubmitting}>
              {isSubmitting ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* View Dialog */}
      <Dialog open={isViewOpen} onOpenChange={setIsViewOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle className="font-display">Detail Agenda Kredit</DialogTitle>
          </DialogHeader>
          {selectedItem && (
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-muted-foreground">Nomor Agenda</p>
                  <p className="font-medium">{selectedItem.nomorAgenda}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Kode Surat</p>
                  <p className="font-medium">{selectedItem.kodeSurat}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Nomor Surat Masuk</p>
                  <p className="font-medium">{selectedItem.nomorSuratMasuk}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Nama Pengirim</p>
                  <p className="font-medium">{selectedItem.namaPengirim}</p>
                </div>
                <div className="col-span-2">
                  <p className="text-sm text-muted-foreground">Perihal</p>
                  <p className="font-medium">{selectedItem.perihal}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Tujuan Disposisi</p>
                  <p className="font-medium">{selectedItem.tujuanDisposisi || '-'}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Status</p>
                  <Badge variant={selectedItem.status === 'Sudah Disposisi' ? 'default' : 'secondary'}>
                    {selectedItem.status}
                  </Badge>
                </div>
                <div className="col-span-2">
                  <p className="text-sm text-muted-foreground">Keterangan</p>
                  <p className="font-medium">{selectedItem.keterangan}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">User Input</p>
                  <p className="font-medium">{selectedItem.userInput}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Tanggal Masuk</p>
                  <p className="font-medium">{new Date(selectedItem.tanggalMasuk).toLocaleDateString('id-ID')}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground">Tanggal Input</p>
                  <p className="font-medium">{new Date(selectedItem.createdAt).toLocaleDateString('id-ID')}</p>
                </div>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button onClick={() => setIsViewOpen(false)}>Tutup</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Edit Dialog */}
      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-display">Edit Agenda Kredit</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <DatePickerField 
              label="Tanggal Masuk Surat" 
              value={formData.tanggalMasuk} 
              onChange={(date) => setFormData({...formData, tanggalMasuk: date})}
            />
            <div className="space-y-2">
              <Label>Jenis Kode Surat</Label>
              <Select value={formData.kodeSurat} onValueChange={(v) => setFormData({...formData, kodeSurat: v})}>
                <SelectTrigger>
                  <SelectValue placeholder="Pilih kode surat" />
                </SelectTrigger>
                <SelectContent className="max-h-[300px]">
                  {Object.entries(groupedKodeSurat).map(([kategori, items]) => (
                    <React.Fragment key={kategori}>
                      <div className="px-2 py-1.5 text-xs font-semibold text-muted-foreground bg-muted">{kategori}</div>
                      {items.map((item) => (
                        <SelectItem key={item.kode} value={item.kode}>
                          {item.kode} - {item.uraian}
                        </SelectItem>
                      ))}
                    </React.Fragment>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="agendakreditpage-nomor-surat-masuk">Nomor Surat Masuk</Label>
              <Input id="agendakreditpage-nomor-surat-masuk" 
                value={formData.nomorSuratMasuk}
                onChange={(e) => setFormData({...formData, nomorSuratMasuk: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="agendakreditpage-nama-pengirim">Nama Pengirim</Label>
              <Input id="agendakreditpage-nama-pengirim" 
                value={formData.namaPengirim}
                onChange={(e) => setFormData({...formData, namaPengirim: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="agendakreditpage-perihal">Perihal</Label>
              <Input id="agendakreditpage-perihal" 
                value={formData.perihal}
                onChange={(e) => setFormData({...formData, perihal: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="agendakreditpage-tujuan-disposisi-2">Tujuan Disposisi</Label>
              <Input id="agendakreditpage-tujuan-disposisi-2" 
                value={formData.tujuanDisposisi}
                onChange={(e) => setFormData({...formData, tujuanDisposisi: e.target.value})}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="agendakreditpage-keterangan">Keterangan</Label>
              <Textarea id="agendakreditpage-keterangan" 
                value={formData.keterangan}
                onChange={(e) => setFormData({...formData, keterangan: e.target.value})}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsEditOpen(false)}>Batal</Button>
            <Button onClick={handleEdit} disabled={isSubmitting}>
              {isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <AlertDialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Hapus Agenda Kredit?</AlertDialogTitle>
            <AlertDialogDescription>
              Apakah Anda yakin ingin menghapus agenda kredit dengan nomor agenda "{selectedItem?.nomorAgenda}"? 
              Tindakan ini tidak dapat dibatalkan.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive hover:bg-destructive/90">
              Hapus
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Success Dialog */}
      <Dialog open={isSuccessOpen} onOpenChange={setIsSuccessOpen}>
        <DialogContent className="max-w-sm text-center">
          <div className="flex flex-col items-center gap-4 py-6">
            <div className="w-16 h-16 rounded-full bg-success/10 flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-success" />
            </div>
            <p className="text-lg font-medium text-foreground">{successMessage}</p>
          </div>
          <DialogFooter className="justify-center">
            <Button onClick={() => setIsSuccessOpen(false)}>OK</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </MainLayout>
  );
};

export default AgendaKreditPage;
