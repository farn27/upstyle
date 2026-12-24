<script>
	import Unggah from 'lucide-svelte/icons/upload';
	import { muatGambar } from './kanvas.js';
	/** Sumber foto: perangkat, produk di toko, atau pustaka. @type {{ data: any, banyak?: boolean, ket?: string, onpilih: (g: HTMLImageElement, d: { nama: string, produk?: any }) => void }} */
	let { data, banyak = false, ket = 'Fotonya tetap di perangkatmu sampai kamu menekan Simpan.', onpilih } = $props();
	let asal = $state('perangkat'), salah = $state(''), sibuk = $state(false), seret = $state(false);
	const produk = $derived(data.produk.filter((/** @type {any} */ p) => p.foto)), pustaka = $derived(data.media.filter((/** @type {any} */ m) => m.jenis === 'foto'));
	async function ambil(/** @type {string | Blob} */ dari, /** @type {any} */ d) { salah = ''; sibuk = true; try { onpilih(await muatGambar(dari), d); } catch (e) { salah = /** @type {Error} */ (e).message; } sibuk = false; }
	async function berkas(/** @type {FileList | null | undefined} */ f) { for (const b of [...(f || [])].slice(0, banyak ? 6 : 1)) { if (b.size > 40 * 1024 * 1024) { salah = 'Fotonya terlalu besar. Paling besar 40 MB.'; continue; } await ambil(b, { nama: b.name.replace(/\.[^.]+$/, '') }); } }
</script>

<div class="ganti" role="group" aria-label="Sumber foto">{#each [['perangkat', 'Perangkat'], ['produk', 'Produk toko'], ['pustaka', 'Pustaka']] as [k, n] (k)}<button type="button" aria-pressed={asal === k} onclick={() => (asal = k)}>{n}</button>{/each}</div>
{#if asal === 'perangkat'}<label class="lepas" class:seret ondragover={(e) => { e.preventDefault(); seret = true; }} ondragleave={() => (seret = false)} ondrop={(e) => { e.preventDefault(); seret = false; berkas(e.dataTransfer?.files); }}><Unggah size={20} /><b>{sibuk ? 'Membuka…' : banyak ? 'Pilih beberapa foto' : 'Pilih atau ambil foto'}</b><small>JPG, PNG, atau WebP. {ket}</small><input type="file" accept="image/*" multiple={banyak} onchange={(e) => { berkas(e.currentTarget.files); e.currentTarget.value = ''; }} /></label>
{:else if asal === 'produk'}{#if produk.length}<div class="petak">{#each produk as p (p.id)}<button type="button" title={p.nama} disabled={sibuk} onclick={() => ambil(p.foto, { nama: p.nama, produk: p })}><img src={p.foto} alt={p.nama} loading="lazy" /></button>{/each}</div>{:else}<p class="catat">Belum ada produk yang punya foto.</p>{/if}
{:else if pustaka.length}<div class="petak">{#each pustaka as m (m.id)}<button type="button" title={m.judul || 'Foto'} disabled={sibuk} onclick={() => ambil(`/api/iklan/media?unit=${encodeURIComponent(data.unit.slug)}&isi=${m.id}`, { nama: m.judul })}><img src={m.url} alt={m.judul || 'Foto pustaka'} loading="lazy" /></button>{/each}</div>{:else}<p class="catat">Pustaka masih kosong.</p>{/if}
{#if salah}<p class="turun catat" role="alert">{salah}</p>{/if}

<style>
	.lepas { position: relative; display: grid; justify-items: center; gap: 3px; text-align: center; border: 1.5px dashed var(--tepi); border-radius: 12px; padding: 20px 14px; cursor: pointer; font-size: 14px; } .lepas:hover, .seret { border-color: var(--utama); background: var(--redam); } .lepas small { font-size: 12.5px; color: var(--pudar); line-height: 1.5; } .lepas input { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; } .lepas:focus-within { outline: 2px solid var(--data); }
	.petak { display: grid; grid-template-columns: repeat(auto-fill, minmax(68px, 1fr)); gap: 8px; max-height: 236px; overflow-y: auto; padding: 2px; } .petak button { border-radius: 9px; overflow: hidden; border: 1px solid var(--tepi); aspect-ratio: 1; } .petak button:hover { border-color: var(--utama); } .petak img { width: 100%; height: 100%; object-fit: cover; }
</style>
