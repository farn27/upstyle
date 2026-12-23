<script>
	import PageLayout from '$lib/components/PageLayout.svelte';
	import Benar from 'lucide-svelte/icons/circle-check';
	import Awas from 'lucide-svelte/icons/triangle-alert';
	import './iklan.css';
	/** Kerangka semua halaman Pusat Iklan. @type {{ unit: any, tab: string, kabar?: { pesan?: string, error?: string } | null, children: import('svelte').Snippet }} */
	let { unit, tab, kabar = null, children } = $props();
	const dasar = $derived(`/ecommerce/${unit.slug}/iklan`);
	const TAB = $derived([['laba', 'Laba iklan', dasar], ['kampanye', 'Kampanye', `${dasar}?tab=kampanye`], ['autopilot', 'Pengaman dan Autopilot', `${dasar}?tab=autopilot`], ['studio', 'Studio', `${dasar}/studio`], ['koneksi', 'Koneksi', `${dasar}?tab=koneksi`], ['riwayat', 'Riwayat', `${dasar}?tab=riwayat`]]);
</script>

<PageLayout title="Pusat Iklan" subtitle="Buat, kendalikan, dan ukur laba iklanmu" badge="Ecommerce" slug={unit.slug} {unit}>
	<div class="pi">
		<nav class="tab" aria-label="Bagian Pusat Iklan">{#each TAB as [k, n, a] (k)}<a href={a} aria-current={tab === k ? 'page' : undefined} data-sveltekit-noscroll>{n}</a>{/each}</nav>
		<div aria-live="polite" class="rapat">{#if kabar?.error}<p class="kabar awas"><Awas size={17} /><span>{kabar.error}</span></p>{:else if kabar?.pesan}<p class="kabar baik"><Benar size={17} /><span>{kabar.pesan}</span></p>{/if}</div>
		{@render children()}
	</div>
</PageLayout>

<style>.rapat:empty { display: none; }</style>
