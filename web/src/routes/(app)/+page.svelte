<script>
	import LandingPage from '$lib/components/landing/LandingPage.svelte';
	import Beranda from '$lib/components/beranda/Beranda.svelte';

	/** @type {{ data: any }} */
	let { data } = $props();
</script>

{#if data.user}
	<Beranda nama={data.user.username} beranda={data.beranda} riwayat={data.riwayatGlobal ?? []} />
{:else}
	<LandingPage />
{/if}
