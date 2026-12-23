<script>
	import { enhance } from '$app/forms';
	import Perisai from 'lucide-svelte/icons/shield-check';
	import { rupiah } from '$lib/landing/analisis/hitung.js';
	/** @type {{ data: any }} */
	let { data } = $props();
	const s = $derived(data.setelan), a = $derived(data.aturan), menunggu = $derived(data.saran.filter((/** @type {any} */ x) => x.status !== 'jalan')), selesai = $derived(data.saran.filter((/** @type {any} */ x) => x.status === 'jalan'));
	let sibuk = $state(false), otomatis = $state(false);
	$effect(() => { otomatis = s.otomatis; });
	/** @type {import('@sveltejs/kit').SubmitFunction} */
	const kirim = () => { sibuk = true; return async ({ update }) => { await update({ reset: false }); sibuk = false; window.scrollTo({ top: 0, behavior: 'smooth' }); }; };
	const ATURAN = /** @type {const} */ ([
		['stok', 'Jeda saat stok hampir habis', 'Berlaku untuk iklan yang sudah dikaitkan ke produk di tab Kampanye.', 'Jeda bila stok tinggal', 'buah', 0, 1000],
		['rugi', 'Jeda iklan yang jelas rugi', 'Dinilai dari 14 hari terakhir, hanya bila datanya cukup dan tautannya terlacak.', '', '', 0, 0],
		['naik', 'Naikkan anggaran iklan yang untung', 'Paling sering 3 hari sekali untuk tiap iklan, dan tidak pernah melewati batas harian.', 'Naikkan', '%', 5, 20],
		['jenuh', 'Beri tahu saat iklan mulai membosankan', 'Saat orang yang menekan iklan turun jelas dibanding pekan sebelumnya. Hanya pemberitahuan.', '', '', 0, 0]
	]);
	const TOMBOL = /** @type {Record<string, string>} */ ({ jeda: 'Jeda iklan', aktif: 'Aktifkan lagi', anggaran: 'Naikkan anggaran', segarkan: 'Sudah saya ganti' });
</script>

