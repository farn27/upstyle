<script>
	import { gambarIklan, siapkanHuruf } from './kanvas.js';
	/** Gambar kecil dari satu desain. @type {{ desain: any, ukuran: [string, string, number, number, string], label: string }} */
	let { desain, ukuran, label } = $props();
	/** @type {HTMLCanvasElement} */ let k;
	let siap = $state(0);
	$effect(() => { siapkanHuruf(desain.huruf).then(() => siap++); });
	$effect(() => { void siap; if (!k) return; k.width = ukuran[2] / 2; k.height = ukuran[3] / 2; const c = /** @type {CanvasRenderingContext2D} */ (k.getContext('2d')); gambarIklan(c, k.width, k.height, desain); });
</script>

<canvas bind:this={k} style="aspect-ratio:{ukuran[2]}/{ukuran[3]}" role="img" aria-label={label}></canvas>

<style>canvas { display: block; width: 100%; height: auto; border-radius: 10px; }</style>
