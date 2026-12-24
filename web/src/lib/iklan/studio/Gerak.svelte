<script>
	import { invalidate } from '$app/navigation';
	import { onMount } from 'svelte';
	import Jalan from 'lucide-svelte/icons/play';
	import Jeda from 'lucide-svelte/icons/pause';
	import Bunyi from 'lucide-svelte/icons/volume-2';
	import Bisu from 'lucide-svelte/icons/volume-x';
	import Unduh from 'lucide-svelte/icons/download';
	import { angka } from '$lib/landing/analisis/hitung.js';
	import { GAYA, detikKlip, gambarGerak, lamaGerak } from './gerak.js';
	import { siapkanHurufGerak } from './huruf.js';
	import { namaBerkas, panggilApi, unduh } from './kanvas.js';
	import { buatLagu } from './lagu.js';
	import { jadikanBahan } from './siapkan.js';
	import { kodekan, potongMusik } from './video.js';
	import { warnaProduk } from './warna.js';

	/** Pemutar dan pengubah iklan bergerak. Diputar langsung dari kanvas; berkas MP4 baru dibuat saat diminta. */
	/** @type {{ data: any, g: import('./siapkan.js').Gerakan, kabar: (k: { pesan?: string, error?: string } | null) => void }} */
	let { data, g = $bindable(), kabar } = $props();
	const UKURAN = /** @type {[string, string, number][]} */ ([['9:16', 'Reels, TikTok', 1920], ['4:5', 'Feed', 1350], ['1:1', 'Persegi', 1080]]), KOLOM = /** @type {[keyof import('./gerak.js').Naskah, string, number][]} */ ([['kait', 'Pembuka', 40], ['nama', 'Nama produk', 40], ['isi', 'Alasan membeli', 50], ['sub', 'Penjelas', 70], ['ajak', 'Dorongan', 34], ['tutup', 'Penutup', 40], ['harga', 'Harga', 20], ['coret', 'Harga coret', 20], ['tombol', 'Tombol', 24], ['merek', 'Nama usaha', 40]]);
	/** @type {HTMLCanvasElement} */ let kanvas;
	let t = $state(0), main = $state(false), bunyi = $state(false), sibuk = $state(''), maju = $state(0), siap = $state(false), selesai = $state(/** @type {any} */ (null));
	let lagu = $state.raw(/** @type {AudioBuffer | null} */ (null));
	/** @type {AudioContext | null} */
	let ac = null;
	/** @type {AudioBufferSourceNode | null} */
	let sumber = null;
	/** @type {AbortController | null} */
	let batal = null;
	let bingkai = 0, mutu = 3, awal = 0, lambat = 0, klipSibuk = false;
	const bahan = $derived(jadikanBahan(g)), lama = $derived(lamaGerak(g.gaya)), u = $derived(UKURAN.find((x) => x[0] === g.ukuran) || UKURAN[0]), warna = $derived(g.produk ? warnaProduk(g.produk.sifat, g.gaya) : []), nama = $derived(namaBerkas(g.naskah.nama || 'iklan'));
	const lebar = 540, tinggi = $derived(Math.round((lebar * u[2]) / 1080));

	const suaraJadi = async () => (g.suara === 'tanpa' ? null : g.suara === 'sendiri' ? (g.musik ? potongMusik(g.musik, lama, 0.9) : null) : buatLagu(g.gaya, g.benih));
	$effect(() => { void [g.gaya, g.benih, g.suara, g.musik]; let hidup = true; lagu = null; suaraJadi().then((b) => { if (!hidup) return; lagu = b; if (main && bunyi) mulai(t); }).catch(() => hidup && kabar({ error: 'Musiknya gagal dibuat di peramban ini. Videonya tetap bisa dibuat tanpa suara.' })); return () => { hidup = false; }; });
	$effect(() => { void [bahan, tinggi, siap]; if (!main) lukis(t); });
	$effect(() => { void [bahan, g.ukuran, g.suara, g.benih, g.musik]; selesai = null; });

	/** @param {number} s */
	function lukis(s) { if (!kanvas || !siap || !g.produk) return; if (kanvas.width !== lebar || kanvas.height !== tinggi) { kanvas.width = lebar; kanvas.height = tinggi; } const k = detikKlip(bahan, s); if (k !== null && !klipSibuk) { klipSibuk = true; g.klip?.ke(k).catch(() => {}).finally(() => (klipSibuk = false)); } gambarGerak(/** @type {CanvasRenderingContext2D} */ (kanvas.getContext('2d')), lebar, tinggi, bahan, Math.min(s, lama - 0.001), mutu); }
	const kini = () => (sumber && ac ? ac.currentTime : performance.now() / 1000) - awal;
	function diam() { cancelAnimationFrame(bingkai); try { sumber?.stop(); } catch { /* belum sempat berbunyi */ } sumber = null; main = false; }
	/** @param {number} dari */
	function mulai(dari) {
		diam(); if (!siap) return; t = dari >= lama - 0.05 ? 0 : dari;
		if (bunyi && lagu) { ac ??= new AudioContext(); ac.resume(); sumber = ac.createBufferSource(); sumber.buffer = lagu; sumber.loop = true; sumber.connect(ac.destination); sumber.start(0, t); awal = ac.currentTime - t; } else awal = performance.now() / 1000 - t;
		main = true; const satu = () => { if (!main) return; const a = performance.now(); t = kini() % lama; lukis(t); lambat = lambat * 0.9 + (performance.now() - a) * 0.1; if (lambat > 26 && mutu > 1) { mutu--; lambat = 0; } bingkai = requestAnimationFrame(satu); }; bingkai = requestAnimationFrame(satu);
	}
	const suara = () => { bunyi = !bunyi; mulai(t); };
	onMount(() => {
		siapkanHurufGerak().then(() => { siap = true; if (!matchMedia('(prefers-reduced-motion: reduce)').matches) mulai(0); else { t = 3; lukis(3); } });
		const j = new IntersectionObserver(([x]) => { if (!x.isIntersecting && main && (!bunyi || !kanvas.offsetParent)) { diam(); terjeda = !bunyi; } else if (x.isIntersecting && terjeda && !sibuk) { terjeda = false; mulai(t); } }); j.observe(kanvas);
		const sembunyi = () => { if (document.hidden && main) diam(); }; document.addEventListener('visibilitychange', sembunyi);
		return () => { diam(); batal?.abort(); j.disconnect(); document.removeEventListener('visibilitychange', sembunyi); ac?.close(); };
	});
	let terjeda = false;

	/** @param {number} W @param {boolean} muat */
	async function buat(W, muat) { const b = bahan, d = lama; diam(); terjeda = false; batal = new AbortController(); maju = 0; return kodekan({ detik: d, suara: await suaraJadi(), sebelum: async (s) => { const k = detikKlip(b, s); if (k !== null) await b.klip?.ke(k); }, gambar: (c, w, h, s) => gambarGerak(c, w, h, b, s, 7) }, { lebar: W, tinggi: Math.round((W * u[2]) / 1080 / 2) * 2, muat, laju: 8_000_000, batal: batal.signal, kemajuan: (n) => (maju = n) }); }
	/** @param {string} apa @param {() => Promise<void>} f */
	async function kerja(apa, f) { sibuk = apa; kabar(null); try { await f(); } catch (e) { if (/** @type {Error} */ (e).name !== 'AbortError') kabar({ error: /** @type {Error} */ (e).message }); } sibuk = ''; }
	const unduhMp4 = () => kerja('unduh', async () => { selesai ??= await buat(1080, false); unduh(selesai.berkas, `${nama}-${g.ukuran.replace(':', 'x')}.${selesai.akhiran}`); });
	/** Versi 720 piksel yang muat di Pustaka. */
	export async function simpan() { const h = await buat(720, true), f = new FormData(); f.set('unit', data.unit.slug); f.set('berkas', h.berkas, `video.${h.akhiran}`); f.set('judul', `${g.naskah.nama || 'Video iklan'} ${g.ukuran}`); f.set('asal', 'studio'); f.set('lebar', '720'); f.set('tinggi', String(Math.round((720 * u[2]) / 1080 / 2) * 2)); f.set('detik', String(Math.round(lama))); await panggilApi('/api/iklan/media', f); await invalidate('iklan:media'); }
	const simpanSendiri = () => kerja('simpan', async () => { await simpan(); kabar({ pesan: 'Video tersimpan di Pustaka.' }); });
	/** @param {File | undefined} f */
	async function lagukan(f) { if (!f) return; if (f.size > 25 * 1024 * 1024) return kabar({ error: 'Lagunya terlalu besar. Paling besar 25 MB.' }); try { const k = new OfflineAudioContext(2, 48000, 48000); g.musik = await k.decodeAudioData(await f.arrayBuffer()); g.namaMusik = f.name; g.suara = 'sendiri'; } catch { kabar({ error: 'Lagu ini tidak bisa dibuka. Pakai MP3, M4A, atau WAV.' }); } }
