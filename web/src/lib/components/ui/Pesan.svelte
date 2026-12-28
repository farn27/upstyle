<script>
	/** Wadah notifikasi dan jendela konfirmasi. Dimuat menyusul oleh layout utama supaya halaman pertama tetap ringan. */
	import { onMount } from 'svelte';
	import { Toaster } from 'svelte-sonner';
	import DialogTanya from './DialogTanya.svelte';

	let gelap = $state(false);
	onMount(() => {
		const akar = document.documentElement;
		const baca = () => (gelap = akar.classList.contains('dark'));
		baca();
		const amati = new MutationObserver(baca);
		amati.observe(akar, { attributes: true, attributeFilter: ['class'] });
		return () => amati.disconnect();
	});
</script>

<Toaster position="top-center" richColors theme={gelap ? 'dark' : 'light'} toastOptions={{ style: 'pointer-events:auto;font-family:Manrope,sans-serif' }} />
<DialogTanya />
