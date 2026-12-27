// Kasir offline: memakai salinan produk terakhir di komputer ini. Transaksi disimpan Rust (antrean.rs) dan
// dikirim halaman web (web/src/lib/desktopKasir.js) begitu aplikasi tersambung lagi.
import { hitung } from './hitung.js';

const panggil = (cmd, args) => window.__TAURI_INTERNALS__.invoke(cmd, args);
const el = (id) => document.getElementById(id);
const rupiah = (n) => 'Rp' + Math.round(n).toLocaleString('id-ID');
const HURUF = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const LABEL_JENIS = { DINE_IN: 'Makan di tempat', TAKEAWAY: 'Ambil sendiri', DELIVERY: 'Diantar' };
const MAKS_TAMPIL = 120;

let semuaUnit = [];
let unit = null;
let keranjang = [];
let struk = null;
let printer = null;
let menyimpan = false;

/** Buat elemen; teks selalu lewat textContent supaya nama produk tidak dibaca sebagai HTML. */
function buat(tag, isi = {}, ...anak) {
  const e = Object.assign(document.createElement(tag), isi);
  e.append(...anak);
  return e;
}

function tampilStatus(menunggu) {
  el('status').textContent = menunggu ? `${menunggu} transaksi menunggu internet` : '';
}

function cocok() {
  const q = el('cari').value.trim().toLowerCase();
  const k = el('kategori').value;
  return unit.produk.filter((p) => (!k || p.kategori === k) && (!q || p.nama.toLowerCase().includes(q) || p.kode.some((x) => String(x).toLowerCase() === q)));
}

function tampilProduk() {
  const daftar = cocok();
  el('petak').replaceChildren(
    ...daftar.slice(0, MAKS_TAMPIL).map((p) => buat('button', { type: 'button', onclick: () => tambah(p) }, buat('b', { textContent: p.nama }), buat('span', { textContent: rupiah(p.harga) })))
  );
  if (!daftar.length) el('petak').append(buat('p', { className: 'kosong', textContent: 'Produk tidak ditemukan.' }));
  if (daftar.length > MAKS_TAMPIL) el('petak').append(buat('p', { className: 'kosong', textContent: `${daftar.length - MAKS_TAMPIL} produk lain. Ketik nama untuk mencari.` }));
}

function tambah(p) {
  const ada = keranjang.find((i) => i.id === p.id);
  if (ada) ada.qty += 1;
  else keranjang.push({ ...p, qty: 1 });
  tampilKeranjang();
}

function ubah(item, n) {
  item.qty += n;
  keranjang = keranjang.filter((i) => i.qty > 0);
  tampilKeranjang();
}

const jenisPesanan = () => el('jenis')?.value || 'TAKEAWAY';
const kenaPpn = () => Boolean(el('ppn')?.checked);
const uang = () => Number(el('uang').value.replace(/\D/g, '')) || 0;
const total = () => hitung(keranjang, { pengaturan: unit.pengaturan, jenisPesanan: jenisPesanan(), tarifPpn: kenaPpn() ? unit.tarifPpn : 0 });

function tampilKeranjang() {
  el('keranjang').replaceChildren(
    ...(keranjang.length
      ? keranjang.map((i) =>
          buat('div', { className: 'baris' },
            buat('span', { textContent: i.nama }), buat('span', { className: 'nilai', textContent: rupiah(i.harga * i.qty) }),
            buat('div', { className: 'jumlah' },
              buat('button', { type: 'button', textContent: '−', ariaLabel: `Kurangi ${i.nama}`, onclick: () => ubah(i, -1) }),
              buat('span', { textContent: i.qty }),
              buat('button', { type: 'button', textContent: '+', ariaLabel: `Tambah ${i.nama}`, onclick: () => ubah(i, 1) }))))
      : [buat('p', { className: 'kosong', textContent: 'Pilih produk untuk mulai transaksi.' })])
  );
  tampilTotal();
}

