// POST /api/polis-baca
//
// Membaca foto dokumen polis (daftar kiriman maupun satu lembar polis) dengan model vision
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

const PERINTAH = `Foto ini adalah dokumen asuransi yang dikirim perusahaan asuransi ke bank. Bentuknya bisa:
(a) tabel daftar polis / daftar peserta / daftar sertifikat (banyak orang), atau
(b) satu lembar polis / sertifikat asuransi (satu orang).

Ambil keterangan berikut dan jawab dengan SATU objek JSON:
{
  "asuransi": nama perusahaan asuransi dari kop/logo/tanda tangan, atau null,
  "jenis": salah satu dari "Jiwa", "PHK", "Kredit", "Kebakaran", "Cash In Transit (CIT)", "Cash In Safe (CIS)", "Jiwa + PHK", "Jiwa + Macet", atau tulis jenisnya kalau bukan itu, atau null,
  "tanggal": tanggal surat/kiriman format YYYY-MM-DD, atau null,
  "baris": [ satu objek per tertanggung:
    {
      "nama": nama tertanggung / debitur / peserta,
      "nomor_polis": nomor polis atau nomor sertifikat,
      "nomor_pk": nomor perjanjian kredit milik bank. Bisa tertulis "No. PK", "Perjanjian Kredit", "SPK", "No. Akad", "Offering Letter" atau "OL". Bentuknya biasanya angka dan huruf dipisah garis miring, mis. 0045/PK-KCP.TLH/XII/2026. Kalau ada PK dan OL sekaligus, ambil PK.
      "no_rekening": nomor rekening pinjaman / no. kredit / no. pinjaman (angka),
      "masa_awal": awal masa asuransi YYYY-MM-DD,
      "masa_akhir": akhir masa asuransi YYYY-MM-DD,
      "uang_pertanggungan": uang pertanggungan / nilai pertanggungan / plafon (angka saja)
    }
  ]
}
Aturan:
- Salin angka dan huruf PERSIS seperti tertulis (termasuk titik, garis miring, strip). Baca per karakter; bedakan 0 dan O, 1 dan I, 5 dan S, 8 dan B. Jangan menebak; isi null kalau tidak ada.
- Jangan tukar nomor: nomor polis/sertifikat milik asuransi, nomor PK milik bank, nomor rekening hanya angka.
- Abaikan baris judul tabel, baris total/jumlah, cap, dan tanda tangan.
- Jawab HANYA dengan JSON, tanpa teks lain.`;

/** Ambil JSON (objek atau array) dari teks keluaran model. */
function ambilJson(teks: string): unknown {
  const kandidat: [number, number][] = [
    [teks.indexOf("{"), teks.lastIndexOf("}")],
    [teks.indexOf("["), teks.lastIndexOf("]")],
  ];
  for (const [mulai, akhir] of kandidat.sort((x, y) => x[0] - y[0])) {
    if (mulai < 0 || akhir <= mulai) continue;
    try {
      return JSON.parse(teks.slice(mulai, akhir + 1));
    } catch {
      /* coba bentuk lain */
    }
  }
  return null;
}

const str = (v: unknown, maks = 80): string | null => {
  if (v === null || v === undefined) return null;
  const s = String(v).trim().replace(/^(no\.?|nomor)\s*(polis|pk|ol|rek(ening)?|sertifikat)?\s*[:.]?\s*/i, "");
  return s && s.toLowerCase() !== "null" && s !== "-" ? s.slice(0, maks) : null;
};

const tanggal = (v: unknown): string | null => {
  const s = str(v, 20);
  if (!s) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  const m = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/.exec(s);
  if (!m) return null;
  const th = m[3].length === 2 ? `20${m[3]}` : m[3];
  return `${th}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`;
};