</script>

<div class="gerak">
	<div class="layar">
		<div class="bingkai" style="aspect-ratio:1080/{u[2]}">
			<canvas bind:this={kanvas} aria-label="Iklan bergerak: {g.naskah.nama}"></canvas>
			<button type="button" class="tutup" class:main aria-label={main ? 'Jeda' : 'Putar'} disabled={!!sibuk || !siap} onclick={() => (main ? diam() : mulai(t))}>{#if main}<Jeda size={26} />{:else}<Jalan size={26} />{/if}</button>
		</div>
		<div class="kendali"><input type="range" min="0" max={lama} step="0.03" bind:value={t} aria-label="Posisi video" disabled={!!sibuk} oninput={() => { diam(); }} /><span class="catat">{angka(t, 1)} / {angka(lama, 1)}</span><button type="button" class="biasa kecil" aria-pressed={bunyi} disabled={!!sibuk || g.suara === 'tanpa'} onclick={suara}>{#if bunyi}<Bunyi size={15} />Suara{:else}<Bisu size={15} />Nyalakan suara{/if}</button></div>
	</div>
	<div class="ubah">
		<div class="kolom">Gaya<div class="gaya" role="group" aria-label="Gaya video">{#each Object.entries(GAYA) as [k, x] (k)}<button type="button" aria-pressed={g.gaya === k} disabled={!!sibuk} onclick={() => { g.gaya = /** @type {any} */ (k); g.warna = 0; mulai(0); }}><b class={k}>{x.nama}</b><small>{x.ket}</small></button>{/each}</div></div>
		<div class="dua">
			<div class="kolom">Warna<div class="palet" role="group" aria-label="Warna video">{#each warna as w, i (i)}<button type="button" aria-label="Pilihan warna {i + 1}" aria-pressed={g.warna === i} disabled={!!sibuk} style="background:linear-gradient(120deg,{w.ladang} 50%,{w.aksen} 50% 78%,{w.gelap} 78%)" onclick={() => (g.warna = i)}></button>{/each}</div></div>
			<div class="kolom">Ukuran<div class="ganti" role="group" aria-label="Ukuran video">{#each UKURAN as [k, n] (k)}<button type="button" title={n} aria-pressed={g.ukuran === k} disabled={!!sibuk} onclick={() => (g.ukuran = k)}>{k}</button>{/each}</div></div>
		</div>
		<div class="kolom">Musik<div class="baris"><select aria-label="Musik" bind:value={g.suara} disabled={!!sibuk}><option value="bawaan">Musik bawaan, bebas hak cipta</option>{#if g.musik}<option value="sendiri">{g.namaMusik}</option>{/if}<option value="tanpa">Tanpa suara</option></select>{#if g.suara === 'bawaan'}<button type="button" class="biasa kecil" disabled={!!sibuk} onclick={() => { g.benih++; bunyi = true; mulai(0); }}>Ganti nada</button>{/if}<label class="biasa kecil unggah">Lagu sendiri<input type="file" accept="audio/*" onchange={(e) => { lagukan(e.currentTarget.files?.[0]); e.currentTarget.value = ''; }} /></label></div>{#if g.suara === 'sendiri'}<small>Pastikan kamu punya izin memakai lagu ini. Meta dan TikTok bisa membisukan atau menolak iklan dengan lagu tanpa izin.</small>{/if}</div>
		<details><summary>Ubah tulisan</summary><div class="tulisan">{#each KOLOM as [k, n, m] (k)}<label class="kolom">{n}<input maxlength={m} bind:value={g.naskah[k]} disabled={!!sibuk} /></label>{/each}</div></details>
		<div class="baris akhir"><button type="button" class="utama" disabled={!!sibuk || !siap} onclick={unduhMp4}><Unduh size={15} />{sibuk === 'unduh' ? `Membuat MP4 ${Math.round(maju * 100)}%` : 'Unduh MP4'}</button><button type="button" class="biasa" disabled={!!sibuk || !siap} onclick={simpanSendiri}>{sibuk === 'simpan' ? `Menyimpan ${Math.round(maju * 100)}%` : 'Simpan ke Pustaka'}</button>{#if sibuk}<button type="button" class="biasa" onclick={() => batal?.abort()}>Batalkan</button>{/if}</div>
		{#if sibuk}<p class="catat">Biarkan halaman ini tetap terbuka sampai selesai.</p>{:else if selesai}<p class="catat">{selesai.akhiran.toUpperCase()}, {angka(selesai.berkas.size / 1048576, 1)} MB, 1080 x {u[2]}.{selesai.h264 ? '' : ' Peramban ini hanya bisa membuat WebM, yang sering ditolak Meta dan TikTok. Buka di Chrome atau Edge untuk MP4.'}{selesai.tanpaSuara ? ' Suaranya tidak bisa dimasukkan di peramban ini.' : ''}</p>{:else}<p class="catat">Dibuat di perangkatmu, 1080 x {u[2]}, tanpa memakai jatah AI.</p>{/if}
		{#if g.produk?.kartu}<p class="turun catat">Produknya sulit dipisahkan dari latar foto ini, jadi fotonya dipakai utuh. Untuk hasil terbaik, pakai foto satu produk yang tidak terpotong dan latarnya tidak ramai.</p>{/if}
	</div>
</div>

<style>
	.gerak { display: grid; grid-template-columns: minmax(0, 320px) minmax(0, 1fr); gap: 22px; align-items: start; } .layar { display: grid; gap: 10px; position: sticky; top: 76px; } .bingkai { position: relative; border-radius: 16px; overflow: hidden; background: #111; box-shadow: 0 18px 44px -20px rgba(0, 0, 0, .45); } canvas { display: block; width: 100%; height: 100%; }
	.tutup { position: absolute; inset: 0; display: grid; place-items: center; background: none; border: 0; color: #fff; cursor: pointer; } .tutup :global(svg) { padding: 17px; box-sizing: content-box; border-radius: 50%; background: rgba(0, 0, 0, .5); transition: opacity .2s; } .tutup.main :global(svg) { opacity: 0; } .tutup.main:hover :global(svg), .tutup.main:focus-visible :global(svg) { opacity: 1; } .tutup:disabled { cursor: default; } .tutup:disabled :global(svg) { opacity: 0; } .tutup:focus-visible { outline: 3px solid #fff; outline-offset: -6px; }
	.kendali { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px 10px; align-items: center; } .kendali button { justify-self: start; } .kendali .catat { font-variant-numeric: tabular-nums; }
	.ubah { display: grid; gap: 16px; min-width: 0; } .gaya { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; } .gaya button { display: grid; gap: 4px; align-content: start; text-align: left; padding: 11px 12px; border: 1px solid var(--tepi); border-radius: 11px; background: var(--muka); color: var(--teks); cursor: pointer; } .gaya button[aria-pressed=true] { border-color: var(--teks); box-shadow: inset 0 0 0 1px var(--teks); } .gaya b { font-size: 19px; line-height: 1.15; font-weight: 400; } .gaya small { font-size: 12px; line-height: 1.4; color: var(--pudar); } .gaya .berani { font-family: Anton, Impact, sans-serif; text-transform: uppercase; } .gaya .elegan { font-family: 'Instrument Serif', Georgia, serif; font-size: 23px; line-height: .95; } .gaya .ceria { font-family: Unbounded, sans-serif; font-weight: 800; font-size: 16px; line-height: 1.35; }
	.dua { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 16px; } .palet { display: flex; gap: 8px; } .palet button { width: 56px; height: 38px; border-radius: 9px; border: 1px solid var(--tepi); cursor: pointer; } .palet button[aria-pressed=true] { outline: 2px solid var(--teks); outline-offset: 2px; } .unggah { position: relative; cursor: pointer; } .unggah input { position: absolute; inset: 0; opacity: 0; cursor: pointer; } .unggah:focus-within { outline: 2px solid var(--teks); outline-offset: 2px; }
	details { border: 1px solid var(--tepi); border-radius: 11px; padding: 0 14px; } summary { padding: 11px 0; cursor: pointer; font-weight: 600; font-size: 14px; } .tulisan { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 12px; padding: 4px 0 14px; } .akhir { flex-wrap: wrap; }
	@media (max-width: 760px) { .gerak { grid-template-columns: minmax(0, 1fr); } .layar { position: static; max-width: 340px; width: 100%; justify-self: center; } } @media (max-width: 420px) { .gaya small { display: none; } .gaya button { padding: 11px 9px; } .gaya b { font-size: 16px; } .gaya .elegan { font-size: 20px; } .gaya .ceria { font-size: 12.5px; } }
</style>