function tampilTotal() {
  const t = total();
  const baris = [[`Service ${t.servisPersen}%`, t.servis], [`PB1 ${t.pajakPersen}%`, t.pajak], [`PPN ${unit.tarifPpn}%`, t.ppn]].filter(([, n]) => n > 0);
  el('biaya').replaceChildren(...baris.map(([l, n]) => buat('div', { className: 'dua' }, buat('span', { textContent: l }), buat('span', { textContent: rupiah(n) }))));
  el('total').textContent = rupiah(t.total);
  const tunai = el('metode').value === 'TUNAI';
  el('kolomUang').hidden = !tunai;
  el('barisKembali').hidden = !tunai || uang() < t.total || !keranjang.length;
  el('kembalian').textContent = rupiah(uang() - t.total);
  el('simpan').disabled = !keranjang.length || menyimpan;
}

/** Kolom pesanan mengikuti profil kasir unit (jenis pesanan, meja, isian khas seperti plat nomor). */
function tampilRinci() {
  const p = unit.pengaturan;
  const kolom = [buat('label', {}, p ? 'Nama pelanggan' : 'Nama pelanggan (wajib)', buat('input', { id: 'pelanggan', className: 'isian', autocomplete: 'off' }))];
  if (p) {
    const jenis = buat('select', { id: 'jenis', className: 'isian', onchange: tampilTotal }, ...p.jenisPesanan.map((j) => buat('option', { value: j, textContent: LABEL_JENIS[j] || j })));
    kolom.push(buat('label', {}, 'Jenis pesanan', jenis));
    if (p.meja) kolom.push(buat('label', {}, 'Nomor meja', buat('input', { id: 'meja', className: 'isian', autocomplete: 'off' })));
    for (const f of p.isian || []) {
      const tipe = f.tipe === 'tanggal' ? 'date' : 'text';
      const isian = buat('input', { type: tipe, className: 'isian', autocomplete: 'off' });
      isian.dataset.kunci = f.kunci;
      kolom.push(buat('label', {}, f.wajib ? `${f.label} (wajib)` : f.label, isian));
    }
  }
  if (unit.tarifPpn > 0 && !p?.pajakResto?.aktif) {
    kolom.push(buat('label', { className: 'kotak' }, buat('input', { id: 'ppn', type: 'checkbox', onchange: tampilTotal }), `PPN ${unit.tarifPpn}%`));
  }
  el('rinci').replaceChildren(...kolom);
}

function pilihUnit(slug) {
  unit = semuaUnit.find((u) => u.slug === slug) || semuaUnit[0];
  keranjang = [];
  el('kategori').replaceChildren(new Option('Semua kategori', ''), ...[...new Set(unit.produk.map((p) => p.kategori))].sort().map((k) => new Option(k, k)));
  tampilRinci();
  tampilProduk();
  tampilKeranjang();
}

