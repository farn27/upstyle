<script>
	import { angka, persen, rupiah } from '$lib/landing/analisis/hitung.js';
	import { simulasi } from './hitung.js';
	/** @type {{ usaha: any, total: any }} */
	let { usaha, total } = $props();
	const awal = $derived({ klik: total.klik >= 30 && total.biaya > 0 ? Math.round(total.biaya / total.klik) : null, konversi: total.kunjungan >= 100 && total.pesanan > 0 ? (total.pesanan / total.kunjungan) * 100 : null });
	let anggaran = $state(50000), hari = $state(14), klik = $state(800), konversi = $state(2), nilai = $state(50000), modal = $state(30000);
	$effect(() => { if (awal.klik) klik = awal.klik; if (awal.konversi) konversi = Math.round(awal.konversi * 10) / 10; if (usaha.nilaiPesanan) { nilai = Math.round(usaha.nilaiPesanan); modal = Math.round(usaha.labaPerPesanan != null ? usaha.nilaiPesanan - usaha.labaPerPesanan : usaha.nilaiPesanan * 0.6); } });
	const n = (/** @type {unknown} */ v, maks = 1e10) => Math.max(0, Math.min(maks, Number(v) || 0));
	const h = $derived(simulasi({ anggaran: n(anggaran), hari: n(hari, 365), biayaPerKlik: n(klik), konversi: n(konversi, 100) / 100, nilaiPesanan: n(nilai), modal: n(modal) }));
	const asli = $derived([awal.klik && 'biaya per klik', awal.konversi && 'jadi pesanan', usaha.nilaiPesanan && 'nilai dan modal pesanan'].filter(Boolean));
</script>

<h2>Coba hitung anggaran</h2>
<p class="catat">{asli.length ? `Sudah terisi dari datamu: ${asli.join(', ')}. ` : 'Angka awalnya hanya contoh, belum dari datamu. '}Ubah sesukamu.</p>
<div class="isian">
	<label class="kolom">Anggaran per hari<input type="number" inputmode="numeric" min="0" step="5000" bind:value={anggaran} /></label><label class="kolom">Lama (hari)<input type="number" inputmode="numeric" min="1" max="365" bind:value={hari} /></label>
	<label class="kolom">Biaya per klik<input type="number" inputmode="numeric" min="1" bind:value={klik} /></label><label class="kolom">Dari 100 klik, yang membeli<input type="number" inputmode="decimal" min="0" max="100" step="0.1" bind:value={konversi} /></label>
	<label class="kolom">Nilai per pesanan<input type="number" inputmode="numeric" min="0" bind:value={nilai} /></label><label class="kolom">Modal per pesanan<input type="number" inputmode="numeric" min="0" bind:value={modal} /></label>
</div>
<div class="hasil" aria-live="polite"><p>Belanja iklan <b>{rupiah(h.biaya)}</b>, kira-kira <b>{angka(h.klik)} klik</b> dan <b>{angka(Math.round(h.rendah))} sampai {angka(Math.round(h.tinggi))} pesanan</b>.</p><p>Laba setelah iklan antara <b class:turun={h.labaRendah < 0}>{rupiah(h.labaRendah)}</b> dan <b class:naik={h.labaTinggi > 0} class:turun={h.labaTinggi < 0}>{rupiah(h.labaTinggi)}</b>.</p><p class="catat">{h.impas == null ? 'Modalnya lebih besar dari nilai pesanan, jadi iklan pasti rugi.' : `Supaya tidak rugi, minimal ${persen(h.impas)} pengeklik harus membeli.`} Ini perkiraan, bukan janji hasil.</p></div>

<style>.isian { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 12px; align-items: end; } .hasil { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--kisi); font-size: 14px; line-height: 1.65; display: grid; gap: 4px; }</style>
