<script>
	import { invalidate } from '$app/navigation';
	import { onMount } from 'svelte';
	import Beres from 'lucide-svelte/icons/circle-check';
	import Kilau from 'lucide-svelte/icons/sparkles';
	import Tunggu from 'lucide-svelte/icons/loader-circle';
	import Awas from 'lucide-svelte/icons/triangle-alert';
	import Unduh from 'lucide-svelte/icons/download';
	import { rupiah as uang } from '$lib/landing/analisis/hitung.js';
	import { periksaTeks } from '../teks.js';
	import { gambarDesain, siapkanDesain } from './desain.js';
	import { UKURAN, jadiBerkas, kecilkan, muatGambar, namaBerkas, panggilApi, unduh } from './kanvas.js';
	import { Klip } from './klip.js';
	import { cahayaAsli, potongTengah } from './otomatis.js';
	import { bahanFoto, bahanProduk, benihDari, gerakanBaru, susunPoster } from './siapkan.js';
	import { warnaProduk } from './warna.js';
	import Gerak from './Gerak.svelte';
	import PilihFoto from './PilihFoto.svelte';
	import Pratinjau from './Pratinjau.svelte';

	/** @type {{ data: any, d: any, kabar: (k: { pesan?: string, error?: string } | null) => void, kefoto: (v: any) => void }} */
	let { data, d = $bindable(), kabar, kefoto } = $props();
	/** @typedef {{ k: string, n: string, s: 'jalan' | 'beres' | 'gagal' | 'nanti', ket?: string }} Langkah */
	let langkah = $state(/** @type {Langkah[]} */ ([])), sibuk = $state(''), ukuran = $state('4:5'), ulang = $state(-1), disalin = $state(false), tersimpan = $state(false);
	/** @type {any} */ let pemutar = $state(); let jamKlip = 0;
	/** @type {AbortController | null} */ let batal = null;
	/** @type {Klip | null} */ let klip = null;
	const ai = $derived(data.ai.foto.aktif && !data.ai.foto.penuh ? Math.min(3, data.ai.foto.sisa) : 0), bisaKlip = $derived(data.ai.video.aktif && data.ai.video.sisa > 0 && !data.ai.video.penuh);
	const u = $derived(UKURAN.find((x) => x[0] === ukuran) || UKURAN[0]), jumlah = $derived(Math.min(d.jumlah, ai));
	const kecil = $derived(d.asli ? kecilkan(d.asli, 400).toDataURL('image/jpeg', 0.8) : ''), catatanIklan = $derived(d.hasil?.konsep.iklan ? periksaTeks(`${d.hasil.konsep.iklan.judul}. ${d.hasil.konsep.iklan.teks}`) : []);

	const pakai = (/** @type {HTMLImageElement} */ g, /** @type {any} */ i) => { d.asli = kecilkan(g, 2200); d.produk = i.produk?.id || ''; if (i.produk) { d.nama = i.produk.nama; d.harga = i.produk.harga ? String(i.produk.harga) : ''; } kabar(null); };
	const alamat = (/** @type {number} */ id) => `/api/iklan/media?unit=${encodeURIComponent(data.unit.slug)}&isi=${id}`;
	const formulir = (/** @type {Record<string, any>} */ isi) => { const f = new FormData(); f.set('unit', data.unit.slug); for (const [k, v] of Object.entries(isi)) v instanceof Blob ? f.set(k, v, 'produk.jpg') : f.set(k, String(v ?? '')); return f; };
	const rupiah = (/** @type {number} */ n) => (n ? uang(n) : '');
	const pesan = (/** @type {unknown} */ e) => /** @type {Error} */ (e).message;
	const cek = () => { if (batal?.signal.aborted) throw new DOMException('Dibatalkan', 'AbortError'); };
	const hentikanKlip = () => { clearInterval(jamKlip); klip?.tutup(); klip = null; };
	/** @param {any} konsep @param {Blob} berkas @param {number} i */
	async function satuFoto(konsep, berkas, i) { const l = konsep.latar[i % konsep.latar.length], m = await panggilApi('/api/iklan/ai', formulir({ apa: 'foto', foto: berkas, latar: l.kunci, rasio: '4:5', ruang: 1, catatan: [konsep.hiasan, d.catatan].filter(Boolean).join('. ') })); return { gambar: kecilkan(await muatGambar(alamat(m.id)), 1600), latar: l.nama }; }
	const paletPoster = (/** @type {any} */ P) => /** @type {const} */ (['berani', 'elegan', 'ceria']).map((g) => { const w = warnaProduk(P.sifat, g)[0]; return { warna: w.ladang, aksen: w.aksen }; });
	const ambilLangkah = (/** @type {string} */ k) => /** @type {any} */ (langkah.find((x) => x.k === k));

	async function mulai() {
		batal?.abort(); batal = new AbortController(); hentikanKlip(); kabar(null); d.hasil = null; tersimpan = false; sibuk = 'buat';
		const n = jumlah, mauKlip = d.klip && bisaKlip, asli = cahayaAsli(d.asli);
		langkah = [{ k: 'konsep', n: 'Mengenali produk dan menulis teks', s: 'jalan' }, { k: 'potong', n: 'Memisahkan produk dari latarnya', s: 'jalan' }, ...Array.from({ length: n }, (_, i) => /** @type {Langkah} */ ({ k: `foto${i}`, n: `Foto AI ${i + 1}`, s: 'nanti' })), { k: 'susun', n: 'Menyusun video dan poster', s: 'nanti' }, ...(mauKlip ? [/** @type {Langkah} */ ({ k: 'klip', n: 'Klip AI untuk videonya', s: 'nanti' })] : [])];
		try {
			const berkas = await jadiBerkas(kecilkan(d.asli, 1536));
			const jalanPotong = bahanProduk(asli).then((b) => { Object.assign(ambilLangkah('potong'), { s: 'beres', ket: b.produk.kartu ? 'Latarnya sulit dipisahkan, jadi fotonya dipakai utuh' : 'Produknya sudah lepas dari latar' }); return b; });
			jalanPotong.catch(() => {});
			const konsep = await panggilApi('/api/iklan/ai', formulir({ apa: 'konsep', foto: berkas, produk: d.produk, nama: d.nama, harga: String(d.harga).replace(/\D/g, ''), cerita: d.cerita, promo: d.promo, gaya: d.gaya })); cek();
			Object.assign(ambilLangkah('konsep'), { s: 'beres', ket: konsep.catatan || (konsep.dilihat ? `Dikenali sebagai ${konsep.nama}` : 'Memakai nama produk yang kamu tulis') });
			const ai = (await Promise.all(Array.from({ length: n }, async (_, i) => { const l = ambilLangkah(`foto${i}`); l.s = 'jalan'; try { const b = await satuFoto(konsep, berkas, i); Object.assign(l, { s: 'beres', ket: b.latar }); return b; } catch (e) { Object.assign(l, { s: 'gagal', ket: pesan(e) }); return null; } }))).filter((x) => x !== null);
			cek(); if (n) invalidate('iklan:media'); const l = ambilLangkah('susun'), { produk, dalam } = await jalanPotong; cek(); l.s = 'jalan';
			const foto = ai.length ? await Promise.all(ai.slice(0, 2).map((x) => bahanFoto(x.gambar))) : [dalam]; cek();
			const gerak = { ...gerakanBaru(data.unit.namaUnit), gaya: konsep.gerak, benih: benihDari(konsep.nama), produk, foto, naskah: { ...konsep.video, nama: konsep.nama, tutup: konsep.penutup, harga: rupiah(konsep.harga), coret: '', promo: '', tombol: 'Pesan sekarang', merek: data.unit.namaUnit } };
			d.hasil = { konsep, berkas, gerak, foto: susunPoster(konsep, paletPoster(produk), { produk, asli, ai, merek: data.unit.namaUnit }), dasar: ai[0]?.gambar || asli };
			Object.assign(l, { s: 'beres', ket: `Video, ${d.hasil.foto.length} poster, dan teks iklan` });
			if (mauKlip) await mulaiKlip(ambilLangkah('klip'));
		} catch (e) { if (/** @type {Error} */ (e).name !== 'AbortError') kabar({ error: pesan(e) }); for (const l of langkah) if (l.s === 'jalan' || l.s === 'nanti') Object.assign(l, { s: 'gagal', ket: /** @type {Error} */ (e).name === 'AbortError' ? 'Dibatalkan' : 'Tidak dikerjakan' }); }
		sibuk = '';
	}
	/** Klip butuh beberapa menit, jadi videonya sudah bisa dipakai dulu lalu adegan ketiganya diganti begitu klip siap. @param {Langkah} l */
	async function mulaiKlip(l) {
		const h = d.hasil, sinyal = batal; l.s = 'jalan'; l.ket = 'Biasanya beberapa menit. Videonya sudah bisa dipakai sekarang.';
		try {
			const { id } = await panggilApi('/api/iklan/ai', formulir({ apa: 'video', foto: await jadiBerkas(potongTengah(h.dasar, 9 / 16)), rasio: '9:16', catatan: h.konsep.hiasan })); invalidate('iklan:media');
			let sedang = false;
			jamKlip = window.setInterval(async () => {
				if (sedang) return; if (sinyal?.signal.aborted) return clearInterval(jamKlip); sedang = true;
				try {
					const s = await panggilApi(`/api/iklan/ai?unit=${encodeURIComponent(data.unit.slug)}&id=${id}`).catch(() => ({ status: 'proses' }));
					if (s.status === 'proses') return;
					clearInterval(jamKlip);
					if (s.status !== 'jadi' || !s.media) return void Object.assign(l, { s: 'gagal', ket: 'Klipnya gagal dibuat. Jatahmu tidak berkurang, dan videonya tetap bisa dipakai.' });
					invalidate('iklan:media');
					try { const r = await fetch(s.media.url); if (!r.ok) throw 0; const k = await Klip.buka(await r.blob()); if (sinyal?.signal.aborted || d.hasil !== h) return void k.tutup(); klip = k; h.gerak.klip = k; tersimpan = false; Object.assign(l, { s: 'beres', ket: 'Sudah masuk ke adegan ketiga videomu' }); }
					catch { Object.assign(l, { s: 'gagal', ket: 'Klipnya tersimpan di Pustaka, tetapi tidak bisa digabungkan di peramban ini.' }); }
				} finally { sedang = false; }
			}, 8000);
		} catch (e) { Object.assign(l, { s: 'gagal', ket: pesan(e) }); }
	}
	/** Foto AI baru: menggantikan yang lama, atau menambah satu poster. @param {number} i letak poster, -1 bila menambah */
	async function buatUlang(i) {
		const h = d.hasil; sibuk = 'ulang'; ulang = i; kabar(null);
		try {
			const x = i >= 0 ? h.foto[i] : null, ke = x ? x.ai : h.foto.filter((/** @type {any} */ y) => y.tata === 'sampul').length, b = await satuFoto(h.konsep, h.berkas, ke);
			if (x) Object.assign(x, { gambar: b.gambar, asli: b.gambar }); else { const f = h.konsep.foto[ke % 3]; h.foto.unshift({ ...h.foto[0], tata: 'sampul', produk: null, gambar: b.gambar, asli: b.gambar, judul: f.judul, sub: f.sub, ai: ke }); }
			if (ke < 2) { const k = await bahanFoto(b.gambar), f = [...h.gerak.foto]; if (ke === 0 || h.foto.filter((/** @type {any} */ y) => y.tata === 'sampul').length > 1) f[ke] = k; h.gerak.foto = f.filter(Boolean); }
			tersimpan = false; invalidate('iklan:media');
		} catch (e) { kabar({ error: pesan(e) }); }
		sibuk = ''; ulang = -1;
	}
	const berkasFoto = async (/** @type {any} */ x) => { await siapkanDesain(x); const k = document.createElement('canvas'); k.width = u[2]; k.height = u[3]; gambarDesain(/** @type {CanvasRenderingContext2D} */ (k.getContext('2d')), u[2], u[3], x); return jadiBerkas(k); };
	const kerja = async (/** @type {string} */ apa, /** @type {() => Promise<void>} */ f) => { sibuk = apa; kabar(null); try { await f(); } catch (e) { if (/** @type {Error} */ (e).name !== 'AbortError') kabar({ error: pesan(e) }); } sibuk = ''; };
	const nama = $derived(namaBerkas(d.hasil?.konsep.nama || 'iklan'));
	const unduhSemua = () => kerja('unduh', async () => { for (const [i, x] of d.hasil.foto.entries()) { unduh(await berkasFoto(x), `${nama}-${i + 1}-${u[2]}x${u[3]}.jpg`); await new Promise((r) => setTimeout(r, 400)); } });
	const simpan = () => kerja('simpan', async () => {
		for (const x of d.hasil.foto) { const f = new FormData(); f.set('unit', data.unit.slug); f.set('berkas', await berkasFoto(x), 'iklan.jpg'); f.set('judul', `${x.judul} ${u[0]}`); f.set('asal', 'studio'); await panggilApi('/api/iklan/media', f); }
		await pemutar.simpan(); await invalidate('iklan:media'); tersimpan = true; kabar({ pesan: 'Semua tersimpan di Pustaka dan siap dipakai untuk iklan.' });
	});
	async function salin() { try { await navigator.clipboard.writeText(`${d.hasil.konsep.iklan.judul}\n\n${d.hasil.konsep.iklan.teks}`); disalin = true; setTimeout(() => (disalin = false), 1800); } catch { kabar({ error: 'Peramban menolak menyalin. Pilih teksnya lalu salin sendiri.' }); } }
	onMount(() => () => { batal?.abort(); hentikanKlip(); });
