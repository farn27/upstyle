<script>
	import { invalidate } from '$app/navigation';
	import { onMount } from 'svelte';
	import Hapus from 'lucide-svelte/icons/trash-2';
	import Jalan from 'lucide-svelte/icons/play';
	import Jeda from 'lucide-svelte/icons/pause';
	import Kilau from 'lucide-svelte/icons/sparkles';
	import Naik from 'lucide-svelte/icons/arrow-up';
	import Turun from 'lucide-svelte/icons/arrow-down';
	import Unduh from 'lucide-svelte/icons/download';
	import { angka } from '$lib/landing/analisis/hitung.js';
	import { TATA, jadiBerkas, kecilkan, namaBerkas, panggilApi, siapkanHuruf, unduh } from './kanvas.js';
	import { MAKS_DETIK, UKURAN_VIDEO, buatVideo, gambarBingkai, lamaVideo } from './video.js';
	import PilihFoto from './PilihFoto.svelte';
	import Warna from './Warna.svelte';

	/** @type {{ data: any, d: any, kabar: (k: { pesan?: string, error?: string } | null) => void }} */
	let { data, d = $bindable(), kabar } = $props();
	/** @type {HTMLCanvasElement} */ let kanvas;
	let t = $state(0), putar = $state(false), sibuk = $state(''), maju = $state(0), versi = $state(0), muat = $state(true), hakMusik = $state(false), aiFoto = $state(0), aiCatatan = $state(''), aiId = $state(0), aiMulai = $state(0), kini = $state(0);
	let hasil = $state.raw(/** @type {{ berkas: Blob, akhiran: string, h264: boolean, tanpaSuara: boolean, url: string, u: any } | null} */ (null));
	/** @type {AbortController | null} */ let batal = null;
	let bingkai = 0, sebelum = 0, jamAI = 0;
	/** @type {{ ac: AudioContext, s: AudioBufferSourceNode } | null} */ let bunyi = null;
	const u = $derived(UKURAN_VIDEO.find((x) => x[0] === d.ukuran) || UKURAN_VIDEO[0]), r = $derived({ adegan: d.adegan, penutup: d.penutup, tata: d.tata, alih: d.alih, warna: d.warna, aksen: d.aksen, huruf: d.huruf, merek: d.merek, musik: d.musik, keras: d.keras / 100 }), lama = $derived(lamaVideo(r));
	$effect(() => { siapkanHuruf(d.huruf).then(() => versi++); });
	$effect(() => { void versi; if (!kanvas) return; if (kanvas.width !== u[2] || kanvas.height !== u[3]) { kanvas.width = u[2]; kanvas.height = u[3]; } const c = /** @type {CanvasRenderingContext2D} */ (kanvas.getContext('2d')); if (d.adegan.length) gambarBingkai(c, u[2], u[3], r, Math.min(t, lama - 0.001)); else { c.fillStyle = '#dfe4e1'; c.fillRect(0, 0, u[2], u[3]); } });
	const langkah = (/** @type {number} */ s) => { t += (s - sebelum) / 1000; sebelum = s; if (t >= lama) { t = lama; henti(); return; } bingkai = requestAnimationFrame(langkah); };
	function henti() { putar = false; cancelAnimationFrame(bingkai); try { bunyi?.s.stop(); } catch { /* sudah berhenti */ } bunyi?.ac.close(); bunyi = null; }
	function main() {
		if (putar) return henti(); if (!d.adegan.length) return; if (t >= lama - 0.05) t = 0; putar = true;
		if (d.musik) { const ac = new AudioContext(), s = ac.createBufferSource(), g = ac.createGain(); s.buffer = d.musik; s.loop = true; g.gain.value = d.keras / 100; s.connect(g).connect(ac.destination); s.start(0, t % d.musik.duration); bunyi = { ac, s }; }
		sebelum = performance.now(); bingkai = requestAnimationFrame(langkah);
	}
	const lupakan = () => { if (hasil) URL.revokeObjectURL(hasil.url); hasil = null; };
	const tambah = (/** @type {HTMLImageElement} */ g, /** @type {any} */ i) => { if (d.adegan.length >= 8) return kabar({ error: 'Paling banyak 8 adegan.' }); d.adegan.push({ id: crypto.randomUUID(), gambar: kecilkan(g, 1600), judul: i.produk?.nama || '', sub: '', detik: 2.5 }); if (i.produk?.harga && !d.penutup.harga) d.penutup.harga = `Rp ${i.produk.harga.toLocaleString('id-ID')}`; kabar(null); };
	const pindah = (/** @type {number} */ i, /** @type {number} */ k) => { const [a] = d.adegan.splice(i, 1); d.adegan.splice(i + k, 0, a); };
	async function musik(/** @type {File | undefined} */ f) { if (!f) return; if (f.size > 30 * 1024 * 1024) return kabar({ error: 'Musiknya terlalu besar. Paling besar 30 MB.' }); const ac = new AudioContext(); try { d.musik = await ac.decodeAudioData(await f.arrayBuffer()); d.namaMusik = f.name; hakMusik = false; kabar(null); } catch { kabar({ error: 'Berkas musik ini tidak bisa dibaca. Pakai MP3, M4A, atau WAV.' }); } await ac.close(); }
	async function buat() {
		henti(); lupakan(); kabar(null); sibuk = 'buat'; maju = 0; batal = new AbortController(); const s = muat ? 1 : 1.5;
		try { const h = await buatVideo($state.snapshot(r) && r, { lebar: u[2] * s, tinggi: u[3] * s, muat, batal: batal.signal, kemajuan: (n) => (maju = n) }); hasil = { ...h, url: URL.createObjectURL(h.berkas), u: [u[2] * s, u[3] * s] }; } catch (e) { const x = /** @type {Error} */ (e); kabar(x.name === 'AbortError' ? null : { error: x.message || 'Video gagal dibuat. Coba tutup aplikasi lain, atau kurangi adegannya.' }); }
		sibuk = '';
	}
	const nama = $derived(namaBerkas(d.adegan[0]?.judul || d.merek || 'video-iklan'));
	async function simpan() { if (!hasil) return; sibuk = 'simpan'; kabar(null); try { const f = new FormData(); f.set('unit', data.unit.slug); f.set('berkas', hasil.berkas, `video.${hasil.akhiran}`); f.set('judul', `${d.adegan[0]?.judul || 'Video iklan'} ${u[0]}`); f.set('asal', 'studio'); f.set('lebar', String(hasil.u[0])); f.set('tinggi', String(hasil.u[1])); f.set('detik', String(Math.round(lama))); await panggilApi('/api/iklan/media', f); await invalidate('iklan:media'); kabar({ pesan: 'Video tersimpan di Pustaka.' }); } catch (e) { kabar({ error: /** @type {Error} */ (e).message }); } sibuk = ''; }

	const kunciAI = $derived(`iklan-video-ai-${data.unit.id}`);
	const ingat = (/** @type {number} */ id) => { try { id ? localStorage.setItem(kunciAI, `${id}|${aiMulai}`) : localStorage.removeItem(kunciAI); } catch { /* penyimpanan dimatikan */ } };
	async function cekAI() { kini = Date.now(); if (!aiId) return; try { const s = await panggilApi(`/api/iklan/ai?unit=${encodeURIComponent(data.unit.slug)}&id=${aiId}`); if (s.status === 'proses') return; aiId = 0; ingat(0); clearInterval(jamAI); if (s.status === 'jadi') { await invalidate('iklan:media'); kabar({ pesan: 'Video AI sudah jadi. Lihat di Pustaka.' }); } else kabar({ error: 'Video AI gagal dibuat. Jatahmu tidak berkurang.' }); } catch { /* dicoba lagi pada putaran berikutnya */ } }
	const pantau = () => { clearInterval(jamAI); kini = Date.now(); jamAI = window.setInterval(cekAI, 10000); };
	onMount(() => () => { henti(); batal?.abort(); lupakan(); clearInterval(jamAI); });
	onMount(() => { try { const [i, m] = (localStorage.getItem(kunciAI) || '').split('|').map(Number); if (i && Date.now() - m < 6 * 36e5) { aiId = i; aiMulai = m; pantau(); cekAI(); } } catch { /* penyimpanan dimatikan */ } });
	async function mulaiAI() { sibuk = 'ai'; kabar(null); try { const f = new FormData(); f.set('unit', data.unit.slug); f.set('apa', 'video'); f.set('foto', await jadiBerkas(kecilkan(d.adegan[aiFoto]?.gambar || d.adegan[0].gambar, 1536)), 'produk.jpg'); f.set('rasio', ['16:9'].includes(d.ukuran) ? '16:9' : '9:16'); f.set('catatan', aiCatatan); aiId = (await panggilApi('/api/iklan/ai', f)).id; aiMulai = Date.now(); ingat(aiId); pantau(); await invalidate('iklan:media'); } catch (e) { kabar({ error: /** @type {Error} */ (e).message }); } sibuk = ''; }
	const lebihBesar = $derived(hasil && hasil.berkas.size > 4 * 1024 * 1024);