const angkaUang = (v: unknown): number | null => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = str(v, 40);
  if (!s) return null;
  // "Rp 150.000.000,00" → 150000000
  const bersih = s.replace(/[^0-9,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".");
  const n = Number(bersih);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const JENIS = ["Jiwa", "PHK", "Kredit", "Kebakaran", "Cash In Transit (CIT)", "Cash In Safe (CIS)", "Jiwa + PHK", "Jiwa + Macet"];
const pilihJenis = (v: unknown): string | null => {
  const asli = str(v);
  const s = (asli || "").toLowerCase();
  if (!s) return null;
  const persis = JENIS.find((j) => j.toLowerCase() === s);
  if (persis) return persis;
  const jiwa = s.includes("jiwa");
  const phk = s.includes("phk") || s.includes("pemutusan");
  if (jiwa && phk) return "Jiwa + PHK";
  if (jiwa && (s.includes("macet") || s.includes("kredit macet"))) return "Jiwa + Macet";
  if (jiwa) return "Jiwa";
  if (phk) return "PHK";
  if (s.includes("transit") || /\bcit\b/.test(s)) return "Cash In Transit (CIT)";
  if (s.includes("safe") || s.includes("brankas") || /\bcis\b/.test(s)) return "Cash In Safe (CIS)";
  if (s.includes("bakar") || s.includes("harta") || s.includes("properti")) return "Kebakaran";
  if (s.includes("kredit") || s.includes("penjamin")) return "Kredit";
  return asli;
};

/**
 * Model kadang menaruh nomor di kolom yang salah. Kenali dari bentuknya:
 * yang memuat "OL"/"offering" adalah offering letter, yang memuat "PK"/"SPK"/
 * "perjanjian" adalah perjanjian kredit, angka panjang tanpa huruf di kolom
 * PK kemungkinan nomor rekening.
 */
function pilahNomor(b: { nomor_polis: string | null; nomor_pk: string | null; nomor_ol: string | null; no_rekening: string | null }) {
  const semua = [b.nomor_polis, b.nomor_pk, b.nomor_ol, b.no_rekening];
  const cari = (re: RegExp) => semua.find((x) => x && re.test(x)) ?? null;
  const ol = b.nomor_ol || cari(/(^|[^A-Z])OL([^A-Z]|$)|offering/i);
  const pk = (b.nomor_pk && !/(^|[^A-Z])OL([^A-Z]|$)/i.test(b.nomor_pk) ? b.nomor_pk : null) || cari(/(^|[^A-Z])S?PK([^A-Z]|$)|perjanjian|akad/i);
  let rek = b.no_rekening && b.no_rekening.replace(/\D/g, "").length >= 8 ? b.no_rekening : null;
  let pkAkhir = pk && pk !== ol ? pk : null;
  if (!rek && pkAkhir && /^[\d .-]{10,}$/.test(pkAkhir)) { rek = pkAkhir; pkAkhir = null; }
  const polis = b.nomor_polis && b.nomor_polis !== pkAkhir && b.nomor_polis !== ol ? b.nomor_polis : null;
  // Form hanya punya satu kolom PK: offering letter dipakai kalau PK tidak ada
  return { nomor_polis: polis, nomor_pk: pkAkhir || ol, nomor_ol: null, no_rekening: rek };
}

function rapikan(baris: unknown[]) {
  return baris
    .map((b) => {
      const o = (b && typeof b === "object" ? b : {}) as Record<string, unknown>;
      const nomor = pilahNomor({
        nomor_polis: str(o.nomor_polis ?? o.no_polis ?? o.polis ?? o.nomor_sertifikat ?? o.sertifikat),
        nomor_pk: str(o.nomor_pk ?? o.no_pk ?? o.pk ?? o.perjanjian_kredit),
        nomor_ol: str(o.nomor_ol ?? o.no_ol ?? o.ol ?? o.offering_letter),
        no_rekening: str(o.no_rekening ?? o.rekening ?? o.no_rek ?? o.no_kredit ?? o.no_pinjaman),
      });
      return {
        nama: (str(o.nama ?? o.nama_tertanggung ?? o.nama_debitur ?? o.peserta ?? o.name, 120) ?? "").toUpperCase(),
        ...nomor,
        masa_awal: tanggal(o.masa_awal ?? o.mulai),
        masa_akhir: tanggal(o.masa_akhir ?? o.akhir ?? o.berakhir),
        uang_pertanggungan: angkaUang(o.uang_pertanggungan ?? o.up ?? o.nilai_pertanggungan),
      };
    })
    .filter((b) => b.nama.length >= 2 && !/^(total|jumlah|nama)\b/i.test(b.nama))
    .slice(0, 80);
}

/** Terima objek {asuransi, baris} maupun array baris saja. */
function urai(v: unknown) {
  if (Array.isArray(v)) return { kepala: null, baris: rapikan(v) };
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    const isi = Array.isArray(o.baris) ? o.baris : Array.isArray(o.rows) ? o.rows : o.nama ? [o] : [];
    return {
      kepala: { asuransi: str(o.asuransi, 80), jenis: pilihJenis(o.jenis), tanggal: tanggal(o.tanggal) },
      baris: rapikan(isi),
    };
  }
  return { kepala: null, baris: [] };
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
  // Jangan menunggu satu model terlalu lama: pindah ke model berikutnya.
  const jalankan = (model: string, masukan: unknown) =>
    Promise.race([
      env.AI!.run(model, masukan),
      new Promise<never>((_, tolak) => setTimeout(() => tolak(new Error("waktu habis (45 detik)")), 45_000)),
    ]);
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
        keluar = (await jalankan(model, masukan)) as { response?: unknown };
      } catch (e) {
        const pesan = e instanceof Error ? e.message : String(e);
        // Model Meta tertentu minta persetujuan lisensi sekali per akun.
        if (/agree|5016|license/i.test(pesan)) {
          await env.AI.run(model, { prompt: "agree" }).catch(() => undefined);
          keluar = (await jalankan(model, masukan)) as { response?: unknown };
        } else {
          throw e;
        }
      }
      const r = keluar?.response;
      const hasil = urai(typeof r === "string" ? ambilJson(r) : r);
      if (hasil.baris.length) return json({ baris: hasil.baris, kepala: hasil.kepala, model });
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
