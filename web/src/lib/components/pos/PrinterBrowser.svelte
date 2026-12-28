<script>
	/** Pengaturan printer struk di browser (Chrome/Edge). Aplikasi desktop memakai KasirDesktop.svelte. */
	import Jendela from '$lib/components/ui/Jendela.svelte';
	import { cetakStrukWeb, dukungan, NAMA_SAMBUNGAN, pesanPrinter, pilihPrinter, simpanPrinterWeb, STRUK_CONTOH } from '$lib/printerBrowser.js';

	/** @type {{ printer: import('$lib/printerBrowser.js').PrinterWeb, onSimpan: (p: any) => void, onTutup: () => void }} */
	let { printer, onSimpan, onTutup } = $props();

	const pilihan = dukungan();
	let p = $state($state.snapshot(printer));
	let jenis = $state(printer.sambungan || pilihan[0]);
	let kabar = $state('');
	let gagal = $state(false);
	let sibuk = $state(false);

	/** @param {() => Promise<string>} kerja */
	async function jalankan(kerja) {
		sibuk = true;
		kabar = '';
		gagal = false;
		try {
			kabar = await kerja();
		} catch (e) {
			gagal = true;
			kabar = pesanPrinter(e);
		} finally {
			sibuk = false;
		}
	}

	/** Setiap perubahan langsung tersimpan di perangkat ini. */
	function simpan() {
		const isi = $state.snapshot(p);
		simpanPrinterWeb(isi);
		onSimpan(isi);
	}
	const sambungkan = () => jalankan(async () => {
		const alat = await pilihPrinter(jenis);
		if (!alat) return '';
		p.sambungan = jenis;
		p.nama = alat.nama;
		p.id = alat.id;
		simpan();
		return `${alat.nama} tersambung.`;
	});
	const lepas = () => {
		p.sambungan = '';
		p.nama = p.id = kabar = '';
		simpan();
	};
	const tes = () => jalankan(async () => {
		await cetakStrukWeb($state.snapshot(p), { ...STRUK_CONTOH, waktu: new Date().toLocaleString('id-ID') }, { bolehPilih: true });
		return 'Struk contoh sudah dikirim ke printer.';
	});

	const kotak = 'mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-blue-500';
</script>

<Jendela class="fixed inset-0 z-[160] flex items-center justify-center bg-slate-900/60 p-4" judul="Printer struk" onTutup={onTutup} tutupLuar data-testid="printer-browser">
	<div class="w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl bg-white dark:bg-slate-800 p-5 shadow-2xl text-slate-800 dark:text-slate-100">
		<div class="mb-4 flex items-center justify-between">
			<h2 class="text-base font-bold">Printer struk</h2>
			<button type="button" onclick={onTutup} aria-label="Tutup" class="grid h-10 w-10 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-700">✕</button>
		</div>

		{#if p.sambungan}
			<div class="flex items-center justify-between gap-3 rounded-xl bg-slate-50 dark:bg-slate-900 px-4 py-3">
				<div class="min-w-0">
					<p class="truncate text-sm font-semibold">{p.nama}</p>
					<p class="text-xs text-slate-500 dark:text-slate-400">{NAMA_SAMBUNGAN[p.sambungan]}</p>
				</div>
				<button type="button" onclick={lepas} disabled={sibuk} class="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-slate-600 underline underline-offset-4 dark:text-slate-300">Ganti</button>
			</div>
			<div class="mt-4 space-y-3">
				<label class="block text-xs font-semibold text-slate-500 dark:text-slate-400">Lebar kertas
					<select bind:value={p.lebar} onchange={simpan} class={kotak}>
						<option value={58}>58 mm</option>
						<option value={80}>80 mm</option>
					</select>
				</label>
				<label class="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" bind:checked={p.otomatis} onchange={simpan} class="rounded" /> Cetak otomatis setelah dibayar</label>
				<label class="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" bind:checked={p.potong} onchange={simpan} class="rounded" /> Potong kertas otomatis</label>
				<label class="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" bind:checked={p.laci} onchange={simpan} class="rounded" /> Buka laci kas saat dibayar tunai</label>
			</div>
			<button type="button" onclick={tes} disabled={sibuk} class="mt-4 w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40">{sibuk ? 'Mencetak…' : 'Tes cetak'}</button>
		{:else}
			<p class="text-sm text-slate-600 dark:text-slate-300">Sambungkan printer thermal supaya struk langsung keluar tanpa jendela cetak. Nyalakan printernya dulu.</p>
			{#if pilihan.length > 1}
				<label class="mt-4 block text-xs font-semibold text-slate-500 dark:text-slate-400">Sambungan
					<select bind:value={jenis} class={kotak}>
						{#each pilihan as k (k)}<option value={k}>{NAMA_SAMBUNGAN[k]}</option>{/each}
					</select>
				</label>
			{/if}
			<button type="button" onclick={sambungkan} disabled={sibuk} class="mt-4 w-full rounded-xl bg-blue-600 py-3 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-40">{sibuk ? 'Menyambungkan…' : 'Pilih printer'}</button>
			<p class="mt-3 text-xs text-slate-500 dark:text-slate-400">Selama belum ada printer yang dipilih, struk memakai jendela cetak biasa.</p>
		{/if}

		{#if kabar}
			<p class="mt-4 rounded-xl px-3 py-2 text-sm {gagal ? 'bg-red-50 text-red-700 dark:bg-red-900/30 dark:text-red-300' : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'}" role="status">{kabar}</p>
		{/if}
	</div>
</Jendela>
