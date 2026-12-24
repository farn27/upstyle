<script>
	import { HARI, hariKe, ringkasAngka, rupiah, tanggal, ujungSumbu } from '$lib/landing/analisis/hitung.js';
	/** @type {{ data: { tanggal: string, biaya: number, laba: number }[], hariIni?: string }} */
	let { data, hariIni = '' } = $props();
	let lebar = $state(720), aktif = $state(-1);
	const T = 220, KIRI = 60, KANAN = 14, ATAS = 12, BAWAH = 26;
	const rendah = $derived(Math.min(0, ...data.map((d) => d.laba))), ujung = $derived(ujungSumbu(Math.max(1, ...data.flatMap((d) => [d.biaya, d.laba])))), dasar = $derived(rendah < 0 ? -ujungSumbu(-rendah) : 0);
	const x = $derived((/** @type {number} */ i) => KIRI + (data.length < 2 ? (lebar - KIRI - KANAN) / 2 : (i / (data.length - 1)) * (lebar - KIRI - KANAN)));
	const y = $derived((/** @type {number} */ v) => ATAS + (1 - (v - dasar) / (ujung - dasar)) * (T - ATAS - BAWAH));
	const garis = $derived((/** @type {'biaya' | 'laba'} */ k) => penuh.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d[k]).toFixed(1)}`).join(''));
	// Hari ini belum selesai: digambar putus-putus supaya tidak terbaca sebagai penurunan
	const berjalan = $derived(data.length > 1 && data[data.length - 1].tanggal === hariIni), penuh = $derived(berjalan ? data.slice(0, -1) : data), ekor = $derived((/** @type {'biaya' | 'laba'} */ k) => `M${x(data.length - 2).toFixed(1)} ${y(data[data.length - 2][k]).toFixed(1)}L${x(data.length - 1).toFixed(1)} ${y(data[data.length - 1][k]).toFixed(1)}`);
	const label = $derived.by(() => { const j = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor((lebar - KIRI) / 76)))); return Array.from({ length: Math.ceil(data.length / j) }, (_, i) => data.length - 1 - i * j); });
	const pilih = (/** @type {PointerEvent & { currentTarget: SVGElement }} */ e) => { const r = e.currentTarget.getBoundingClientRect(); aktif = Math.max(0, Math.min(data.length - 1, Math.round(((e.clientX - r.left - KIRI) / Math.max(1, lebar - KIRI - KANAN)) * (data.length - 1)))); };
	const tombol = (/** @type {KeyboardEvent} */ e) => { const a = { ArrowLeft: Math.max(0, (aktif < 0 ? data.length : aktif) - 1), ArrowRight: Math.min(data.length - 1, aktif + 1), Home: 0, End: data.length - 1 }[e.key]; if (a != null) { e.preventDefault(); aktif = a; } else if (e.key === 'Escape') aktif = -1; };
	const d = $derived(aktif >= 0 && aktif < data.length ? data[aktif] : null);
	/** @type {('biaya' | 'laba')[]} */ const GARIS = ['biaya', 'laba'];
</script>

<div class="kepala"><h2>Laba barang dan biaya iklan per hari</h2><p class="kunci"><span><i style="background:var(--data)"></i>Laba barang</span><span><i style="background:var(--biaya)"></i>Biaya iklan</span></p></div>
<div class="wadah" bind:clientWidth={lebar}>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<svg width={lebar} height={T} role="img" tabindex="0" aria-label="Laba barang {rupiah(data.reduce((n, h) => n + h.laba, 0))} dan biaya iklan {rupiah(data.reduce((n, h) => n + h.biaya, 0))} pada periode ini. Gunakan panah kiri dan kanan untuk membaca tiap hari." onpointermove={pilih} onpointerdown={pilih} onpointerleave={() => (aktif = -1)} onblur={() => (aktif = -1)} onkeydown={tombol}>
		{#each [...new Set([dasar, 0, ujung / 2, ujung])] as g (g)}<line x1={KIRI} x2={lebar - KANAN} y1={y(g)} y2={y(g)} class="kisi" class:nol={g === 0} /><text x={KIRI - 8} y={y(g) + 4} text-anchor="end">{ringkasAngka(g)}</text>{/each}
		{#each label as i (i)}<text x={x(i)} y={T - 6} text-anchor={i === 0 && data.length > 1 ? 'start' : i === data.length - 1 && data.length > 1 ? 'end' : 'middle'}>{tanggal(data[i].tanggal)}</text>{/each}
		{#if d}<line x1={x(aktif)} x2={x(aktif)} y1={ATAS} y2={T - BAWAH} class="silang" />{/if}
		{#each GARIS as k (k)}<path d={garis(k)} style="stroke:var(--{k === 'laba' ? 'data' : 'biaya'})" />{#if berjalan}<path d={ekor(k)} class="putus" style="stroke:var(--{k === 'laba' ? 'data' : 'biaya'})" />{/if}{#if d || data.length === 1}<circle cx={x(d ? aktif : 0)} cy={y((d || data[0])[k])} r="5" style="fill:var(--{k === 'laba' ? 'data' : 'biaya'})" />{/if}{/each}
	</svg>
	{#if d}<div class="petunjuk" role="status" style="left:{Math.max(0, Math.min(lebar - 196, x(aktif) + (x(aktif) > lebar / 2 ? -208 : 12)))}px"><small>{HARI[hariKe(d.tanggal)]}, {tanggal(d.tanggal, true)}{d.tanggal === hariIni ? ' (belum selesai)' : ''}</small><p><b>{rupiah(d.laba)}</b> laba barang</p><p><b>{rupiah(d.biaya)}</b> biaya iklan</p><p><b>{rupiah(d.laba - d.biaya)}</b> bersih</p></div>{/if}
</div>
{#if berjalan}<p class="catat">Garis putus-putus: hari ini, belum selesai.</p>{/if}
<details><summary>Lihat sebagai tabel</summary><div class="gulung"><table><thead><tr><th>Tanggal</th><th>Laba barang</th><th>Biaya iklan</th><th>Bersih</th></tr></thead><tbody>{#each [...data].reverse() as h (h.tanggal)}<tr><td>{tanggal(h.tanggal, true)}</td><td>{rupiah(h.laba)}</td><td>{rupiah(h.biaya)}</td><td>{rupiah(h.laba - h.biaya)}</td></tr>{/each}</tbody></table></div></details>

<style>
	.kepala { display: flex; flex-wrap: wrap; gap: 6px 18px; justify-content: space-between; } .kunci { display: flex; gap: 16px; font-size: 13px; color: var(--teks); } .kunci span { display: inline-flex; align-items: center; gap: 7px; } .kunci i { width: 14px; height: 3px; border-radius: 2px; }
	.wadah { position: relative; margin-top: 14px; } svg { display: block; touch-action: pan-y; } .kisi { stroke: var(--kisi); } .kisi.nol { stroke: var(--tepi); } text { fill: var(--pudar); font-size: 11.5px; font-variant-numeric: tabular-nums; } path { fill: none; stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; } .putus { stroke-dasharray: 3 5; opacity: .7; } circle { stroke: var(--muka); stroke-width: 2; } .silang { stroke: var(--pudar); }
	.petunjuk { position: absolute; top: 6px; width: 196px; pointer-events: none; background: var(--muka); border: 1px solid var(--tepi); border-radius: 10px; padding: 9px 12px; box-shadow: 0 6px 20px rgb(0 0 0/.12); font-size: 12.5px; color: var(--pudar); line-height: 1.55; } .petunjuk b { color: var(--teks); font-variant-numeric: tabular-nums; }
	summary { cursor: pointer; font-size: 13px; font-weight: 600; color: var(--pudar); margin-top: 10px; } .gulung { max-height: 380px; overflow: auto; }
</style>
