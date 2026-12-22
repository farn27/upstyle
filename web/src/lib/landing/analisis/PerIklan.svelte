<script>
	import { angka, bagi, kelompokAsal, rupiah } from './hitung.js';
	import Chevron from 'lucide-svelte/icons/chevron-right';
	/** @type {{ asal: any[], adaBiaya: boolean }} */
	let { asal, adaBiaya } = $props();
	const baris = $derived(kelompokAsal(asal));
	/** @type {Record<string, boolean>} */
	let buka = $state({});
	let semua = $state(false);
	const tampil = $derived(semua ? baris : baris.slice(0, 10));
	const balik = (/** @type {any} */ a) => bagi(a.omzet, a.biaya);
</script>

{#snippet sel(/** @type {any} */ a, /** @type {boolean} */ iklan)}
	<td data-n="Kunjungan">{angka(a.kunjungan)}</td><td data-n="Klik tombol">{angka(a.klik)}</td><td data-n="Kontak">{angka(a.kontak)}</td><td data-n="Pesanan">{angka(a.pesanan)}</td><td data-n="Dibayar">{angka(a.dibayar)}</td><td data-n="Omzet" class="tebal">{rupiah(a.omzet)}</td>
	{#if adaBiaya}{@const b = balik(a)}<td data-n="Biaya iklan" class:nihil={!iklan}>{a.biaya ? rupiah(a.biaya) : '–'}</td><td data-n="Biaya per penjualan" class:nihil={!iklan}>{a.biaya ? rupiah(bagi(a.biaya, a.dibayar)) : '–'}</td><td data-n="Balik modal" class:nihil={!iklan}>{#if b != null}<span class="tanda" class:rugi={b < 1}>{b < 1 ? 'Belum' : 'Ya'}, {angka(b, 1)}x</span>{:else}–{/if}</td>{/if}
{/snippet}

{#if baris.length}
	<table class="iklan">
		<thead><tr><th>Datang dari</th><th>Kunjungan</th><th>Klik tombol</th><th>Kontak</th><th>Pesanan</th><th>Dibayar</th><th>Omzet</th>{#if adaBiaya}<th>Biaya iklan</th><th>Biaya per penjualan</th><th>Balik modal</th>{/if}</tr></thead>
		<tbody>
			{#each tampil as a (a.kunci)}
				<tr><th scope="row">{#if a.rinci.length}<button type="button" class="buka" aria-expanded={!!buka[a.kunci]} onclick={() => (buka[a.kunci] = !buka[a.kunci])}><Chevron size={15} />{a.nama}<small>{a.rinci.length} promo</small></button>{:else}<span class="datar">{a.nama}</span>{/if}</th>{@render sel(a, a.media === 'iklan')}</tr>
				{#if buka[a.kunci]}{#each a.rinci as r, i (i)}<tr class="anak"><th scope="row"><span class="datar">{r.nama}</span></th>{@render sel(r, a.media === 'iklan')}</tr>{#each r.versi as v, j (j)}<tr class="anak cucu"><th scope="row"><span class="datar">{v.nama}</span></th>{@render sel(v, false)}</tr>{/each}{/each}{/if}
			{/each}
		</tbody>
	</table>
	{#if baris.length > 10}<button type="button" class="lagi" onclick={() => (semua = !semua)}>{semua ? 'Tampilkan 10 teratas' : `Tampilkan semua (${baris.length})`}</button>{/if}
{:else}<p class="kosong">Belum ada kunjungan pada periode ini.</p>{/if}

<style>
	table { width: 100%; border-collapse: collapse; font-size: 13px; margin-top: 10px; } thead th { font-size: 12px; font-weight: 600; color: var(--pudar); text-align: right; padding: 8px 10px; border-bottom: 1px solid var(--tepi); vertical-align: bottom; } thead th:first-child { text-align: left; padding-left: 0; }
	td { text-align: right; padding: 11px 10px; font-variant-numeric: tabular-nums; border-bottom: 1px solid var(--kisi); color: var(--teks); white-space: nowrap; } tbody th { text-align: left; font-weight: 600; color: var(--teks); border-bottom: 1px solid var(--kisi); padding: 6px 10px 6px 0; min-width: 190px; } .tebal { font-weight: 700; }
	.buka { display: inline-flex; align-items: center; gap: 6px; font-weight: 600; text-align: left; min-height: 30px; border-radius: 6px; } .buka :global(svg) { flex: none; transition: transform .15s; } .buka[aria-expanded=true] :global(svg) { transform: rotate(90deg); } .buka small { color: var(--pudar); font-weight: 500; white-space: nowrap; } .datar { display: inline-block; padding-left: 21px; overflow-wrap: anywhere; } .anak th { font-weight: 500; } .anak .datar { padding-left: 36px; } .anak { background: var(--redam); } .cucu .datar { padding-left: 54px; } .cucu :is(th, td) { color: var(--pudar); font-weight: 500; }
	.tanda { font-weight: 700; color: var(--baik); } .tanda.rugi { color: var(--buruk); } .lagi { margin-top: 12px; font-size: 13px; font-weight: 600; color: var(--teks); text-decoration: underline; text-underline-offset: 3px; } .kosong { color: var(--pudar); font-size: 13px; padding: 14px 0 4px; } button:focus-visible { outline: 2px solid var(--data); outline-offset: 2px; }
	@media (max-width: 1080px) {
		table, tbody { display: block; } thead { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } tr { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px 12px; padding: 12px 0 14px; border-bottom: 1px solid var(--tepi); } tbody th { grid-column: 1/-1; border: 0; padding: 0; min-width: 0; } td { border: 0; padding: 0; text-align: left; white-space: normal; } td::before { content: attr(data-n); display: block; font-size: 11.5px; font-weight: 500; color: var(--pudar); } .datar { padding-left: 0; } .anak { padding-inline: 12px; } .anak .datar { padding-left: 0; } .cucu { padding-left: 28px; } .nihil { display: none; }
	}
</style>
