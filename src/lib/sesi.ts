/** Penanda logout sengaja: setelah klik "Keluar" tidak perlu membawa alamat tujuan ke /login. */
let keluarSengaja = false;
export const tandaiKeluarSengaja = () => { keluarSengaja = true; };
export const ambilKeluarSengaja = () => { const v = keluarSengaja; keluarSengaja = false; return v; };
