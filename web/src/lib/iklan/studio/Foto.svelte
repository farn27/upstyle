<script>
	import { invalidate } from '$app/navigation';
	import { onMount, untrack } from 'svelte';
	import Unduh from 'lucide-svelte/icons/download';
	import Kilau from 'lucide-svelte/icons/sparkles';
	import { gambarDesain, siapkanDesain } from './desain.js';
	import { RASIO_AI, TATA, UKURAN, jadiBerkas, kecilkan, muatGambar, namaBerkas, olahFoto, panggilApi, setelanOtomatis, unduh } from './kanvas.js';
	import { siapkanProduk } from './lapisan.js';
	import { potong } from './mesinPotong.js';
	import { POSTER } from './poster.js';
	import { warnaProduk } from './warna.js';
	import PilihFoto from './PilihFoto.svelte';
	import Warna from './Warna.svelte';

	/** @type {{ data: any, d: any, kabar: (k: { pesan?: string, error?: string } | null) => void }} */
	let { data, d = $bindable(), kabar } = $props();
	/** @type {HTMLCanvasElement} */ let kanvas;
	/** @type {HTMLCanvasElement | null} */ let olahan = $state.raw(null);
	let produk = $state.raw(/** @type {any} */ (untrack(() => d.produk) || null)), memotong = $state(false), sibuk = $state(''), versi = $state(0), latar = $state('studio'), catatan = $state(''), jam = 0, umur = 0;
	/** @type {ReturnType<typeof setTimeout> | undefined} */ let tunda;
	const u = $derived(UKURAN.find((x) => x[0] === d.ukuran) || UKURAN[0]), butuh = $derived(d.buang || !!POSTER.find((x) => x[0] === d.tata)?.[2]);

	// Pengolahan piksel berat, jadi ditunda sampai penggeser berhenti
	$effect(() => { const g = d.asli, o = { cahaya: d.cahaya, kontras: d.kontras, warna: d.jenuh }; clearTimeout(tunda); if (!g) { olahan = null; return; } tunda = setTimeout(() => { try { olahan = olahFoto(g, o).kanvas; } catch { kabar({ error: 'Foto ini tidak bisa diolah. Unggah ulang dari perangkatmu.' }); } }, untrack(() => olahan) ? 90 : 0); });
	// Pemotong hanya jalan bila tata letaknya memerlukan produk tanpa latar
	$effect(() => { const g = olahan; if (!g || !butuh) return; let hidup = true; const j = setTimeout(async () => { memotong = true; const p = await potong(g); if (hidup) { produk = siapkanProduk(g, p); memotong = false; } }, untrack(() => produk) ? 350 : 0); return () => { hidup = false; memotong = false; clearTimeout(j); }; });
	$effect(() => { siapkanDesain({ huruf: d.huruf, tata: d.tata }).then(() => versi++); });
	// Warna mengikuti produknya, kecuali pemilik sudah memilih warna sendiri
	const poster = $derived(POSTER.some((x) => x[0] === d.tata));
	const saran = $derived(produk ? /** @type {const} */ (['berani', 'elegan', 'ceria']).map((x) => { const w = warnaProduk(produk.sifat, x)[0]; return [w.ladang, w.aksen]; }) : []);
	$effect(() => { const s = saran[d.tata === 'jendela' ? 1 : d.tata === 'stiker' ? 2 : 0]; if (!s) return; untrack(() => { if (d.warna + d.aksen !== d.otomatis) return; [d.warna, d.aksen] = s; d.otomatis = s[0] + s[1]; }); });
	const desain = $derived({ gambar: d.buang && produk && !produk.kartu ? produk.g : olahan, bening: d.buang && !!produk && !produk.kartu, produk, tata: d.tata, warna: d.warna, aksen: d.aksen, huruf: d.huruf, judul: d.judul, sub: d.sub, harga: d.harga, coret: d.coret, tombol: d.tombol, merek: d.merek, zoom: d.zoom, gx: d.gx, gy: d.gy });
	$effect(() => { void versi; if (!kanvas) return; kanvas.width = u[2]; kanvas.height = u[3]; gambarDesain(/** @type {CanvasRenderingContext2D} */ (kanvas.getContext('2d')), u[2], u[3], desain); });
	onMount(() => () => { clearTimeout(tunda); clearInterval(jam); });

	const pakai = (/** @type {HTMLImageElement} */ g, /** @type {any} */ i) => { d.asli = kecilkan(g, 2200); d.nama = i.nama || 'iklan'; produk = null; Object.assign(d, { cahaya: 0, kontras: 0, jenuh: 0, zoom: 1, gx: 0, gy: 0, buang: false }); if (i.produk) { if (!d.judul) d.judul = i.produk.nama; if (!d.harga && i.produk.harga) d.harga = `Rp ${i.produk.harga.toLocaleString('id-ID')}`; } kabar(null); };
	const rapikan = () => { const c = kecilkan(d.asli, 400), s = setelanOtomatis(/** @type {CanvasRenderingContext2D} */ (c.getContext('2d')).getImageData(0, 0, c.width, c.height).data); d.cahaya = s.cahaya; d.kontras = s.kontras; d.jenuh = s.warna; };
	const buat = async (/** @type {any} */ x) => { await siapkanDesain(d); const k = document.createElement('canvas'); k.width = x[2]; k.height = x[3]; gambarDesain(/** @type {CanvasRenderingContext2D} */ (k.getContext('2d')), x[2], x[3], desain); return jadiBerkas(k); };
	const kerja = async (/** @type {string} */ apa, /** @type {() => Promise<void>} */ f) => { sibuk = apa; kabar(null); try { await f(); } catch (e) { kabar({ error: /** @type {Error} */ (e).message }); } sibuk = ''; };
	const satu = () => kerja('unduh', async () => unduh(await buat(u), `${namaBerkas(d.judul || d.nama)}-${u[2]}x${u[3]}.jpg`));
	const semua = () => kerja('semua', async () => { for (const x of UKURAN) { unduh(await buat(x), `${namaBerkas(d.judul || d.nama)}-${x[2]}x${x[3]}.jpg`); await new Promise((r) => setTimeout(r, 400)); } });
	const simpan = () => kerja('simpan', async () => { const f = new FormData(); f.set('unit', data.unit.slug); f.set('berkas', await buat(u), 'iklan.jpg'); f.set('judul', `${d.judul || d.nama} ${u[0]}`); f.set('asal', 'studio'); await panggilApi('/api/iklan/media', f); await invalidate('iklan:media'); kabar({ pesan: 'Tersimpan di Pustaka. Sekarang bisa dipakai saat membuat iklan.' }); });
	const ai = () => kerja('ai', async () => {
		umur = 0; jam = window.setInterval(() => umur++, 1000);
		try {
			const f = new FormData(); f.set('unit', data.unit.slug); f.set('apa', 'foto'); f.set('foto', await jadiBerkas(kecilkan(d.asli, 1536)), 'produk.jpg'); f.set('latar', latar); f.set('rasio', RASIO_AI[d.ukuran] || '1:1'); f.set('catatan', catatan);
			const m = await panggilApi('/api/iklan/ai', f); await invalidate('iklan:media');
			pakai(await muatGambar(`/api/iklan/media?unit=${encodeURIComponent(data.unit.slug)}&isi=${m.id}`), { nama: d.nama }); kabar({ pesan: 'Foto AI sudah jadi dan tersimpan di Pustaka. Periksa dulu bentuk, warna, dan tulisan di kemasannya sebelum dipakai.' });
		} finally { clearInterval(jam); }
	});
	let tarik = /** @type {{ x: number, y: number, gx: number, gy: number } | null} */ (null);
	const geser = (/** @type {PointerEvent & { currentTarget: HTMLCanvasElement }} */ e) => { if (!tarik) return; const r = e.currentTarget.getBoundingClientRect(), b = (/** @type {number} */ v) => Math.max(-1, Math.min(1, v)); d.gx = b(tarik.gx + ((e.clientX - tarik.x) / r.width) * 2.5); d.gy = b(tarik.gy + ((e.clientY - tarik.y) / r.height) * 2.5); };
