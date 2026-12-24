<script>
	import { HURUF, PALET } from './kanvas.js';
	/** @type {{ d: { warna: string, aksen: string, huruf: string }, saran?: string[][], huruf?: boolean }} */
	let { d = $bindable(), saran = [], huruf = true } = $props();
</script>

<div class="kolom">Warna<div class="palet" role="group" aria-label="Pasangan warna">{#each [...saran, ...PALET] as [w, a], i (i)}<button type="button" title={i < saran.length ? 'Dari warna produkmu' : undefined} aria-label="{i < saran.length ? 'Dari warna produk: latar' : 'Latar'} {w}, aksen {a}" aria-pressed={d.warna === w && d.aksen === a} style="--w:{w};--a:{a}" onclick={() => { d.warna = w; d.aksen = a; }}></button>{/each}</div></div>
<div class="tiga"><label class="kolom">Latar<input type="color" bind:value={d.warna} /></label><label class="kolom">Aksen<input type="color" bind:value={d.aksen} /></label>{#if huruf}<label class="kolom">Huruf<select bind:value={d.huruf}>{#each HURUF as [k, n] (k)}<option value={k}>{n}</option>{/each}</select></label>{/if}</div>

<style>
	.palet { display: flex; flex-wrap: wrap; gap: 8px; } .palet button { width: 38px; height: 38px; border-radius: 9px; border: 1px solid var(--tepi); background: linear-gradient(135deg, var(--w) 62%, var(--a) 62%); } .palet button[aria-pressed=true] { outline: 2px solid var(--teks); outline-offset: 2px; }
	.tiga { display: grid; grid-template-columns: 64px 64px 1fr; gap: 12px; } .tiga input { width: 100%; height: 40px; padding: 3px; border: 1px solid var(--tepi); border-radius: 9px; background: var(--muka); cursor: pointer; }
</style>
