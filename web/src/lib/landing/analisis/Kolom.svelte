<script>
	import { angka } from './hitung.js';
	/** Kolom tegak satu warna: jam ramai dan hari ramai. @type {{ judul: string, data: { nama: string, n: number, label?: string }[], satuan?: string }} */
	let { judul, data, satuan = 'kunjungan' } = $props();
	const maks = $derived(Math.max(1, ...data.map((d) => d.n)));
	const total = $derived(data.reduce((a, d) => a + d.n, 0));
	let aktif = $state(-1);
	const puncak = $derived(total ? data.findIndex((d) => d.n === maks) : -1);
</script>

<h3>{judul}</h3>
<p class="baca" aria-live="polite">{#if aktif >= 0}<b>{angka(data[aktif].n)}</b> {satuan}, {data[aktif].nama}{:else if puncak >= 0}Paling ramai: <b>{data[puncak].nama}</b>{:else}Belum ada data{/if}</p>
<div class="deret" style="--n:{data.length}">
	{#each data as d, i (i)}<button type="button" aria-label="{d.nama}: {angka(d.n)} {satuan}" onpointerenter={() => (aktif = i)} onpointerleave={() => (aktif = -1)} onfocus={() => (aktif = i)} onblur={() => (aktif = -1)}><span class="ruang"><i style="height:{d.n ? Math.max(2, (d.n / maks) * 100) : 0}%"></i></span><small>{d.label ?? ''}</small></button>{/each}
</div>

<style>
	.baca { font-size: 12.5px; color: var(--pudar); margin: 2px 0 10px; } .baca b { color: var(--teks); }
	.deret { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); } button { display: block; padding: 0 1px; min-width: 0; cursor: default; border-radius: 4px; } button:focus-visible { outline: 2px solid var(--data); }
	.ruang { height: 96px; display: flex; align-items: flex-end; justify-content: center; border-bottom: 1px solid var(--tepi); } i { display: block; width: 100%; max-width: 24px; background: var(--data); border-radius: 4px 4px 0 0; } button:is(:hover, :focus-visible) i { filter: brightness(1.15); }
	small { display: block; height: 18px; font-size: 11px; color: var(--pudar); text-align: center; white-space: nowrap; margin-top: 4px; }
</style>
