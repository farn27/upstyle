<script>
	/**
	 * Provinsi → kabupaten/kota → kecamatan → desa/kelurahan. Hasilnya ditambahkan ke isian alamat yang sudah ada,
	 * jadi tidak ada kolom database baru. Data: github.com/cahyadsn/wilayah (MIT), dimuat per provinsi saat dipilih.
	 */
	import { gabungAlamat, namaProvinsi } from '$lib/wilayah.js';

	/** @type {{ untuk: string }} `untuk`: id textarea/input alamat yang diisi */
	let { untuk } = $props();
	const uid = $props.id();

	let buka = $state(false);
	/** @type {[string, string][]} */
	let provinsi = $state.raw([]);
	/** @type {Record<string, Record<string, string[]>>} */
	let isi = $state.raw({});
	let p = $state(''), kab = $state(''), kec = $state(''), desa = $state('');
	let galat = $state('');
	let muat = $state(false);

	/** @param {string} nama */
	async function ambil(nama) {
		galat = '';
		muat = true;
		try {
			const r = await fetch(`/wilayah/${nama}.json`);
			if (!r.ok) throw new Error(String(r.status));
			return await r.json();
		} catch {
			galat = 'Daftar wilayah gagal dimuat. Alamat tetap bisa diketik langsung.';
			return null;
		} finally {
			muat = false;
		}
	}
	async function bukaPilihan() {
		buka = !buka;
		if (buka && !provinsi.length) provinsi = (await ambil('indeks')) || [];
	}
	async function gantiProvinsi() {
		kab = kec = desa = '';
		isi = {};
		const kode = p;
		if (!kode) return;
		const d = await ambil(kode);
		if (d && kode === p) isi = d; // provinsi bisa sudah diganti lagi selama memuat
	}
	function pakai() {
		const el = /** @type {HTMLTextAreaElement | null} */ (document.getElementById(untuk));
		if (!el) return;
		const nama = namaProvinsi(provinsi.find((x) => x[0] === p)?.[1] || '');
		el.value = gabungAlamat(el.value, { desa, kec, kab, provinsi: nama });
		el.dispatchEvent(new Event('input', { bubbles: true })); // supaya bind:value halaman ikut berubah
		buka = false;
		el.focus();
	}
	const kotak = 'min-h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-800 outline-none focus:border-indigo-500 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';
</script>

<div class="mt-1.5">
	<button type="button" onclick={bukaPilihan} aria-expanded={buka} class="min-h-8 text-[13px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400">{buka ? 'Tutup pilihan wilayah' : 'Pilih provinsi sampai desa'}</button>
	{#if buka}
		<div class="mt-1 grid grid-cols-1 gap-2 rounded-xl border border-slate-200 p-3 sm:grid-cols-2 dark:border-slate-700">
			<select aria-label="Provinsi" id="{uid}-p" bind:value={p} onchange={gantiProvinsi} class={kotak}><option value="">Provinsi</option>{#each provinsi as [k, n] (k)}<option value={k}>{namaProvinsi(n)}</option>{/each}</select>
			<select aria-label="Kabupaten atau kota" bind:value={kab} onchange={() => { kec = desa = ''; }} disabled={!Object.keys(isi).length} class={kotak}><option value="">Kabupaten / kota</option>{#each Object.keys(isi) as n (n)}<option>{n}</option>{/each}</select>
			<select aria-label="Kecamatan" bind:value={kec} onchange={() => { desa = ''; }} disabled={!kab} class={kotak}><option value="">Kecamatan</option>{#each Object.keys(isi[kab] || {}) as n (n)}<option>{n}</option>{/each}</select>
			<select aria-label="Desa atau kelurahan" bind:value={desa} disabled={!kec} class={kotak}><option value="">Desa / kelurahan</option>{#each isi[kab]?.[kec] || [] as n, i (i)}<option>{n}</option>{/each}</select>
			<button type="button" onclick={pakai} disabled={!kab} class="min-h-10 rounded-lg bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40 sm:col-span-2">{muat ? 'Memuat…' : 'Tambahkan ke alamat'}</button>
		</div>
	{/if}
	{#if galat}<p class="mt-1 text-[13px] text-red-600 dark:text-red-400" role="alert">{galat}</p>{/if}
</div>
