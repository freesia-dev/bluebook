// Penjaga /assets/* — berkas JS/CSS yang tidak ada harus dijawab 404.
//
// Masalahnya (Des 2026, Bluebook tidak bisa dibuka sama sekali):
// aturan SPA di public/_redirects (`/* /index.html 200`) membuat Cloudflare
// menjawab permintaan berkas /assets/*.js yang belum/tidak ada dengan
// index.html, status 200. Jawaban salah itu lalu tersimpan di cache di bawah
// nama berkas JS-nya (aturan _headers untuk /assets/* = simpan setahun), jadi
// setiap halaman yang memakai berkas itu gagal dimuat — bahkan setelah
// deploy selesai dan berkas aslinya sudah ada.
//
// Middleware ini hanya meneruskan permintaan ke berkas statis seperti biasa.
// Kalau yang kembali ternyata halaman HTML (artinya berkasnya memang tidak
// ada), jawabannya diganti 404 yang tidak boleh disimpan di cache mana pun.
// Browser lalu menganggapnya gagal sungguhan, dan penjaga chunk di aplikasi
// (lib/app-refresh.ts) memuat ulang ke versi yang benar.
export const onRequest: PagesFunction = async (context) => {
  const res = await context.next();
  const jenis = res.headers.get("content-type") || "";
  if (!jenis.includes("text/html")) return res;

  return new Response("Berkas tidak ditemukan", {
    status: 404,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
      "cloudflare-cdn-cache-control": "no-store",
    },
  });
};
