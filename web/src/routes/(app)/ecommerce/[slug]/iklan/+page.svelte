<script>
	import Autopilot from '$lib/iklan/Autopilot.svelte';
	import Bingkai from '$lib/iklan/Bingkai.svelte';
	import Kampanye from '$lib/iklan/Kampanye.svelte';
	import Koneksi from '$lib/iklan/Koneksi.svelte';
	import Laba from '$lib/iklan/Laba.svelte';
	import Riwayat from '$lib/iklan/Riwayat.svelte';
	let { data, form } = $props();
</script>

<svelte:head><title>Pusat Iklan</title></svelte:head>
<Bingkai unit={data.unit} tab={data.tab} kabar={form}>
	{#if data.tab === 'laba'}<Laba {data} />{:else if data.tab === 'kampanye'}<Kampanye {data} />{:else if data.tab === 'autopilot'}<Autopilot {data} />{:else if data.tab === 'koneksi'}<Koneksi {data} />{:else}<Riwayat {data} />{/if}
</Bingkai>