async function bayar(e) {
  e.preventDefault();
  if (menyimpan || !keranjang.length) return;
  const gagal = (pesan) => { el('galat').textContent = pesan; };
  gagal('');
  const t = total();
  const metode = el('metode').value;
  const diterima = metode === 'TUNAI' ? uang() || t.total : t.total;
  const nama = el('pelanggan').value.trim();
  const isian = Object.fromEntries([...document.querySelectorAll('[data-kunci]')].map((i) => [i.dataset.kunci, i.value.trim()]));
  const kurang = (unit.pengaturan?.isian || []).find((f) => f.wajib && !isian[f.kunci]);
  if (!unit.pengaturan && !nama) return gagal('Isi nama pelanggan dulu.');
  if (kurang) return gagal(`${kurang.label} wajib diisi.`);
  if (diterima < t.total) return gagal(`Uang kurang ${rupiah(t.total - diterima)}.`);

  const nomor = `ORD-${Date.now()}-${[...crypto.getRandomValues(new Uint8Array(8))].map((b) => HURUF[b % HURUF.length]).join('')}`;
  const meja = el('meja')?.value.trim() || '';
  const kiriman = {
    cart: keranjang.map((i) => ({ id: i.id, qty: i.qty, harga_jual: i.harga, nama: i.nama })),
    payments: [{ method: metode, amount: diterima }],
    amount_paid: diterima,
    customer_name: nama,
    keterangan: `Kasir offline${unit.kasir ? ` (${unit.kasir})` : ''}`,
    order_type: jenisPesanan(),
    table_number: meja,
    kenai_ppn: t.ppn > 0,
    ppn_inklusif: false,
    isian: unit.pengaturan ? isian : null
  };
  menyimpan = true;
  tampilTotal();
  try {
    await panggil('antrean_simpan', { transaksi: { nomor, slug: unit.slug, total: t.total, kiriman } });
  } catch (err) {
    return gagal(String(err));
  } finally {
    menyimpan = false;
    tampilTotal();
  }

  const rincian = [['Service ' + t.servisPersen + '%', t.servis], ['PB1 ' + t.pajakPersen + '%', t.pajak], ['PPN ' + unit.tarifPpn + '%', t.ppn]].filter(([, n]) => n > 0);
  struk = {
    usaha: unit.usaha || 'Struk',
    nomor,
    waktu: new Date().toLocaleString('id-ID'),
    info: [
      { label: 'Kasir', nilai: unit.kasir || '' }, { label: 'Pelanggan', nilai: nama }, { label: 'Meja', nilai: meja },
      ...(unit.pengaturan?.isian || []).map((f) => ({ label: f.label, nilai: isian[f.kunci] || '' }))
    ],
    items: keranjang.map((i) => ({ nama: i.nama, qty: i.qty, harga: i.harga })),
    rincian: rincian.length ? [{ label: 'Subtotal', nilai: t.subtotal }, ...rincian.map(([label, nilai]) => ({ label, nilai }))] : [],
    total: t.total,
    bayar: [{ label: metode, nilai: diterima }],
    kembali: diterima - t.total,
    kaki: 'Terima kasih'
  };
  el('ringkas').textContent = diterima > t.total ? `Total ${rupiah(t.total)}, kembali ${rupiah(diterima - t.total)}.` : `Total ${rupiah(t.total)}.`;
  el('galatCetak').textContent = '';
  el('cetak').hidden = !printer?.tujuan;
  el('selesai').hidden = false;
  el('baru').focus();
  tampilStatus((await panggil('antrean_daftar').catch(() => [])).length);
  if (!printer?.tujuan) return;
  if (printer.otomatis) cetak(metode === 'TUNAI');
  else if (printer.laci && metode === 'TUNAI') panggil('buka_laci').catch((e) => { el('galatCetak').textContent = String(e); });
}

async function cetak(laci) {
  try {
    el('galatCetak').textContent = '';
    await panggil('cetak_struk', { struk, laci });
  } catch (e) {
    el('galatCetak').textContent = String(e);
  }
}

function transaksiBaru() {
  el('selesai').hidden = true;
  el('uang').value = '';
  el('cari').value = '';
  keranjang = [];
  tampilRinci();
  tampilProduk();
  tampilKeranjang();
  el('cari').focus();
}

el('kembali').onclick = () => location.replace('index.html');
el('unit').onchange = (e) => pilihUnit(e.target.value);
el('kategori').onchange = tampilProduk;
el('cari').oninput = tampilProduk;
el('cari').onkeydown = (e) => {
  if (e.key !== 'Enter') return;
  // pemindai barcode mengetik kode lalu Enter
  const q = el('cari').value.trim().toLowerCase();
  const tepat = q && unit.produk.find((p) => p.kode.some((x) => String(x).toLowerCase() === q));
  const hanyaSatu = cocok();
  const p = tepat || (q && hanyaSatu.length === 1 && hanyaSatu[0]);
  if (!p) return;
  tambah(p);
  el('cari').value = '';
  tampilProduk();
};
el('uang').oninput = () => {
  const n = uang();
  el('uang').value = n ? n.toLocaleString('id-ID') : '';
  tampilTotal();
};
el('metode').onchange = tampilTotal;
el('bayar').onsubmit = bayar;
el('cetak').onclick = () => cetak(false);
el('baru').onclick = transaksiBaru;

semuaUnit = await panggil('katalog_baca').catch(() => []);
printer = await panggil('printer_baca').catch(() => null);
tampilStatus((await panggil('antrean_daftar').catch(() => [])).length);
if (semuaUnit.length) {
  el('unit').replaceChildren(...semuaUnit.map((u) => new Option(u.kasir ? `${u.usaha} · ${u.kasir}` : u.usaha, u.slug)));
  pilihUnit(semuaUnit[0].slug);
} else {
  document.querySelector('main').replaceChildren(buat('p', { className: 'kosong', textContent: 'Belum ada data produk di komputer ini. Buka halaman Kasir satu kali saat internet tersambung.' }));
  el('unit').hidden = true;
}
