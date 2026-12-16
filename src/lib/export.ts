import {
  getSuratMasuk, getSuratKeluar, getSPPK, getPK, getKKMPAK
} from './supabase-store';
import { toast } from 'sonner';

// xlsx cukup berat (~beberapa ratus KB) dan cuma dibutuhkan saat user benar-benar
// menekan tombol Export, jadi di-import dinamis di sini alih-alih di top-level —
// supaya tidak ikut terbawa ke bundle awal halaman yang punya tombol Export.

export const isExportAllowed = (): boolean => {
  if (typeof window === 'undefined') return false;
  return !!((window as any).__BLUEBOOK_IS_ADMIN__ || (window as any).__BLUEBOOK_CAN_EXPORT__);
};

const guardExport = (): boolean => {
  if (!isExportAllowed()) {
    try { toast.error('Export dibatasi', { description: 'Hanya role Admin yang dapat mengunduh/export data.' }); } catch {}
    return false;
  }
  return true;
};

/**
 * Excel dari baris siap tampil ({ 'Judul Kolom': nilai }). Jenis tiap kolom
 * (rupiah, tanggal, kode, angka) ditebak dari judul & isinya, lalu ditulis
 * dengan standar Excel Bluebook (lihat lib/ekspor/excel.ts).
 */
export const exportToExcel = async (
  data: any[],
  filename: string,
  sheetName: string = 'Data',
  opsi: { judul?: string; keterangan?: string[] } = {},
) => {
  if (!guardExport()) return;
  const { unduhDaftar } = await import('@/lib/ekspor/excel');
  const judul = opsi.judul ?? (sheetName && sheetName !== 'Sheet1' ? sheetName : filename.replace(/[_-]+/g, ' '));
  const nama = filename.split(/[_\s-]+/).filter(Boolean).map((w) => w[0].toUpperCase() + w.slice(1)).join('');
  await unduhDaftar(data, nama, judul, { keterangan: [`${data.length.toLocaleString('id-ID')} baris`, ...(opsi.keterangan ?? [])], sheet: judul });
};