</script>

<div class="studio" class:kosong={!langkah.length}>
	<div class="kartu isi utamanya">
		{#if !langkah.length}<div class="awal"><Kilau size={26} /><h2>Satu foto jadi satu paket iklan</h2><p>Unggah foto produkmu. AI mengenali produknya, menulis teksnya, lalu membuat video bergerak dengan musik dan beberapa poster siap pasang.</p></div>
		{:else}
			<ol class="langkah" aria-live="polite">{#each langkah as l (l.k)}<li class={l.s}><span class="tanda" aria-hidden="true">{#if l.s === 'beres'}<Beres size={18} />{:else if l.s === 'gagal'}<Awas size={18} />{:else if l.s === 'jalan'}<Tunggu size={18} />{:else}<i></i>{/if}</span><div><b>{l.n}</b>{#if l.ket}<small>{l.ket}</small>{/if}</div></li>{/each}</ol>
			{#if sibuk === 'buat'}<button type="button" class="biasa kecil batal" onclick={() => batal?.abort()}>Batalkan</button>{/if}
		{/if}
		{#if d.hasil}
			<h2 class="garis">Video iklan</h2>{#key d.hasil.konsep}<Gerak {data} bind:g={d.hasil.gerak} {kabar} bind:this={pemutar} />{/key}
			<div class="kepala"><h2>Poster iklan</h2><div class="ganti" role="group" aria-label="Ukuran poster">{#each UKURAN as [k, n] (k)}<button type="button" aria-pressed={ukuran === k} onclick={() => { ukuran = k; tersimpan = false; }}>{n}</button>{/each}</div></div>
			<div class="petak" class:lebar={ukuran === '1.91:1'}>{#each d.hasil.foto as x, i (i)}<figure><Pratinjau desain={x} ukuran={u} label="Poster {i + 1}: {x.judul}" /><figcaption class="baris"><button type="button" class="biasa kecil" aria-label="Unduh poster {i + 1}" onclick={() => kerja('unduh', async () => unduh(await berkasFoto(x), `${nama}-${i + 1}-${u[2]}x${u[3]}.jpg`))}><Unduh size={14} /></button><button type="button" class="biasa kecil" onclick={() => kefoto({ ...x, ukuran, nama: d.hasil.konsep.nama })}>Ubah</button>{#if x.tata === 'sampul' && ai}<button type="button" class="biasa kecil" disabled={!!sibuk} onclick={() => buatUlang(i)}>{ulang === i && sibuk === 'ulang' ? 'Membuat…' : 'Foto lain'}</button>{/if}</figcaption></figure>{/each}</div>
			{#if ai}<div class="baris"><button type="button" class="biasa kecil" disabled={!!sibuk} onclick={() => buatUlang(-1)}><Kilau size={14} />{sibuk === 'ulang' && ulang === -1 ? 'Membuat…' : 'Tambah poster dengan foto AI'}</button></div>{/if}
			{#if d.hasil.foto.some((/** @type {any} */ x) => x.tata === 'sampul')}<p class="catat">Periksa bentuk, warna, dan tulisan di kemasan pada foto AI sebelum dipakai. AI kadang mengubah detail kecil, dan iklan harus sesuai barang aslinya.</p>{/if}
			{#if d.hasil.konsep.iklan}<h2>Teks iklan</h2><div class="teks"><b>{d.hasil.konsep.iklan.judul}</b><p>{d.hasil.konsep.iklan.teks}</p>{#each catatanIklan as c (c)}<p class="turun catat">{c}</p>{/each}<button type="button" class="biasa kecil" onclick={salin}>{disalin ? 'Tersalin' : 'Salin teks'}</button></div>{/if}
			<div class="baris akhir"><button type="button" class="utama" disabled={!!sibuk || tersimpan} onclick={simpan}>{sibuk === 'simpan' ? 'Menyimpan…' : tersimpan ? 'Sudah tersimpan' : 'Simpan semua ke Pustaka'}</button><button type="button" class="biasa" disabled={!!sibuk} onclick={unduhSemua}>{sibuk === 'unduh' ? 'Menyiapkan…' : 'Unduh semua poster'}</button>{#if tersimpan}<a class="biasa" href="/ecommerce/{data.unit.slug}/iklan/buat">Jadikan iklan Meta</a>{/if}</div>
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
			{#if ai}<label class="kolom">Foto suasana dari AI<select bind:value={d.jumlah}>{#each [3, 2, 1, 0].filter((x) => x <= ai) as x (x)}<option value={x}>{x ? `${x} foto` : 'Tidak perlu'}</option>{/each}</select><small>Sisa jatah bulan ini {data.ai.foto.sisa} dari {data.ai.foto.batas}.</small></label>
			{:else}<p class="catat">{data.ai.foto.aktif ? 'Jatah foto AI bulan ini habis' : 'Foto AI belum diaktifkan di server ini'}, tetapi video dan posternya tetap dibuat dari foto aslimu.</p>{/if}
			{#if jumlah}<label class="kolom">Suasana yang diinginkan<input maxlength="80" bind:value={d.catatan} placeholder="Boleh kosong, misalnya: suasana pagi" /></label>{/if}
			{#if bisaKlip}<label class="centang"><input type="checkbox" bind:checked={d.klip} /><span>Tambahkan klip AI ke dalam video<small class="catat blok">Memakai 1 dari {data.ai.video.sisa} jatah video AI, dan butuh beberapa menit.</small></span></label>{/if}
			<button type="button" class="utama" disabled={!d.asli || !!sibuk} onclick={mulai}>{sibuk === 'buat' ? 'Sedang dibuat…' : d.hasil ? 'Buat paket baru' : 'Buatkan iklannya'}</button>
			<p class="catat">Fotonya dikirim ke layanan AI{jumlah || (d.klip && bisaKlip) ? ' Groq dan Google' : ' Groq'} untuk diolah.</p>
		</section>
	</div>
</div>

<style>
	.utamanya { align-content: start; gap: 16px; } .awal { display: grid; justify-items: center; align-content: center; text-align: center; gap: 8px; min-height: 380px; color: var(--pudar); } .awal h2 { font-size: 19px; color: var(--teks); } .awal p { max-width: 44ch; line-height: 1.6; font-size: 14.5px; }
	.langkah { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; } .langkah li { display: grid; grid-template-columns: 22px minmax(0, 1fr); gap: 10px; font-size: 14px; } .langkah small { display: block; font-size: 12.5px; color: var(--pudar); line-height: 1.5; } .tanda { display: grid; place-items: center; height: 21px; color: var(--pudar); } .tanda i { width: 9px; height: 9px; border-radius: 50%; border: 1.5px solid var(--tepi); } .nanti b { color: var(--pudar); font-weight: 500; } .beres .tanda { color: var(--baik); } .gagal .tanda { color: var(--buruk); } .jalan .tanda :global(svg) { animation: putar 1s linear infinite; } @keyframes putar { to { transform: rotate(360deg); } } @media (prefers-reduced-motion: reduce) { .jalan .tanda :global(svg) { animation: none; } } .batal { justify-self: start; }
	.kepala { display: flex; justify-content: space-between; align-items: center; gap: 10px 16px; flex-wrap: wrap; border-top: 1px solid var(--kisi); padding-top: 16px; } .petak { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 14px; } .petak.lebar { grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); } figure { margin: 0; display: grid; gap: 9px; align-content: start; min-width: 0; } figcaption { flex-wrap: wrap; }
	.garis { border-top: 1px solid var(--kisi); padding-top: 16px; } .teks { display: grid; gap: 7px; justify-items: start; font-size: 14.5px; line-height: 1.6; background: var(--redam); border-radius: 11px; padding: 14px 16px; } .akhir { border-top: 1px solid var(--kisi); padding-top: 16px; } .asal { width: 100%; max-height: 220px; object-fit: contain; border-radius: 10px; background: var(--jalur); }
	.ikon { display: flex; align-items: center; gap: 7px; } .blok { display: block; } .rapat2 { gap: 12px; } @media (max-width: 560px) { .petak:not(.lebar) { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
	@media (max-width: 960px) { .kosong .utamanya { order: 2; } .awal { min-height: 0; padding: 20px 0; } }
</style>