</script>

<div class="studio">
	<div class="lihat kartu">
		<canvas bind:this={kanvas} class:bisa={olahan} style="aspect-ratio:{u[2]}/{u[3]};max-width:min(100%,calc(64vh*{u[2] / u[3]}))" aria-label="Pratinjau iklan. Geser fotonya dengan menyeret, atau pakai penggeser posisi." onpointerdown={(e) => { if (!olahan) return; tarik = { x: e.clientX, y: e.clientY, gx: d.gx, gy: d.gy }; e.currentTarget.setPointerCapture(e.pointerId); }} onpointermove={geser} onpointerup={() => (tarik = null)} onpointercancel={() => (tarik = null)}></canvas>
		<div class="ganti" role="group" aria-label="Ukuran">{#each UKURAN as [k, n] (k)}<button type="button" aria-pressed={d.ukuran === k} onclick={() => (d.ukuran = k)}>{n}</button>{/each}</div>
		<p class="catat">{u[4]}, {u[2]} x {u[3]} piksel.{d.ukuran === '9:16' ? ' Tulisan dijauhkan dari tombol aplikasi di atas dan bawah.' : ''}</p>
		<div class="baris"><button type="button" class="utama" disabled={!olahan || !!sibuk} onclick={simpan}>{sibuk === 'simpan' ? 'Menyimpan…' : 'Simpan ke Pustaka'}</button><button type="button" class="biasa" disabled={!olahan || !!sibuk} onclick={satu}><Unduh size={15} />Unduh</button><button type="button" class="biasa" disabled={!olahan || !!sibuk} onclick={semua}>{sibuk === 'semua' ? 'Menyiapkan…' : 'Unduh semua ukuran'}</button></div>
	</div>
	<div class="atur">
		<section class="kartu isi"><h2>Foto</h2><PilihFoto {data} onpilih={pakai} />
			{#if d.asli}
				<div class="baris"><button type="button" class="biasa kecil" onclick={rapikan}>Perbaiki cahaya otomatis</button><button type="button" class="biasa kecil" onclick={() => Object.assign(d, { cahaya: 0, kontras: 0, jenuh: 0, zoom: 1, gx: 0, gy: 0 })}>Kembalikan</button></div>
				<div class="geseran">{#each /** @type {const} */ ([['cahaya', 'Cahaya', -60, 60, 1], ['kontras', 'Kontras', -40, 60, 1], ['jenuh', 'Kekuatan warna', -100, 60, 1], ['zoom', 'Perbesar', 0.6, 3, 0.05], ['gx', 'Posisi mendatar', -1, 1, 0.02], ['gy', 'Posisi tegak', -1, 1, 0.02]]).filter((x) => !poster || !/^(zoom|gx|gy)$/.test(String(x[0]))) as [k, n, a, b, s] (k)}<label>{n}<input type="range" min={a} max={b} step={s} bind:value={d[k]} /></label>{/each}</div>
				<label class="centang"><input type="checkbox" bind:checked={d.buang} /><span>Hapus latar<small class="catat blok">Produknya dipisahkan di perangkatmu, tanpa memakai jatah AI.</small></span></label>
				{#if memotong}<p class="catat" aria-live="polite">Memisahkan produk dari latarnya…</p>{:else if butuh && produk?.kartu}<p class="turun catat">Produknya sulit dipisahkan dari latar foto ini, jadi fotonya dipakai utuh. Coba foto satu produk yang tidak terpotong.</p>{/if}
			{/if}
		</section>
		<section class="kartu isi"><h2>Tampilan</h2><div class="pilihan" role="group" aria-label="Tata letak">{#each [...POSTER, ...TATA] as [k, n] (k)}<button type="button" aria-pressed={d.tata === k} onclick={() => (d.tata = k)}>{n}</button>{/each}</div><Warna {saran} huruf={!poster} bind:d /></section>
		{#if d.tata !== 'polos'}<section class="kartu isi"><h2>Tulisan</h2>
			<label class="kolom">Judul<input maxlength="80" bind:value={d.judul} placeholder="Misalnya: Es teh yang tehnya terasa" /></label><label class="kolom">Keterangan<input maxlength="140" bind:value={d.sub} /></label>
			<div class="dua rapat2"><label class="kolom">Harga<input maxlength="24" bind:value={d.harga} placeholder="Rp 15.000" /></label><label class="kolom">Harga sebelum diskon<input maxlength="24" bind:value={d.coret} /><small>Isi hanya bila memang pernah dijual seharga itu.</small></label><label class="kolom">Tombol<input maxlength="24" bind:value={d.tombol} /></label><label class="kolom">Nama usaha<input maxlength="40" bind:value={d.merek} /></label></div>
		</section>{/if}
		<section class="kartu isi"><h2 class="ikon"><Kilau size={16} />Foto AI</h2>
			{#if !data.ai.foto.aktif}<p class="catat">Belum diaktifkan di server ini. Pengelola aplikasi perlu mengisi kunci Gemini. Semua alat lain di Studio tetap bisa dipakai.</p>
			{:else}<p class="catat">Produkmu dipindahkan ke suasana baru. Fotonya dikirim ke layanan AI Google untuk diolah. Sisa jatah bulan ini {data.ai.foto.sisa} dari {data.ai.foto.batas}.</p>
				<label class="kolom">Suasana<select bind:value={latar}>{#each data.latar as [k, n] (k)}<option value={k}>{n}</option>{/each}</select></label><label class="kolom">Permintaan tambahan<input maxlength="200" bind:value={catatan} placeholder="Misalnya: ada es batu di sekitarnya" /></label>
				<button type="button" class="utama" disabled={!d.asli || !!sibuk || !data.ai.foto.sisa || data.ai.foto.penuh} onclick={ai}>{sibuk === 'ai' ? `Membuat… ${umur} detik` : 'Buat foto AI'}</button>{#if data.ai.foto.penuh}<p class="catat">Jatah seluruh aplikasi bulan ini sudah habis.</p>{/if}{/if}
		</section>
	</div>
</div>

<style>
	.geseran { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px 18px; } .geseran label { font-size: 13px; font-weight: 600; } .blok { display: block; } .rapat2 { gap: 12px; } canvas.bisa { cursor: grab; touch-action: none; } canvas.bisa:active { cursor: grabbing; } .ikon { display: flex; align-items: center; gap: 7px; }
</style>
