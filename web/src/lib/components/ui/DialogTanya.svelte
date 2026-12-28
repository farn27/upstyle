<script>
	/** Jendela konfirmasi untuk seluruh aplikasi (bits-ui AlertDialog). Dipanggil lewat $lib/tanya.svelte.js. */
	import { AlertDialog } from 'bits-ui';
	import { dialogTanya, jawabTanya } from '$lib/tanya.svelte.js';

	const q = $derived(dialogTanya.kini);
	let isi = $state('');
	/** Isi terakhir tetap tampil selama jendela memudar. @type {typeof dialogTanya.kini} */
	let tampil = $state(null);
	$effect.pre(() => {
		if (!q) return;
		tampil = q;
		isi = q.nilai || '';
	});
	const batal = () => q && jawabTanya(q.isian ? null : false);
	/** @param {SubmitEvent} e */
	function ya(e) {
		e.preventDefault();
		if (q) jawabTanya(q.isian ? isi.trim() : true);
	}
	const tombol = 'min-h-11 rounded-xl px-4 text-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900';
</script>

<AlertDialog.Root bind:open={() => Boolean(q), (buka) => { if (!buka) batal(); }}>
	<AlertDialog.Portal>
		<AlertDialog.Overlay class="tanya-latar fixed inset-0 z-[1000] bg-slate-900/50" />
		<AlertDialog.Content class="tanya-kotak fixed left-1/2 top-1/2 z-[1001] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6 text-slate-800 shadow-2xl outline-none dark:bg-slate-900 dark:text-slate-100 dark:ring-1 dark:ring-slate-700">
			{#if tampil}
				<form onsubmit={ya}>
					<AlertDialog.Title class="text-base font-bold leading-snug">{tampil.judul || (tampil.isian ? 'Isi dulu' : 'Yakin?')}</AlertDialog.Title>
					<AlertDialog.Description class="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{tampil.pesan}</AlertDialog.Description>
					{#if tampil.isian}
						<input bind:value={isi} aria-label={tampil.pesan} class="mt-4 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800" />
					{/if}
					<div class="mt-6 flex justify-end gap-2">
						<button type="button" onclick={batal} class="{tombol} text-slate-600 hover:bg-slate-100 focus-visible:ring-slate-400 dark:text-slate-300 dark:hover:bg-slate-800">{tampil.batal}</button>
						<button type="submit" data-testid="tanya-ya" class="{tombol} text-white {tampil.bahaya ? 'bg-red-600 hover:bg-red-700 focus-visible:ring-red-500' : 'bg-indigo-600 hover:bg-indigo-700 focus-visible:ring-indigo-500'}">{tampil.ya}</button>
					</div>
				</form>
			{/if}
		</AlertDialog.Content>
	</AlertDialog.Portal>
</AlertDialog.Root>

<style>
	:global(.tanya-latar[data-state='open']) { animation: tanya-pudar 0.14s ease-out; }
	:global(.tanya-latar[data-state='closed']) { animation: tanya-pudar 0.12s ease-in reverse; }
	:global(.tanya-kotak[data-state='open']) { animation: tanya-muncul 0.16s ease-out; }
	:global(.tanya-kotak[data-state='closed']) { animation: tanya-muncul 0.12s ease-in reverse; }
	@keyframes -global-tanya-pudar { from { opacity: 0; } }
	@keyframes -global-tanya-muncul { from { opacity: 0; transform: scale(0.97); } }
	@media (prefers-reduced-motion: reduce) {
		:global(.tanya-latar), :global(.tanya-kotak) { animation: none !important; }
	}
</style>
