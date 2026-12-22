<script>
	/** Pengaturan untuk yang sedang dipilih: section, kolom, atau elemen. */
	import Bidang from './Bidang.svelte';
	import { ELEMEN } from '../model.js';
	import { GAYA, GAYA_BAGIAN, SKEMA, SUSUNAN } from './skema.js';

	/** @type {{ ed: import('./keadaan.svelte.js').Editor }} */
	let { ed } = $props();
	const t = $derived(ed.terpilih);
	const tab = $derived(t?.jenis === 'e' ? 'Isi' : 'Gaya');
	let pilihanTab = $state('');
	const tabKini = $derived(t?.jenis === 'e' ? pilihanTab || tab : 'Gaya');

	/** @param {any} simpul @param {string} k @param {any} v */
	const gaya = (simpul, k, v) => ed.ubah(() => { if (v === undefined || v === '') delete simpul.gaya[k]; else simpul.gaya[k] = v; }, `${simpul.id}.g.${k}`);
	const kelompokElemen = $derived.by(() => {
		if (!t?.e) return [];
		const bertulisan = !['gambar', 'video', 'pemisah', 'jarak', 'galeri', 'peta', 'hitung', 'produk'].includes(t.e.jenis);
		return Object.entries(GAYA).map(([n, d]) => /** @type {[string, any[]]} */ ([n, n === 'Teks' && !bertulisan ? d.filter((x) => ['rata', 'rataHp'].includes(x.k)) : d]));
	});
	const sama = (/** @type {number[]} */ a) => t && a.length === t.b.kolom.length && a.every((l, i) => l === t.b.kolom[i].lebar);
</script>

