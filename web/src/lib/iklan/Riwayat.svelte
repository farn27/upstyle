<script>
	import { rupiah, tanggal } from '$lib/landing/analisis/hitung.js';
	import { PLATFORM } from './hitung.js';
	/** @type {{ data: any }} */
	let { data } = $props();
	const AKSI = /** @type {Record<string, string>} */ ({ jeda: 'Menjeda', aktif: 'Mengaktifkan', anggaran: 'Mengubah anggaran', buat: 'Membuat iklan', batas: 'Mengubah batas harian', autopilot: 'Mengubah mode Autopilot', hubung: 'Menghubungkan akun', putus: 'Memutuskan akun', csv: 'Mengunggah CSV' });
	const HASIL = /** @type {Record<string, [string, string]>} */ ({ berhasil: ['Berhasil', 'baik'], gagal: ['Gagal', 'awas'], ragu: ['Perlu dicek', 'awas'], proses: ['Tidak selesai', 'awas'] });
	const uang = (/** @type {string} */ v) => (/^\d+(\.\d+)?$/.test(v) ? rupiah(Number(v)) : v);
	const rinci = (/** @type {any} */ c) => (c.aksi === 'anggaran' || c.aksi === 'batas' ? `${c.sebelum ? `${uang(c.sebelum)} menjadi ` : ''}${uang(c.sesudah)}` : c.aksi === 'buat' ? `${uang(c.sesudah)} per hari, dijeda` : c.aksi === 'autopilot' ? `Dari ${c.sebelum} ke ${c.sesudah}` : '');
</script>

<section class="kartu"><h2>Riwayat perubahan</h2><p class="catat">Semua yang dilakukan pada iklanmu dari aplikasi ini, 200 terakhir. Catatan ini tidak bisa diubah atau dihapus dari aplikasi.</p>
	{#if data.catatan.length}<div class="gulung"><table><thead><tr><th>Waktu</th><th class="kiri">Tindakan</th><th class="kiri">Oleh</th><th class="kiri">Hasil</th></tr></thead><tbody>{#each data.catatan as c (c.id)}<tr><td>{tanggal(String(c.waktu).slice(0, 10), true)}<small>{String(c.waktu).slice(11, 16).replace(':', '.')} WIB</small></td><td class="kiri lebar"><b>{AKSI[c.aksi] || c.aksi}</b>{c.nama ? ` ${c.nama}` : ''}<small>{[/** @type {any} */ (PLATFORM)[c.platform]?.nama, rinci(c)].filter(Boolean).join(', ')}</small>{#if c.pesan}<small>{c.pesan}</small>{/if}</td><td class="kiri">{c.oleh === 'autopilot' ? 'Autopilot' : 'Kamu'}</td><td class="kiri"><span class="nada {HASIL[c.hasil]?.[1] || 'netral'}">{HASIL[c.hasil]?.[0] || c.hasil}</span></td></tr>{/each}</tbody></table></div>
	{:else}<p class="catat jarak">Belum ada perubahan.</p>{/if}
</section>

<style>.lebar { white-space: normal !important; min-width: 220px; } .jarak { margin-top: 10px; } td:first-child { min-width: 104px !important; }</style>
