// Catatan perubahan Bluebook, dipakai pop-up "Apa yang baru" dan halaman About.
//
// Cara menambah: taruh entri BARU di paling atas, dan pakai `id` yang belum
// pernah dipakai (biasanya tanggalnya). Pop-up muncul sekali untuk tiap `id`
// yang belum pernah dilihat user di perangkat itu — jadi cukup tambah entri,
// tidak ada yang perlu disetel lagi.

export interface EntriPerubahan {
  /** Kunci unik & abadi; dipakai menandai "sudah dilihat". */
  id: string;
  /** Tanggal rilis, format ISO (yyyy-mm-dd). */
  tanggal: string;
  judul: string;
  /** Poin perubahan, ditulis dari sisi manfaat untuk pemakai. */
  poin: string[];
}

export const CHANGELOG: EntriPerubahan[] = [
  {
    id: '2026-12-29-salju-desember',
    tanggal: '2026-12-29',
    judul: 'Salju dan kembang api selama Desember',
    poin: [
      'Sepanjang Desember, salju turun pelan di Bluebook — butiran bulat dan kristal salju kecil. Tidak menghalangi klik dan berhenti sendiri saat tab tidak dibuka.',
      'Diamkan Bluebook 15 detik: layar meredup, kembang api meluncur dan meletus berbentuk bulat, bintang, dan hati, lengkap dengan jam dan hitung mundur ke tahun baru. Gerakkan mouse atau ketuk layar untuk kembali.',
      'Halaman masuk dan halaman depan ikut bersalju dan berkembang api selama dibuka.',
      'Tidak suka? Matikan lewat ikon Tampilan → Salju & kembang api. Muncul lagi otomatis setiap Desember.',
    ],
  },
  {
    id: '2026-12-22-polis-foto-sekaligus',
    tanggal: '2026-12-22',
    judul: 'Foto polis sekaligus, jenis asuransi lengkap, dan halaman Tentang baru',
    poin: [
      'Foto semua halaman kiriman polis dulu, lalu baca sekaligus — tiga foto dibaca bersamaan dan fotonya diperkecil otomatis, jadi jauh lebih cepat.',
      'Jenis asuransi dipilih dari daftar: Jiwa, PHK, Kredit, Kebakaran, Cash In Transit, Cash In Safe, Jiwa + PHK, Jiwa + Macet, atau tulis sendiri.',
      'Form polis cukup satu kolom Nomor PK. Nomor yang terbaca dari foto dicocokkan ke data kredit dan dibetulkan otomatis kalau meleset satu-dua karakter (mis. O terbaca 0).',
      'Laci berisi map polis kini berlabel Polis Asuransi di peta kabinet, halaman laci, dan label cetak.',
      'Halaman Tentang Bluebook diperbarui: cara kerja, isi tiap kelompok menu, dan riwayat pembaruan.',
    ],
  },
  {
    id: '2026-12-21-polis-v2',
    tanggal: '2026-12-21',
    judul: 'Map polis asuransi punya tampilan sendiri dan tersambung ke berkas kredit',
    poin: [
      'Membuka map polis dari laci sekarang menampilkan isi map polis: daftar polis, nomor polis, PK, offering letter, dan kredit yang dijamin tiap polis. Polis bisa ditambah, diubah, atau dihapus langsung dari situ.',
      'Foto dokumen lebih pintar: bisa daftar kiriman atau satu lembar polis. Bluebook mengenali nomor polis, nomor PK, offering letter, rekening, masa asuransi, dan uang pertanggungan, serta mengisi nama asuransi dan jenis polis dari kop surat.',
      'Polis tersambung ke kredit lewat nomor PK walau penulisannya berbeda (mis. 0045/PK/XII/2026 dan 0045/PK-KCP.TLH/XII/2026), juga ke map berkas kredit yang sudah lunas dan tidak ada lagi di MLF.',
      'Detail map berkas kredit menampilkan polis asuransi yang menjaminnya.',
      'Form isi polis nyaman di HP: satu kartu per polis, kolom besar, keyboard angka untuk rekening, dan tombol simpan yang selalu terlihat.',
    ],
  },
  {
    id: '2026-12-16-update-desember',
    tanggal: '2026-12-16',
    judul: 'Notifikasi per peran, ekspor PDF & Excel baru, cetak label pilihan, dan Panduan lengkap',
    poin: [
      'Notifikasi sekarang berupa kejadian, bukan hitungan harian: siapa turun KOL, surat untukmu, map lewat tenggat, selisih ATM, BA yang menunggu tanda tangan. Muncul sekali dan hilang sendiri setelah beres. Kotak "Hari ini" merangkum yang perlu diurus. Officer bisa mengisi Kode AO supaya hanya menerima debitur kelolaannya.',
      'Status "sudah dibaca" dan pengaturan notifikasi tersimpan di akun — sama di laptop dan HP.',
      'Semua Excel berformat seragam: judul, periode, nama pengunduh, kepala tabel berfilter yang tetap terlihat, rupiah 2 desimal yang bisa langsung dijumlah, tanggal yang bisa difilter, dan baris TOTAL.',
      'PDF laporan internal (Executive, Monitoring KKR & NPL, Kredit Produktif, Tanya Bluebook) memakai kepala berlogo dan isi yang lebih informatif: ringkasan kalimat, perubahan sejak MLF sebelumnya, peringatan dini.',
      'Cetak Label: pilih nama map dari laci mana pun atau hilangkan centang map tertentu, dan lewati kotak stiker yang sudah terpakai supaya kertas tidak terbuang.',
      'Arsip → Debitur & CIF: tinjau nama kembar, isi CIF manual, dan isi CIF dari banyak berkas MLF lama sekaligus. Tanya Bluebook mengumpulkan kredit satu orang lewat CIF dan bisa ditanya "info debitur CIF …".',
      'Logo BA Pengisian ATM dan BA Penyelesaian Selisih tampil lagi saat dicetak. Logo di menu samping berlatar putih.',
      'Halaman Panduan diperbarui: 15 bab lengkap dengan gambar, bisa dicari dan dicetak.',
    ],
  },
  {
    id: '2026-12-14-tampilan-baru',
    tanggal: '2026-12-14',
    judul: 'Tampilan lebih rapi, pencarian semua hal, dan refresh tidak lagi lempar ke Dashboard',
    poin: [
      'Refresh halaman atau membuka tautan langsung (bookmark, WA, QR) sekarang tetap di halaman itu — tidak lagi dilempar ke Dashboard. Kalau perlu masuk dulu, setelah login kamu dibawa kembali ke halaman tujuan.',
      'Menu samping disusun jadi 5 kelompok: Beranda, Kredit, Arsip, Layanan, Admin. Agenda Kredit dikelompokkan per unit (Semua unit · Telihan · Meranti) dan ada pintasan antar-buku di atas tiap halamannya.',
      'Pencarian (Ctrl K atau tombol Cari) mencakup semua halaman, data (surat, agenda, debitur MLF, map arsip, polis, kardus, ATM, CS), aksi cepat, dan bisa langsung bertanya ke Tanya Bluebook.',
      'Di HP & tablet ada dock menu di bawah layar. Tabel berubah jadi kartu di layar < 1024 px; di laptop kolom Aksi selalu terlihat.',
      'Warna status, persen (pakai koma: 9,78%), dan huruf kecil dibuat lebih mudah dibaca. Mode gelap memakai biru Bankaltimtara.',
      'Menu akun (klik nama di kiri bawah) punya "Ubah password". Admin bisa reset password pengguna: kirim tautan ke email atau atur password baru.',
      'Executive Dashboard lebih lengkap: ringkasan periode, tren NPL/KKR, perpindahan kolektibilitas, KOL 1 yang mulai menunggak, dan kredit jatuh tempo 90 hari.',
      'Tanya Bluebook lebih paham bahasa santai & singkatan (brp, yg, tlh, DPK, macet, os) dan salah ketik nama.',
    ],
  },
  {
    id: '2026-12-10-sortir-rapi',
    tanggal: '2026-12-10',
    judul: 'Sortir laci polis dan map lunas langsung ke kardus',
    poin: [
      'Sortir Berkas: pilih isi laci "Polis" untuk menyortir laci polis — catat map polis satu per satu berurutan, lengkap dengan isi polisnya (foto daftar, Excel, atau ketik).',
      'Map lunas tidak lagi masuk laci: tombolnya "Ke Kardus", termasuk yang dicatat manual dari sampul. Kalau belum ada kardus terbuka, Bluebook membukanya otomatis.',
      'Map lunas yang sudah terlanjur tercatat di laci punya tombol "Pindahkan ke kardus".',
      'Halaman kardus: isi manual untuk map lunas yang tidak ada di MLF tampil sebagai pilihan utama.',
      'Kapasitas laci jadi 75 map. Menu samping kembali ringkas; Kardus dan Polis dibuka dari Sortir Berkas atau Peta Kabinet.',
    ],
  },
  {
    id: '2026-12-10-polis-kardus-qr',
    tanggal: '2026-12-10',
    judul: 'Polis asuransi, kardus berkas lunas, dan QR untuk kamera HP',
    poin: [
      'Menu baru Polis Asuransi: satu map per kiriman asuransi. Foto daftar kirimannya — Bluebook membaca tabelnya, mencocokkan ke kredit, lalu kamu tinggal cek dan simpan. Ada juga daftar kredit yang polisnya belum datang.',
      'Menu baru Kardus Lunas: map kredit lunas dikeluarkan dari laci ke kardus bernomor. Map lunas yang masih di laci terdaftar per laci, tinggal centang dan pindahkan. Kardus punya label QR dan daftar isi untuk dicetak.',
      'Di Sortir Berkas, map lunas bisa langsung dimasukkan ke kardus yang sedang terbuka.',
      'QR label sekarang berisi alamat Bluebook: dipindai pakai kamera HP biasa langsung membuka laci, map, atau kardusnya. Tanpa login hanya muncul halaman petunjuk, tanpa data nasabah. Label lama tetap bisa dibaca menu Pindai.',
    ],
  },
  {
    id: '2026-12-09-label-paket',
    tanggal: '2026-12-09',
    judul: 'Cetak label map: tab nama + QR dalam satu stiker',
    poin: [
      'Cetak Label punya pilihan baru "Stiker A4: tab + QR": satu stiker per map berisi tab nama (tanggal akad, nama, warna jenis) dan QR sekaligus — sekali tempel, 15 map per lembar kertas stiker A4.',
      'Stiker dilipat di garis oranye lalu ditempel di tepi atas map: tab berdiri di atas map sehingga nama terbaca dari atas laci, QR menempel di sampul tepat di bawahnya. Posisi tab kiri/tengah/kanan tercetak kecil sebagai panduan.',
      'Label muka laci baru: lebih besar (96 × 50 mm, 10 per lembar stiker A4), dengan nomor laci besar, warna jenis, unit, dan gambar kabinet kecil yang menandai letak laci.',
    ],
  },
  {
    id: '2026-12-09-arsip-cif',
    tanggal: '2026-12-09',
    judul: 'Arsip berkas tersambung lewat CIF, ubah jenis laci, tampilan HP lebih pas',
    poin: [
      'Upload MLF sekarang ikut menyimpan nomor CIF (kolom L0FISN). Map di laci disambungkan ke debitur lewat CIF, jadi ejaan nama yang beda tetap jadi satu orang dan nama kembar tidak tercampur.',
      'Sortir Berkas: CIF tampil di hasil cari, bisa mencari pakai nomor CIF, dan map lunas yang tidak ada di MLF bisa diberi CIF dari sampul map. Map ragu ditandai "perlu dicek".',
      'Jenis laci (produktif/konsumtif) bisa diubah kapan saja — semua map di laci ikut berubah, dan bisa dibatalkan.',
      'Tampilan di HP dan aplikasi PWA tidak lagi terpotong: kepala halaman memberi ruang untuk status bar, pop up muat di layar dan bisa digulir.',
    ],
  },
  {
    id: '2026-11-27-tanya-bluebook',
    tanggal: '2026-11-27',
    judul: 'Tanya Bluebook! dan pengaturan layar sapaan',
    poin: [
      'Tombol baru "Tanya Bluebook!" di Dashboard: tanya soal data MLF pakai bahasa sehari-hari, mis. "info debitur atas nama …", "jatuh tempo bulan depan", atau "berapa NPL Telihan?". Bisa juga dibuka dengan tombol / di keyboard.',
      'Bisa membuat rencana kunjungan debitur yang baru cair, mencari calon top up, dan menunjukkan letak map arsip debitur.',
      'Mode simulasi: "kalau … jadi kol 5, berapa NPL?" — hitungan saja, data asli tidak berubah. Skenario bisa ditumpuk ("terus kalau … lunas?").',
      'Semua jawaban berbentuk tabel bisa diunduh sebagai PDF atau Excel.',
      'Admin bisa mengatur layar sapaan dari Konfigurasi → Layar Sapaan: jam muncul, gambar latar, warna, kutipan, tulisan, dan reset sapaan per pengguna.',
    ],
  },
  {
    id: '2026-11-05-laporan-pipeline',
    tanggal: '2026-11-05',
    judul: 'Laporan Pipeline, laporan PDF baru, dan sentuhan ukir Dayak',
    poin: [
      'Menu Kredit Produktif Unit kini bernama Laporan Kredit, dan Laporan Bulanan di dalamnya jadi Laporan Pipeline.',
      'Laporan Pipeline menyiapkan Booking, Run Off, dan Paid Off per minggu — rentang minggunya bisa diatur sendiri sesuai pembagian kantor pusat.',
      'Angka Telihan dan Meranti dipisah, lengkap dengan rincian Modal Kerja dan Investasi supaya komposisinya kelihatan.',
      'Laporan Pipeline bisa diunduh sebagai PDF atau Excel: PDF-nya dibuka kartu sorotan dan grafik per minggu, lalu tabel angka portal, rincian Modal Kerja vs Investasi, dan daftar rencana pencairan tiap unit.',
      'PDF Simulasi Kredit dipercantik: tabel angsurannya rata tengah semua, judul kolom ikut di tiap halaman, dan angkanya sampai dua desimal.',
      'Motif ukir Dayak gambaran sendiri dijadikan vektor, lalu dipakai samar di sidebar dan sebagai pita hiasan di kepala laporan PDF.',
    ],
  },
  {
    id: '2026-09-23-gelombang-3',
    tanggal: '2026-09-23',
    judul: 'Tur pengenalan, Wrapped, dan aplikasi yang lebih ringan',
    poin: [
      'Pegawai baru langsung dituntun berkeliling Bluebook saat pertama kali masuk — bisa diulang kapan saja dari halaman About.',
      'Bluebook Wrapped: rangkuman pekerjaan setahun, bisa dilihat di HP maupun layar lebar.',
      'Aplikasi terbuka lebih cepat karena library export baru diunduh saat dibutuhkan.',
      'Pop-up ini sendiri juga baru: tiap ada pembaruan, ringkasannya muncul sekali di sini.',
    ],
  },
  {
    id: '2026-09-23-gelombang-2',
    tanggal: '2026-09-23',
    judul: 'Kalkulator lebih pintar & tampilan lebih tenang',
    poin: [
      'Debitur yang pernah dihitung bisa dipakai ulang — ketik namanya, datanya langsung terisi.',
      'Tanggal lahir dan jenis kelamin terisi sendiri dari nomor KTP.',
      'Isian kalkulator tersimpan otomatis; kalau keluar halaman, bisa dilanjutkan.',
      'Dua sampai tiga simulasi bisa dibandingkan berdampingan.',
      'Tabel berubah jadi kartu di HP, aksi barisnya lebih ringkas, dan ada mode huruf besar.',
    ],
  },
  {
    id: '2026-09-22-gelombang-1',
    tanggal: '2026-09-22',
    judul: 'Pengamanan data & pengecekan otomatis',
    poin: [
      'Akun yang belum disetujui admin tidak lagi bisa membaca data lewat jalur mana pun.',
      'Setiap perubahan kode dicek otomatis di GitHub sebelum bisa digabung — mencegah layar putih.',
    ],
  },
  {
    id: '2026-09-21-presence',
    tanggal: '2026-09-21',
    judul: 'Sapaan harian, Ctrl+K, dan siapa yang sedang online',
    poin: [
      'Sapaan singkat tiap pertama kali membuka Bluebook di hari itu.',
      'Tekan Ctrl + K untuk lompat ke halaman mana saja atau mencari data.',
      'Terlihat siapa saja yang sedang online dan di halaman apa, lengkap dengan kursor langsung.',
      'Tombol perbarui aplikasi di halaman About — tidak perlu hapus cache lagi.',
    ],
  },
];

/** Entri terbaru (yang dipakai pop-up). */
export const PERUBAHAN_TERBARU = CHANGELOG[0];
