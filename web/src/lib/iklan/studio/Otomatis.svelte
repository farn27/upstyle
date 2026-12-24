<script>
	import { invalidate } from '$app/navigation';
	import { onMount, untrack } from 'svelte';
	import Beres from 'lucide-svelte/icons/circle-check';
	import Kilau from 'lucide-svelte/icons/sparkles';
	import Tunggu from 'lucide-svelte/icons/loader-circle';
	import Awas from 'lucide-svelte/icons/triangle-alert';
	import Unduh from 'lucide-svelte/icons/download';
	import { angka } from '$lib/landing/analisis/hitung.js';
	import { periksaTeks } from '../teks.js';
	import { UKURAN, gambarIklan, jadiBerkas, kecilkan, muatGambar, namaBerkas, panggilApi, siapkanHuruf, unduh } from './kanvas.js';
	import { Klip } from './klip.js';
	import { paletDari, potongTengah, rapikanAsli, susunPaket } from './otomatis.js';
	import { buatVideo } from './video.js';
	import PilihFoto from './PilihFoto.svelte';
	import Pratinjau from './Pratinjau.svelte';

	/** @type {{ data: any, d: any, kabar: (k: { pesan?: string, error?: string } | null) => void, kefoto: (v: any) => void, kevideo: (v: any) => void }} */
	let { data, d = $bindable(), kabar, kefoto, kevideo } = $props();
	/** @typedef {{ n: string, s: 'jalan' | 'beres' | 'gagal' | 'nanti', ket?: string }} Langkah */
	let langkah = $state(/** @type {Langkah[]} */ ([])), sibuk = $state(''), ukuran = $state('4:5'), maju = $state(0), ulang = $state(-1), disalin = $state(false), tersimpan = $state(false);
	let film = $state.raw(/** @type {any} */ (null)), jamKlip = 0;
	/** @type {AbortController | null} */ let batal = null;
	/** @type {Klip | null} */ let klip = null;
	const ai = $derived(data.ai.foto.aktif && !data.ai.foto.penuh ? Math.min(3, data.ai.foto.sisa) : 0), bisaKlip = $derived(data.ai.video.aktif && data.ai.video.sisa > 0 && !data.ai.video.penuh);
	const u = $derived(UKURAN.find((x) => x[0] === ukuran) || UKURAN[0]), jumlah = $derived(Math.min(d.jumlah, ai));
	const kecil = $derived(d.asli ? kecilkan(d.asli, 400).toDataURL('image/jpeg', 0.8) : ''), catatanIklan = $derived(d.hasil?.konsep.iklan ? periksaTeks(`${d.hasil.konsep.iklan.judul}. ${d.hasil.konsep.iklan.teks}`) : []);

	const pakai = (/** @type {HTMLImageElement} */ g, /** @type {any} */ i) => { d.asli = kecilkan(g, 2200); d.produk = i.produk?.id || ''; if (i.produk) { d.nama = i.produk.nama; d.harga = i.produk.harga ? String(i.produk.harga) : ''; } kabar(null); };
	const alamat = (/** @type {number} */ id) => `/api/iklan/media?unit=${encodeURIComponent(data.unit.slug)}&isi=${id}`;
	const formulir = (/** @type {Record<string, any>} */ isi) => { const f = new FormData(); f.set('unit', data.unit.slug); for (const [k, v] of Object.entries(isi)) v instanceof Blob ? f.set(k, v, 'produk.jpg') : f.set(k, String(v ?? '')); return f; };
	const pesan = (/** @type {unknown} */ e) => /** @type {Error} */ (e).message;
	const cek = () => { if (batal?.signal.aborted) throw new DOMException('Dibatalkan', 'AbortError'); };
	const lupakanFilm = () => { if (film) URL.revokeObjectURL(film.url); film = null; };
	const hentikanKlip = () => { clearInterval(jamKlip); klip?.tutup(); klip = null; };
	/** @param {any} konsep @param {Blob} berkas @param {number} i */
	async function satuFoto(konsep, berkas, i) { const l = konsep.latar[i % konsep.latar.length], m = await panggilApi('/api/iklan/ai', formulir({ apa: 'foto', foto: berkas, latar: l.kunci, rasio: '4:5', ruang: 1, catatan: [konsep.hiasan, d.catatan].filter(Boolean).join('. ') })), g = kecilkan(await muatGambar(alamat(m.id)), 1600); return { gambar: g, bening: false, asli: g, setelan: {}, latar: l.nama }; }
	const susunUlang = (/** @type {any} */ h) => susunPaket(h.konsep, h.bahan, { merek: data.unit.namaUnit, palet: h.palet });
	/** @param {any} rancangan */
	async function rakitVideo(rancangan) { maju = 0; const h = await buatVideo(rancangan, { lebar: 720, tinggi: 1280, muat: true, batal: /** @type {AbortController} */ (batal).signal, kemajuan: (n) => (maju = n) }); lupakanFilm(); film = { ...h, url: URL.createObjectURL(h.berkas), detik: rancangan.adegan.reduce((/** @type {number} */ n, /** @type {any} */ a) => n + a.detik, 0) + rancangan.penutup.detik }; }

	async function mulai() {
		batal?.abort(); batal = new AbortController(); hentikanKlip(); lupakanFilm(); kabar(null); d.hasil = null; tersimpan = false; sibuk = 'buat';
		const n = jumlah, mauKlip = d.klip && bisaKlip;
		langkah = [{ n: 'Mengenali produk dan menulis teks', s: 'jalan' }, ...(n ? Array.from({ length: n }, (_, i) => /** @type {Langkah} */ ({ n: `Foto AI ${i + 1}`, s: 'nanti' })) : [/** @type {Langkah} */ ({ n: 'Merapikan foto aslimu', s: 'nanti' })]), { n: 'Merakit video', s: 'nanti' }, ...(mauKlip ? [/** @type {Langkah} */ ({ n: 'Klip AI untuk pembuka video', s: 'nanti' })] : [])];
		const v = n ? n + 1 : 2;
		try {
			const berkas = await jadiBerkas(kecilkan(d.asli, 1536)), konsep = await panggilApi('/api/iklan/ai', formulir({ apa: 'konsep', foto: berkas, produk: d.produk, nama: d.nama, harga: String(d.harga).replace(/\D/g, ''), cerita: d.cerita, promo: d.promo, gaya: d.gaya })); cek();
			Object.assign(langkah[0], { s: 'beres', ket: konsep.catatan || (konsep.dilihat ? `Dikenali sebagai ${konsep.nama}` : 'Memakai nama produk yang kamu tulis') });
			/** @type {any[]} */ let bahan = [];
			if (n) bahan = (await Promise.all(Array.from({ length: n }, async (_, i) => { langkah[i + 1].s = 'jalan'; try { const b = await satuFoto(konsep, berkas, i); Object.assign(langkah[i + 1], { s: 'beres', ket: b.latar }); return b; } catch (e) { Object.assign(langkah[i + 1], { s: 'gagal', ket: pesan(e) }); return null; } }))).filter(Boolean);
			cek(); const memakaiAI = bahan.length > 0;
			if (!memakaiAI) { bahan = [rapikanAsli(d.asli)]; if (!n) Object.assign(langkah[1], { s: 'beres', ket: bahan[0].bening ? 'Cahaya diratakan dan latar polosnya dihapus' : 'Cahaya diratakan' }); }
			const c = kecilkan(d.asli, 240), palet = paletDari(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')).getImageData(0, 0, c.width, c.height).data);
			const h = { konsep, bahan, palet, memakaiAI, berkas }; d.hasil = { ...h, ...susunUlang(h) };
			if (n) invalidate('iklan:media');
			langkah[v].s = 'jalan'; await siapkanHuruf('Manrope');
			try { await rakitVideo(d.hasil.video); Object.assign(langkah[v], { s: 'beres', ket: `${angka(film.detik, 0)} detik, tegak untuk Reels dan TikTok` }); } catch (e) { if (/** @type {Error} */ (e).name === 'AbortError') throw e; Object.assign(langkah[v], { s: 'gagal', ket: pesan(e) }); }
			if (mauKlip) await mulaiKlip(v + 1);
		} catch (e) { if (/** @type {Error} */ (e).name !== 'AbortError') kabar({ error: pesan(e) }); for (const l of langkah) if (l.s === 'jalan' || l.s === 'nanti') Object.assign(l, { s: 'gagal', ket: /** @type {Error} */ (e).name === 'AbortError' ? 'Dibatalkan' : 'Tidak dikerjakan' }); }
		sibuk = '';
	}
	/** Klip butuh beberapa menit, jadi video dari foto diberikan dulu lalu diganti begitu klipnya siap. @param {number} i */
	async function mulaiKlip(i) {
		const l = langkah[i], h = d.hasil, sinyal = batal; l.s = 'jalan'; l.ket = 'Biasanya beberapa menit. Hasil lainnya sudah bisa dipakai.';
		try {
			const { id } = await panggilApi('/api/iklan/ai', formulir({ apa: 'video', foto: await jadiBerkas(potongTengah(h.bahan[0].asli, 9 / 16)), rasio: '9:16', catatan: h.konsep.hiasan })); invalidate('iklan:media');
			let sedang = false;
			jamKlip = window.setInterval(async () => {
				if (sedang) return; if (sinyal?.signal.aborted) return clearInterval(jamKlip); sedang = true;
				try {
					const s = await panggilApi(`/api/iklan/ai?unit=${encodeURIComponent(data.unit.slug)}&id=${id}`).catch(() => ({ status: 'proses' }));
					if (s.status === 'proses') return;
					clearInterval(jamKlip);
					if (s.status !== 'jadi' || !s.media) return void Object.assign(l, { s: 'gagal', ket: 'Klipnya gagal dibuat. Jatahmu tidak berkurang, dan video dari foto tetap bisa dipakai.' });
					invalidate('iklan:media'); while (sibuk) await new Promise((y) => setTimeout(y, 400));
					if (sinyal?.signal.aborted || d.hasil !== h) return;
					sibuk = 'klip'; l.ket = 'Klip siap, sedang digabungkan';
					try {
						const r = await fetch(s.media.url); if (!r.ok) throw 0; const k = await Klip.buka(await r.blob()); klip = k;
						const a = d.hasil.video.adegan; d.hasil.video.adegan = [{ ...a[0], klip: k, gambar: k.kanvas, zoom: 1, detik: Math.max(2, Math.min(4.5, k.lama)) }, ...a.slice(1)];
						await rakitVideo(d.hasil.video); tersimpan = false; Object.assign(l, { s: 'beres', ket: 'Sudah menjadi pembuka videomu' });
					} catch { Object.assign(l, { s: 'gagal', ket: 'Klipnya tersimpan di Pustaka, tetapi tidak bisa digabungkan di peramban ini.' }); }
					sibuk = '';
				} finally { sedang = false; }
			}, 8000);
		} catch (e) { Object.assign(l, { s: 'gagal', ket: pesan(e) }); }
	}
	async function buatUlang(/** @type {number} */ i) {
		const h = d.hasil; sibuk = 'ulang'; ulang = i; kabar(null);
		try { const b = await satuFoto(h.konsep, h.berkas, i); if (h.memakaiAI && h.bahan.length > i) h.bahan[i] = b; Object.assign(h.foto[i], { gambar: b.gambar, asli: b.asli, bening: false, setelan: {}, tata: ['penuh', 'panel', 'majalah'][i % 3] }); tersimpan = false; invalidate('iklan:media');
			const a = h.video.adegan[i]; if (h.memakaiAI && a && film) { if (batal?.signal.aborted) batal = new AbortController(); if (!a.klip) a.gambar = b.gambar; await rakitVideo(h.video); } } catch (e) { kabar({ error: pesan(e) }); }
		sibuk = ''; ulang = -1;
	}
	const berkasFoto = async (/** @type {any} */ x) => { await siapkanHuruf(x.huruf); const k = document.createElement('canvas'); k.width = u[2]; k.height = u[3]; gambarIklan(/** @type {CanvasRenderingContext2D} */ (k.getContext('2d')), u[2], u[3], x); return jadiBerkas(k); };
	const kerja = async (/** @type {string} */ apa, /** @type {() => Promise<void>} */ f) => { sibuk = apa; kabar(null); try { await f(); } catch (e) { kabar({ error: pesan(e) }); } sibuk = ''; };
	const nama = $derived(namaBerkas(d.hasil?.konsep.nama || 'iklan'));
	const unduhSemua = () => kerja('unduh', async () => { for (const [i, x] of d.hasil.foto.entries()) { unduh(await berkasFoto(x), `${nama}-${i + 1}-${u[2]}x${u[3]}.jpg`); await new Promise((r) => setTimeout(r, 400)); } if (film) unduh(film.berkas, `${nama}-video.${film.akhiran}`); });
	const simpan = () => kerja('simpan', async () => {
		const kirim = async (/** @type {Blob} */ b, /** @type {string} */ n, /** @type {Record<string, any>} */ isi) => { const f = new FormData(); f.set('unit', data.unit.slug); f.set('berkas', b, n); for (const [k, v] of Object.entries(isi)) f.set(k, String(v)); await panggilApi('/api/iklan/media', f); };
		for (const x of d.hasil.foto) await kirim(await berkasFoto(x), 'iklan.jpg', { judul: `${x.judul} ${u[0]}`, asal: 'studio' });
		const muat = film && film.berkas.size <= 4 * 1024 * 1024; if (muat) await kirim(film.berkas, `video.${film.akhiran}`, { judul: `${d.hasil.konsep.nama} 9:16`, asal: 'studio', lebar: 720, tinggi: 1280, detik: Math.round(film.detik) });
		await invalidate('iklan:media'); tersimpan = true; kabar({ pesan: film && !muat ? 'Fotonya tersimpan. Videonya lebih dari 4 MB, jadi unduh saja.' : 'Semua tersimpan di Pustaka dan siap dipakai untuk iklan.' });
	});
	async function salin() { try { await navigator.clipboard.writeText(`${d.hasil.konsep.iklan.judul}\n\n${d.hasil.konsep.iklan.teks}`); disalin = true; setTimeout(() => (disalin = false), 1800); } catch { kabar({ error: 'Peramban menolak menyalin. Pilih teksnya lalu salin sendiri.' }); } }
	onMount(() => () => { batal?.abort(); hentikanKlip(); untrack(lupakanFilm); });
</script>

<div class="studio" class:kosong={!langkah.length}>
	<div class="kartu isi utamanya">
		{#if !langkah.length}<div class="awal"><Kilau size={26} /><h2>Satu foto jadi satu paket iklan</h2><p>Unggah foto produkmu. AI mengenali produknya, menulis teksnya, membuat tiga foto iklan, dan merakit satu video tegak.</p></div>
		{:else}
			<ol class="langkah" aria-live="polite">{#each langkah as l (l.n)}<li class={l.s}><span class="tanda" aria-hidden="true">{#if l.s === 'beres'}<Beres size={18} />{:else if l.s === 'gagal'}<Awas size={18} />{:else if l.s === 'jalan'}<Tunggu size={18} />{:else}<i></i>{/if}</span><div><b>{l.n}{l.s === 'jalan' && l.n === 'Merakit video' ? ` ${Math.round(maju * 100)}%` : ''}</b>{#if l.ket}<small>{l.ket}</small>{/if}</div></li>{/each}</ol>
			{#if sibuk === 'buat'}<button type="button" class="biasa kecil batal" onclick={() => batal?.abort()}>Batalkan</button>{/if}
		{/if}
		{#if d.hasil}
			<div class="kepala"><h2>Foto iklan</h2><div class="ganti" role="group" aria-label="Ukuran foto">{#each UKURAN as [k, n] (k)}<button type="button" aria-pressed={ukuran === k} onclick={() => { ukuran = k; tersimpan = false; }}>{n}</button>{/each}</div></div>
			<div class="petak" class:lebar={ukuran === '1.91:1'}>{#each d.hasil.foto as x, i (i)}<figure><Pratinjau desain={x} ukuran={u} label="Foto iklan {i + 1}: {x.judul}" /><figcaption class="baris"><button type="button" class="biasa kecil" aria-label="Unduh foto {i + 1}" onclick={() => kerja('unduh', async () => unduh(await berkasFoto(x), `${nama}-${i + 1}-${u[2]}x${u[3]}.jpg`))}><Unduh size={14} /></button><button type="button" class="biasa kecil" onclick={() => kefoto({ ...x, ukuran, nama: d.hasil.konsep.nama })}>Ubah</button>{#if ai}<button type="button" class="biasa kecil" disabled={!!sibuk} onclick={() => buatUlang(i)}>{ulang === i ? 'Membuat…' : d.hasil.memakaiAI ? 'Foto lain' : 'Pakai AI'}</button>{/if}</figcaption></figure>{/each}</div>
			{#if d.hasil.memakaiAI}<p class="catat">Periksa bentuk, warna, dan tulisan di kemasannya sebelum dipakai. AI kadang mengubah detail kecil, dan iklan harus sesuai barang aslinya.</p>{/if}
			{#if film}<h2>Video iklan</h2><div class="film">
				<!-- svelte-ignore a11y_media_has_caption -->
				<video src={film.url} controls playsinline></video>
				<div class="isi"><p class="catat">{film.akhiran.toUpperCase()}, {angka(film.detik, 0)} detik, {angka(film.berkas.size / 1048576, 1)} MB.{sibuk === 'klip' ? ` Menggabungkan klip AI ${Math.round(maju * 100)}%.` : ''}</p>{#if !film.h264}<p class="turun catat">Peramban ini hanya bisa membuat WebM, yang sering ditolak Meta dan TikTok. Buka halaman ini di Chrome atau Edge untuk MP4.</p>{/if}<div class="baris"><button type="button" class="biasa" onclick={() => unduh(film.berkas, `${nama}-video.${film.akhiran}`)}><Unduh size={15} />Unduh</button><button type="button" class="biasa" disabled={sibuk === 'klip'} onclick={() => kevideo(d.hasil.video)}>Ubah atau beri musik</button></div></div>
			</div>{/if}
			{#if d.hasil.konsep.iklan}<h2>Teks iklan</h2><div class="teks"><b>{d.hasil.konsep.iklan.judul}</b><p>{d.hasil.konsep.iklan.teks}</p>{#each catatanIklan as c (c)}<p class="turun catat">{c}</p>{/each}<button type="button" class="biasa kecil" onclick={salin}>{disalin ? 'Tersalin' : 'Salin teks'}</button></div>{/if}
			<div class="baris akhir"><button type="button" class="utama" disabled={!!sibuk || tersimpan} onclick={simpan}>{sibuk === 'simpan' ? 'Menyimpan…' : tersimpan ? 'Sudah tersimpan' : 'Simpan semua ke Pustaka'}</button><button type="button" class="biasa" disabled={!!sibuk} onclick={unduhSemua}>Unduh semua</button>{#if tersimpan}<a class="biasa" href="/ecommerce/{data.unit.slug}/iklan/buat">Jadikan iklan Meta</a>{/if}</div>
		{/if}
	</div>
	<div class="atur">
		<section class="kartu isi"><h2>Foto produk</h2>{#if d.asli}<img class="asal" src={kecil} alt="Foto produk yang dipilih" />{/if}<PilihFoto {data} onpilih={pakai} ket="Baru dikirim ke AI saat kamu menekan Buatkan iklannya." /><p class="catat">Paling bagus: satu produk, terang, tidak terpotong, dan tidak buram.</p></section>
		<section class="kartu isi"><h2>Tentang produknya</h2>
			<label class="kolom">Nama produk<input maxlength="60" bind:value={d.nama} placeholder="Boleh kosong, AI mengenali dari foto" /></label>
			<div class="dua rapat2"><label class="kolom">Harga<input inputmode="numeric" maxlength="14" bind:value={d.harga} placeholder="15000" /></label><label class="kolom">Gaya tulisan<select bind:value={d.gaya}><option value="santai">Santai dan akrab</option><option value="rapi">Rapi dan profesional</option><option value="semangat">Bersemangat</option></select></label></div>
			<label class="kolom">Apa yang membuatnya beda<textarea rows="2" maxlength="600" bind:value={d.cerita} placeholder="Misalnya: diseduh tiap pagi, gulanya bisa diatur"></textarea><small>Makin jelas, makin kuat tulisannya. AI tidak boleh mengarang fakta.</small></label>
			<label class="kolom">Promo<input maxlength="160" bind:value={d.promo} placeholder="Boleh kosong" /></label>
		</section>
		<section class="kartu isi"><h2 class="ikon"><Kilau size={16} />Pemakaian AI</h2>
			{#if ai}<label class="kolom">Foto AI<select bind:value={d.jumlah}>{#each [3, 2, 1, 0].filter((x) => x <= ai) as x (x)}<option value={x}>{x ? `${x} foto` : 'Tidak, pakai foto asliku'}</option>{/each}</select><small>Sisa jatah bulan ini {data.ai.foto.sisa} dari {data.ai.foto.batas}.</small></label>
			{:else}<p class="catat">{data.ai.foto.aktif ? 'Jatah foto AI bulan ini habis' : 'Foto AI belum diaktifkan di server ini'}, jadi iklannya memakai foto aslimu yang dirapikan otomatis.</p>{/if}
			{#if jumlah}<label class="kolom">Suasana yang diinginkan<input maxlength="80" bind:value={d.catatan} placeholder="Boleh kosong, misalnya: suasana pagi" /></label>{/if}
			{#if bisaKlip}<label class="centang"><input type="checkbox" bind:checked={d.klip} /><span>Tambahkan klip AI yang bergerak<small class="catat blok">Memakai 1 dari {data.ai.video.sisa} jatah video AI, dan butuh beberapa menit.</small></span></label>{/if}
			<button type="button" class="utama" disabled={!d.asli || !!sibuk} onclick={mulai}>{sibuk === 'buat' ? 'Sedang dibuat…' : d.hasil ? 'Buat paket baru' : 'Buatkan iklannya'}</button>
			<p class="catat">Fotonya dikirim ke layanan AI{jumlah || (d.klip && bisaKlip) ? ' Groq dan Google' : ' Groq'} untuk diolah.</p>
		</section>
	</div>
</div>

<style>
	.utamanya { align-content: start; gap: 16px; } .awal { display: grid; justify-items: center; align-content: center; text-align: center; gap: 8px; min-height: 380px; color: var(--pudar); } .awal h2 { font-size: 19px; color: var(--teks); } .awal p { max-width: 44ch; line-height: 1.6; font-size: 14.5px; }
	.langkah { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; } .langkah li { display: grid; grid-template-columns: 22px minmax(0, 1fr); gap: 10px; font-size: 14px; } .langkah small { display: block; font-size: 12.5px; color: var(--pudar); line-height: 1.5; } .tanda { display: grid; place-items: center; height: 21px; color: var(--pudar); } .tanda i { width: 9px; height: 9px; border-radius: 50%; border: 1.5px solid var(--tepi); } .nanti b { color: var(--pudar); font-weight: 500; } .beres .tanda { color: var(--baik); } .gagal .tanda { color: var(--buruk); } .jalan .tanda :global(svg) { animation: putar 1s linear infinite; } @keyframes putar { to { transform: rotate(360deg); } } @media (prefers-reduced-motion: reduce) { .jalan .tanda :global(svg) { animation: none; } } .batal { justify-self: start; }
	.kepala { display: flex; justify-content: space-between; align-items: center; gap: 10px 16px; flex-wrap: wrap; border-top: 1px solid var(--kisi); padding-top: 16px; } .petak { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 14px; } .petak.lebar { grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); } figure { margin: 0; display: grid; gap: 9px; align-content: start; min-width: 0; } figcaption { flex-wrap: wrap; }
	.film { display: grid; grid-template-columns: minmax(0, 250px) minmax(0, 1fr); gap: 16px; align-items: center; } video { width: 100%; border-radius: 10px; background: #000; aspect-ratio: 9/16; } .teks { display: grid; gap: 7px; justify-items: start; font-size: 14.5px; line-height: 1.6; background: var(--redam); border-radius: 11px; padding: 14px 16px; } .akhir { border-top: 1px solid var(--kisi); padding-top: 16px; } .asal { width: 100%; max-height: 220px; object-fit: contain; border-radius: 10px; background: var(--jalur); }
	.ikon { display: flex; align-items: center; gap: 7px; } .blok { display: block; } .rapat2 { gap: 12px; } @media (max-width: 560px) { .film { grid-template-columns: minmax(0, 1fr); } .film video { max-width: 260px; justify-self: center; } .petak:not(.lebar) { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
	@media (max-width: 960px) { .kosong .utamanya { order: 2; } .awal { min-height: 0; padding: 20px 0; } }
</style>
