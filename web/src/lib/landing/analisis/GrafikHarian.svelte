<script>
	import { HARI, hariKe, ringkasAngka, rupiah, angka, tanggal, ujungSumbu } from './hitung.js';
	/** @type {{ data: { tanggal: string, kunjungan: number, pesanan: number, omzet: number }[], hariIni?: string }} */
	let { data, hariIni = '' } = $props();
	const UKURAN = /** @type {const} */ ([['kunjungan', 'Kunjungan'], ['pesanan', 'Pesanan'], ['omzet', 'Omzet']]);
	let pakai = $state(/** @type {'kunjungan' | 'pesanan' | 'omzet'} */ ('kunjungan'));
	let lebar = $state(720);
	let aktif = $state(-1);
	const T = 220, KIRI = 56, KANAN = 14, ATAS = 12, BAWAH = 26;
	const rp = $derived(pakai === 'omzet');
	const ujung = $derived(ujungSumbu(Math.max(...data.map((d) => d[pakai]))));
	const x = $derived((/** @type {number} */ i) => KIRI + (data.length < 2 ? 0 : (i / (data.length - 1)) * (lebar - KIRI - KANAN)));
	const y = $derived((/** @type {number} */ v) => ATAS + (1 - v / ujung) * (T - ATAS - BAWAH));
	const garis = $derived(data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(d[pakai]).toFixed(1)}`).join(''));
	// Label tanggal secukupnya supaya tidak bertumpuk
	const label = $derived.by(() => { const jarak = Math.max(1, Math.ceil(data.length / Math.max(2, Math.floor((lebar - KIRI) / 76)))); return Array.from({ length: Math.ceil(data.length / jarak) }, (_, i) => data.length - 1 - i * jarak); });
	const pilih = (/** @type {PointerEvent & { currentTarget: SVGElement }} */ e) => { const r = e.currentTarget.getBoundingClientRect(); aktif = Math.max(0, Math.min(data.length - 1, Math.round(((e.clientX - r.left - KIRI) / Math.max(1, lebar - KIRI - KANAN)) * (data.length - 1)))); };
	const tombol = (/** @type {KeyboardEvent} */ e) => {
		const a = { ArrowLeft: Math.max(0, (aktif < 0 ? data.length : aktif) - 1), ArrowRight: Math.min(data.length - 1, aktif + 1), Home: 0, End: data.length - 1 }[e.key];
		if (a != null) { e.preventDefault(); aktif = a; } else if (e.key === 'Escape') aktif = -1;
	};
	const d = $derived(aktif >= 0 && aktif < data.length ? data[aktif] : null);
	const jumlah = $derived(data.reduce((n, x) => n + x[pakai], 0));
</script>

<div class="kepala"><h2>Perkembangan harian</h2><div class="ganti" role="group" aria-label="Yang ditampilkan">{#each UKURAN as [k, n] (k)}<button type="button" aria-pressed={pakai === k} onclick={() => (pakai = k)}>{n}</button>{/each}</div></div>
<div class="wadah" bind:clientWidth={lebar}>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<svg width={lebar} height={T} role="img" tabindex="0" aria-label="{UKURAN.find(([k]) => k === pakai)?.[1]} per hari, total {rp ? rupiah(jumlah) : angka(jumlah)}. Gunakan panah kiri dan kanan untuk membaca tiap hari." onpointermove={pilih} onpointerdown={pilih} onpointerleave={() => (aktif = -1)} onblur={() => (aktif = -1)} onkeydown={tombol}>
		{#each [0, 0.25, 0.5, 0.75, 1] as g (g)}<line x1={KIRI} x2={lebar - KANAN} y1={y(ujung * g)} y2={y(ujung * g)} class="kisi" />{#if g !== 0.25 && g !== 0.75}<text x={KIRI - 8} y={y(ujung * g) + 4} text-anchor="end">{ringkasAngka(ujung * g)}</text>{/if}{/each}
		{#each label as i (i)}<text x={x(i)} y={T - 6} text-anchor={i === 0 && data.length > 1 ? 'start' : i === data.length - 1 ? 'end' : 'middle'}>{tanggal(data[i].tanggal)}</text>{/each}
		<path d="{garis}L{x(data.length - 1)} {y(0)}L{x(0)} {y(0)}Z" class="luas" /><path d={garis} class="garis" />
		{#if d}<line x1={x(aktif)} x2={x(aktif)} y1={ATAS} y2={y(0)} class="silang" /><circle cx={x(aktif)} cy={y(d[pakai])} r="5" class="titik" />{/if}
	</svg>
	{#if d}<div class="petunjuk" role="status" style="left:{Math.max(0, Math.min(lebar - 176, x(aktif) + (x(aktif) > lebar / 2 ? -188 : 12)))}px"><small>{HARI[hariKe(d.tanggal)]}, {tanggal(d.tanggal, true)}{d.tanggal === hariIni ? ' (belum selesai)' : ''}</small><p><b>{angka(d.kunjungan)}</b> kunjungan</p><p><b>{angka(d.pesanan)}</b> pesanan</p><p><b>{rupiah(d.omzet)}</b> omzet</p></div>{/if}
</div>
<details class="tabel"><summary>Lihat sebagai tabel</summary><div class="gulung"><table><thead><tr><th>Tanggal</th><th>Kunjungan</th><th>Pesanan</th><th>Omzet</th></tr></thead><tbody>{#each [...data].reverse() as h (h.tanggal)}<tr><td>{tanggal(h.tanggal, true)}</td><td>{angka(h.kunjungan)}</td><td>{angka(h.pesanan)}</td><td>{rupiah(h.omzet)}</td></tr>{/each}</tbody></table></div></details>

<style>
	.wadah { position: relative; margin-top: 14px; } svg { display: block; touch-action: pan-y; } svg:focus-visible { outline: 2px solid var(--data); outline-offset: 2px; border-radius: 6px; }
	.kisi { stroke: var(--kisi); } text { fill: var(--pudar); font-size: 11.5px; font-variant-numeric: tabular-nums; } .garis { fill: none; stroke: var(--data); stroke-width: 2; stroke-linejoin: round; stroke-linecap: round; } .luas { fill: var(--data); opacity: .1; }
	.silang { stroke: var(--pudar); } .titik { fill: var(--data); stroke: var(--muka); stroke-width: 2; }
	.petunjuk { position: absolute; top: 6px; width: 176px; pointer-events: none; background: var(--muka); border: 1px solid var(--tepi); border-radius: 10px; padding: 9px 12px; box-shadow: 0 6px 20px rgb(0 0 0/.12); font-size: 12.5px; color: var(--pudar); line-height: 1.55; } .petunjuk b { color: var(--teks); font-variant-numeric: tabular-nums; } .petunjuk small { font-size: 12px; }
</style>