</script>

<div class="studio">
	<div class="lihat kartu">
		<canvas bind:this={kanvas} style="aspect-ratio:{u[2]}/{u[3]};max-width:min(100%,calc(58vh*{u[2] / u[3]}))" aria-label="Pratinjau video"></canvas>
		<div class="putar"><button type="button" class="biasa kecil" disabled={!d.adegan.length || sibuk === 'buat'} aria-label={putar ? 'Jeda' : 'Putar'} onclick={main}>{#if putar}<Jeda size={15} />{:else}<Jalan size={15} />{/if}</button><input type="range" min="0" max={Math.max(0.1, lama)} step="0.05" bind:value={t} aria-label="Posisi video" oninput={henti} /><span class="catat">{angka(Math.min(t, lama), 1)} / {angka(lama, 1)} dtk</span></div>
		<div class="ganti" role="group" aria-label="Ukuran">{#each UKURAN_VIDEO as [k, n] (k)}<button type="button" aria-pressed={d.ukuran === k} onclick={() => { d.ukuran = k; lupakan(); }}>{n}</button>{/each}</div>
		<label class="centang"><input type="checkbox" checked={!muat} onchange={(e) => { muat = !e.currentTarget.checked; lupakan(); }} /><span>Mutu tinggi 1080p, hanya untuk diunduh</span></label>
		{#if sibuk === 'buat'}<div class="maju"><progress max="1" value={maju} aria-label="Kemajuan"></progress><span class="catat">{Math.round(maju * 100)}%, jangan tutup halaman ini</span><button type="button" class="biasa kecil" onclick={() => batal?.abort()}>Batalkan</button></div>
		{:else}<button type="button" class="utama" disabled={!d.adegan.length || lama > MAKS_DETIK || (d.musik && !hakMusik) || !!sibuk} onclick={buat}>Buat video</button>{#if lama > MAKS_DETIK}<p class="turun catat">Videonya {angka(lama, 0)} detik. Paling panjang {MAKS_DETIK} detik.</p>{:else if d.musik && !hakMusik}<p class="catat">Centang dulu izin musiknya.</p>{/if}{/if}
		{#if hasil}<div class="jadi">
			<!-- svelte-ignore a11y_media_has_caption -->
			<video src={hasil.url} controls playsinline></video>
			<p class="catat">{hasil.akhiran.toUpperCase()}, {angka(hasil.berkas.size / 1048576, 1)} MB, {hasil.u[0]} x {hasil.u[1]}.</p>
			{#if !hasil.h264}<p class="turun catat">Peramban ini hanya bisa membuat WebM, yang sering ditolak Meta dan TikTok. Untuk MP4, buka halaman ini di Chrome atau Edge di Windows, Mac, atau Android.</p>{/if}{#if hasil.tanpaSuara}<p class="turun catat">Peramban ini tidak bisa menyertakan musiknya.</p>{/if}
			<div class="baris"><button type="button" class="utama" disabled={!!sibuk || lebihBesar} onclick={simpan}>{sibuk === 'simpan' ? 'Menyimpan…' : 'Simpan ke Pustaka'}</button><button type="button" class="biasa" onclick={() => hasil && unduh(hasil.berkas, `${nama}.${hasil.akhiran}`)}><Unduh size={15} />Unduh</button></div>{#if lebihBesar}<p class="catat">Lebih dari 4 MB, jadi hanya bisa diunduh.</p>{/if}
		</div>{/if}
	</div>
	<div class="atur">
		<section class="kartu isi"><h2>Adegan</h2><PilihFoto {data} banyak onpilih={tambah} />
			{#if d.adegan.length}<ol class="adegan">{#each d.adegan as a, i (a.id)}<li><div class="kecilan" {@attach (/** @type {HTMLElement} */ n) => { const k = kecilkan(a.gambar, 160); k.setAttribute('aria-hidden', 'true'); n.replaceChildren(k); }}></div>
				<div class="tulis"><input maxlength="60" placeholder="Tulisan adegan {i + 1}" aria-label="Tulisan adegan {i + 1}" bind:value={a.judul} /><input maxlength="100" placeholder="Keterangan, boleh kosong" aria-label="Keterangan adegan {i + 1}" bind:value={a.sub} /><div class="baris"><label class="detik">{angka(a.detik, 1)} detik<input type="range" min="1" max="8" step="0.5" bind:value={a.detik} /></label><button type="button" class="biasa kecil" aria-label="Naikkan adegan {i + 1}" disabled={i === 0} onclick={() => pindah(i, -1)}><Naik size={14} /></button><button type="button" class="biasa kecil" aria-label="Turunkan adegan {i + 1}" disabled={i === d.adegan.length - 1} onclick={() => pindah(i, 1)}><Turun size={14} /></button><button type="button" class="bahaya kecil" aria-label="Hapus adegan {i + 1}" onclick={() => d.adegan.splice(i, 1)}><Hapus size={14} /></button></div></div></li>{/each}</ol>{:else}<p class="catat">Tiga sampai lima foto sudah cukup. Taruh yang paling menarik di depan, karena orang memutuskan dalam dua detik pertama.</p>{/if}
		</section>
		<section class="kartu isi"><h2>Tampilan</h2><div class="pilihan" role="group" aria-label="Tata letak">{#each TATA.filter(([k]) => k !== 'promo') as [k, n] (k)}<button type="button" aria-pressed={d.tata === k} onclick={() => (d.tata = k)}>{n}</button>{/each}</div>
			<label class="kolom">Pergantian adegan<select bind:value={d.alih}><option value="halus">Memudar halus</option><option value="geser">Bergeser</option><option value="potong">Langsung</option></select></label><Warna bind:d /><label class="kolom">Nama usaha<input maxlength="40" bind:value={d.merek} /></label></section>
		<section class="kartu isi"><label class="centang"><input type="checkbox" bind:checked={d.penutup.aktif} /><b>Adegan penutup berisi ajakan</b></label>{#if d.penutup.aktif}<label class="kolom">Judul<input maxlength="60" bind:value={d.penutup.judul} /></label><div class="dua rapat2"><label class="kolom">Harga<input maxlength="24" bind:value={d.penutup.harga} /></label><label class="kolom">Tombol<input maxlength="24" bind:value={d.penutup.tombol} /></label></div>{/if}</section>
		<section class="kartu isi"><h2>Musik</h2>{#if d.musik}<div class="baris"><span class="nama">{d.namaMusik}</span><button type="button" class="biasa kecil" onclick={() => { henti(); d.musik = null; }}>Lepas</button></div><label class="geser1">Keras suara<input type="range" min="5" max="100" bind:value={d.keras} /></label><label class="centang"><input type="checkbox" bind:checked={hakMusik} /><span>Saya punya izin memakai musik ini untuk iklan. Lagu terkenal tanpa lisensi bisa membuat iklan ditolak.</span></label>
			{:else}<p class="catat">Boleh kosong. Kebanyakan iklan ditonton tanpa suara.</p><input type="file" accept="audio/*" aria-label="Berkas musik" onchange={(e) => { musik(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} />{/if}</section>
		<section class="kartu isi"><h2 class="ikon"><Kilau size={16} />Video AI</h2>
			{#if !data.ai.video.aktif}<p class="catat">Belum diaktifkan di server ini karena biayanya per video cukup besar. Pembuat video di atas tidak memakai AI dan bebas dipakai.</p>
			{:else if !data.ai.video.batas}<p class="catat">Video AI belum termasuk di paketmu.</p>
			{:else}<p class="catat">AI menggerakkan satu fotomu menjadi klip pendek. Fotonya dikirim ke layanan AI Google. Sisa jatah bulan ini {data.ai.video.sisa} dari {data.ai.video.batas}.</p>
				{#if d.adegan.length > 1}<label class="kolom">Foto dari adegan<select bind:value={aiFoto}>{#each d.adegan as a, i (a.id)}<option value={i}>{i + 1}. {a.judul || 'tanpa tulisan'}</option>{/each}</select></label>{/if}<label class="kolom">Gerakan yang diinginkan<input maxlength="200" bind:value={aiCatatan} placeholder="Misalnya: uap naik perlahan, kamera mendekat" /></label>
				{#if aiId}<p class="kabar"><span>Sedang dibuat, sudah {Math.max(0, Math.round((kini - aiMulai) / 60000))} menit. Kamu boleh menutup halaman ini; hasilnya masuk ke Pustaka.</span></p>{:else}<button type="button" class="utama" disabled={!d.adegan.length || !!sibuk || !data.ai.video.sisa || data.ai.video.penuh} onclick={mulaiAI}>{sibuk === 'ai' ? 'Mengirim…' : 'Buat video AI'}</button>{/if}{/if}
		</section>
	</div>
</div>

<style>
	.putar { display: grid; grid-template-columns: auto minmax(0, 1fr) auto; gap: 11px; align-items: center; width: 100%; max-width: 460px; } .maju { display: grid; gap: 8px; justify-items: center; width: 100%; max-width: 360px; } progress { width: 100%; height: 8px; accent-color: var(--utama); } .jadi { display: grid; justify-items: center; gap: 9px; width: 100%; border-top: 1px solid var(--kisi); padding-top: 14px; } video { max-width: 100%; max-height: 380px; border-radius: 10px; background: #000; }
	.adegan { list-style: none; margin: 0; padding: 0; display: grid; gap: 12px; } .adegan li { display: grid; grid-template-columns: 74px minmax(0, 1fr); gap: 12px; padding-top: 12px; border-top: 1px solid var(--kisi); } .kecilan { height: 92px; border-radius: 9px; overflow: hidden; background: var(--jalur); } .kecilan :global(canvas) { width: 100%; height: 100%; object-fit: cover; border-radius: 0; box-shadow: none; } .tulis { display: grid; gap: 7px; } .detik { flex: 1; min-width: 90px; font-size: 12.5px; color: var(--pudar); } .geser1 { font-size: 13px; font-weight: 600; } .nama { font-size: 13.5px; overflow-wrap: anywhere; flex: 1; } .ikon { display: flex; align-items: center; gap: 7px; } .rapat2 { gap: 12px; }
</style>
