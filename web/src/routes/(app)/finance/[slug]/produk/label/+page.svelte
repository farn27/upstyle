<script>
	/** Cetak label barcode dan harga: stiker thermal, kertas A4, atau printer struk. */
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import PageLayout from '$lib/components/PageLayout.svelte';
	import { kabari } from '$lib/notifStore';
	import { cetakLembar, halamanLabel, jenisKode, kodeProduk, MAKS_LABEL, polaBarcode, svgLabel, UKURAN_LABEL } from '$lib/label';
	import { bacaPrinterWeb, kirimKePrinter, pesanPrinter } from '$lib/printerBrowser.js';
	import { susunLabel } from '$lib/strukEscpos.js';

	let { data } = $props();
	const slug = $derived(page.params.slug);

	/** Jumlah label per produk. @type {Record<string, number>} */
	let jumlah = $state({});
	let cari = $state('');
	let ukuranId = $state('40x30');
	let mulai = $state(1);
	let tampilHarga = $state(true);
	let tampilUsaha = $state(false);
	let batas = $state(100);
	/** @type {any} */ let JsBarcode = $state.raw(null);
	/** @type {import('$lib/printerBrowser.js').PrinterWeb | null} */ let printer = $state.raw(null);
	let sibuk = $state(false);

	const KUNCI = 'bizgrow_label';
	onMount(() => {
		import('jsbarcode').then((m) => (JsBarcode = m.default)).catch(() => kabari('Pembuat barcode gagal dimuat. Muat ulang halaman.', 'error'));
		printer = bacaPrinterWeb();
		try {
			const o = JSON.parse(localStorage.getItem(KUNCI) || '{}');
			if (UKURAN_LABEL.some((u) => u.id === o.ukuranId)) ukuranId = o.ukuranId;
			tampilHarga = o.tampilHarga ?? true;
			tampilUsaha = o.tampilUsaha ?? false;
			const pilihan = JSON.parse(sessionStorage.getItem('label_pilihan') || '[]');
			sessionStorage.removeItem('label_pilihan');
			for (const p of data.produk) if (pilihan.includes(p.id)) jumlah[p.id] = 1;
		} catch { /* penyimpanan diblokir: pakai bawaan */ }
	});
	const ingat = () => { try { localStorage.setItem(KUNCI, JSON.stringify({ ukuranId, tampilHarga, tampilUsaha })); } catch { /* tidak masalah */ } };

	const ukuran = $derived(UKURAN_LABEL.find((u) => u.id === ukuranId) ?? UKURAN_LABEL[1]);
	const perLembar = $derived(ukuran.kolom * ukuran.baris);
	const tersaring = $derived.by(() => {
		const k = cari.trim().toLowerCase();
		return k ? data.produk.filter((p) => [p.nama, p.barcode, p.sku].some((x) => x?.toLowerCase().includes(k))) : data.produk;
	});
	const dipilih = $derived(data.produk.filter((p) => jumlah[p.id] > 0));
	const tanpaKode = $derived(dipilih.filter((p) => !kodeProduk(p)));
	const siap = $derived(dipilih.filter((p) => jenisKode(kodeProduk(p))));
	const kodeAneh = $derived(dipilih.filter((p) => kodeProduk(p) && !jenisKode(kodeProduk(p))));
	const terlaluPadat = $derived(JsBarcode ? siap.filter((p) => polaBarcode(JsBarcode, kodeProduk(p), ukuran.lebar - 1)?.kecil) : []);
	const total = $derived(siap.reduce((t, p) => t + jumlah[p.id], 0));
	const usaha = $derived(tampilUsaha ? data.unit.namaUnit : '');
	const gambar = (/** @type {any} */ p) => svgLabel(JsBarcode, { nama: p.nama, harga: p.harga, kode: kodeProduk(p) }, ukuran, { usaha, tampilHarga });

	/** @param {string} id @param {number | string} n */
	function atur(id, n) {
		const x = Math.min(MAKS_LABEL, Math.max(0, Math.floor(Number(n)) || 0));
		if (x) jumlah[id] = x;
		else delete jumlah[id];
	}
	const pilihSemua = () => { const semua = tersaring.every((p) => jumlah[p.id]); for (const p of tersaring) atur(p.id, semua ? 0 : jumlah[p.id] || 1); };
	const ikutStok = () => { for (const p of dipilih) atur(p.id, Math.max(1, p.stok)); };

	function cetak() {
		const label = siap.flatMap((p) => Array(jumlah[p.id]).fill(gambar(p)));
		cetakLembar(halamanLabel(label, ukuran, perLembar > 3 ? Math.max(1, Number(mulai) || 1) - 1 : 0), ukuran.halaman);
	}
	async function cetakStruk() {
		if (!printer) return;
		sibuk = true;
		try {
			const label = siap.flatMap((p) => Array(jumlah[p.id]).fill({ nama: p.nama, harga: p.harga, kode: kodeProduk(p), jenis: jenisKode(kodeProduk(p)), usaha }));
			await kirimKePrinter(printer, await susunLabel(label, { lebar: printer.lebar, potong: printer.potong, tampilHarga }), { bolehPilih: true });
			kabari(`${label.length} label dikirim ke ${printer.nama}.`, 'success');
		} catch (e) {
			kabari(pesanPrinter(e).replace('struk belum', 'label belum').replace(/^Struk/, 'Label'), 'error');
		} finally {
			sibuk = false;
		}
	}

	const kotak = 'mt-1 w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2.5 text-sm text-slate-800 dark:text-slate-100 outline-none focus:border-indigo-500';
	const kartu = 'rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm';
	const tombolKecil = 'rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-700';
