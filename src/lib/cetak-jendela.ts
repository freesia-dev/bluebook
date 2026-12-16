/**
 * Cetak HTML lewat jendela baru (dipakai Berita Acara ATM).
 *
 * Jendela baru berisi dokumen yang ditulis langsung (about:blank), dan di situ
 * gambar dari /assets sering tidak termuat — logo kop hilang di hasil cetak.
 * Karena itu setiap gambar diubah dulu jadi data URL (disematkan langsung di
 * HTML), lalu dialog cetak baru dibuka setelah semua gambar siap.
 */
async function sematkanGambar(isi: HTMLElement): Promise<string> {
  const salinan = isi.cloneNode(true) as HTMLElement;
  const gambar = Array.from(salinan.querySelectorAll('img'));
  await Promise.all(
    gambar.map(async (g) => {
      const src = g.getAttribute('src') || '';
      if (!src || src.startsWith('data:')) return;
      try {
        const blob = await fetch(new URL(src, window.location.href).href).then((r) => r.blob());
        const dataUrl = await new Promise<string>((selesai, gagal) => {
          const baca = new FileReader();
          baca.onload = () => selesai(baca.result as string);
          baca.onerror = () => gagal(baca.error);
          baca.readAsDataURL(blob);
        });
        g.setAttribute('src', dataUrl);
      } catch {
        g.setAttribute('src', new URL(src, window.location.href).href);
      }
    }),
  );
  return salinan.innerHTML;
}

export async function cetakDiJendelaBaru(win: Window, judul: string, css: string, isi: HTMLElement) {
  win.document.write('<!DOCTYPE html><html><head><title>Menyiapkan…</title></head><body style="font-family:sans-serif;padding:24px">Menyiapkan berita acara…</body></html>');
  const isiHtml = await sematkanGambar(isi);
  win.document.open();
  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>${judul}</title>
  <style>${css}</style>
</head>
<body>${isiHtml}</body>
</html>`);
  win.document.close();

  let sudah = false;
  const cetak = () => {
    if (sudah) return;
    sudah = true;
    win.focus();
    win.print();
  };
  const gambar = Array.from(win.document.images);
  Promise.all(
    gambar.map((g) =>
      g.complete && g.naturalWidth > 0
        ? Promise.resolve()
        : new Promise<void>((selesai) => {
            g.addEventListener('load', () => selesai(), { once: true });
            g.addEventListener('error', () => selesai(), { once: true });
          }),
    ),
  ).then(() => setTimeout(cetak, 100));
  // Jaga-jaga kalau ada gambar yang tidak pernah memberi kabar.
  setTimeout(cetak, 4000);
}
