<script>
	/**
	 * Bingkai pop-up bersama (bits-ui Dialog): fokus tidak lari ke belakang, Escape menutup, halaman di belakang
	 * tidak ikut bergulir, dan terbaca pembaca layar. Isi serta tampilannya tetap milik halaman pemanggil:
	 *
	 *   {#if buka}
	 *     <Jendela class="fixed inset-0 …" judul="Tambah aset" onTutup={() => (buka = false)}> …panel… </Jendela>
	 *   {/if}
	 *
	 * `portal` memindahkan jendela langsung ke bawah <body> (dipakai struk, supaya saat dicetak hanya struknya yang tampil).
	 * Klik di luar panel hanya menutup bila `tutupLuar` diisi, supaya isian form tidak hilang karena salah sentuh.
	 */
	import { Dialog } from 'bits-ui';
	import { fade } from 'svelte/transition';

	/** @type {{ class?: string, judul?: string, onTutup?: () => void, tutupLuar?: boolean, portal?: boolean, children?: import('svelte').Snippet, [k: string]: any }} */
	let { class: kelas = '', judul = 'Jendela', onTutup = () => {}, tutupLuar = false, portal = false, children, ...sisa } = $props();
</script>

<Dialog.Root bind:open={() => true, (buka) => { if (!buka) onTutup(); }}>
	{#if portal}<Dialog.Portal>{@render bingkai()}</Dialog.Portal>{:else}{@render bingkai()}{/if}
</Dialog.Root>

{#snippet bingkai()}
	<Dialog.Content forceMount interactOutsideBehavior="ignore" aria-label={judul} {...sisa}>
		{#snippet child({ props })}
			<div {...props} class="{kelas} outline-none" transition:fade|global={{ duration: 120 }}
				onclick={(e) => { if (tutupLuar && e.target === e.currentTarget) onTutup(); }}>
				{@render children?.()}
			</div>
		{/snippet}
	</Dialog.Content>
{/snippet}
