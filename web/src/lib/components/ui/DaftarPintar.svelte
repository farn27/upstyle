<script>
	/**
	 * Cari, urutkan, dan bagi halaman untuk tabel apa pun (mesinnya TanStack Table). Isi dan gaya tabel tetap milik halaman:
	 *
	 *   <DaftarPintar data={pesanan} kolom={{ Pelanggan: 'customerName', Total: 'totalAmount' }} cari={['orderNumber']}>
	 *     {#snippet children({ baris, judul })}
	 *       <table> … <th>{@render judul('Total')}</th> … {#each baris as p} … </table>
	 *     {/snippet}
	 *   </DaftarPintar>
	 *
	 * `tanpaCari` untuk halaman yang sudah punya kolom pencarian sendiri.
	 * Alatnya hanya muncul kalau memang berguna: daftar pendek tampil seperti biasa.
	 */
	import { createTable, tableFeatures, rowSortingFeature, globalFilteringFeature, rowPaginationFeature, createSortedRowModel, createFilteredRowModel, createPaginatedRowModel, columnFilteringFeature } from '@tanstack/svelte-table';
	import { untrack } from 'svelte';
	import { ambilNilai, bandingkan, cocok } from '$lib/tabel.js';

	/** @type {{ data: any[], kolom: Record<string, string | ((b: any) => any)>, cari?: (string | ((b: any) => any))[], perHalaman?: number, tanpaCari?: boolean, children: import('svelte').Snippet<[{ baris: any[], judul: any }]> }} */
	let { data, kolom, cari = [], perHalaman = 25, tanpaCari = false, children } = $props();

	const uid = $props.id();
	const awal = untrack(() => ({ nama: Object.keys(kolom), kolom, jalurCari: [...Object.values(kolom), ...cari], perHalaman }));
	const { nama, jalurCari } = awal;

	const features = tableFeatures({
		columnFilteringFeature, globalFilteringFeature, rowSortingFeature, rowPaginationFeature,
		filteredRowModel: createFilteredRowModel(), sortedRowModel: createSortedRowModel(), paginatedRowModel: createPaginatedRowModel()
	});
	const t = createTable(/** @type {any} */ ({
		features,
		columns: nama.map((n) => ({
			id: n,
			accessorFn: (/** @type {any} */ b) => ambilNilai(b, awal.kolom[n]),
			sortFn: (/** @type {any} */ a, /** @type {any} */ b, /** @type {string} */ id) => bandingkan(a.getValue(id), b.getValue(id)),
			sortUndefined: false
		})),
		get data() { return data || []; },
		globalFilterFn: (/** @type {any} */ r, /** @type {string} */ _k, /** @type {string} */ v) => cocok(r.original, v, jalurCari),
		getColumnCanGlobalFilter: () => true,
		autoResetPageIndex: false,
		initialState: { pagination: { pageIndex: 0, pageSize: awal.perHalaman } }
	}));

	let ketik = $state('');
	const urut = $derived(/** @type {any} */ (t).atoms.sorting.get()[0] || null);
	const hal = $derived(/** @type {any} */ (t).atoms.pagination.get());
	const total = $derived((data || []).length);
	const tersaring = $derived(t.getFilteredRowModel().rows.length);
	const jumlahHal = $derived(Math.max(1, Math.ceil(tersaring / hal.pageSize)));
	const baris = $derived(t.getRowModel().rows.map((/** @type {any} */ r) => r.original));
	// Baris terakhir di halaman terakhir dihapus → mundur satu halaman, bukan menampilkan halaman kosong
	$effect(() => { if (hal.pageIndex >= jumlahHal) /** @type {any} */ (t).setPageIndex(jumlahHal - 1); });

	/** @param {string} v */
	function ubahCari(v) {
		ketik = v;
		/** @type {any} */ (t).setGlobalFilter(v.trim());
		/** @type {any} */ (t).setPageIndex(0);
	}
	/** Naik → turun → urutan semula. @param {string} id */
	function tekan(id) {
		/** @type {any} */ (t).setSorting(urut?.id !== id ? [{ id, desc: false }] : urut.desc ? [] : [{ id, desc: true }]);
		/** @type {any} */ (t).setPageIndex(0);
	}
	const kotak = 'min-h-10 rounded-xl border border-slate-200 bg-white px-3 text-[13px] text-slate-700 outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200';