export const exportAllTables = async () => {
  if (!guardExport()) return;
  const { unduhExcel, kolomOtomatis } = await import('@/lib/ekspor/excel');
  const sheet: import('@/lib/ekspor/excel').SheetExcel[] = [];
  const tambah = (nama: string, judul: string, baris: Record<string, unknown>[]) => {
    const rapi = baris.map((b, i) => ({ ...b, No: i + 1 }));
    sheet.push({ nama, judul, kolom: kolomOtomatis(rapi.length ? rapi : [{ No: 0 }]), baris: rapi });
  };
  
  try {
    // Fetch all data from Supabase in parallel
    const [suratMasukData, suratKeluarData, sppkData, pkData, kkmpakData] = await Promise.all([
      getSuratMasuk(),
      getSuratKeluar(),
      getSPPK(),
      getPK(),
      getKKMPAK()
    ]);

    // Surat Masuk
    const suratMasuk = suratMasukData.map(item => ({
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
      'Tanggal': new Date(item.createdAt).toLocaleDateString('id-ID'),
    }));
    tambah('Surat Masuk', 'Surat Masuk', suratMasuk);
    
    // Surat Keluar
    const suratKeluar = suratKeluarData.map(item => ({
      'No': item.nomor,
      'Nomor Agenda': item.nomorAgenda,
      'Kode Surat': item.kodeSurat,
      'Nama Penerima': item.namaPenerima,
      'Perihal': item.perihal,
      'Tujuan Surat': item.tujuanSurat,
      'Status': item.status,
      'Keterangan': item.keterangan,
      'User Input': item.userInput,
      'Tanggal': new Date(item.createdAt).toLocaleDateString('id-ID'),
    }));
    tambah('Surat Keluar', 'Surat Keluar', suratKeluar);
    
    // SPPK Telihan
    const sppkTelihan = sppkData.filter(s => s.type === 'telihan').map(item => ({
      'No': item.nomor,
      'Nomor SPPK': item.nomorSPPK,
      'Nama Debitur': item.namaDebitur,
      'Jenis Kredit': item.jenisKredit,
      'Plafon': item.plafon,
      'Jangka Waktu': item.jangkaWaktu,
      'Marketing': item.marketing,
      'Tanggal': new Date(item.createdAt).toLocaleDateString('id-ID'),
    }));
    tambah('SPPK Telihan', 'SPPK Telihan', sppkTelihan);
    
    // SPPK Meranti
    const sppkMeranti = sppkData.filter(s => s.type === 'meranti').map(item => ({
      'No': item.nomor,
      'Nomor SPPK': item.nomorSPPK,
      'Nama Debitur': item.namaDebitur,
      'Jenis Kredit': item.jenisKredit,
      'Plafon': item.plafon,
      'Jangka Waktu': item.jangkaWaktu,
      'Marketing': item.marketing,
      'Tanggal': new Date(item.createdAt).toLocaleDateString('id-ID'),
    }));
    tambah('SPPK Meranti', 'SPPK Meranti', sppkMeranti);
    
    // PK Telihan
    const pkTelihan = pkData.filter(s => s.type === 'telihan').map(item => ({
      'No': item.nomor,
      'Nomor PK': item.nomorPK,
      'Nama Debitur': item.namaDebitur,
      'Jenis Kredit': item.jenisKredit,
      'Plafon': item.plafon,
      'Jangka Waktu': item.jangkaWaktu,
      'Jenis Debitur': item.jenisDebitur,
      'Jenis Penggunaan': item.jenisPenggunaan,
      'Sektor Ekonomi': item.sektorEkonomi,
      'Tanggal': new Date(item.createdAt).toLocaleDateString('id-ID'),
    }));
    tambah('PK Telihan', 'PK Telihan', pkTelihan);
    
    // PK Meranti
    const pkMeranti = pkData.filter(s => s.type === 'meranti').map(item => ({
      'No': item.nomor,
      'Nomor PK': item.nomorPK,
      'Nama Debitur': item.namaDebitur,
      'Jenis Kredit': item.jenisKredit,
      'Plafon': item.plafon,
      'Jangka Waktu': item.jangkaWaktu,
      'Jenis Debitur': item.jenisDebitur,
      'Jenis Penggunaan': item.jenisPenggunaan,
      'Sektor Ekonomi': item.sektorEkonomi,
      'Tanggal': new Date(item.createdAt).toLocaleDateString('id-ID'),
    }));
    tambah('PK Meranti', 'PK Meranti', pkMeranti);
    
    // KK & MPAK Telihan
    const kkmpakTelihan = kkmpakData.filter(s => s.type === 'telihan').map(item => ({
      'No': item.nomor,
      'Nomor KK': item.nomorKK,
      'Nomor MPAK': item.nomorMPAK,
      'Nama Debitur': item.namaDebitur,
      'Jenis Kredit': item.jenisKredit,
      'Plafon': item.plafon,
      'Jangka Waktu': item.jangkaWaktu,
      'Jenis Debitur': item.jenisDebitur,
      'Kode Fasilitas': item.kodeFasilitas,
      'Sektor Ekonomi': item.sektorEkonomi,
      'Tanggal': new Date(item.createdAt).toLocaleDateString('id-ID'),
    }));
    tambah('KK MPAK Telihan', 'KK MPAK Telihan', kkmpakTelihan);
    
    // Agenda & MPAK Meranti
    const kkmpakMeranti = kkmpakData.filter(s => s.type === 'meranti').map(item => ({
      'No': item.nomor,
      'Nomor Agenda': item.nomorKK,
      'Nomor MPAK': item.nomorMPAK,
      'Nama Debitur': item.namaDebitur,
      'Jenis Kredit': item.jenisKredit,
      'Plafon': item.plafon,
      'Jangka Waktu': item.jangkaWaktu,
      'Jenis Debitur': item.jenisDebitur,
      'Kode Fasilitas': item.kodeFasilitas,
      'Sektor Ekonomi': item.sektorEkonomi,
      'Tanggal': new Date(item.createdAt).toLocaleDateString('id-ID'),
    }));
    tambah('Agenda MPAK Meranti', 'Agenda MPAK Meranti', kkmpakMeranti);
    
    const ringkasan: [string, unknown, 'angka'][] = sheet.map((x) => [x.judul, x.baris.length, 'angka']);
    await unduhExcel({
      nama: 'SemuaData',
      ringkasan: { judul: 'Ekspor Semua Data Bluebook', keterangan: ['Surat, agenda kredit, SPPK, PK, KK & MPAK — semua unit'], baris: [['Jumlah baris per bagian', undefined], ...ringkasan] },
      sheet,
    });
  } catch (error) {
    console.error('Error exporting data:', error);
    throw error;
  }
};
