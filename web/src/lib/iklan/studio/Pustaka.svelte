<script>
	import { invalidate } from '$app/navigation';
	import Unggah from 'lucide-svelte/icons/upload';
	import { angka } from '$lib/landing/analisis/hitung.js';
	import { jadiBerkas, kecilkan, muatGambar, panggilApi } from './kanvas.js';
	/** @type {{ data: any, kabar: (k: { pesan?: string, error?: string } | null) => void }} */
	let { data, kabar } = $props();
	let sibuk = $state(false), jenis = $state(''), yakin = $state(0);
	const tampil = $derived(data.media.filter((/** @type {any} */ m) => !jenis || m.jenis === jenis));
	async function unggah(/** @type {FileList | null} */ b) {
		sibuk = true; kabar(null); let n = 0;
		try { for (const f of [...(b || [])].slice(0, 10)) { const video = f.type.startsWith('video/'); if (video && f.size > 4 * 1024 * 1024) throw new Error(`${f.name} lebih dari 4 MB.`); const d = new FormData(); d.set('unit', data.unit.slug); d.set('judul', f.name.replace(/\.[^.]+$/, '')); d.set('asal', 'unggah'); d.set('berkas', video ? f : await jadiBerkas(kecilkan(await muatGambar(f), 2048)), video ? 'video.mp4' : 'foto.jpg'); await panggilApi('/api/iklan/media', d); n++; } kabar({ pesan: `${n} berkas masuk ke Pustaka.` }); } catch (e) { kabar({ error: /** @type {Error} */ (e).message }); }
		if (n) await invalidate('iklan:media'); sibuk = false;
	}
	async function hapus(/** @type {number} */ id) { sibuk = true; kabar(null); try { await panggilApi(`/api/iklan/media?unit=${encodeURIComponent(data.unit.slug)}&id=${id}`, undefined, 'DELETE'); await invalidate('iklan:media'); } catch (e) { kabar({ error: /** @type {Error} */ (e).message }); } yakin = 0; sibuk = false; }
</script>

<div class="baris"><div class="ganti" role="group" aria-label="Jenis berkas">{#each [['', 'Semua'], ['foto', 'Foto'], ['video', 'Video']] as [k, n] (k)}<button type="button" aria-pressed={jenis === k} onclick={() => (jenis = k)}>{n}</button>{/each}</div><span class="catat">{data.media.length} dari 200 berkas</span><label class="utama kanan masuk" aria-disabled={sibuk}><Unggah size={15} />{sibuk ? 'Memproses…' : 'Unggah'}<input type="file" accept="image/*,video/mp4,video/webm" multiple disabled={sibuk} onchange={(e) => { unggah(e.currentTarget.files); e.currentTarget.value = ''; }} /></label></div>
{#if tampil.length}<ul class="galeri">{#each tampil as m (m.id)}<li class="kartu">
	{#if m.jenis === 'foto'}<img src={m.url} alt={m.judul || 'Foto iklan'} loading="lazy" />{:else}
		<!-- svelte-ignore a11y_media_has_caption -->
		<video src={m.url} controls preload="metadata" playsinline></video>{/if}
	<div class="ket"><b>{m.judul || 'Tanpa judul'}</b><small>{m.lebar && m.tinggi ? `${m.lebar} x ${m.tinggi}, ` : ''}{angka(m.ukuran / 1024, 0)} KB{m.asal === 'ai' ? ', dibuat AI' : ''}</small>
		<div class="baris"><a class="biasa kecil" href={m.url} download target="_blank" rel="noopener">Unduh</a>{#if yakin === m.id}<button type="button" class="bahaya kecil" disabled={sibuk} onclick={() => hapus(m.id)}>Ya, hapus</button><button type="button" class="biasa kecil" onclick={() => (yakin = 0)}>Batal</button>{:else}<button type="button" class="bahaya kecil" onclick={() => (yakin = m.id)}>Hapus</button>{/if}</div></div></li>{/each}</ul>
{:else}<section class="kartu hampa"><h2>Belum ada berkas</h2><p>Foto dan video yang kamu simpan dari Studio akan terkumpul di sini, siap dipakai saat membuat iklan.</p></section>{/if}

<style>
	.masuk { position: relative; cursor: pointer; overflow: hidden; } .masuk input { position: absolute; inset: 0; opacity: 0; cursor: pointer; width: 100%; } .masuk:focus-within { outline: 2px solid var(--data); outline-offset: 1px; } .galeri { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 14px; } .galeri li { padding: 0; overflow: hidden; display: flex; flex-direction: column; } .galeri :is(img, video) { width: 100%; height: 230px; object-fit: contain; background: var(--jalur); } .ket { padding: 12px 14px 14px; display: grid; gap: 3px; } .ket b { font-size: 14px; overflow-wrap: anywhere; } .ket small { font-size: 12.5px; color: var(--pudar); } .ket .baris { margin-top: 7px; }
</style>
