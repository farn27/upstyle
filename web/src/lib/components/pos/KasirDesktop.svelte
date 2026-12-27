<script>
	/** Pengaturan printer struk & daftar penjualan offline. Hanya tampil di aplikasi desktop. */
	import { onMount } from 'svelte';
	import { panggilDesktop } from '$lib/tauri.js';
	import { antreanKasir, buangTransaksi, kirimAntrean } from '$lib/desktopKasir.js';

	/** @type {{ printer: import('$lib/desktopKasir.js').PengaturanPrinter, onSimpan: (p: any) => void, onTutup: () => void }} */
	let { printer, onSimpan, onTutup } = $props();

	const awal = $state.snapshot(printer);
	let jenis = $state(awal.tujuan?.jenis || 'sistem');
	let nama = $state(awal.tujuan?.jenis === 'sistem' ? awal.tujuan.nama : '');
	let alamat = $state(awal.tujuan?.jenis === 'jaringan' ? awal.tujuan.alamat : '');
	let lebar = $state(awal.lebar);
	let potong = $state(awal.potong);
	let laci = $state(awal.laci);
	let otomatis = $state(awal.otomatis);

	/** @type {string[]} */
	let daftar = $state([]);
	let kabar = $state('');
	let gagal = $state(false);
	let sibuk = $state(false);

	const rupiah = (/** @type {number} */ n) => 'Rp' + Math.round(n).toLocaleString('id-ID');
	const jam = (/** @type {string} */ nomor) => new Date(Number(nomor.slice(4, 17))).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
	const isi = () => ({
		tujuan: jenis === 'sistem' ? (nama ? { jenis, nama } : null) : alamat.trim() ? { jenis, alamat: alamat.trim() } : null,
		lebar: Number(lebar),
		potong,
		laci,
		otomatis
	});

	/** @param {() => Promise<string | void>} kerja */
	async function jalankan(kerja) {
		sibuk = true;
		kabar = '';
		gagal = false;
		try {
			kabar = (await kerja()) || '';
		} catch (e) {
			gagal = true;
			kabar = String(e);
		} finally {
			sibuk = false;
		}
	}

	const tes = () => jalankan(async () => {
		await panggilDesktop('cetak_uji', { pengaturan: isi() });
		return 'Struk contoh sudah dikirim ke printer.';
	});
	const simpan = () => jalankan(async () => {
		const p = isi();
		await panggilDesktop('printer_simpan', { pengaturan: p });
		onSimpan(p);
		return p.tujuan ? 'Pengaturan printer tersimpan.' : 'Tersimpan. Struk memakai jendela cetak biasa.';
	});
	const kirimUlang = () => jalankan(async () => {
		const h = await kirimAntrean({ ulangiYangDitolak: true });
		if (h.ditolak) return `${h.terkirim} terkirim, ${h.ditolak} masih ditolak. Alasannya ada di daftar.`;
		return h.terkirim ? `${h.terkirim} transaksi terkirim.` : 'Belum terkirim. Periksa internet, lalu coba lagi.';
	});
	/** @param {import('$lib/desktopKasir.js').Transaksi} t */
	function batalkan(t) {
		if (!confirm(`Batalkan transaksi ${rupiah(t.total)}? Penjualan ini tidak akan tercatat di pembukuan.`)) return;
		jalankan(async () => {
			await buangTransaksi(t.nomor);
			return 'Transaksi dibatalkan.';
		});
	}

	onMount(async () => {
		daftar = await panggilDesktop('printer_daftar').catch(() => []);
		if (nama && !daftar.includes(nama)) daftar = [nama, ...daftar];
	});

	const kotak = 'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500';
</script>

<svelte:window onkeydown={(e) => e.key === 'Escape' && onTutup()} />