{#snippet susunan(/** @type {number[]} */ s)}<span class="gbr">{#each s as l, i (i)}<i style="flex:{l}"></i>{/each}</span>{/snippet}
{#snippet kelompok(/** @type {string} */ nama, /** @type {any[]} */ isi, /** @type {any} */ simpul, /** @type {boolean} */ buka)}
	<details open={buka}><summary>{nama}</summary><div class="isi">{#each isi as f (f.k)}{#if !f.bila || f.bila(simpul.gaya)}<Bidang {f} nilai={simpul.gaya[f.k]} ubah={(v) => gaya(simpul, f.k, v)} />{/if}{/each}</div></details>
{/snippet}

{#if !t}
	<div class="hampa"><b>Belum ada yang dipilih</b><p>Klik bagian mana saja di halaman untuk mengubahnya. Klik teks yang sudah terpilih sekali lagi untuk mengetik langsung.</p></div>
{:else}
	<header><h2>{t.jenis === 'e' ? ELEMEN[t.e.jenis].label : t.jenis === 'k' ? 'Kolom' : t.b.nama || 'Section'}</h2>
		{#if t.jenis !== 'b'}<button type="button" onclick={() => ed.pilihId(t.jenis === 'e' ? t.k.id : t.b.id)}>{t.jenis === 'e' ? 'Pilih kolomnya' : 'Pilih section-nya'}</button>{/if}</header>
	{#if t.jenis === 'e'}
		<div class="tab" role="tablist">{#each ['Isi', 'Gaya'] as n (n)}<button type="button" role="tab" aria-selected={tabKini === n} class:aktif={tabKini === n} onclick={() => (pilihanTab = n)}>{n}</button>{/each}</div>
		{#key t.e.id}
			{#if tabKini === 'Isi'}
				<div class="isi luar">
					{#if ['judul', 'teks'].includes(t.e.jenis)}<p class="bantu">Klik dua kali teksnya di halaman untuk mengetik. Tebal, miring, dan tautan ada di bilah yang muncul.</p>{/if}
					{#each SKEMA[t.e.jenis] as f (f.k)}{#if !f.bila || f.bila(t.e.data)}<Bidang {f} nilai={t.e.data[f.k]} ubah={(v) => { const e = t.e; ed.ubah(() => { e.data[f.k] = v; }, `${e.id}.${f.k}`); }} />{/if}{/each}
				</div>
			{:else}{#each kelompokElemen as [n, isi], i (n)}{@render kelompok(n, isi, t.e, i < 2)}{/each}{/if}
		{/key}
	{:else if t.jenis === 'k'}
		{#key t.k.id}
			<div class="isi luar">
				<Bidang f={{ jenis: 'geser', label: 'Lebar kolom (dari 12)', min: 1, maks: 12 }} nilai={t.k.lebar} ubah={(v) => { const k = t.k; if (v) ed.ubah(() => { k.lebar = Math.min(12, Math.max(1, v)); }, `${k.id}.l`); }} />
				<Bidang f={{ jenis: 'saklar', label: 'Susun isi menyamping' }} nilai={t.k.gaya.baris} ubah={(v) => gaya(t.k, 'baris', v || undefined)} />
				<Bidang f={GAYA.Teks.find((x) => x.k === 'rata')} nilai={t.k.gaya.rata} ubah={(v) => gaya(t.k, 'rata', v)} />
				<Bidang f={GAYA.Teks.find((x) => x.k === 'warna')} nilai={t.k.gaya.warna} ubah={(v) => gaya(t.k, 'warna', v)} />
			</div>
			{@render kelompok('Kotak', GAYA.Kotak, t.k, true)}{@render kelompok('Tampil', GAYA.Tampil.filter((x) => x.k === 'sembunyi'), t.k, false)}
		{/key}
	{:else}
		{#key t.b.id}
			<div class="isi luar">
				<div><span class="l">Susunan kolom</span><div class="susun">{#each SUSUNAN as s (s.join())}<button type="button" class:aktif={sama(s)} aria-label="{s.length} kolom" onclick={() => ed.susun(t.b, s)}>{@render susunan(s)}</button>{/each}</div></div>
				<Bidang f={{ jenis: 'teks', label: 'Nama section', contoh: 'Hanya terlihat olehmu' }} nilai={t.b.nama} ubah={(v) => { const b = t.b; ed.ubah(() => { b.nama = v; }, `${b.id}.n`); }} />
				<Bidang f={{ jenis: 'teks', label: 'Nama tautan', contoh: 'mis. harga', bantu: 'Dipakai tombol dan menu untuk melompat ke sini.' }} nilai={t.b.jangkar} ubah={(v) => { const b = t.b; ed.ubah(() => { b.jangkar = v.toLowerCase().replace(/[^\w-]+/g, '-'); }, `${b.id}.j`); }} />
			</div>
			{#each Object.entries(GAYA_BAGIAN) as [n, isi], i (n)}{@render kelompok(n, isi, t.b, i < 2)}{/each}
		{/key}
	{/if}
{/if}

<style>
	.hampa { padding: 40px 24px; text-align: center; color: #59615c; font-size: 13px; line-height: 1.6; } .hampa b { color: #1b1f1d; font-size: 14px; } .hampa p { margin-top: 6px; }
	header { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 16px 18px 12px; } h2 { font-size: 15px; font-weight: 700; } header button { font-size: 12px; font-weight: 600; color: #59615c; text-decoration: underline; text-underline-offset: 3px; }
	.tab { display: flex; padding: 0 18px; border-bottom: 1px solid #e6e8e4; gap: 20px; } .tab button { padding: 8px 0 10px; font-size: 13px; font-weight: 600; color: #6c746f; border-bottom: 2px solid transparent; margin-bottom: -1px; } .tab .aktif { color: #1b1f1d; border-color: #1b1f1d; }
	.isi { display: grid; gap: 16px; padding: 4px 18px 18px; } .isi.luar { padding-top: 16px; } .bantu { font-size: 12.5px; color: #59615c; line-height: 1.5; background: #f6f7f4; padding: 10px 12px; border-radius: 9px; }
	details { border-top: 1px solid #e6e8e4; } summary { padding: 13px 18px; font-size: 13px; font-weight: 700; cursor: pointer; }
	.l { font-weight: 600; color: #4d5551; font-size: 12.5px; } .susun { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 6px; } .susun button { border: 1px solid #d9dcd7; border-radius: 8px; padding: 6px; height: 36px; } .susun .aktif { border-color: #1b1f1d; box-shadow: inset 0 0 0 1px #1b1f1d; } .gbr { display: flex; gap: 3px; height: 100%; } .gbr i { background: #c6cdc6; border-radius: 3px; }
</style>
