/* Isi halaman Panduan — dibuat dari naskah panduan (gambar di public/panduan, data contoh). */

export interface GambarPanduan { id: string; w: number; h: number; /** kotak penanda [x, y, lebar, tinggi] dalam persen */ kotak: ([number, number, number, number] | null)[] }

export type BlokPanduan =
  | { t: 'p' | 'sub' | 'tips' | 'awas'; h: string }
  | { t: 'img'; g: GambarPanduan; ket: string; leg: string[] }
  | { t: 'hp'; item: { g: GambarPanduan; ket: string }[] }
  | { t: 'langkah'; judul: string; isi: string[] }
  | { t: 'tabel'; kolom: string[]; baris: string[][] }
  | { t: 'istilah'; isi: [string, string][] }
  | { t: 'install' | 'serah' };

export interface BabPanduan { kode: string; judul: string; ringkas: string; siapa: string; blok: BlokPanduan[] }

export const BAB_PANDUAN: BabPanduan[] = [
 {
  "kode": "1",
  "judul": "Mulai memakai Bluebook",
  "ringkas": "Masuk, lupa password, dan memasang Bluebook di HP.",
  "siapa": "Semua pegawai",
  "blok": [
   {
    "t": "p",
    "h": "Bluebook Telihan adalah aplikasi kerja internal Bankaltimtara KCP Telihan. Semua pekerjaan harian — surat, agenda kredit, simulasi kredit, pemantauan kredit, arsip map, layanan CS, ATM, sampai log security — dicatat di satu tempat dan bisa dibuka dari komputer maupun HP."
   },
   {
    "t": "p",
    "h": "Alamatnya <b>bluebook-tlh.my.id</b>. Buka dengan Chrome atau Edge versi terbaru."
   },
   {
    "t": "img",
    "g": {
     "id": "login",
     "w": 1280,
     "h": 800,
     "kotak": [
      [
       60.61,
       49.0,
       30.0,
       5.5
      ],
      [
       60.61,
       59.5,
       30.0,
       5.5
      ],
      [
       60.61,
       67.0,
       30.0,
       5.5
      ],
      [
       83.19,
       56.5,
       7.42,
       2.0
      ]
     ]
    },
    "ket": "Halaman masuk",
    "leg": [
     "Isi <b>email kantor</b> yang didaftarkan admin.",
     "Isi <b>password</b>. Klik ikon mata untuk melihat yang sedang diketik.",
     "Klik <b>Masuk</b>.",
     "<b>Lupa password?</b> Klik di sini untuk menerima tautan pembuat password baru lewat email."
    ]
   },
   {
    "t": "langkah",
    "judul": "Belum punya akun?",
    "isi": [
     "Buka tab <b>Daftar</b> di halaman masuk, isi nama, email, dan password (minimal 8 karakter).",
     "Tunggu admin <b>menyetujui</b> akunmu (lihat Bab 14). Sebelum disetujui, akun belum bisa masuk.",
     "Setelah disetujui, masuk seperti biasa. Menu yang tampil menyesuaikan peranmu (lihat tabel peran di bawah)."
    ]
   },
   {
    "t": "tips",
    "h": "Membuka tautan Bluebook dari WhatsApp, bookmark, atau memindai QR label arsip: kalau belum masuk, setelah login kamu otomatis dibawa ke halaman yang tadi dituju."
   },
   {
    "t": "tabel",
    "kolom": [
     "Peran",
     "Yang bisa dibuka"
    ],
    "baris": [
     [
      "Admin (IT)",
      "Semua menu, termasuk Pengguna & Peran, Konfigurasi, Activity Log, Recycle Bin"
     ],
     [
      "Pemimpin",
      "Executive Dashboard, Surat, Agenda Kredit, Simulasi, CS, Log Security (lihat & tanda tangan BA)"
     ],
     [
      "Officer RK / User",
      "Dashboard, Surat, Agenda Kredit, Simulasi, ATM, Loan Monitoring, Arsip"
     ],
     [
      "Officer Kredit / Meranti",
      "Seperti Officer RK, Loan Monitoring hanya dashboard & laporan kredit"
     ],
     [
      "Staff Admin KCP",
      "Seperti Officer Kredit + Log Security (catat & cetak BA)"
     ],
     [
      "Teller",
      "Dashboard, Surat, ATM Telihan"
     ],
     [
      "Customer Service",
      "Dashboard, Surat, Customer Service"
     ],
     [
      "Security / Team Leader",
      "Dashboard Security dan Log Security"
     ],
     [
      "KIC / Demo",
      "Melihat saja (tidak bisa menambah, mengubah, menghapus)"
     ]
    ]
   },
   {
    "t": "p",
    "h": "Admin dapat mengubah menu per peran di <b>Admin → Pengguna &amp; Peran → Menu per Role</b>."
   },
   {
    "t": "install"
   }
  ]
 },
 {
  "kode": "2",
  "judul": "Mengenal tampilan",
  "ringkas": "Menu samping, bilah atas, menu akun, dan tampilan di HP.",
  "siapa": "Semua pegawai",
  "blok": [
   {
    "t": "img",
    "g": {
     "id": "dashboard",
     "w": 1440,
     "h": 900,
     "kotak": [
      [
       0.83,
       9.0,
       16.04,
       3.56
      ],
      [
       74.44,
       1.33,
       17.78,
       4.44
      ],
      [
       92.78,
       1.33,
       2.78,
       4.44
      ],
      [
       96.11,
       1.33,
       2.78,
       4.44
      ],
      [
       0.83,
       93.56,
       16.04,
       5.33
      ],
      [
       57.43,
       9.78,
       14.15,
       4.44
      ],
      [
       75.32,
       10.89,
       7.37,
       2.22
      ]
     ]
    },
    "ket": "Tampilan utama setelah masuk (layar komputer)",
    "leg": [
     "<b>Menu samping</b>, dikelompokkan jadi Beranda, Kredit, Arsip, Layanan, Admin. Garis oranye menandai halaman yang sedang dibuka.",
     "<b>Cari</b> — cari halaman, data, atau tanya apa saja (Ctrl + K).",
     "<b>Notifikasi</b> — pemberitahuan terbaru (mis. surat baru, map lewat tenggat).",
     "<b>Tampilan</b> — pilih tema terang/gelap dan huruf besar.",
     "<b>Menu akun</b> — ubah password dan keluar.",
     "<b>Tanya Bluebook!</b> — asisten tanya-jawab data kredit (Bab 4).",
     "<b>Atur dashboard</b> — pilih kartu yang mau ditampilkan."
    ]
   },
   {
    "t": "langkah",
    "judul": "Memakai menu samping",
    "isi": [
     "Klik nama kelompok (mis. <b>Agenda Kredit</b>) untuk membuka daftar halamannya, lalu klik halamannya.",
     "Klik ikon <b>☰</b> di kiri atas untuk menciutkan menu supaya ruang kerja lebih lebar. Menu juga menciut sendiri setelah 5 detik tidak disentuh.",
     "Ikon <b>pin</b> di sebelah ☰ membuat menu tetap terbuka.",
     "Di atas isi halaman ada <b>jejak halaman</b> (mis. Bluebook / Kredit / Agenda Kredit / SPPK Telihan) supaya selalu tahu sedang di mana."
    ]
   },
   {
    "t": "sub",
    "h": "Notifikasi"
   },
   {
    "t": "img",
    "g": {
     "id": "notif",
     "w": 1280,
     "h": 800,
     "kotak": [
      [
       64.45,
       26.12,
       7.51,
       2.81
      ],
      [
       62.27,
       42.75,
       32.66,
       10.16
      ],
      [
       72.29,
       80.25,
       7.34,
       2.0
      ],
      [
       91.17,
       9.38,
       2.5,
       4.0
      ]
     ]
    },
    "ket": "Notifikasi: kotak \"Hari ini\" dan daftar kejadian",
    "leg": [
     "<b>Hari ini</b> — ringkasan pagi: angsuran jatuh, map lewat tenggat, BA yang menunggu, dan lain-lain sesuai peranmu.",
     "Daftar kejadian. <b>Merah</b> = perlu tindakan, <b>kuning</b> = perlu dicek, biru = info, hijau = kabar baik. Klik untuk langsung ke datanya.",
     "<b>Lihat … nama</b> — buka daftar nama di dalam satu notifikasi.",
     "<b>Pengaturan</b> — pilih kategori dan isi Kode AO."
    ]
   },
   {
    "t": "p",
    "h": "Notifikasi muncul <b>sekali untuk setiap kejadian</b> (mis. \"JOKO PRASETYO turun KOL 2 → 3\", \"Surat dari OJK untukmu\", \"Map Siti Aminah lewat tenggat 3 hari\") dan <b>hilang sendiri</b> setelah urusannya beres — selisih diselesaikan, BA ditandatangani, map dikembalikan. Yang merah diingatkan lagi tiap 3 hari selama belum beres. Angka merah di lonceng hanya menghitung yang perlu tindakan atau dicek."
   },
   {
    "t": "tabel",
    "kolom": [
     "Peran",
     "Contoh notifikasi yang diterima"
    ],
    "baris": [
     [
      "Officer / RCO",
      "Debitur kelolaan turun KOL atau mulai menunggak, angsuran jatuh hari ini, kredit jatuh tempo ≤ 30 hari, map yang dipinjam lewat tenggat, surat untukmu"
     ],
     [
      "Pemimpin",
      "Debitur turun KOL & membaik, MLF baru beserta NPL-nya, BA security menunggu tanda tangan, selisih ATM, surat untuk Pemimpin"
     ],
     [
      "Staff Admin KCP",
      "Surat masuk baru, map arsip lewat tenggat, selisih ATM"
     ],
     [
      "Teller",
      "Selisih ATM belum selesai, pengisian ATM hari ini belum dicatat"
     ],
     [
      "Customer Service",
      "Pengajuan SLIK menunggu, deposito jatuh tempo minggu ini"
     ],
     [
      "Security / Team Leader",
      "Shift belum diserahterimakan, catatan dari Team Leader / Pemimpin"
     ],
     [
      "Admin",
      "Semua di atas + akun menunggu persetujuan, MLF belum diperbarui, link audit akan berakhir"
     ]
    ]
   },
   {
    "t": "langkah",
    "judul": "Supaya notifikasi kredit hanya berisi debitur kelolaanmu",
    "isi": [
     "Klik lonceng → ikon <b>pengaturan</b> (roda gigi).",
     "Isi <b>Kode AO saya</b> sesuai kolom AO di MLF (mis. AO01), klik <b>Simpan</b>.",
     "Matikan kategori yang tidak kamu perlukan. Pengaturan tersimpan di akunmu, sama di laptop dan HP."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "akun",
     "w": 1280,
     "h": 800,
     "kotak": [
      [
       1.33,
       82.5,
       16.72,
       4.0
      ],
      [
       1.33,
       87.62,
       16.72,
       4.0
      ]
     ]
    },
    "ket": "Menu akun (klik nama di kiri bawah)",
    "leg": [
     "<b>Ubah password</b> akun sendiri.",
     "<b>Keluar</b> dari Bluebook."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "ubahpw",
     "w": 1280,
     "h": 800,
     "kotak": [
      [
       34.45,
       35.62,
       31.09,
       5.0
      ],
      [
       34.45,
       46.38,
       31.09,
       5.0
      ],
      [
       34.45,
       59.88,
       31.09,
       5.0
      ],
      [
       52.9,
       71.38,
       12.64,
       5.0
      ]
     ]
    },
    "ket": "Mengubah password sendiri",
    "leg": [
     "Isi password yang dipakai sekarang.",
     "Isi password baru (minimal 8 karakter).",
     "Ulangi password baru.",
     "Klik <b>Simpan password</b>."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "tampilan",
     "w": 1280,
     "h": 800,
     "kotak": [
      [
       81.64,
       15.62,
       16.72,
       4.0
      ],
      [
       81.64,
       28.75,
       16.72,
       4.0
      ]
     ]
    },
    "ket": "Menu Tampilan",
    "leg": [
     "<b>Gelap</b> — nyaman untuk malam / ruangan redup. Ada juga \"Ikuti perangkat\".",
     "<b>Huruf besar</b> — semua tulisan diperbesar ±12%."
    ]
   },
   {
    "t": "hp",
    "item": [
     {
      "g": {
       "id": "hp_dash",
       "w": 390,
       "h": 844,
       "kotak": [
        [
         2.86,
         97.75,
         12.64,
         1.9
        ],
        [
         21.12,
         97.75,
         8.78,
         1.9
        ],
        [
         71.4,
         97.75,
         6.17,
         1.9
        ],
        [
         86.65,
         97.75,
         8.32,
         1.9
        ],
        [
         79.49,
         82.23,
         15.9,
         7.35
        ]
       ]
      },
      "ket": "Di HP: dock menu di bawah layar"
     },
     {
      "g": {
       "id": "hp_lembar",
       "w": 390,
       "h": 844,
       "kotak": []
      },
      "ket": "Ketuk kelompok (mis. Kredit) → pilih halaman"
     },
     {
      "g": {
       "id": "hp_menu",
       "w": 390,
       "h": 844,
       "kotak": []
      },
      "ket": "Ketuk Menu → menu lengkap"
     }
    ]
   },
   {
    "t": "p",
    "h": "Di HP dan tablet, menu pindah ke <b>dock di bawah layar</b>: <b>Beranda</b>, kelompok kerja (<b>Kredit</b>, <b>Arsip</b>, <b>Layanan</b>), <b>Cari</b>, dan <b>Menu</b>. Tabel otomatis berubah jadi kartu yang mudah digulir. Tombol bulat Tanya Bluebook bisa digeser ke mana saja."
   },
   {
    "t": "tips",
    "h": "Bluebook keluar otomatis kalau tidak dipakai selama 1 jam, demi keamanan. Data yang sedang diketik di kalkulator tersimpan dan bisa dilanjutkan."
   }
  ]
 },
 {
  "kode": "3",
  "judul": "Dashboard",
  "ringkas": "Ringkasan pekerjaan hari ini dalam satu layar.",
  "siapa": "Semua pegawai (Pemimpin memakai Executive Dashboard, Bab 9)",
  "blok": [
   {
    "t": "p",
    "h": "Dashboard berisi kartu-kartu yang menjawab \"apa yang perlu diurus hari ini\":"
   },
   {
    "t": "istilah",
    "isi": [
     [
      "Rasio NPL",
      "Persentase kredit bermasalah (KOL 3–5) dari data MLF terakhir, dibanding bulan lalu dan batas aman 2%. Klik <b>Buka Loan Monitoring</b> untuk detailnya."
     ],
     [
      "Tugas hari ini",
      "Debitur baru menunggak (tombol <b>Kirim WA</b>), angsuran jatuh hari ini, kredit jatuh tempo 7 hari, map arsip lewat tenggat pinjam."
     ],
     [
      "Kotak Tanya",
      "Ketik pertanyaan langsung, atau klik contoh pertanyaan di bawahnya."
     ],
     [
      "Baki & Kol 2",
      "Total baki debet unit dan jumlah debitur KOL 2, lengkap dengan arah perubahan."
     ],
     [
      "Pencairan",
      "Kredit yang cair bulan ini dibanding bulan lalu."
     ],
     [
      "Pantauan kol 2",
      "Debitur KOL 2 dengan tunggakan terbesar — prioritas tagih."
     ],
     [
      "Kabar terbaru",
      "Siapa turun kol, map dikembalikan, surat masuk baru, dll."
     ]
    ]
   },
   {
    "t": "langkah",
    "judul": "Mengatur kartu dashboard",
    "isi": [
     "Klik <b>Atur dashboard</b>.",
     "Centang/hapus centang kartu, ubah ukuran, atau geser urutannya.",
     "Klik <b>Simpan</b>. Susunan tersimpan untuk akunmu sendiri."
    ]
   },
   {
    "t": "tips",
    "h": "Angka di dashboard otomatis diperbarui setiap MLF baru diunggah (Bab 8.1)."
   }
  ]
 },
 {
  "kode": "4",
  "judul": "Pencarian & Tanya Bluebook",
  "ringkas": "Menemukan apa saja dan bertanya soal data kredit dengan bahasa sehari-hari.",
  "siapa": "Semua pegawai (Tanya Bluebook: peran yang boleh membuka Loan Monitoring & Pemimpin)",
  "blok": [
   {
    "t": "img",
    "g": {
     "id": "cari1",
     "w": 1280,
     "h": 800,
     "kotak": [
      [
       28.83,
       15.12,
       44.53,
       6.0
      ],
      [
       30.39,
       26.75,
       40.16,
       2.5
      ],
      [
       30.39,
       46.5,
       32.46,
       2.5
      ]
     ]
    },
    "ket": "Pencarian: ketik nama halaman",
    "leg": [
     "Kotak pencarian. Buka dengan <b>Ctrl + K</b> (Mac: ⌘K), tombol <b>Cari</b> di atas, atau <b>Cari</b> di dock HP.",
     "Halaman yang cocok — tekan Enter untuk membukanya.",
     "<b>Tanya:</b> kirim kalimat yang sama ke Tanya Bluebook."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "cari2",
     "w": 1280,
     "h": 800,
     "kotak": [
      [
       65.11,
       563.62,
       7.94,
       2.75
      ],
      [
       66.66,
       601.12,
       6.39,
       2.75
      ]
     ]
    },
    "ket": "Pencarian: ketik nama nasabah / nomor",
    "leg": [
     "Hasil dari data <b>Debitur MLF</b>. Klik untuk melihat rinciannya atau profil lengkapnya di Tanya Bluebook.",
     "Hasil dari <b>Map Arsip</b> — klik untuk langsung ke detail map dan posisi lacinya."
    ]
   },
   {
    "t": "p",
    "h": "Pencarian mencakup semua halaman, surat, agenda kredit (SPPK/PK/KK/MPAK/nomor loan), debitur MLF, map arsip, polis, kardus, data ATM, data CS, simulasi kredit, dan pengguna. Hasil hanya menampilkan modul yang boleh kamu buka. Ketik juga <b>\"gelap\"</b>, <b>\"password\"</b>, atau <b>\"keluar\"</b> untuk aksi cepat."
   },
   {
    "t": "img",
    "g": {
     "id": "tanya",
     "w": 1280,
     "h": 800,
     "kotak": []
    },
    "ket": "Tanya Bluebook: \"berapa NPL Telihan sekarang?\"",
    "leg": []
   },
   {
    "t": "p",
    "h": "Tanya Bluebook menjawab dari data MLF yang terakhir diunggah. Baris <b>\"Bluebook mengartikan\"</b> menunjukkan bagaimana pertanyaanmu dipahami — klik <b>ubah</b> kalau keliru. Tabel jawaban bisa diunduh sebagai <b>PDF</b> atau <b>Excel</b>."
   },
   {
    "t": "tabel",
    "kolom": [
     "Contoh pertanyaan",
     "Hasilnya"
    ],
    "baris": [
     [
      "berapa NPL Telihan sekarang? / brp npl tlh",
      "Angka NPL, rincian KOL 3–5, perbandingan bulan lalu"
     ],
     [
      "info debitur atas nama Siti Aminah / cukup ketik namanya",
      "Profil debitur: semua kreditnya (dikumpulkan lewat CIF, walau ejaan nama berbeda), tunggakan, posisi map"
     ],
     [
      "info debitur CIF 1234567",
      "Profil langsung lewat nomor CIF — berguna untuk nama kembar"
     ],
     [
      "siapa saja yang jatuh tempo bulan depan?",
      "Daftar kredit jatuh tempo"
     ],
     [
      "siapa yang lunas bulan ini?",
      "Rekening yang hilang dari MLF (top up / lunas dipercepat / lunas jatuh tempo)"
     ],
     [
      "debitur kol 2 ke atas, urut tunggakan terbesar / yg macet siapa aja",
      "Daftar debitur bermasalah"
     ],
     [
      "siapa yang bayar tanggal 25?",
      "Debitur dengan jadwal angsuran tanggal itu"
     ],
     [
      "calon top up Telihan",
      "Debitur lancar yang sudah membayar ≥ 50% pokok"
     ],
     [
      "map berkas Budi Santoso ada di laci mana?",
      "Posisi map di kabinet/laci/kardus"
     ],
     [
      "rencana kunjungan debitur yang baru cair 3 bulan, Telihan",
      "Jadwal kunjungan otomatis (bisa diunduh)"
     ],
     [
      "kalau Endang jadi kol 5, berapa NPL? → terus kalau Hasan lunas?",
      "<b>Simulasi</b>: hitungan saja, data asli tidak berubah"
     ],
     [
      "berapa yang harus ditagih biar NPL di bawah 2%?",
      "Target tagih"
     ],
     [
      "angsuran plafon 100 juta 5 tahun bunga 10%",
      "Hitung angsuran cepat"
     ]
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "tanya2",
     "w": 1280,
     "h": 800,
     "kotak": []
    },
    "ket": "Contoh jawaban berbentuk daftar — bisa diunduh PDF/Excel",
    "leg": []
   },
   {
    "t": "awas",
    "h": "Mode simulasi ditandai pita oranye. Angka di dalamnya <b>bukan data asli</b>. Tutup mode simulasi untuk kembali ke angka MLF."
   }
  ]
 },
 {
  "kode": "5",
  "judul": "Surat Masuk & Surat Keluar",
  "ringkas": "Buku agenda surat kantor.",
  "siapa": "Semua peran yang punya akses Surat",
  "blok": [
   {
    "t": "img",
    "g": {
     "id": "surat_masuk",
     "w": 1440,
     "h": 900,
     "kotak": [
      [
       6.94,
       20.89,
       26.67,
       4.44
      ],
      [
       34.44,
       20.89,
       6.22,
       4.44
      ],
      [
       49.42,
       20.89,
       12.3,
       4.44
      ],
      [
       78.16,
       20.89,
       6.81,
       4.44
      ],
      [
       85.81,
       20.89,
       12.52,
       4.44
      ],
      [
       90.21,
       35.06,
       2.22,
       3.56
      ],
      [
       92.57,
       35.06,
       2.22,
       3.56
      ],
      [
       94.93,
       35.06,
       2.22,
       3.56
      ]
     ]
    },
    "ket": "Daftar Surat Masuk",
    "leg": [
     "<b>Cari</b> nomor, pengirim, atau perihal.",
     "<b>Filter</b> berdasarkan kolom tertentu (mis. status).",
     "<b>Ubah Status Massal</b> — centang beberapa surat, ubah statusnya sekaligus.",
     "<b>Ekspor</b> daftar ke Excel.",
     "<b>Tambah Surat Masuk</b>.",
     "<b>Lihat</b> rincian surat (termasuk file lampiran).",
     "<b>Edit</b> surat.",
     "<b>⋯</b> aksi lain, termasuk <b>Hapus</b>."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "surat_tambah",
     "w": 1280,
     "h": 800,
     "kotak": []
    },
    "ket": "Formulir Tambah Surat Masuk",
    "leg": []
   },
   {
    "t": "langkah",
    "judul": "Mencatat surat masuk",
    "isi": [
     "Klik <b>Tambah Surat Masuk</b>.",
     "Pilih <b>tanggal masuk</b> dan <b>jenis kode surat</b>. Nomor agenda dibuat otomatis berurutan.",
     "Isi <b>nomor surat</b> (sesuai yang tertera di surat), <b>nama pengirim</b>, dan <b>perihal</b>.",
     "Isi <b>tujuan disposisi</b> (siapa yang menindaklanjuti) dan keterangan bila perlu.",
     "Lampirkan <b>file surat</b> (PDF/foto) bila ada, lalu klik <b>Simpan</b>."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "surat_keluar",
     "w": 1440,
     "h": 900,
     "kotak": [
      [
       85.91,
       20.89,
       12.42,
       4.44
      ]
     ]
    },
    "ket": "Daftar Surat Keluar",
    "leg": [
     "<b>Tambah Surat Keluar</b> — isi tujuan surat, nama penerima, perihal. Nomor agenda otomatis."
    ]
   },
   {
    "t": "p",
    "h": "Surat Keluar punya filter <b>Pengajuan SLIK OJK</b> dan kolom status pengajuannya. Petugas memberi tanda <b>✓ proses</b>, <b>✓ setujui</b>, atau <b>✗ tolak/batalkan</b> langsung dari daftar."
   },
   {
    "t": "tips",
    "h": "Di HP, setiap surat tampil sebagai kartu. Ketuk ikon mata untuk detail, pensil untuk edit."
   }
  ]
 },
 {
  "kode": "6",
  "judul": "Agenda Kredit",
  "ringkas": "Buku SPPK, PK, KK & MPAK, dan nomor loan — dipisah per unit.",
  "siapa": "Officer & staf kredit, Pemimpin (lihat)",
  "blok": [
   {
    "t": "img",
    "g": {
     "id": "agenda",
     "w": 1440,
     "h": 900,
     "kotak": [
      [
       19.79,
       20.56,
       16.02,
       2.44
      ],
      [
       37.34,
       20.56,
       14.68,
       2.44
      ],
      [
       53.54,
       20.56,
       16.98,
       2.44
      ],
      [
       85.14,
       30.22,
       13.2,
       4.44
      ]
     ]
    },
    "ket": "Halaman Agenda Kredit dan pintasan antar-buku",
    "leg": [
     "<b>Semua unit</b>: Agenda Kredit & Nomor Loan dipakai bersama Telihan dan Meranti.",
     "<b>Telihan</b>: SPPK, PK, KK & MPAK khusus unit Telihan.",
     "<b>Meranti</b>: SPPK, PK, Agenda & MPAK khusus unit Meranti.",
     "<b>Tambah</b> catatan baru di buku yang sedang dibuka."
    ]
   },
   {
    "t": "tabel",
    "kolom": [
     "Buku",
     "Isinya",
     "Dipakai oleh"
    ],
    "baris": [
     [
      "Agenda Kredit",
      "Surat permohonan kredit yang masuk (nomor agenda otomatis)",
      "Semua unit"
     ],
     [
      "SPPK",
      "Surat Persetujuan Pemberian Kredit",
      "Telihan & Meranti, masing-masing"
     ],
     [
      "PK",
      "Perjanjian Kredit (nomor PK)",
      "Telihan & Meranti, masing-masing"
     ],
     [
      "KK & MPAK",
      "Keputusan Kredit & Memorandum Persetujuan Akad Kredit",
      "Khusus Telihan"
     ],
     [
      "Agenda & MPAK Meranti",
      "Agenda & MPAK unit Meranti",
      "Khusus Meranti"
     ],
     [
      "Nomor Loan",
      "Generator nomor rekening pinjaman dari data PK",
      "Semua unit"
     ]
    ]
   },
   {
    "t": "awas",
    "h": "Pastikan kamu membuka buku <b>unit yang benar</b> sebelum menambah data — lihat tulisan di bawah judul (mis. \"Unit Telihan — data terpisah dari Meranti\"). Data SPPK/PK Telihan dan Meranti tidak tercampur."
   },
   {
    "t": "img",
    "g": {
     "id": "sppk",
     "w": 1440,
     "h": 900,
     "kotak": [
      [
       88.73,
       30.22,
       9.61,
       4.44
      ]
     ]
    },
    "ket": "SPPK Telihan",
    "leg": [
     "<b>Tambah SPPK</b>."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "sppk_tambah",
     "w": 1280,
     "h": 800,
     "kotak": []
    },
    "ket": "Formulir Tambah SPPK",
    "leg": []
   },
   {
    "t": "langkah",
    "judul": "Mencatat SPPK / PK / KK & MPAK",
    "isi": [
     "Buka bukunya (mis. SPPK Telihan) dari menu atau pintasan di atas tabel.",
     "Klik <b>Tambah</b>.",
     "Isi tanggal, nama debitur, jenis kredit, plafon (boleh pakai desimal, mis. 15.000.000,50), jangka waktu, dan marketing.",
     "Nomor dokumen dibuat otomatis berurutan sesuai format unit. Periksa lalu klik <b>Simpan</b>.",
     "Untuk PK, isi juga jenis debitur, jenis penggunaan, dan sektor ekonomi (pilihannya diatur admin di Data Referensi)."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "nomorloan",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Nomor Loan",
    "leg": []
   },
   {
    "t": "langkah",
    "judul": "Membuat nomor loan",
    "isi": [
     "Buka <b>Nomor Loan</b> → <b>Tambah</b>.",
     "Pilih <b>unit kerja</b>, lalu pilih <b>nama debitur dari daftar PK</b>. Data PK (nomor PK, plafon, jangka waktu) terisi sendiri.",
     "Pilih produk & skema, lalu simpan. Nomor loan dibuat otomatis."
    ]
   }
  ]
 },
 {
  "kode": "7",
  "judul": "Simulasi Kredit",
  "ringkas": "Kalkulator angsuran & kelayakan, riwayat, pipeline, dan kartu JPG.",
  "siapa": "Officer, staf kredit, Pemimpin",
  "blok": [
   {
    "t": "img",
    "g": {
     "id": "kalk_debitur",
     "w": 1440,
     "h": 900,
     "kotak": [
      [
       7.22,
       21.33,
       14.95,
       3.56
      ],
      [
       22.18,
       21.33,
       14.95,
       3.56
      ],
      [
       37.13,
       21.33,
       14.95,
       3.56
      ],
      [
       52.08,
       21.33,
       14.95,
       3.56
      ],
      [
       70.72,
       23.67,
       25.88,
       2.67
      ],
      [
       89.25,
       9.78,
       9.08,
       4.44
      ]
     ]
    },
    "ket": "Kalkulator Kredit — tab Debitur",
    "leg": [
     "<b>Debitur</b>: data calon debitur.",
     "<b>Kredit</b>: produk, plafon, jangka waktu, bunga, top up.",
     "<b>Penghasilan</b>: gaji, pendapatan lain, potongan → DSR.",
     "<b>Biaya</b>: provisi, asuransi, biaya lain.",
     "<b>Ringkasan</b> hasil hitung, selalu terlihat di kanan.",
     "<b>Riwayat</b> simulasi yang tersimpan."
    ]
   },
   {
    "t": "langkah",
    "judul": "Menghitung simulasi",
    "isi": [
     "Tab <b>Debitur</b>: ketik nomor KTP — tanggal lahir & jenis kelamin terisi sendiri. Ketik nama debitur lama untuk memakai ulang datanya.",
     "Pilih <b>pilihan karir</b> agar batas usia pensiun / masa kontrak PPPK dihitung otomatis, lalu pilih <b>nama AO</b>.",
     "Tab <b>Kredit</b>: pilih produk, isi plafon dan jangka waktu (bulan). Bunga mengikuti produk; aktifkan <b>Ikut Promo</b> bila ada.",
     "Centang <b>Top Up? Ada Pelunasan?</b> bila ada sisa pinjaman lama.",
     "Tab <b>Penghasilan</b> dan <b>Biaya</b>: lengkapi gaji, potongan, asuransi, dan biaya lain.",
     "Lihat <b>Ringkasan</b>: angsuran per bulan, DSR, dan status layak/tidak.",
     "Simpan, lalu unduh <b>JPG</b> (untuk dikirim ke debitur), <b>PDF</b> (tabel angsuran), atau <b>Excel</b>."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "kalk_kredit",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Tab Kredit",
    "leg": []
   },
   {
    "t": "awas",
    "h": "Peringatan kuning muncul kalau tenor melebihi sisa masa kerja sampai pensiun atau masa kontrak PPPK. Sesuaikan tenornya."
   },
   {
    "t": "img",
    "g": {
     "id": "kalk_riwayat",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Riwayat Simulasi",
    "leg": []
   },
   {
    "t": "p",
    "h": "Di <b>Riwayat</b>: cari simulasi, buka lagi, unduh ulang JPG/PDF, atau <b>bandingkan</b> 2–3 simulasi berdampingan (centang lalu klik Bandingkan)."
   },
   {
    "t": "img",
    "g": {
     "id": "kalk_pipeline",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Pipeline Kredit",
    "leg": []
   },
   {
    "t": "p",
    "h": "<b>Pipeline</b> memantau permohonan dari Simulasi → Berkas Masuk → Proses → Input → Cair. Geser kartu ke kolom berikutnya saat statusnya maju, atau tandai batal beserta alasannya."
   },
   {
    "t": "img",
    "g": {
     "id": "kalk_tema",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Tampilan Kartu JPG",
    "leg": []
   },
   {
    "t": "p",
    "h": "<b>Tampilan Kartu JPG</b> mengatur warna, huruf, logo, dan tulisan di kartu simulasi yang dikirim ke debitur. Klik <b>Simpan untuk saya</b> (hanya akunmu) — admin bisa menjadikannya <b>bawaan bank</b>."
   }
  ]
 },
 {
  "kode": "8",
  "judul": "Loan Monitoring",
  "ringkas": "Memantau kualitas kredit dari data MLF: NPL, KKR, tunggakan, laporan, dan pengingat WA.",
  "siapa": "Officer RK, Admin (unggah MLF); Officer Kredit/Meranti (dashboard & laporan)",
  "blok": [
   {
    "t": "sub",
    "h": "8.1 Unggah data MLF"
   },
   {
    "t": "img",
    "g": {
     "id": "mon_upload",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Upload Data MLF",
    "leg": []
   },
   {
    "t": "langkah",
    "judul": "Mengunggah MLF (khusus admin)",
    "isi": [
     "Unduh file <b>Master Loan Filter</b> dari sistem pusat (format .xls/.xlsx).",
     "Pastikan nama file mengandung tanggal, mis. <b>mlf_13-05-2026.xls</b> — tanggal data dibaca dari nama file.",
     "Klik <b>Pilih File</b>, pilih filenya, tunggu sampai selesai. Hanya sheet Master_Loan_Filter yang dibaca.",
     "Unggahan muncul di <b>Riwayat Upload</b>. Dashboard, Tanya Bluebook, Notifikasi, dan Arsip otomatis memakai data terbaru. CIF (kolom L0FISN) ikut tersimpan dan debitur arsip yang dobel digabung otomatis."
    ]
   },
   {
    "t": "tips",
    "h": "Punya berkas MLF lama? CIF-nya bisa diisikan tanpa unggah ulang lewat <b>Arsip → Lainnya → Debitur &amp; CIF → Isi dari MLF lama</b> (Bab 10.7)."
   },
   {
    "t": "sub",
    "h": "8.2 Dashboard Monitoring"
   },
   {
    "t": "img",
    "g": {
     "id": "mon_dash",
     "w": 1440,
     "h": 900,
     "kotak": [
      [
       69.78,
       13.11,
       14.86,
       4.44
      ],
      [
       85.19,
       13.11,
       13.14,
       4.44
      ],
      [
       8.68,
       23.67,
       20.83,
       1.78
      ],
      [
       54.58,
       25.28,
       13.76,
       2.22
      ]
     ]
    },
    "ket": "Dashboard Monitoring KKR & NPL",
    "leg": [
     "<b>Mode Ruang Kontrol</b> — tampilan layar TV untuk rapat.",
     "<b>Upload Data MLF</b>.",
     "<b>Periode data</b> (pilih MLF tanggal berapa) dan cabang.",
     "<b>Ekstrakomtabel</b> — tampilkan/sembunyikan rekening hapus buku (tidak dihitung di rasio)."
    ]
   },
   {
    "t": "istilah",
    "isi": [
     [
      "NPL",
      "Non Performing Loan: baki KOL 3–5 ÷ total baki. Batas aman 2%."
     ],
     [
      "KKR",
      "Kredit Kurang Lancar ke bawah: baki KOL 2–5 ÷ total baki."
     ],
     [
      "KOL",
      "Kolektibilitas: 1 Lancar, 2 DPK, 3 Kurang Lancar, 4 Diragukan, 5 Macet."
     ],
     [
      "Baki debet / OS",
      "Sisa pokok pinjaman."
     ],
     [
      "Tunggakan",
      "Angsuran pokok + bunga yang belum dibayar."
     ]
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "mon_dash2",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Bagian bawah: komposisi KOL, produk, loan akan lunas, call memo",
    "leg": []
   },
   {
    "t": "p",
    "h": "Gulir ke bawah untuk komposisi KOL, sebaran per produk dan AO, <b>Loan akan lunas</b> (kirim penawaran top up), serta daftar tunggakan dengan <b>Call Memo</b> penagihan yang bisa dicetak."
   },
   {
    "t": "sub",
    "h": "8.3 Laporan Kredit & Laporan Pipeline"
   },
   {
    "t": "img",
    "g": {
     "id": "mon_laporan",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Laporan Kredit",
    "leg": []
   },
   {
    "t": "p",
    "h": "Tab <b>Kredit Produktif Unit</b> memisahkan Telihan vs Meranti (Modal Kerja & Investasi). Tab <b>Laporan Pipeline</b> menyiapkan Booking, Run Off, Paid Off per minggu — rentang minggu bisa diatur — lalu unduh PDF/Excel untuk kantor pusat."
   },
   {
    "t": "sub",
    "h": "8.4 Export PDF"
   },
   {
    "t": "img",
    "g": {
     "id": "mon_export",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Export PDF",
    "leg": []
   },
   {
    "t": "p",
    "h": "Pilih periode, centang ekstrakomtabel bila perlu, klik <b>Generate Laporan PDF</b> untuk laporan monitoring yang rapi."
   },
   {
    "t": "sub",
    "h": "8.5 WA Blaster & Kontak Debitur"
   },
   {
    "t": "img",
    "g": {
     "id": "mon_wa",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "WA Blaster — kirim pengingat tunggakan",
    "leg": []
   },
   {
    "t": "langkah",
    "judul": "Mengirim pengingat WhatsApp",
    "isi": [
     "Atur <b>filter</b>: periode MLF, KOL, minimal tunggakan, AO.",
     "Centang debitur yang mau dikirimi. Yang belum ada nomor HP bisa diisi langsung (<b>Isi HP</b>).",
     "Pilih <b>template pesan</b> (bisa diedit). Lihat pratinjau di kanan.",
     "Klik kirim per debitur — WhatsApp terbuka dengan pesan siap kirim. Riwayat tersimpan di <b>Riwayat Call Memo</b>."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "mon_kontak",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Kontak Debitur",
    "leg": []
   },
   {
    "t": "p",
    "h": "<b>Kontak Debitur</b> adalah buku nomor HP debitur (per nomor rekening). Isi sekali, dipakai di WA Blaster dan Call Memo."
   }
  ]
 },
 {
  "kode": "9",
  "judul": "Executive Dashboard",
  "ringkas": "Ringkasan untuk Pemimpin: KPI, tren, perpindahan kolektibilitas, peringatan dini.",
  "siapa": "Pemimpin",
  "blok": [
   {
    "t": "img",
    "g": {
     "id": "executive",
     "w": 1440,
     "h": 900,
     "kotak": [
      [
       8.68,
       34.56,
       87.92,
       2.67
      ],
      [
       88.84,
       9.78,
       9.5,
       4.44
      ],
      [
       7.99,
       22.0,
       10.3,
       2.22
      ]
     ]
    },
    "ket": "Executive Dashboard",
    "leg": [
     "<b>Ringkasan periode ini</b> — kalimat singkat: pertumbuhan baki, NPL, debitur turun kol, pencairan.",
     "<b>Unduh</b> laporan PDF atau data Excel.",
     "Pilih <b>periode MLF</b> dan cabang."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "executive2",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Tren & perpindahan kolektibilitas",
    "leg": []
   },
   {
    "t": "istilah",
    "isi": [
     [
      "Tren",
      "Baki debet (batang) dan NPL/KKR (garis) 6 MLF terakhir. Garis merah putus-putus = batas NPL 2%."
     ],
     [
      "Perpindahan kolektibilitas",
      "Berapa rekening yang turun kualitas (merah) dan membaik (hijau) sejak periode pembanding. Baris = KOL lama, kolom = KOL sekarang."
     ],
     [
      "KOL 1 tapi menunggak",
      "Peringatan dini: masih lancar tapi sudah telat bayar — tagih sebelum turun KOL 2."
     ],
     [
      "Jatuh tempo 90 hari",
      "Kredit yang akan selesai — peluang perpanjangan/top up."
     ],
     [
      "Kinerja cabang, produk, AO",
      "Perbandingan baki, tunggakan, dan NPL."
     ]
    ]
   },
   {
    "t": "tips",
    "h": "Tanya Bluebook juga tersedia di halaman ini untuk pertanyaan cepat (\"NPL Meranti berapa?\")."
   }
  ]
 },
 {
  "kode": "10",
  "judul": "Arsip & Khasanah",
  "ringkas": "Lokasi map berkas kredit di kabinet, peminjaman, kardus map lunas, polis, dan label QR.",
  "siapa": "Officer & staf yang mengelola arsip",
  "blok": [
   {
    "t": "img",
    "g": {
     "id": "arsip_peta",
     "w": 1440,
     "h": 900,
     "kotak": [
      [
       63.68,
       9.78,
       14.39,
       4.89
      ],
      [
       78.9,
       9.78,
       9.58,
       4.89
      ],
      [
       89.31,
       9.78,
       9.02,
       4.89
      ],
      [
       8.12,
       41.67,
       16.92,
       3.17
      ]
     ]
    },
    "ket": "Peta Kabinet",
    "leg": [
     "<b>Cari map</b> berdasarkan nama / nomor PK / CIF.",
     "<b>Pindai QR</b> label map atau laci dengan kamera.",
     "<b>Lainnya</b>: Kardus, Polis, Daftar berkas, Opname, Cetak label.",
     "Gambar kabinet — klik laci untuk melihat isinya."
    ]
   },
   {
    "t": "p",
    "h": "Kabinet <b>berkas kredit</b> berisi map kredit (produktif/konsumtif/polis); <b>khasanah</b> berisi jaminan. Warna laci menunjukkan jenisnya, titik oranye berarti ada map yang sedang dipinjam."
   },
   {
    "t": "img",
    "g": {
     "id": "arsip_laci",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Isi satu laci",
    "leg": []
   },
   {
    "t": "p",
    "h": "Halaman laci menampilkan urutan map dari depan ke belakang, map yang sedang dipinjam, dan tombol <b>Cetak label laci</b> serta <b>Opname laci ini</b>."
   },
   {
    "t": "sub",
    "h": "10.1 Sortir berkas (mencatat map ke laci)"
   },
   {
    "t": "img",
    "g": {
     "id": "arsip_sortir",
     "w": 1440,
     "h": 900,
     "kotak": [
      [
       8.19,
       25.56,
       8.45,
       4.44
      ],
      [
       58.73,
       26.89,
       2.52,
       1.78
      ],
      [
       9.31,
       38.33,
       20.14,
       2.22
      ]
     ]
    },
    "ket": "Sortir Berkas",
    "leg": [
     "Pilih ruang: <b>Berkas kredit</b> atau <b>Khasanah</b>.",
     "Pilih <b>isi laci</b> (produktif/konsumtif/polis) dan <b>unit</b>.",
     "Pilih kabinet lalu <b>laci</b> yang sedang disortir."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "arsip_sortir_cari",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Mengetik nama: hasil dari data MLF",
    "leg": []
   },
   {
    "t": "langkah",
    "judul": "Mencatat map satu per satu",
    "isi": [
     "Pilih laci, lalu mulai dari map paling <b>BELAKANG</b> laci. Nomor urut berikutnya tampil di kiri.",
     "Ketik nama debitur / nomor PK / nomor rekening / CIF dari sampul map.",
     "Klik hasil yang cocok (status <b>Aktif</b>). Map tercatat di laci dengan nomor urut berikutnya dan tersambung ke riwayat debitur.",
     "Map kredit <b>Lunas</b> tidak masuk laci: klik <b>Ke Kardus</b> — map dicatat ke kardus berkas lunas yang sedang terbuka.",
     "Map yang tidak ada di MLF: klik <b>Map lunas / tak ada di MLF</b>, isi dari sampul (nama, CIF, nomor PK, tanggal akad).",
     "Salah catat? Klik ikon hapus di daftar isi laci (bisa dibatalkan dalam 30 menit)."
    ]
   },
   {
    "t": "tips",
    "h": "Nomor urut bisa disesuaikan dengan tombol ↑ ↓ di sebelah angka, bila ada map yang terlewat."
   },
   {
    "t": "sub",
    "h": "10.2 Detail map"
   },
   {
    "t": "img",
    "g": {
     "id": "arsip_map",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Detail map",
    "leg": []
   },
   {
    "t": "p",
    "h": "Detail map menunjukkan riwayat kredit debitur (akad pertama, top up), data kredit dari MLF, <b>kelengkapan dokumen</b> (centang yang ada), label QR, riwayat pinjam, dan posisi fisik (kabinet, laci, nomor map)."
   },
   {
    "t": "sub",
    "h": "10.3 Peminjaman map"
   },
   {
    "t": "img",
    "g": {
     "id": "arsip_pinjam",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Peminjaman",
    "leg": []
   },
   {
    "t": "langkah",
    "judul": "Meminjam & mengembalikan",
    "isi": [
     "Klik <b>Pinjam lewat cari</b> (atau <b>Pindai label</b>), pilih map.",
     "Isi nama peminjam, keperluan, dan tenggat kembali.",
     "Saat kembali, klik <b>Kembalikan</b> pada kartunya dan pilih kondisi (lengkap/kurang).",
     "Map lewat tenggat ditandai merah dan muncul di Tugas hari ini."
    ]
   },
   {
    "t": "sub",
    "h": "10.4 Kardus berkas lunas"
   },
   {
    "t": "img",
    "g": {
     "id": "arsip_kardus",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Kardus Berkas Lunas",
    "leg": []
   },
   {
    "t": "langkah",
    "judul": "Alur kardus",
    "isi": [
     "<b>Buka kardus</b> baru (beri lokasi, mis. \"Gudang belakang, rak 2\"), cetak & tempel label QR kardus.",
     "<b>Pindah dari laci</b>: map lunas yang masih tercatat di laci didaftar per laci — centang lalu pindahkan.",
     "<b>Catat yang belum tercatat</b>: cari di MLF atau isi manual dari sampul.",
     "<b>Tutup kardus</b> saat penuh (±60 map), lalu cetak daftar isinya untuk ditaruh di dalam kardus."
    ]
   },
   {
    "t": "sub",
    "h": "10.5 Polis asuransi"
   },
   {
    "t": "img",
    "g": {
     "id": "arsip_polis",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Polis Asuransi",
    "leg": []
   },
   {
    "t": "img",
    "g": {
     "id": "arsip_polis_baru",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Map polis baru",
    "leg": []
   },
   {
    "t": "langkah",
    "judul": "Mencatat kiriman polis",
    "isi": [
     "Klik <b>Map polis baru</b> → isi nama asuransi, jenis, tanggal kiriman, dan laci tujuan.",
     "Pilih cara mengisi daftar polis: <b>Foto daftar kiriman</b> (dibaca otomatis), <b>Unggah Excel/CSV</b>, atau <b>Ketik manual</b>.",
     "Periksa hasil pencocokan ke kredit (hijau = cocok, kuning = perlu dipilih), lalu <b>Simpan</b>.",
     "Tab <b>Belum datang</b> menunjukkan kredit yang polisnya belum diterima."
    ]
   },
   {
    "t": "sub",
    "h": "10.6 Cetak label, pindai, opname"
   },
   {
    "t": "img",
    "g": {
     "id": "arsip_label",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Cetak Label",
    "leg": []
   },
   {
    "t": "p",
    "h": "Ada dua cara memilih map yang dicetak:"
   },
   {
    "t": "langkah",
    "judul": "Cara \"Per laci\"",
    "isi": [
     "Pilih laci (boleh beberapa).",
     "Di daftar map yang muncul, hilangkan centang map yang tidak perlu dicetak (mis. labelnya masih bagus).",
     "Pilih format kertas: <b>Stiker A4: tab + QR</b> (15 map/lembar), lembar A4 (27 label), atau printer label 62 mm."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "arsip_label_nama",
     "w": 1440,
     "h": 900,
     "kotak": [
      [
       8.12,
       31.44,
       44.1,
       4.44
      ],
      [
       53.96,
       32.44,
       6.5,
       2.22
      ],
      [
       20.95,
       54.22,
       5.56,
       4.0
      ]
     ]
    },
    "ket": "Cara \"Pilih nama\": kumpulkan map dari laci mana saja",
    "leg": [
     "Ketik nama / nomor PK / rekening / kode map, lalu klik hasilnya (atau <b>Tambah semua</b>).",
     "Daftar map yang akan dicetak — klik × untuk membuang.",
     "<b>Kertas bekas pakai</b>: isi jumlah kotak stiker yang sudah terpakai di lembar pertama, supaya sisa kertas stiker bisa dipakai."
    ]
   },
   {
    "t": "awas",
    "h": "Cetak dengan skala <b>100%</b> (matikan \"Fit to page\"). Stiker map dilipat di garis oranye lalu ditempel di tepi atas map."
   },
   {
    "t": "hp",
    "item": [
     {
      "g": {
       "id": "arsip_pindai",
       "w": 1280,
       "h": 800,
       "kotak": []
      },
      "ket": "Pindai label (kamera HP)"
     },
     {
      "g": {
       "id": "arsip_opname",
       "w": 1440,
       "h": 900,
       "kotak": []
      },
      "ket": "Opname laci"
     }
    ]
   },
   {
    "t": "p",
    "h": "<b>Pindai</b>: arahkan kamera ke QR label untuk meminjam, mengembalikan, atau mengecek posisi map. QR juga bisa dipindai pakai kamera HP biasa — langsung membuka halamannya di Bluebook. <b>Opname</b>: pilih laci, pindai satu per satu map yang ada secara fisik; Bluebook menandai yang hilang atau salah laci."
   },
   {
    "t": "sub",
    "h": "10.7 Debitur & CIF"
   },
   {
    "t": "img",
    "g": {
     "id": "arsip_debitur",
     "w": 1440,
     "h": 900,
     "kotak": [
      [
       7.85,
       25.44,
       20.42,
       1.78
      ],
      [
       7.22,
       34.0,
       9.7,
       3.56
      ],
      [
       16.92,
       34.0,
       9.78,
       3.56
      ],
      [
       26.71,
       34.0,
       9.63,
       3.56
      ]
     ]
    },
    "ket": "Debitur & CIF",
    "leg": [
     "Ringkasan: berapa debitur sudah ber-CIF dan yang perlu ditinjau.",
     "<b>Nama kembar</b>: pilih data yang dipertahankan lalu <b>Gabungkan</b>, atau <b>Bukan orang yang sama</b>.",
     "<b>Belum ber-CIF</b>: isi CIF manual dari sampul map.",
     "<b>Isi dari MLF lama</b> (admin): pilih banyak berkas MLF lama sekaligus."
    ]
   },
   {
    "t": "p",
    "h": "CIF adalah pengikat satu orang. Setiap MLF baru diunggah, CIF debitur arsip terisi sendiri dan debitur dobel ber-CIF sama digabung otomatis. Halaman ini untuk sisanya: nama kembar yang salah satunya belum ber-CIF, dan map lama yang kreditnya sudah lunas sebelum Bluebook punya data MLF."
   }
  ]
 },
 {
  "kode": "11",
  "judul": "Customer Service",
  "ringkas": "Register CIF, rekening, standing instruction, kartu ATM, buku tabungan, dan bilyet deposito.",
  "siapa": "Customer Service, Pemimpin, Admin",
  "blok": [
   {
    "t": "img",
    "g": {
     "id": "cs_cif",
     "w": 1440,
     "h": 900,
     "kotak": [
      [
       6.94,
       20.89,
       9.74,
       4.0
      ],
      [
       17.24,
       20.89,
       9.74,
       4.0
      ],
      [
       85.19,
       20.89,
       13.15,
       4.0
      ],
      [
       89.59,
       26.67,
       8.74,
       4.44
      ]
     ]
    },
    "ket": "CIF Nasabah",
    "leg": [
     "<b>Export Excel</b> seluruh data.",
     "<b>Import Excel</b> dari template (mode Skip/Update).",
     "<b>Hapus semua data…</b> — khusus admin, harus mengetik HAPUS SEMUA.",
     "<b>Tambah</b> data satu per satu."
    ]
   },
   {
    "t": "tabel",
    "kolom": [
     "Halaman",
     "Isinya"
    ],
    "baris": [
     [
      "CIF Nasabah",
      "Nomor CIF dan nama nasabah (nomor CIF berikutnya disarankan otomatis)"
     ],
     [
      "Register Rekening",
      "Satu halaman per produk: Simpeda, Simpeda IB, Prama, Simpel, TabunganKu, Giro, Al-Amin, Taspen"
     ],
     [
      "Standing Instruction",
      "Autodebet dari rekening debet ke rekening kredit, nominal, masa berlaku"
     ],
     [
      "Logbook Kartu ATM",
      "Stok & mutasi kartu ATM kosong per jenis"
     ],
     [
      "Buku Tabungan",
      "Stok & mutasi buku tabungan per produk, nomor seri"
     ],
     [
      "Bilyet Deposito",
      "Nomor bilyet, nominal, jangka waktu, jatuh tempo, status"
     ]
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "cs_rek",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Register Rekening (contoh: Simpeda)",
    "leg": []
   },
   {
    "t": "img",
    "g": {
     "id": "cs_si",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Standing Instruction",
    "leg": []
   },
   {
    "t": "hp",
    "item": [
     {
      "g": {
       "id": "cs_kartu",
       "w": 1440,
       "h": 900,
       "kotak": []
      },
      "ket": "Logbook Kartu ATM"
     },
     {
      "g": {
       "id": "cs_buku",
       "w": 1440,
       "h": 900,
       "kotak": []
      },
      "ket": "Register Buku Tabungan"
     }
    ]
   },
   {
    "t": "langkah",
    "judul": "Impor dari Excel",
    "isi": [
     "Klik <b>Import Excel</b> → unduh <b>template</b>.",
     "Isi template sesuai kolom (contoh baris tersedia), simpan.",
     "Unggah file, pilih mode: <b>Skip</b> (lewati yang sudah ada) atau <b>Update</b> (ganti data yang sama).",
     "Lihat ringkasan hasil impor."
    ]
   }
  ]
 },
 {
  "kode": "12",
  "judul": "ATM Telihan",
  "ringkas": "Pengisian ATM, selisih, berita acara, dan petugas.",
  "siapa": "Teller, Officer, Admin",
  "blok": [
   {
    "t": "img",
    "g": {
     "id": "atm_db",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Database Pengisian ATM",
    "leg": []
   },
   {
    "t": "langkah",
    "judul": "Mencatat pengisian ATM",
    "isi": [
     "Klik <b>Tambah</b> pengisian: tanggal, jam, teller.",
     "Isi sisa & tambahan tiap cartridge, saldo buku besar, jumlah disetor, retract, kartu tertelan.",
     "Bila ada <b>selisih</b>, isi jumlah dan keterangannya — selisih bisa dipecah per transaksi nasabah.",
     "Simpan. Statistik (nihil / lebih / kurang) dan grafik 7 hari diperbarui otomatis."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "atm_selisih",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Penyelesaian Selisih",
    "leg": []
   },
   {
    "t": "p",
    "h": "<b>Penyelesaian Selisih</b>: tiap pengisian yang bermasalah punya kartu. Klik <b>Tambah Detail</b> untuk memecah total selisih menjadi transaksi nasabah (nama, no. kartu, nomor referensi), lalu tandai selesai."
   },
   {
    "t": "hp",
    "item": [
     {
      "g": {
       "id": "atm_ba",
       "w": 1440,
       "h": 900,
       "kotak": []
      },
      "ket": "Berita Acara ATM"
     },
     {
      "g": {
       "id": "atm_konfig",
       "w": 1440,
       "h": 900,
       "kotak": []
      },
      "ket": "Konfigurasi ATM"
     }
    ]
   },
   {
    "t": "p",
    "h": "<b>Berita Acara</b>: pilih data pengisian lalu cetak BA pengisian atau BA penyelesaian selisih. <b>Konfigurasi</b>: daftar petugas (nama, jabatan) yang tercantum di BA."
   }
  ]
 },
 {
  "kode": "13",
  "judul": "Log Security",
  "ringkas": "Catatan shift satpam, kejadian, berita acara harian, dan tautan audit.",
  "siapa": "Security, Team Leader, Staff Admin KCP, Pemimpin, Admin",
  "blok": [
   {
    "t": "img",
    "g": {
     "id": "sec_dash",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Dashboard Security",
    "leg": []
   },
   {
    "t": "img",
    "g": {
     "id": "sec_log",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Log Harian",
    "leg": []
   },
   {
    "t": "langkah",
    "judul": "Alur shift",
    "isi": [
     "Petugas klik <b>Mulai Shift</b> (pagi/siang/malam).",
     "Catat setiap kegiatan/kejadian: patroli, tamu, insiden (bisa dengan foto/video).",
     "Akhiri shift dengan <b>serah terima</b> ke petugas berikutnya beserta kondisi akhir kantor.",
     "Staff Admin KCP mencetak <b>BA Harian</b>; Pemimpin menandatangani (<b>Approve BA</b>). Team Leader dapat memberi komentar."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "sec_audit",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Link Audit (admin)",
    "leg": []
   },
   {
    "t": "p",
    "h": "<b>Link Audit</b> membuat tautan baca-saja untuk Tim Audit (pilih periode dan masa berlaku). Tautan bisa dicabut kapan saja."
   }
  ]
 },
 {
  "kode": "14",
  "judul": "Admin: pengguna & konfigurasi",
  "ringkas": "Akun, peran, reset password, menu per peran, data referensi, sapaan, log, dan recycle bin.",
  "siapa": "Admin (IT)",
  "blok": [
   {
    "t": "img",
    "g": {
     "id": "adm_users",
     "w": 1440,
     "h": 900,
     "kotak": [
      [
       86.67,
       9.78,
       11.67,
       4.44
      ],
      [
       14.97,
       21.22,
       13.57,
       3.78
      ],
      [
       94.93,
       49.83,
       2.22,
       3.56
      ]
     ]
    },
    "ket": "Pengguna & peran",
    "leg": [
     "<b>Buat akun baru</b> langsung (email, nama, password, peran).",
     "Tab <b>Menunggu Approval</b> — akun yang mendaftar sendiri.",
     "<b>⋯</b> per pengguna: Reset password, Hapus peran."
    ]
   },
   {
    "t": "langkah",
    "judul": "Menyetujui pendaftar baru",
    "isi": [
     "Buka tab <b>Menunggu Approval</b>.",
     "Klik <b>Setujui</b> (atau <b>Tolak</b>).",
     "Klik <b>Beri peran</b> di tab Role User, pilih pengguna dan perannya."
    ]
   },
   {
    "t": "img",
    "g": {
     "id": "adm_reset",
     "w": 1280,
     "h": 800,
     "kotak": []
    },
    "ket": "Reset password pengguna",
    "leg": []
   },
   {
    "t": "p",
    "h": "Dua cara reset: <b>kirim tautan ke email</b> pengguna (paling aman — ia membuat password sendiri) atau <b>atur password baru</b> (bisa dibuat acak lalu disalin). Minta pengguna menggantinya lewat menu akun → Ubah password."
   },
   {
    "t": "img",
    "g": {
     "id": "adm_role",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Menu per Role",
    "leg": []
   },
   {
    "t": "p",
    "h": "<b>Menu per Role</b>: nyalakan/matikan menu untuk tiap peran (mis. izinkan Teller membuka Customer Service). Tombol <b>Reset default</b> mengembalikan aturan bawaan."
   },
   {
    "t": "img",
    "g": {
     "id": "adm_ref",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Data Referensi (contoh: Jenis Kredit)",
    "leg": []
   },
   {
    "t": "p",
    "h": "<b>Data Referensi</b> (Jenis Kredit, Jenis Debitur, Jenis Penggunaan, Sektor Ekonomi, Asal Instansi) adalah pilihan isian di Agenda Kredit. Bisa diunggah dari Excel."
   },
   {
    "t": "img",
    "g": {
     "id": "adm_sapaan",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Layar Sapaan",
    "leg": []
   },
   {
    "t": "p",
    "h": "<b>Layar Sapaan</b> mengatur sapaan harian: jam muncul (pagi/siang/sore/malam), gambar latar, warna, kutipan/ayat, tulisan, dan <b>reset sapaan</b> per pengguna. Klik <b>Pratinjau</b> sebelum menyimpan."
   },
   {
    "t": "hp",
    "item": [
     {
      "g": {
       "id": "adm_log",
       "w": 1440,
       "h": 900,
       "kotak": []
      },
      "ket": "Activity Log"
     },
     {
      "g": {
       "id": "adm_bin",
       "w": 1440,
       "h": 900,
       "kotak": []
      },
      "ket": "Recycle Bin"
     }
    ]
   },
   {
    "t": "p",
    "h": "<b>Activity Log</b> mencatat siapa menambah/mengubah/menghapus data apa dan kapan. <b>Recycle Bin</b> menyimpan data yang dihapus — bisa dipulihkan."
   },
   {
    "t": "tips",
    "h": "Kamera Lokasi (foto bercap lokasi, tanggal, dan peta) khusus admin: ketuk logo Bluebook 5 kali, atau cari \"kamera\" di pencarian."
   }
  ]
 },
 {
  "kode": "15",
  "judul": "Bantuan & serah terima",
  "ringkas": "Masalah umum, cara memperbarui aplikasi, dan daftar periksa serah terima.",
  "siapa": "Semua pegawai",
  "blok": [
   {
    "t": "tabel",
    "kolom": [
     "Masalah",
     "Yang dilakukan"
    ],
    "baris": [
     [
      "Muncul \"Halaman ini sedang bermasalah\"",
      "Klik <b>Muat ulang</b>. Biasanya terjadi sesaat setelah Bluebook diperbarui."
     ],
     [
      "Lupa password",
      "Klik <b>Lupa password?</b> di halaman masuk, atau minta admin reset."
     ],
     [
      "Akun tidak bisa masuk setelah daftar",
      "Akun belum disetujui admin."
     ],
     [
      "Menu yang dicari tidak ada",
      "Peranmu tidak punya akses — minta admin. Atau ketik namanya di pencarian."
     ],
     [
      "Angka monitoring belum berubah",
      "MLF terbaru belum diunggah, atau pilih periode terbaru di Periode Data."
     ],
     [
      "Debitur tidak ketemu di Sortir Berkas",
      "Klik <b>Muat ulang data MLF</b>; bila kredit sudah lama lunas, catat manual dari sampul."
     ],
     [
      "Tampilan HP lama / tidak berubah",
      "Tutup aplikasinya lalu buka lagi. Di halaman <b>Tentang Bluebook</b> ada tombol perbarui aplikasi."
     ],
     [
      "Tanya Bluebook tidak paham",
      "Tulis lebih singkat seperti contoh, atau pilih saran \"mungkin maksudmu\" yang muncul."
     ]
    ]
   },
   {
    "t": "sub",
    "h": "Berkas unduhan (PDF & Excel)"
   },
   {
    "t": "p",
    "h": "Semua berkas unduhan bernama seragam <b>Bluebook_NamaLaporan_Tanggal</b>. Excel berisi judul, periode, nama pengunduh, kepala tabel yang tetap terlihat saat digulir, filter, rupiah dengan 2 desimal yang bisa langsung dijumlah, dan baris TOTAL. PDF laporan internal memakai kepala navy berlogo; dokumen keluar (SLIK OJK, simulasi, berita acara) memakai kop surat resmi. Unduhan dibatasi untuk Admin dan Pemimpin."
   },
   {
    "t": "img",
    "g": {
     "id": "about",
     "w": 1440,
     "h": 900,
     "kotak": []
    },
    "ket": "Tentang Bluebook: versi, catatan perubahan, perbarui aplikasi, ulangi tur",
    "leg": []
   },
   {
    "t": "serah"
   }
  ]
 }
];
