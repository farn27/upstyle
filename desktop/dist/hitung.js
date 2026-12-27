/**
 * Total belanja di kasir offline. Rumusnya harus sama persis dengan server (web/src/lib/posProfil.js dan
 * web/src/lib/server/pajak.js), karena server menolak pembayaran yang kurang dari totalnya.
 * Dijaga tes web/src/tests/kasir-desktop.test.js.
 */
export function hitung(items, { pengaturan = null, jenisPesanan = 'TAKEAWAY', tarifPpn = 0 } = {}) {
  const subtotal = items.reduce((s, i) => s + i.harga * i.qty, 0);
  const d = Math.max(0, Math.round(subtotal));
  const kosong = { subtotal, servis: 0, servisPersen: 0, pajak: 0, pajakPersen: 0, ppn: 0, total: d };
  if (d === 0) return kosong;

  const sp = Number(pengaturan?.servis?.persen) || 0;
  const kenaServis = sp > 0 && (!pengaturan.servis.hanyaDineIn || jenisPesanan === 'DINE_IN');
  const servis = kenaServis ? Math.round((d * sp) / 100) : 0;
  const pr = pengaturan?.pajakResto;
  const pp = pr?.aktif ? Number(pr.persen) || 0 : 0;
  const dasar = d + servis;
  const hasil = { ...kosong, servis, servisPersen: kenaServis ? sp : 0, total: dasar };
  if (pp > 0) {
    const pajak = Math.round(pr.inklusif ? (dasar * pp) / (100 + pp) : (dasar * pp) / 100);
    return { ...hasil, pajak, pajakPersen: pp, total: pr.inklusif ? dasar : dasar + pajak };
  }
  // PPN dan PB1 tidak pernah dikenakan bersamaan
  const ppn = tarifPpn > 0 ? Math.round((dasar * tarifPpn) / 100) : 0;
  return { ...hasil, ppn, total: dasar + ppn };
}
