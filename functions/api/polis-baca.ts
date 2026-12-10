// POST /api/polis-baca
//
// Membaca foto tabel "daftar polis" dari kiriman asuransi dengan model vision
// Cloudflare Workers AI (binding `AI`, sama dengan Tanya Bluebook).
//
// Yang dikirim ke AI: foto daftar kiriman (berisi nama tertanggung, nomor
// polis, nomor rekening). Foto tidak disimpan di mana pun — hanya diteruskan
// ke Workers AI di akun Cloudflare sendiri, lalu hasil bacaannya dikembalikan
// untuk dikonfirmasi pengguna. Data MLF tidak pernah dikirim.
import type { Env as EnvDasar } from "../_shared/auth";
import { requireUser, json } from "../_shared/auth";

interface Env extends EnvDasar {
  AI?: { run(model: string, input: unknown): Promise<unknown> };
  /** opsional: ganti model vision tanpa mengubah kode */
  POLIS_MODEL?: string;
}

/** Dicoba berurutan sampai ada yang berhasil. */
const DAFTAR_MODEL = [
  "@cf/meta/llama-4-scout-17b-16e-instruct",
  "@cf/google/gemma-3-12b-it",
  "@cf/mistralai/mistral-small-3.1-24b-instruct",
  "@cf/meta/llama-3.2-11b-vision-instruct",
];

const PERINTAH = `Foto ini adalah tabel daftar polis asuransi kiriman dari perusahaan asuransi ke bank.
Salin SEMUA baris tabel menjadi JSON array, satu objek per baris, dengan kunci:
"nama" (nama tertanggung/debitur), "nomor_polis", "no_rekening" (nomor rekening pinjaman / no. kredit, kalau ada), "nomor_pk" (nomor perjanjian kredit, kalau ada).
Isi null kalau kolomnya tidak ada. Salin angka dan huruf persis seperti tertulis, jangan menebak.
Abaikan baris judul, baris total, dan tanda tangan.
Jawab HANYA dengan JSON array, tanpa teks lain.`;

/** Ambil JSON array pertama dari teks keluaran model. */
function ambilArray(teks: string): unknown[] | null {
  const mulai = teks.indexOf("[");
  const akhir = teks.lastIndexOf("]");
  if (mulai < 0 || akhir <= mulai) return null;
  try {
    const v = JSON.parse(teks.slice(mulai, akhir + 1));
    return Array.isArray(v) ? v : null;
  } catch {
    return null;
  }
}

const str = (v: unknown): string | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s && s.toLowerCase() !== "null" && s !== "-" ? s.slice(0, 80) : null;
};

function rapikan(baris: unknown[]) {
  return baris
    .map((b) => {
      const o = (b && typeof b === "object" ? b : {}) as Record<string, unknown>;
      return {
        nama: str(o.nama ?? o.nama_tertanggung ?? o.name) ?? "",
        nomor_polis: str(o.nomor_polis ?? o.no_polis ?? o.polis),
        no_rekening: str(o.no_rekening ?? o.rekening ?? o.no_rek),
        nomor_pk: str(o.nomor_pk ?? o.pk),
      };
    })
    .filter((b) => b.nama.length >= 2)
    .slice(0, 80);
}

function base64KeByte(b64: string): number[] {
  const biner = atob(b64);
  const out = new Array<number>(biner.length);
  for (let i = 0; i < biner.length; i++) out[i] = biner.charCodeAt(i);
  return out;
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env } = context;

  const auth = await requireUser(request, env);
  if (!auth) return json({ error: "Unauthorized" }, 401);
  if (!env.AI) return json({ error: "AI_BELUM_DIPASANG" }, 503);

  let body: { gambar?: unknown };
  try {
    body = await request.json();
  } catch {
    return json({ error: "Format salah" }, 400);
  }
  const gambar = typeof body.gambar === "string" ? body.gambar : "";
  const cocok = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(gambar);
  if (!cocok) return json({ error: "Gambar tidak valid" }, 400);
  if (gambar.length > 6_000_000) return json({ error: "Gambar terlalu besar" }, 413);

  const daftar = [...new Set([env.POLIS_MODEL, ...DAFTAR_MODEL].filter(Boolean) as string[])];
  const galat: string[] = [];

  for (const model of daftar) {
    try {
      let masukan: unknown;
      if (model.includes("llama-3.2-11b-vision")) {
        masukan = {
          messages: [{ role: "user", content: PERINTAH }],
          image: base64KeByte(cocok[2]),
          max_tokens: 3000,
          temperature: 0,
        };
      } else {
        masukan = {
          messages: [{
            role: "user",
            content: [
              { type: "text", text: PERINTAH },
              { type: "image_url", image_url: { url: gambar } },
            ],
          }],
          max_tokens: 3000,
          temperature: 0,
        };
      }
      let keluar: { response?: unknown };
      try {
        keluar = (await env.AI.run(model, masukan)) as { response?: unknown };
      } catch (e) {
        const pesan = e instanceof Error ? e.message : String(e);
        // Model Meta tertentu minta persetujuan lisensi sekali per akun.
        if (/agree|5016|license/i.test(pesan)) {
          await env.AI.run(model, { prompt: "agree" }).catch(() => undefined);
          keluar = (await env.AI.run(model, masukan)) as { response?: unknown };
        } else {
          throw e;
        }
      }
      const r = keluar?.response;
      const arr = typeof r === "string" ? ambilArray(r) : Array.isArray(r) ? r : null;
      if (arr) {
        const baris = rapikan(arr);
        if (baris.length) return json({ baris, model });
      }
      const mentah = typeof r === "string" ? r.slice(0, 160) : JSON.stringify(keluar).slice(0, 160);
      galat.push(`${model}: tidak terbaca (${mentah})`);
      console.error("polis-baca: keluaran tidak terbaca", model, mentah);
    } catch (e) {
      const pesan = e instanceof Error ? e.message : String(e);
      galat.push(`${model}: ${pesan.slice(0, 160)}`);
      console.error("polis-baca: model gagal", model, pesan);
      if (/daily|quota|neuron|limit exceeded|4006/i.test(pesan)) {
        return json({ error: "Jatah harian Workers AI habis. Coba lagi besok atau ketik manual.", detail: galat.join(" | ") }, 429);
      }
    }
  }
  return json({ error: "Foto belum bisa dibaca. Coba foto lebih tegak dan terang, atau ketik manual.", detail: galat.join(" | ").slice(0, 600) }, 502);
};
