<script>
	import { TEMPAT_TEKS, periksaTeks } from '../teks.js';
	import { panggilApi } from './kanvas.js';
	/** @type {{ data: any, d: any, kabar: (k: { pesan?: string, error?: string } | null) => void, kefoto: (v: any) => void }} */
	let { data, d = $bindable(), kabar, kefoto } = $props();
	let sibuk = $state(false), disalin = $state(-1);
	const t = $derived(TEMPAT_TEKS[d.tempat]), peringatan = $derived(periksaTeks(`${d.judul}. ${d.isi}`));
	async function buat() { sibuk = true; kabar(null); try { const f = new FormData(); for (const [k, v] of Object.entries({ unit: data.unit.slug, apa: 'teks', tempat: d.tempat, produk: d.produk, cerita: d.cerita, promo: d.promo, gaya: d.gaya })) f.set(k, String(v)); const h = await panggilApi('/api/iklan/ai', f); d.versi = h.versi; kabar(h.dibuang ? { pesan: `${h.dibuang} versi dibuang karena memuat angka yang tidak kamu berikan.` } : null); } catch (e) { kabar({ error: /** @type {Error} */ (e).message }); } sibuk = false; }
	async function salin(/** @type {any} */ v, /** @type {number} */ i) { try { await navigator.clipboard.writeText([v.judul, v.teks, v.deskripsi].filter(Boolean).join('\n\n')); disalin = i; setTimeout(() => (disalin = -1), 1800); } catch { kabar({ error: 'Peramban menolak menyalin. Pilih teksnya lalu salin sendiri.' }); } }
</script>

<div class="dua">
	<section class="kartu isi"><h2>Minta AI menulis</h2>
		<label class="kolom">Untuk iklan di<select bind:value={d.tempat}>{#each Object.entries(TEMPAT_TEKS) as [k, v] (k)}<option value={k}>{v.nama}</option>{/each}</select></label>
		<label class="kolom">Produk<select bind:value={d.produk}><option value="">Tidak memilih produk</option>{#each data.produk as p (p.id)}<option value={p.id}>{p.nama}</option>{/each}</select></label>
		<label class="kolom">Apa yang membuatnya beda<textarea rows="3" maxlength="800" bind:value={d.cerita} placeholder="Misalnya: teh diseduh tiap pagi, gulanya bisa diatur, dekat kampus"></textarea><small>AI hanya boleh memakai yang kamu tulis di sini.</small></label>
		<label class="kolom">Promo yang sedang berjalan<input maxlength="200" bind:value={d.promo} placeholder="Boleh kosong" /></label>
		<label class="kolom">Gaya<select bind:value={d.gaya}><option value="santai">Santai dan akrab</option><option value="rapi">Rapi dan profesional</option><option value="semangat">Bersemangat</option></select></label>
		<button type="button" class="utama" disabled={sibuk || (!d.produk && d.cerita.trim().length < 8)} onclick={buat}>{sibuk ? 'Menulis…' : 'Tulis 5 versi'}</button>
	</section>
	<section class="kartu isi"><h2>Periksa tulisanmu</h2><p class="catat">Kata yang sering membuat iklan ditolak langsung ditandai.</p>
		<label class="kolom">Judul<input maxlength="200" bind:value={d.judul} /><small class:turun={d.judul.length > t.judul}>{d.judul.length} dari {t.judul} karakter</small></label>
		<label class="kolom">Teks<textarea rows="5" maxlength="2000" bind:value={d.isi}></textarea><small class:turun={d.isi.length > t.teks}>{d.isi.length} dari {t.teks} karakter</small></label>
		{#each peringatan as p (p)}<p class="kabar awas"><span>{p}</span></p>{/each}{#if (d.judul || d.isi) && !peringatan.length}<p class="catat">Tidak ada kata bermasalah yang dikenali. Keputusan akhir tetap di platform iklannya.</p>{/if}
	</section>
</div>
{#if d.versi.length}<section class="kartu"><h2>Pilihan untukmu</h2><ul class="daftar">{#each d.versi as v, i (i)}<li class="versi"><div><small>{v.sudut}</small><b>{v.judul}</b><p>{v.teks}</p>{#if v.deskripsi}<p class="catat">{v.deskripsi}</p>{/if}{#each v.catatan as c (c)}<p class="turun catat">{c}</p>{/each}</div><div class="baris"><button type="button" class="biasa kecil" onclick={() => salin(v, i)}>{disalin === i ? 'Tersalin' : 'Salin'}</button><button type="button" class="biasa kecil" onclick={() => { d.judul = v.judul; d.isi = v.teks; }}>Ubah</button><button type="button" class="biasa kecil" onclick={() => kefoto(v)}>Pakai di foto</button></div></li>{/each}</ul></section>{/if}

<style>.isi { display: grid; grid-template-columns: minmax(0, 1fr); gap: 13px; } .isi > button { justify-self: start; } .versi { display: flex; justify-content: space-between; gap: 12px 20px; flex-wrap: wrap; } .versi > div:first-child { flex: 1 1 340px; min-width: 0; font-size: 14px; line-height: 1.6; } .versi small { display: block; font-size: 12.5px; color: var(--pudar); } .versi b { font-size: 15px; }</style>