</script>

{#snippet judul(/** @type {string} */ id)}
	{#if nama.includes(id) && total > 1}
		<button type="button" onclick={() => tekan(id)} class="inline-flex items-center gap-1 font-[inherit] tracking-[inherit] hover:text-slate-900 dark:hover:text-white" style="text-transform:inherit" aria-label="Urutkan {id}{urut?.id === id ? (urut.desc ? ', sekarang turun' : ', sekarang naik') : ''}">
			{id}<svg width="8" height="11" viewBox="0 0 8 11" aria-hidden="true" fill="currentColor"><path d="M4 0 7.4 4.2H.6z" opacity={urut?.id === id && !urut.desc ? 1 : 0.28} /><path d="M4 11 .6 6.8h6.8z" opacity={urut?.id === id && urut.desc ? 1 : 0.28} /></svg>
		</button>
	{:else}{id}{/if}
{/snippet}

{#if total > 5}
	<div class="{tanpaCari ? 'md:hidden' : ''} flex flex-wrap items-center gap-2 border-b border-slate-100 p-3 print:hidden dark:border-slate-800">
		{#if !tanpaCari}<input type="search" value={ketik} oninput={(e) => ubahCari(e.currentTarget.value)} placeholder="Cari di daftar ini" aria-label="Cari di daftar ini" class="{kotak} w-full min-w-0 sm:w-64" />{/if}
		<!-- Di HP baris tabel tampil sebagai kartu tanpa judul kolom, jadi urutannya dipilih dari sini -->
		<label class="flex w-full items-center gap-2 text-[13px] text-slate-500 md:hidden" for="{uid}-urut">Urutkan
			<select id="{uid}-urut" class="{kotak} min-w-0 flex-1" value={urut ? `${urut.desc ? '-' : '+'}${urut.id}` : ''} onchange={(e) => { const v = e.currentTarget.value; /** @type {any} */ (t).setSorting(v ? [{ id: v.slice(1), desc: v[0] === '-' }] : []); /** @type {any} */ (t).setPageIndex(0); }}>
				<option value="">Bawaan</option>
				{#each nama as n (n)}<option value="+{n}">{n} (naik)</option><option value="-{n}">{n} (turun)</option>{/each}
			</select>
		</label>
		{#if ketik.trim()}<span class="text-[13px] text-slate-500 dark:text-slate-400" role="status">{tersaring} dari {total}</span>{/if}
	</div>
{/if}

{#if ketik.trim() && tersaring === 0}
	<p class="px-4 py-12 text-center text-sm text-slate-500 dark:text-slate-400">Tidak ada yang cocok dengan “{ketik.trim()}”. <button type="button" class="font-semibold text-indigo-600 dark:text-indigo-400" onclick={() => ubahCari('')}>Hapus pencarian</button></p>
{:else}
	{@render children({ baris, judul })}
{/if}

{#if total > awal.perHalaman}
	<div class="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 p-3 text-[13px] text-slate-500 print:hidden dark:border-slate-800 dark:text-slate-400">
		<span>{tersaring ? hal.pageIndex * hal.pageSize + 1 : 0}–{Math.min(tersaring, (hal.pageIndex + 1) * hal.pageSize)} dari {tersaring}</span>
		<div class="flex items-center gap-2">
			<select aria-label="Baris per halaman" class={kotak} value={String(hal.pageSize)} onchange={(e) => /** @type {any} */ (t).setPagination({ pageIndex: 0, pageSize: Number(e.currentTarget.value) })}>
				{#each [...new Set([awal.perHalaman, 50, 100])] as n (n)}<option value={String(n)}>{n} baris</option>{/each}
			</select>
			<button type="button" class="{kotak} disabled:opacity-40" disabled={hal.pageIndex === 0} onclick={() => /** @type {any} */ (t).previousPage()}>Sebelumnya</button>
			<button type="button" class="{kotak} disabled:opacity-40" disabled={hal.pageIndex >= jumlahHal - 1} onclick={() => /** @type {any} */ (t).nextPage()}>Berikutnya</button>
		</div>
	</div>
{/if}
