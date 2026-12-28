<script>
	/** Daftar penjualan yang belum sampai ke server (desktop dan browser). */
	import { onMount } from 'svelte';
	import { tanya } from '$lib/tanya.svelte.js';
	import { antreanKasir, buangTransaksi, kirimAntrean, muatAntrean } from '$lib/desktopKasir.js';

	/** `slug`: hanya tampilkan milik unit ini @type {{ slug?: string, class?: string }} */
	let { slug, class: kelas = '' } = $props();

	const daftar = $derived($antreanKasir.filter((t) => !slug || t.slug === slug));
	let kabar = $state('');
	let sibuk = $state(false);

	const rupiah = (/** @type {number} */ n) => 'Rp' + Math.round(n).toLocaleString('id-ID');
	const jam = (/** @type {string} */ nomor) => new Date(Number(nomor.slice(4, 17))).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });

	async function kirimUlang() {
		sibuk = true;
		const h = await kirimAntrean({ ulangiYangDitolak: true });
		sibuk = false;
		if (h.ditolak) kabar = `${h.terkirim} terkirim, ${h.ditolak} masih ditolak. Alasannya ada di daftar.`;
		else kabar = h.terkirim ? `${h.terkirim} transaksi terkirim.` : 'Belum terkirim. Periksa internet, lalu coba lagi.';
	}
	/** @param {import('$lib/desktopKasir.js').Transaksi} t */
	async function batalkan(t) {
		if (!(await tanya(`Batalkan transaksi ${rupiah(t.total)}? Penjualan ini tidak akan tercatat di pembukuan.`))) return;
		await buangTransaksi(t.nomor);
		kabar = 'Transaksi dibatalkan.';
	}
	onMount(() => void muatAntrean());
</script>

{#if daftar.length > 0 || kabar}
	<div class={kelas} data-testid="antrean-offline">
		{#if daftar.length > 0}
			<div class="mb-2 flex items-center justify-between">
				<h3 class="text-sm font-bold">Belum terkirim ({daftar.length})</h3>
				<button type="button" onclick={kirimUlang} disabled={sibuk} class="min-h-9 text-xs font-semibold text-blue-600 disabled:opacity-40 dark:text-blue-400">{sibuk ? 'Mengirim…' : 'Kirim sekarang'}</button>
			</div>
			<ul class="space-y-2">
				{#each daftar as t (t.nomor)}
					<li class="rounded-xl bg-slate-50 dark:bg-slate-900 px-3 py-2 text-xs">
						<div class="flex justify-between font-semibold"><span>{jam(t.nomor)}</span><span>{rupiah(t.total)}</span></div>
						{#if t.galat}
							<div class="mt-1 flex items-start justify-between gap-3">
								<span class="text-red-600 dark:text-red-300">{t.galat}</span>
								<button type="button" onclick={() => batalkan(t)} disabled={sibuk} class="shrink-0 text-slate-500 hover:text-red-600 dark:text-slate-400">Batalkan</button>
							</div>
						{:else}
							<span class="text-slate-500 dark:text-slate-400">Menunggu internet</span>
						{/if}
					</li>
				{/each}
			</ul>
		{/if}
		{#if kabar}<p class="mt-3 text-xs text-slate-600 dark:text-slate-300" role="status">{kabar}</p>{/if}
	</div>
{/if}