<div class="fixed inset-0 z-[160] flex items-center justify-center bg-slate-900/60 p-4" data-testid="kasir-desktop">
	<div class="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-800 p-5 shadow-2xl text-slate-800 dark:text-slate-100" role="dialog" aria-modal="true" aria-labelledby="judul-printer">
		<div class="mb-4 flex items-center justify-between">
			<h2 id="judul-printer" class="text-base font-bold">Printer struk</h2>
			<button type="button" onclick={onTutup} aria-label="Tutup" class="rounded-lg px-2 py-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700">✕</button>
		</div>

		<div class="space-y-3">
			<label class="block text-xs font-semibold text-slate-500 dark:text-slate-400">Sambungan
				<select bind:value={jenis} class="{kotak} mt-1">
					<option value="sistem">USB / Bluetooth (terpasang di komputer)</option>
					<option value="jaringan">Wi-Fi / LAN</option>
				</select>
			</label>
			{#if jenis === 'sistem'}
				<label class="block text-xs font-semibold text-slate-500 dark:text-slate-400">Printer
					<select bind:value={nama} class="{kotak} mt-1">
						<option value="">Jendela cetak biasa</option>
						{#each daftar as p (p)}<option value={p}>{p}</option>{/each}
					</select>
				</label>
				{#if daftar.length === 0}
					<p class="text-xs text-slate-500 dark:text-slate-400">Belum ada printer yang terpasang di komputer ini. Pasang dulu lewat pengaturan printer komputer.</p>
				{/if}
			{:else}
				<label class="block text-xs font-semibold text-slate-500 dark:text-slate-400">Alamat IP printer
					<input bind:value={alamat} placeholder="192.168.1.50" class="{kotak} mt-1" />
				</label>
			{/if}
			<label class="block text-xs font-semibold text-slate-500 dark:text-slate-400">Lebar kertas
				<select bind:value={lebar} class="{kotak} mt-1">
					<option value={58}>58 mm</option>
					<option value={80}>80 mm</option>
				</select>
			</label>
			<label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={otomatis} class="rounded" /> Cetak otomatis setelah dibayar</label>
			<label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={potong} class="rounded" /> Potong kertas otomatis</label>
			<label class="flex items-center gap-2 text-sm"><input type="checkbox" bind:checked={laci} class="rounded" /> Buka laci kas saat dibayar tunai</label>
		</div>

		{#if kabar}
			<p class="mt-4 rounded-xl px-3 py-2 text-xs {gagal ? 'bg-red-50 text-red-600 dark:bg-red-900/30 dark:text-red-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'}" role="status">{kabar}</p>
		{/if}

		<div class="mt-4 flex gap-2">
			<button type="button" onclick={tes} disabled={sibuk || !(jenis === 'sistem' ? nama : alamat.trim())} class="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 py-2.5 text-sm font-semibold disabled:opacity-40">Tes cetak</button>
			<button type="button" onclick={simpan} disabled={sibuk} class="flex-1 rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40">Simpan</button>
		</div>

		{#if $antreanKasir.length > 0}
			<div class="mt-6 border-t border-slate-100 dark:border-slate-700 pt-4">
				<div class="mb-2 flex items-center justify-between">
					<h3 class="text-sm font-bold">Belum terkirim ({$antreanKasir.length})</h3>
					<button type="button" onclick={kirimUlang} disabled={sibuk} class="text-xs font-semibold text-blue-600 disabled:opacity-40">Kirim sekarang</button>
				</div>
				<ul class="space-y-2">
					{#each $antreanKasir as t (t.nomor)}
						<li class="rounded-xl bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs">
							<div class="flex justify-between font-semibold"><span>{jam(t.nomor)}</span><span>{rupiah(t.total)}</span></div>
							{#if t.galat}
								<div class="mt-1 flex items-start justify-between gap-3">
									<span class="text-red-600 dark:text-red-300">{t.galat}</span>
									<button type="button" onclick={() => batalkan(t)} disabled={sibuk} class="shrink-0 text-slate-400 hover:text-red-600">Batalkan</button>
								</div>
							{:else}
								<span class="text-slate-500 dark:text-slate-400">Menunggu internet</span>
							{/if}
						</li>
					{/each}
				</ul>
			</div>
		{/if}
	</div>
</div>
