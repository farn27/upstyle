<script>
	import Baik from 'lucide-svelte/icons/circle-check';
	import Awas from 'lucide-svelte/icons/triangle-alert';
	import Jam from 'lucide-svelte/icons/clock';
	import { PUTUSAN } from './hitung.js';
	/** @type {{ p: string }} */
	let { p } = $props();
	const x = $derived(PUTUSAN[p] || PUTUSAN['belum-pasti']), Ikon = $derived({ baik: Baik, awas: Awas, netral: Jam }[x.nada]);
</script>

<span class="nada {x.nada}" title={x.ket}><Ikon size={14} aria-hidden="true" />{x.nama}</span>
