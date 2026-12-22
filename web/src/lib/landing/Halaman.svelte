<script>
	/**
	 * Seluruh halaman dari dokumen versi 2. Dipakai halaman publik, kanvas editor, dan gambar kecil template.
	 * k = { edit, contoh, wa, toko, produk, terkirim, galat }
	 */
	import './halaman.css';
	import Elemen from './Elemen.svelte';
	import { IKON } from './ikon.js';
	import { angka, cssBagian, cssGaya, cssTema, urlWa } from './alat.js';

	/** @type {{ dok: any, k?: any, sisipan?: import('svelte').Snippet<[any, number]> }} */
	let { dok, k: konteks = {}, sisipan } = $props();
	const k = $derived({ ...konteks, wa: dok.wa });
	const wa = $derived(dok.wa?.mengambang ? urlWa(dok.wa.nomor, dok.wa.pesan) : '');
</script>

<div class={['lp', k.edit && 'lp-edit']} style={cssTema(dok.tema)}>
	{#each dok.bagian as b, i (b.id)}
		{@const g = b.gaya}
		<section
			id={(!k.contoh && b.jangkar) || undefined} data-lp={k.edit ? 'b' : undefined} data-id={k.edit ? b.id : undefined} style={cssBagian(g)}
			class={['lp-b', g.lengket && !k.contoh && 'lp-lengket', g.balikHp && 'lp-balik', g.duaHp && 'lp-dua', g.sembunyi && `lp-x-${g.sembunyi}`]}
		>
			{#if g.gambar}
				<img class="lp-foto" src={g.gambar} alt="" loading={i < 2 ? 'eager' : 'lazy'} fetchpriority={i < 2 ? 'high' : undefined} decoding="async" />
				{#if Number(g.gelap) > 0}<div class="lp-gelap" style="opacity:{angka(g.gelap, 0, 100, 0) / 100}"></div>{/if}
			{/if}
			<div class="lp-g lp-{g.lebar || 'sedang'}" style="--jarak:{angka(g.jarak, 0, 160, 32)}px{g.tegak ? `;--tegak:${g.tegak}` : ''}">
				{#each b.kolom as kol (kol.id)}
					<div
						class={['lp-k', kol.gaya?.baris && 'lp-baris', kol.gaya?.rata && `lp-r-${kol.gaya.rata}`, kol.gaya?.sembunyi && `lp-x-${kol.gaya.sembunyi}`]} data-l={kol.lebar}
						data-lp={k.edit ? 'k' : undefined} data-id={k.edit ? kol.id : undefined} style="--l:{kol.lebar};{cssGaya(kol.gaya)}"
					>
						{#each kol.isi as e (e.id)}<Elemen {e} {k} awal={i < 2} />{/each}
						{#if k.edit && !kol.isi.length}<div class="lp-kosong" style="min-height:90px">Taruh elemen di sini</div>{/if}
					</div>
				{/each}
			</div>
		</section>
		{@render sisipan?.(b, i)}
	{/each}
</div>
{#if wa && !k.contoh}<a class="lp-wa" href={wa} target="_blank" rel="noopener" aria-label="Chat WhatsApp" data-lacak="Contact"><svg viewBox="0 0 24 24" aria-hidden="true">{@html IKON.whatsapp}</svg></a>{/if}