</script>

<svelte:head><title>Label barcode | {data.unit.namaUnit}</title></svelte:head>

<PageLayout title="Label barcode" subtitle="Stiker barcode dan harga untuk produk" {slug} unit={data.unit}>
	<div class="grid items-start gap-5 pb-24 lg:grid-cols-[minmax(0,1fr)_340px] lg:pb-6">
		<section class={kartu} aria-label="Pilih produk">
			<div class="flex flex-wrap items-center gap-2 border-b border-slate-100 p-3 dark:border-slate-700">
				<input type="search" bind:value={cari} placeholder="Cari nama, barcode, atau SKU" aria-label="Cari produk" class="min-w-0 flex-1 basis-52 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-900" />
				<button type="button" onclick={pilihSemua} disabled={!tersaring.length} class={tombolKecil}>{tersaring.length && tersaring.every((p) => jumlah[p.id]) ? 'Batal pilih' : 'Pilih semua'}</button>
				<button type="button" onclick={ikutStok} disabled={!dipilih.length} class="{tombolKecil} disabled:opacity-40">Jumlah sesuai stok</button>
			</div>
			{#if !data.produk.length}
				<p class="p-8 text-center text-sm text-slate-500">Belum ada produk. <a class="font-semibold underline underline-offset-4" href="/finance/{slug}/produk/add">Tambah produk</a></p>
			{:else if !tersaring.length}
				<p class="p-8 text-center text-sm text-slate-500">Tidak ada produk yang cocok.</p>
			{/if}
			<ul class="divide-y divide-slate-100 dark:divide-slate-700">
				{#each tersaring.slice(0, batas) as p (p.id)}
					{@const kode = kodeProduk(p)}
					<li class="flex items-center gap-3 px-3 py-2">
						<label class="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3">
							<input type="checkbox" checked={Boolean(jumlah[p.id])} onchange={(e) => atur(p.id, e.currentTarget.checked ? 1 : 0)} class="h-5 w-5 shrink-0 rounded border-slate-300 text-indigo-600" />
							<span class="min-w-0">
								<span class="block truncate text-sm font-semibold text-slate-800 dark:text-slate-100">{p.nama}</span>
								<span class="block truncate text-xs {kode ? 'text-slate-500 dark:text-slate-400' : 'text-amber-700 dark:text-amber-300'}">{kode || 'Belum ada kode'} · Rp{Math.round(p.harga).toLocaleString('id-ID')} · stok {p.stok}</span>
							</span>
						</label>
						{#if jumlah[p.id]}
							<input type="number" min="1" max={MAKS_LABEL} inputmode="numeric" value={jumlah[p.id]} onchange={(e) => { atur(p.id, e.currentTarget.value); e.currentTarget.value = String(jumlah[p.id] ?? ''); }} aria-label="Jumlah label {p.nama}" class="w-20 rounded-lg border border-slate-200 bg-white px-2 py-2 text-center text-sm dark:border-slate-700 dark:bg-slate-900" />
						{/if}
					</li>
				{/each}
			</ul>
			{#if tersaring.length > batas}<button type="button" onclick={() => (batas += 200)} class="w-full border-t border-slate-100 py-3 text-sm font-semibold dark:border-slate-700">Tampilkan lagi ({tersaring.length - batas})</button>{/if}
		</section>

		<aside class="{kartu} p-4 lg:sticky lg:top-36" aria-label="Pengaturan label">
			<label class="block text-sm font-semibold">Ukuran label
				<select bind:value={ukuranId} onchange={ingat} class={kotak}>{#each UKURAN_LABEL as u (u.id)}<option value={u.id}>{u.nama}</option>{/each}</select>
			</label>
			{#if perLembar > 3}
				<label class="mt-3 block text-sm font-semibold">Mulai dari label ke-
					<input type="number" min="1" max={perLembar} bind:value={mulai} class={kotak} />
				</label>
				<p class="mt-1 text-xs text-slate-500">Isi lebih dari 1 bila sebagian stiker di lembar pertama sudah terpakai.</p>
			{/if}
			<label class="mt-3 flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" bind:checked={tampilHarga} onchange={ingat} class="rounded" /> Tampilkan harga</label>
			<label class="flex min-h-9 items-center gap-2 text-sm"><input type="checkbox" bind:checked={tampilUsaha} onchange={ingat} class="rounded" /> Tampilkan nama usaha</label>

			<div class="mt-3 grid min-h-36 place-items-center rounded-lg bg-slate-100 p-4 dark:bg-slate-900" data-testid="contoh-label">
				{#if JsBarcode && siap.length}
					<!-- eslint-disable-next-line svelte/no-at-html-tags -- semua teks di svgLabel sudah di-escape -->
					<div class="contoh bg-white shadow-sm" style="aspect-ratio:{ukuran.lebar}/{ukuran.tinggi}">{@html gambar(siap[0])}</div>
				{:else}
					<p class="text-center text-sm text-slate-500">{dipilih.length ? 'Produk yang dipilih belum punya kode.' : 'Centang produk untuk melihat contoh label.'}</p>
				{/if}
			</div>

			{#if tanpaKode.length}
				<form method="POST" action="?/buatKode" class="mt-3 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-900/30 dark:text-amber-100"
					use:enhance={() => { sibuk = true; return async ({ result, update }) => {
						sibuk = false;
						if (result.type === 'success') kabari(`${result.data?.jumlah} produk sudah punya barcode.`, 'success');
						else kabari((result.type === 'failure' && result.data?.message) || 'Barcode gagal dibuat, coba lagi.', 'error');
						await update({ reset: false });
					}; }}>
					{#each tanpaKode as p (p.id)}<input type="hidden" name="id" value={p.id} />{/each}
					<p>{tanpaKode.length} produk belum punya barcode atau SKU.</p>
					<button disabled={sibuk} class="mt-2 rounded-lg bg-amber-900 px-3 py-2 font-semibold text-white disabled:opacity-40 dark:bg-amber-100 dark:text-amber-950">Buatkan barcode</button>
				</form>
			{/if}
			{#if kodeAneh.length}<p class="mt-3 text-sm text-red-700 dark:text-red-300">Kode {kodeAneh[0].nama} terlalu panjang atau memakai huruf yang tidak bisa dijadikan barcode, jadi dilewati{kodeAneh.length > 1 ? ` (dan ${kodeAneh.length - 1} lainnya)` : ''}.</p>{/if}
			{#if terlaluPadat.length}<p class="mt-3 text-sm text-amber-800 dark:text-amber-200">Kode {terlaluPadat[0].nama} terlalu panjang untuk ukuran ini dan bisa sulit dipindai. Pilih label yang lebih lebar.</p>{/if}
			{#if total > MAKS_LABEL}<p class="mt-3 text-sm text-red-700 dark:text-red-300">Paling banyak {MAKS_LABEL.toLocaleString('id-ID')} label sekali cetak.</p>{/if}

			<div class="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white p-3 dark:border-slate-700 dark:bg-slate-800 lg:static lg:mt-4 lg:border-0 lg:bg-transparent lg:p-0">
				<button type="button" onclick={cetak} disabled={!JsBarcode || !total || total > MAKS_LABEL} class="w-full rounded-lg bg-indigo-600 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-40">{total ? `Cetak ${total.toLocaleString('id-ID')} label` : 'Cetak label'}</button>
				{#if printer?.sambungan}
					<button type="button" onclick={cetakStruk} disabled={sibuk || !total || total > 100} class="mt-2 w-full rounded-lg border border-slate-200 py-2.5 text-sm font-semibold disabled:opacity-40 dark:border-slate-600">Cetak di printer struk</button>
				{/if}
			</div>
			<p class="mt-3 hidden text-xs text-slate-500 lg:block">Di jendela cetak, pilih skala 100% dan ukuran kertas yang sama dengan labelnya.</p>
		</aside>
	</div>
</PageLayout>

<style>
	.contoh { width: min(100%, 230px); }
	.contoh :global(svg) { display: block; width: 100%; height: 100%; }
</style>
