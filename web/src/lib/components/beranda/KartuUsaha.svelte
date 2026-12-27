<script>
	/** Kartu satu unit usaha: polanya khas per unit, seperti ukiran pada uang kertas. */
	import { ArrowRight } from 'lucide-svelte';
	import { polaKartu } from '$lib/kategoriUnit';

	/** @type {{ unit: { id: number, nama: string, slug: string, alamat?: string | null }, ket: string, utama?: boolean }} */
	let { unit, ket, utama = false } = $props();
	const pola = $derived(polaKartu(unit.id));
</script>

<a class="kartu" class:utama href="/finance/{unit.slug}" style="--warna:{pola.warna}">
	<svg viewBox="-80 -80 160 160" aria-hidden="true">
		<defs><path id="pola-{unit.id}" d={pola.garis} vector-effect="non-scaling-stroke" /></defs>
		{#each pola.putar as p, i (i)}<use href="#pola-{unit.id}" transform="rotate({p}) scale({1 - i * 0.055})" />{/each}
	</svg>
	<small>{ket}</small>
	<span>
		<b>{unit.nama}</b>
		{#if utama && unit.alamat}<small class="alamat">{unit.alamat}</small>{/if}
	</span>
	{#if utama}<i><ArrowRight size={22} strokeWidth={1.8} /></i>{/if}
</a>

<style>
	.kartu { position: relative; display: flex; flex-direction: column; justify-content: space-between; gap: 28px; min-height: 132px; height: 100%; padding: 16px; border-radius: 18px; background: var(--kartu); -webkit-backdrop-filter: var(--kaca); backdrop-filter: var(--kaca); box-shadow: inset 0 0 0 1px var(--tepi), 0 12px 32px -18px rgb(28 25 38 / 0.35); overflow: hidden; isolation: isolate; transition: box-shadow 0.25s; }
	.kartu:hover { box-shadow: inset 0 0 0 1.5px var(--tinta), 0 12px 32px -18px rgb(28 25 38 / 0.35); }
	svg { position: absolute; z-index: -1; right: -52px; top: -52px; width: 124px; height: 124px; overflow: visible; fill: none; stroke: var(--warna); stroke-width: 0.7; opacity: 0.32; transition: transform 1.2s cubic-bezier(0.2, 0.7, 0.2, 1); }
	:global(html.dark) .kartu:not(.utama) svg { stroke: #fff; opacity: 0.2; }
	.kartu:hover svg { transform: rotate(24deg); }
	span { min-width: 0; }
	b { display: block; font-size: 17px; font-weight: 600; line-height: 1.25; letter-spacing: -0.02em; overflow-wrap: anywhere; }
	small { display: block; font-size: 14px; color: var(--redup); }

	.utama { height: auto; min-height: 220px; padding: 22px; border-radius: 24px; background: color-mix(in srgb, var(--warna) 94%, transparent); color: #fff; box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.22), 0 24px 48px -24px var(--warna); }
	.utama:hover { box-shadow: inset 0 0 0 1px rgb(255 255 255 / 0.4), 0 24px 48px -24px var(--warna); }
	.utama svg { right: -90px; top: -70px; width: 330px; height: 330px; stroke: #fff; opacity: 0.3; }
	small { padding-right: 52px; }
	.utama small, span small { padding-right: 0; }
	.utama small { color: rgb(255 255 255 / 0.78); font-size: 15px; }
	.utama span { padding-right: 64px; }
	.utama b { font-size: clamp(26px, 3vw, 36px); font-weight: 500; line-height: 1.12; letter-spacing: -0.035em; }
	.utama .alamat { margin-top: 6px; display: -webkit-box; -webkit-line-clamp: 1; line-clamp: 1; -webkit-box-orient: vertical; overflow: hidden; }
	i { position: absolute; right: 20px; bottom: 20px; display: grid; place-items: center; width: 48px; height: 48px; border-radius: 50%; background: #fff; color: var(--warna); }
	@media (min-width: 960px) { .utama { min-height: 344px; padding: 30px; } .utama svg { right: -80px; top: -90px; width: 470px; height: 470px; } i { right: 28px; bottom: 28px; } }
	@media (prefers-reduced-motion: reduce) { .kartu, svg { transition: none; } }
</style>