<section class="kartu"><div class="baris"><h2>Saran untukmu</h2><form method="POST" action="?/periksa&tab=autopilot" use:enhance={kirim} class="kanan"><button class="biasa kecil" disabled={sibuk}>{sibuk ? 'Memeriksa…' : 'Periksa sekarang'}</button></form></div>
	{#if menunggu.length}<ul class="daftar">{#each menunggu as x (x.id)}<li class="saran"><div><b>{x.nama}</b><p>{x.alasan}</p>{#if x.status === 'gagal'}<p class="turun">Autopilot sudah mencoba, tetapi gagal. Lihat sebabnya di Riwayat.</p>{/if}</div>
		<form method="POST" action="?/saran&tab=autopilot" use:enhance={kirim} class="baris"><input type="hidden" name="id" value={x.id} />{#if x.aksi !== 'segarkan'}<button class="biasa kecil" name="jawab" value="tidak" disabled={sibuk}>Abaikan</button>{/if}<button class="utama kecil" name="jawab" value="ya" disabled={sibuk}>{TOMBOL[x.aksi]}</button></form></li>{/each}</ul>
	{:else}<p class="catat">Belum ada saran. Iklanmu diperiksa tiap jam setelah akun iklannya terhubung.</p>{/if}
	{#if data.pindah?.length}<div class="pindah"><h3>Pindahkan anggaran tanpa menambah biaya</h3><ul>{#each data.pindah as p (p.id)}<li>{p.nama}: {rupiah(p.lama)} menjadi <b>{rupiah(p.baru)}</b></li>{/each}</ul><form method="POST" action="?/pindah&tab=autopilot" use:enhance={kirim}><button class="utama kecil" disabled={sibuk}>Pindahkan sekarang</button></form></div>{/if}
	{#if selesai.length}<details><summary>Sudah dijalankan minggu ini ({selesai.length})</summary><ul class="daftar">{#each selesai as x (x.id)}<li><b>{x.nama}</b><p class="catat">{x.alasan}</p></li>{/each}</ul></details>{/if}
</section>

<div class="dua">
	<section class="kartu"><h2 class="ikon"><Perisai size={17} />Pengaman uang</h2><p class="catat">Total anggaran semua iklan aktif dari aplikasi ini tidak akan melewati batas ini, baik olehmu maupun oleh Autopilot. Perubahan yang dibuat langsung di platform tidak bisa kami cegah.</p>
		<form method="POST" action="?/batas&tab=autopilot" use:enhance={kirim} class="isian">
			<label class="kolom">Batas anggaran per hari<input name="batasHarian" inputmode="numeric" required value={s.batasHarian ?? ''} placeholder="Misalnya 200.000" /><small>Sekarang aktif {rupiah(data.aktif.total)} per hari.</small></label>
			<label class="kolom">Kenaikan paling besar sekali ubah (%)<input type="number" name="batasNaik" min="5" max="100" required value={s.batasNaik} /><small>Lebih dari ini perlu persetujuan tambahan.</small></label>
			<button class="utama" disabled={sibuk}>Simpan pengaman</button>
		</form></section>
	<section class="kartu"><h2>Autopilot</h2>
		<form method="POST" action="?/aturan&tab=autopilot" use:enhance={kirim} class="isian">
			<div class="mode" role="radiogroup" aria-label="Cara kerja Autopilot"><label class="centang"><input type="radio" name="otomatis" value="" checked={!otomatis} onchange={() => (otomatis = false)} /><span><b>Beri saran saja</b><small>Tidak ada yang berubah tanpa persetujuanmu.</small></span></label><label class="centang"><input type="radio" name="otomatis" value="1" checked={otomatis} disabled={s.batasHarian == null} onchange={() => (otomatis = true)} /><span><b>Boleh bertindak sendiri</b><small>{s.batasHarian == null ? 'Tetapkan batas harian dulu.' : 'Hanya untuk aturan yang dicentang Otomatis. Mengaktifkan iklan selalu menunggumu.'}</small></span></label></div>
			{#each ATURAN as [k, n, ket, lbl, sat, min, maks] (k)}<fieldset><legend><label class="centang"><input type="checkbox" name="{k}_aktif" value="1" checked={a[k].aktif} /><b>{n}</b></label></legend><p class="catat">{ket}</p><div class="baris">{#if maks}<label class="nilai">{lbl}<input type="number" name="{k}_nilai" {min} max={maks} value={a[k].nilai} required />{sat}</label>{/if}{#if a[k].bisaOtomatis}<label class="centang" class:redup={!otomatis}><input type="checkbox" name="{k}_otomatis" value="1" checked={a[k].otomatis} />Otomatis</label>{/if}</div></fieldset>{/each}
			<button class="utama" disabled={sibuk}>Simpan aturan</button>
		</form></section>
</div>

<style>
	.saran { display: flex; gap: 12px 20px; align-items: center; justify-content: space-between; flex-wrap: wrap; } .saran > div { flex: 1 1 320px; min-width: 0; } .saran :is(b, p) { font-size: 14px; line-height: 1.6; } .pindah { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--kisi); display: grid; gap: 9px; font-size: 14px; line-height: 1.65; } summary { cursor: pointer; font-size: 13px; font-weight: 600; color: var(--pudar); margin-top: 12px; }
	.ikon { display: flex; gap: 8px; align-items: center; } .isian { display: grid; gap: 15px; margin-top: 14px; } .isian > button { justify-self: start; } .mode { display: grid; gap: 10px; } .centang small { display: block; font-size: 12.5px; color: var(--pudar); } fieldset { border: 0; border-top: 1px solid var(--kisi); margin: 0; padding: 13px 0 0; display: grid; gap: 5px; min-width: 0; } legend { padding: 0; float: left; width: 100%; } .nilai { display: inline-flex; align-items: center; gap: 8px; font-size: 13.5px; } .nilai input { width: 84px; } .redup { opacity: .55; }
</style>
