<script>
	/** Hasil form action (galat atau berhasil), tampil di atas modal supaya penolakan server tidak terlihat diam. */
	export let form = null;
	$: teks = form?.error || form?.message || '';
	let tutup = null; // objek form yang pesannya sudah ditutup
</script>

{#if teks && tutup !== form}
	<div
		role={form?.error ? 'alert' : 'status'}
		class="fixed top-4 left-1/2 -translate-x-1/2 z-[9999] w-[calc(100%-2rem)] max-w-md flex items-start gap-3 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold text-white {form?.error ? 'bg-rose-600' : 'bg-emerald-700'}"
	>
		<span class="flex-1">{teks}</span>
		<button type="button" aria-label="Tutup pesan" class="font-black leading-none p-1" on:click={() => (tutup = form)}>✕</button>
	</div>
{/if}
