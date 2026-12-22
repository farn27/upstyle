<script>
	/** Batang mendatar dengan satu angka di ujung. @type {{ baris: { nama: string, n: number, teks: string, rinci?: string, warna?: string }[], maks?: number }} */
	let { baris, maks = 0 } = $props();
	const m = $derived(maks || Math.max(1, ...baris.map((b) => b.n)));
</script>

<ul>{#each baris as b, i (i)}<li><div class="atas"><span>{b.nama}</span><b>{b.teks}</b></div><div class="jalur"><i style="width:{b.n > 0 ? Math.max(0.6, Math.min(100, (b.n / m) * 100)) : 0}%{b.warna ? `;background:${b.warna}` : ''}"></i></div>{#if b.rinci}<small>{b.rinci}</small>{/if}</li>{/each}</ul>

<style>
	ul { display: grid; gap: 13px; margin: 12px 0 0; padding: 0; list-style: none; } .atas { display: flex; justify-content: space-between; gap: 12px; font-size: 13px; color: var(--teks); } .atas span { min-width: 0; overflow-wrap: anywhere; } .atas b { font-variant-numeric: tabular-nums; white-space: nowrap; }
	.jalur { height: 10px; margin-top: 5px; background: var(--jalur); border-radius: 0 4px 4px 0; } i { display: block; height: 100%; background: var(--data); border-radius: 0 4px 4px 0; } small { display: block; font-size: 12px; color: var(--pudar); margin-top: 4px; }
</style>
