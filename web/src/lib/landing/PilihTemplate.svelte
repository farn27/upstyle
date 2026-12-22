<script>
	/**
	 * Galeri template: cari, saring per kategori, lihat utuh, lalu buat halaman.
	 * Dimuat hanya saat dibuka, dan gambar kecilnya dirender hanya selama terlihat, supaya 100+ template tetap ringan.
	 */
	import { enhance } from '$app/forms';
	import Halaman from './Halaman.svelte';
	import BuatAI from './BuatAI.svelte';
	import Wand from 'lucide-svelte/icons/wand-sparkles';
	import { TEMPLATE } from './template.js';
	import { fontDipakai, urlFont } from './alat.js';
	import { urlFoto } from './foto.js';
	import { skala } from './skala.js';
	import Plus from 'lucide-svelte/icons/plus';
	import X from 'lucide-svelte/icons/x';
	import Search from 'lucide-svelte/icons/search';
	import Monitor from 'lucide-svelte/icons/monitor';
	import Smartphone from 'lucide-svelte/icons/smartphone';
	import ArrowLeft from 'lucide-svelte/icons/arrow-left';
	import ChevronLeft from 'lucide-svelte/icons/chevron-left';
	import ChevronRight from 'lucide-svelte/icons/chevron-right';

	/** @type {{ tutup: () => void, galat?: string }} */
	let { tutup, galat = '' } = $props();

	const KOSONG = TEMPLATE.find((t) => t.kunci === 'kosong');
	const DAFTAR = TEMPLATE.filter((t) => t.kunci !== 'kosong');
	const KATEGORI = [...new Set(DAFTAR.map((t) => t.untuk))].map((nama) => ({ nama, jumlah: DAFTAR.filter((t) => t.untuk === nama).length }));
	const cocok = (/** @type {any} */ t, /** @type {string} */ c) => c.split(/\s+/).every((kata) => `${t.nama} ${t.untuk} ${t.jelas} ${t.kunci}`.toLowerCase().includes(kata));

	let saring = $state('Semua');
	let carian = $state('');
	let dilihat = $state(/** @type {any} */ (null));
	/** Formulir AI terbuka; template = null berarti AI yang memilih. */
	let ai = $state(/** @type {{ template: any } | null} */ (null));
	/** Di HP pratinjaunya langsung selebar HP, dan pencarian tidak difokus supaya keyboard tidak menutupi daftar. */
	const sempit = matchMedia('(max-width: 640px)').matches;
	let hp = $state(sempit);
	let judul = $state('');
	let sibuk = $state(false);
	const cari = $derived(carian.trim().toLowerCase());
	const tampil = $derived(DAFTAR.filter((t) => (saring === 'Semua' || t.untuk === saring) && (!cari || cocok(t, cari))));
	const urut = $derived(dilihat ? tampil.findIndex((t) => t.kunci === dilihat.kunci) : -1);

	/** @type {Record<string, any>} */
	const simpanan = {};
	const dok = (/** @type {string} */ k) => (simpanan[k] ??= TEMPLATE.find((t) => t.kunci === k)?.buat({ nama: 'Nama Usaha' }));
	const atas = (/** @type {string} */ k) => ({ ...dok(k), bagian: dok(k).bagian.slice(0, 3) });

	const foto = (/** @type {string[]} */ d) => d.map((f, i) => ({ id: i + 1, nama: `Produk ${['pertama', 'kedua', 'ketiga', 'keempat'][i]}`, hargaJual: 75000 + i * 20000, stok: 12, foto: urlFoto(f) }));
	const MAKANAN = foto(['roti', 'kue-keping', 'cupcake', 'croissant']);
	const BARANG = foto(['kemeja', 'kaos-putih', 'gaun', 'jam-tangan']);
	const konteks = (/** @type {any} */ t) => ({ contoh: true, toko: 'contoh', produk: t.untuk === 'Kuliner' ? MAKANAN : BARANG });

	/** Huruf dimuat sekali per nama, saat template yang memakainya terlihat. */
	let huruf = $state(/** @type {string[]} */ ([]));
	const muatHuruf = (/** @type {string} */ k) => { const baru = fontDipakai(dok(k)).filter((f) => !huruf.includes(f)); if (baru.length) huruf.push(...baru); };

	let terlihat = $state(/** @type {Record<string, boolean>} */ ({}));
	const pantau = (/** @type {HTMLElement} */ el, /** @type {string} */ k) => {
		const o = new IntersectionObserver((d) => { const ya = d[d.length - 1].isIntersecting; if (ya) muatHuruf(k); terlihat[k] = ya; }, { rootMargin: '400px' });
		o.observe(el);
		return { destroy: () => o.disconnect() };
	};

	let wadah = $state(/** @type {HTMLElement | undefined} */ (undefined));
	let asal = /** @type {HTMLElement | null} */ (null);
	function lihat(/** @type {any} */ t) {
		if (!dilihat) asal = /** @type {HTMLElement | null} */ (document.activeElement);
		const namaLama = dilihat ? namaAwal(dilihat) : '';
		if (!judul.trim() || judul === namaLama) judul = namaAwal(t);
		if (t.kunci !== 'kosong') muatHuruf(t.kunci);
		dilihat = t;
		wadah?.scrollTo(0, 0);
	}
	const namaAwal = (/** @type {any} */ t) => (t.kunci === 'kosong' ? 'Halaman baru' : t.nama);
	const kembali = () => { dilihat = null; asal?.focus(); };
	const geser = (/** @type {number} */ n) => { const t = tampil[urut + n]; if (t) lihat(t); };
	const fokus = (/** @type {HTMLElement} */ el, ya = true) => { if (ya) el.focus(); };
	const kirim = () => { sibuk = true; return async (/** @type {any} */ { update }) => { await update({ reset: false }); sibuk = false; }; };
