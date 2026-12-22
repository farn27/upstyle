<script>
	/**
	 * Seluruh halaman dari dokumen versi 2. Dipakai halaman publik, kanvas editor, dan gambar kecil template.
	 * k = { edit, contoh, wa, toko, produk, terkirim, galat }
	 */
	import './halaman.css';
	import Elemen from './Elemen.svelte';
	import { IKON } from './ikon.js';
	import { PEMBATAS, angka, cssBagian, cssGaya, cssLapisan, cssTema, cssWarna, urlWa } from './alat.js';

	/** @type {{ dok: any, k?: any, sisipan?: import('svelte').Snippet<[any, number]> }} */
	let { dok, k: konteks = {}, sisipan } = $props();
	const k = $derived({ ...konteks, wa: dok.wa });
	const src = (/** @type {string} */ u) => (konteks.contoh && u?.startsWith('/lp-foto/') ? u.replace('.webp', '-k.webp') : u);
	// Pembatas berbentuk memakai warna section di sebelahnya, jadi selalu menyambung walau warnanya diganti
	const biasa = $derived(dok.bagian.filter((/** @type {any} */ b) => !b.peran));
	const warnaSebelah = (/** @type {any} */ b, /** @type {number} */ arah) => cssWarna(biasa[biasa.indexOf(b) + arah]?.gaya?.latar) || 'var(--lp-latar)';
	/** Video atau deret logo yang belum diisi: di halaman publik judulnya jangan tampil sendirian. */
	const hampa = (/** @type {any} */ b) => {
		if (k.edit || k.contoh) return false;
		const isi = b.kolom.flatMap((/** @type {any} */ x) => x.isi).filter((/** @type {any} */ e) => !['judul', 'teks', 'lencana'].includes(e.jenis));
		return isi.length > 0 && isi.every((/** @type {any} */ e) => (e.jenis === 'video' && !e.data.url) || (e.jenis === 'logo' && !e.data.gambar?.some((/** @type {any} */ g) => g.src)));
	};
	const wa = $derived(dok.wa?.mengambang ? urlWa(dok.wa.nomor, dok.wa.pesan) : '');
</script>

{#snippet batas(/** @type {any} */ b, /** @type {string} */ bentuk, /** @type {boolean} */ atas)}
	{#if PEMBATAS[bentuk]}<svg class="lp-batas" class:lp-batas-atas={atas} style="--tb:{angka(b.gaya.tinggiBentuk, 10, 260, 70)}px;fill:{warnaSebelah(b, atas ? -1 : 1)}" viewBox="0 0 1200 100" preserveAspectRatio="none" aria-hidden="true"><path d={PEMBATAS[bentuk]} /></svg>{/if}
{/snippet}

{#snippet isiBagian(/** @type {any} */ b, /** @type {number} */ i)}
	{@const g = b.gaya}
	<section
		id={(!k.contoh && b.peran !== 'popup' && b.jangkar) || undefined} data-lp={k.edit ? 'b' : undefined} data-id={k.edit ? b.id : undefined} style={cssBagian(g)}
		class={['lp-b', b.peran === 'popup' && 'lp-popup', b.peran === 'bilah' && 'lp-bilah-b', b.nama === 'Kaki halaman' && 'lp-kaki-b', g.layar && !k.contoh && 'lp-layar', g.lengket && !k.contoh && 'lp-lengket', g.balikHp && 'lp-balik', g.duaHp && 'lp-dua', g.sembunyi && `lp-x-${g.sembunyi}`]}
	>
		{#if g.gambar}<img class="lp-foto" src={src(g.gambar)} alt="" loading={i < 2 ? 'eager' : 'lazy'} fetchpriority={i < 2 ? 'high' : undefined} decoding="async" style={g.fokusX != null || g.fokusY != null ? `object-position:${angka(g.fokusX, 0, 100, 50)}% ${angka(g.fokusY, 0, 100, 50)}%` : undefined} />{/if}
		{#if g.video && !k.contoh}<video class="lp-foto" src={g.video} poster={g.gambar || undefined} autoplay muted loop playsinline aria-hidden="true"></video>{/if}
		{#if (g.gambar || g.video) && cssLapisan(g)}<div class="lp-gelap" style={cssLapisan(g)}></div>{/if}
		{#if g.pola}<div class="lp-pola lp-pola-{g.pola}"></div>{/if}
		{@render batas(b, g.bentukAtas, true)}{@render batas(b, g.bentukBawah, false)}
		{#if b.peran === 'popup' && !k.edit && !k.contoh}<button type="button" class="lp-tutup" aria-label="Tutup"><svg class="lp-i" viewBox="0 0 24 24" aria-hidden="true">{@html IKON.silang}</svg></button>{/if}
		<div class="lp-g lp-{g.lebar || 'sedang'}" style="--jarak:{angka(g.jarak, 0, 160, 32)}px{g.jarakHp != null ? `;--h-gp:${angka(g.jarakHp, 0, 160, 24)}px` : ''}{g.tegak ? `;--tegak:${g.tegak}` : ''}">
			{#each b.kolom as kol (kol.id)}
				<div
					class={['lp-k', kol.gaya?.baris && 'lp-baris', kol.gaya?.rata && `lp-r-${kol.gaya.rata}`, kol.gaya?.sembunyi && `lp-x-${kol.gaya.sembunyi}`, kol.gaya?.animasi && `lp-an lp-an-${kol.gaya.animasi}`, kol.gaya?.sorot && `lp-e lp-h-${kol.gaya.sorot}`]} data-l={kol.lebar} data-lh={kol.lebarHp || undefined}
					data-lp={k.edit ? 'k' : undefined} data-id={k.edit ? kol.id : undefined} style="--l:{kol.lebar}{kol.lebarHp ? `;--lh:${kol.lebarHp}` : ''};{cssGaya(kol.gaya)}{kol.gaya?.tegak ? `;justify-content:${kol.gaya.tegak}` : ''}"
				>
					{#if kol.gaya?.gambar}<img class="lp-foto" src={src(kol.gaya.gambar)} alt="" loading="lazy" decoding="async" />{#if cssLapisan(kol.gaya)}<div class="lp-gelap" style={cssLapisan(kol.gaya)}></div>{/if}{/if}
					{#each kol.isi as e (e.id)}<Elemen {e} {k} awal={i < 2 && !b.peran} />{/each}
					{#if k.edit && !kol.isi.length}<div class="lp-kosong" style="min-height:90px">Taruh elemen di sini</div>{/if}
				</div>
			{/each}
		</div>
	</section>
{/snippet}

<div class={['lp', k.edit && 'lp-edit']} style={cssTema(dok.tema)}>
	{#each dok.bagian as b, i (b.id)}
		{#if b.peran === 'popup' && !k.edit && !k.contoh}
			<div class="lp-tirai" id={b.jangkar || `popup-${b.id}`} data-pemicu={b.popup?.pemicu} data-tunda={b.popup?.tunda} role="dialog" aria-modal="true" aria-label={b.nama || 'Penawaran'}>{@render isiBagian(b, i + 9)}</div>
		{:else if !hampa(b)}{@render isiBagian(b, i)}{/if}
		{@render sisipan?.(b, i)}
	{/each}
</div>
{#if wa && !k.contoh}<a class="lp-wa" href={wa} target="_blank" rel="noopener" aria-label="Chat WhatsApp" data-lacak="Contact"><svg viewBox="0 0 24 24" aria-hidden="true">{@html IKON.whatsapp}</svg></a>{/if}