</script>

<svelte:window onkeydown={(e) => {
	if (ai) return;
	if (e.key === 'Escape') { if (dilihat) kembali(); else tutup(); }
	else if (dilihat && !(e.target instanceof HTMLInputElement) && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) geser(e.key === 'ArrowRight' ? 1 : -1);
}} />
<svelte:head>{#each huruf as f (f)}<link rel="stylesheet" href={urlFont([f])} />{/each}</svelte:head>

<div class="latar" role="presentation" onclick={(e) => e.target === e.currentTarget && !ai && tutup()}>
	<div class="jendela" role="dialog" aria-modal="true" aria-label="Pilih template">
		<div class="daftar" inert={!!dilihat || !!ai}>
			<header>
				<h2>Pilih template</h2>
				<label class="cari"><Search size={16} /><input type="search" aria-label="Cari template" placeholder="Cari usahamu, mis. laundry" bind:value={carian} use:fokus={!sempit} /></label>
				<button type="button" class="ik" aria-label="Tutup" onclick={tutup}><X size={18} /></button>
			</header>
			<div class="saring">
				{#each [{ nama: 'Semua', jumlah: DAFTAR.length }, ...KATEGORI] as g (g.nama)}<button type="button" class:aktif={saring === g.nama} aria-pressed={saring === g.nama} onclick={() => (saring = g.nama)}>{g.nama}<span>{g.jumlah}</span></button>{/each}
			</div>
			<div class="pilihan">
				{#if !cari && saring === 'Semua'}<button type="button" class="ajak" onclick={() => (ai = { template: null })}><Wand size={22} /><span><b>Buatkan dengan AI</b><small>Ceritakan usahamu. Templatenya dipilihkan, lalu diisi harga dan foto produkmu.</small></span></button>{/if}
				{#if !cari && saring === 'Semua'}<button type="button" class="kartu kosong" onclick={() => lihat(KOSONG)}><span class="gbr"><i><Plus size={26} /></i></span><b>{KOSONG?.nama}</b><small>{KOSONG?.jelas}</small></button>{/if}
				{#each tampil as t (t.kunci)}
					<button type="button" class="kartu" onclick={() => lihat(t)}>
						<span class="gbr" use:pantau={t.kunci} use:skala inert>{#if terlihat[t.kunci]}<span><Halaman dok={atas(t.kunci)} k={konteks(t)} /></span>{/if}</span>
						<b>{t.nama}</b><small>{t.jelas}</small>
					</button>
				{:else}<p class="nihil">Tidak ada template untuk "{carian.trim()}"{saring === 'Semua' ? '' : ` di ${saring}`}. Coba kata lain, atau mulai dari template yang mirip lalu ganti isinya.<button type="button" class="biasa" onclick={() => { carian = ''; saring = 'Semua'; }}>Tampilkan semua</button></p>{/each}
			</div>
		</div>

		{#if dilihat}
			<form class="lihat" method="POST" action="?/create" use:enhance={kirim} aria-label="Pratinjau {dilihat.nama}">
				<header>
					<button type="button" class="ik" aria-label="Kembali ke daftar" onclick={kembali} use:fokus><ArrowLeft size={18} /></button>
					<div class="nama"><h2>{dilihat.nama}</h2><small>{dilihat.jelas}</small></div>
					{#if dilihat.kunci !== 'kosong'}
						<div class="alat"><button type="button" class="ik" aria-label="Template sebelumnya" disabled={urut < 1} onclick={() => geser(-1)}><ChevronLeft size={18} /></button><button type="button" class="ik" aria-label="Template berikutnya" disabled={urut < 0 || urut >= tampil.length - 1} onclick={() => geser(1)}><ChevronRight size={18} /></button></div>
						<div class="alat layar"><button type="button" class="ik" class:aktif={!hp} aria-pressed={!hp} aria-label="Tampilan komputer" onclick={() => (hp = false)}><Monitor size={17} /></button><button type="button" class="ik" class:aktif={hp} aria-pressed={hp} aria-label="Tampilan HP" onclick={() => (hp = true)}><Smartphone size={17} /></button></div>
					{/if}
				</header>
				<div class="utuh" bind:this={wadah} use:skala={hp ? 390 : 1200}>
					{#if dilihat.kunci === 'kosong'}<p class="nihil">Mulai dari halaman kosong dan susun sendiri dari blok yang tersedia.</p>
					{:else}{#key dilihat.kunci}<div inert style="width:{hp ? 390 : 1200}px"><Halaman dok={dok(dilihat.kunci)} k={konteks(dilihat)} /></div>{/key}{/if}
				</div>
				<footer>
					{#if galat}<p class="galat" role="alert">{galat}</p>{/if}
					<input type="hidden" name="template" value={dilihat.kunci} />
					<label>Nama halaman<input name="title" maxlength="120" required bind:value={judul} /></label>
					{#if dilihat.kunci !== 'kosong'}<button type="button" class="biasa" disabled={sibuk} onclick={() => (ai = { template: dilihat })}><Wand size={16} />Isi dengan AI</button>{/if}<button class="utama" disabled={sibuk || !judul.trim()}>{sibuk ? 'Membuat…' : 'Pakai template ini'}</button>
				</footer>
			</form>
		{/if}
		{#if ai}<BuatAI template={ai.template} {tutup} kembali={() => (ai = null)} pakaiTemplate={(k) => { ai = null; lihat(DAFTAR.find((t) => t.kunci === k) || DAFTAR[0]); }} />{/if}
	</div>
</div>

<style>
	.latar { position: fixed; inset: 0; z-index: 500; background: rgb(20 24 22/.55); display: grid; place-items: center; padding: 16px; }
	.jendela { --garis: #e0e3de; --redup: #59615c; position: relative; width: min(1240px, 100%); height: min(860px, 94dvh); background: #fff; color: #1b1f1d; border-radius: 16px; overflow: hidden; }
	.daftar, .lihat { position: absolute; inset: 0; display: flex; flex-direction: column; background: inherit; }
	header { display: flex; align-items: center; gap: 12px; padding: 14px 20px 10px; flex: none; } h2 { font-size: 18px; font-weight: 700; line-height: 1.3; }
	.cari { flex: 1; max-width: 420px; margin-left: auto; display: flex; align-items: center; gap: 8px; border: 1px solid var(--garis); border-radius: 10px; padding: 0 12px; color: var(--redup); } .cari:focus-within { outline: 2px solid #2f6fed; outline-offset: 1px; } .cari input { flex: 1; min-width: 0; height: 40px; font-size: 14px; background: none; border: 0; outline: 0; box-shadow: none; padding: 0; color: inherit; }
	.saring { display: flex; gap: 6px; padding: 4px 20px 14px; overflow-x: auto; flex: none; flex-wrap: wrap; scrollbar-width: none; } .saring button { padding: 7px 13px; border-radius: 99px; font-size: 13px; font-weight: 600; color: var(--redup); white-space: nowrap; border: 1px solid var(--garis); } .saring span { margin-left: 6px; font-weight: 500; opacity: .75; font-variant-numeric: tabular-nums; } .saring .aktif { background: #1b1f1d; color: #fff; border-color: #1b1f1d; }
	.pilihan { flex: 1; overflow: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(270px, 100%), 1fr)); gap: 22px 18px; padding: 4px 20px 24px; align-content: start; }
	.ajak { grid-column: 1 / -1; display: flex; align-items: center; gap: 16px; text-align: left; padding: 16px 20px; border-radius: 12px; background: #1d4d40; color: #fff; } .ajak:hover { background: #163c32; } .ajak b { display: block; font-size: 15px; } .ajak small { color: rgb(255 255 255/.82); }
	.kartu { display: grid; gap: 4px; text-align: left; font-size: 14px; align-content: start; border-radius: 12px; } .kartu b { margin-top: 8px; }
	.gbr { display: block; position: relative; height: 210px; overflow: hidden; background: #f3f4f1; border: 1px solid var(--garis); border-radius: 12px; } .gbr > span { display: block; position: absolute; top: 0; left: 0; width: 1200px; transform-origin: 0 0; transform: scale(var(--skala, .25)); } .kartu:hover .gbr { border-color: #1d4d40; box-shadow: 0 0 0 1px #1d4d40; } .gbr i { position: absolute; inset: 0; display: grid; place-items: center; color: #8a918c; }
	small { color: var(--redup); font-size: 12.5px; line-height: 1.45; }
	.nihil { grid-column: 1 / -1; padding: 60px 20px; text-align: center; color: var(--redup); font-size: 14px; line-height: 1.6; display: grid; gap: 16px; justify-items: center; max-width: 480px; margin: 0 auto; }
	.lihat header { border-bottom: 1px solid var(--garis); padding-block: 10px; } .nama { flex: 1; min-width: 0; } .nama h2 { font-size: 16px; } .nama small { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
	.alat { display: flex; } .layar { border: 1px solid var(--garis); border-radius: 10px; } .layar .aktif { background: #1b1f1d; color: #fff; }
	.utuh { flex: 1; overflow: auto; background: #e9ebe7; } .utuh > div { zoom: var(--skala, 1); margin: 0 auto; background: #fff; }
	footer { display: flex; gap: 12px; padding: 12px 20px; border-top: 1px solid var(--garis); align-items: center; flex-wrap: wrap; } footer label { flex: 1; min-width: 220px; display: flex; align-items: center; gap: 12px; font-size: 13px; font-weight: 600; white-space: nowrap; } footer label input { flex: 1; min-width: 0; border: 1px solid #d0d4ce; border-radius: 9px; padding: 10px 14px; font-size: 14px; font-weight: 400; }
	.utama, .biasa { display: inline-flex; align-items: center; justify-content: center; gap: 8px; min-height: 44px; padding: 0 20px; border-radius: 9px; font-size: 14px; font-weight: 600; white-space: nowrap; } .utama { background: #1d4d40; color: #fff; } .utama:hover { background: #163c32; } .biasa { border: 1px solid #d9dcd7; }
	.ik { width: 40px; height: 40px; display: grid; place-items: center; border-radius: 9px; color: var(--redup); flex: none; } .ik:hover:not(.aktif) { background: #f3f5f1; } button:disabled { opacity: .4; }
	:is(button, footer input):focus-visible { outline: 2px solid #2f6fed; outline-offset: 2px; } .galat { width: 100%; color: #96281b; font-size: 13px; font-weight: 600; }
	:global(.dark) .jendela { --garis: #2a323a; --redup: #a3adb5; background: #161c22; color: #eef1f3; } :global(.dark) h2 { color: #eef1f3; } :global(.dark) .saring .aktif, :global(.dark) .layar .aktif { background: #eef1f3; color: #161c22; } :global(.dark) .ik:hover:not(.aktif) { background: #232b33; } :global(.dark) footer label input { background: #1f262d; border-color: #3a444d; color: #eef1f3; } :global(.dark) .utuh { background: #0f1317; } :global(.dark) .galat { color: #f0a094; }
	@media (max-width: 640px) {
		.latar { padding: 0; } .jendela { height: 100dvh; border-radius: 0; } header { padding: 10px 14px; flex-wrap: wrap; } .daftar header h2 { flex: 1; } .cari { order: 3; flex-basis: 100%; max-width: none; margin: 0; } .cari input { font-size: 16px; } .saring { padding-inline: 14px; flex-wrap: nowrap; } .kosong .gbr { height: 88px; } .pilihan { padding-inline: 14px; }
		.lihat header { flex-wrap: nowrap; gap: 6px; padding-inline: 8px; } .nama small { display: none; } .layar { display: none; } footer { padding: 10px 14px; } footer label { min-width: 100%; } footer label input { font-size: 16px; } footer .utama { width: 100%; }
	}
</style>
