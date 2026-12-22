<script>
	import { enhance } from '$app/forms';
	import PageLayout from '$lib/components/PageLayout.svelte';
	import Halaman from '$lib/landing/Halaman.svelte';
	import { TEMPLATE } from '$lib/landing/template.js';
	import { TEMA } from '$lib/landing/tema.js';
	import { urlFont } from '$lib/landing/alat.js';
	import Plus from 'lucide-svelte/icons/plus';
	import Pencil from 'lucide-svelte/icons/pencil';
	import Eye from 'lucide-svelte/icons/eye';
	import Copy from 'lucide-svelte/icons/copy';
	import Link from 'lucide-svelte/icons/link';
	import Trash from 'lucide-svelte/icons/trash-2';
	import X from 'lucide-svelte/icons/x';

	let { data, form } = $props();
	const unit = $derived(data.unit);
	let buat = $state(false);
	let dipilih = $state('iklan-produk');
	let saring = $state('Semua');
	let judul = $state('');
	let sibuk = $state(false);
	let disalin = $state(0);
	let hapus = $state(/** @type {any} */ (null));

	const guna = ['Semua', ...new Set(TEMPLATE.map((t) => t.untuk))];
	const tampil = $derived(TEMPLATE.filter((t) => saring === 'Semua' || t.untuk === saring));
	/** @type {Record<string, any>} */
	const contoh = {};
	const dokContoh = (/** @type {string} */ k) => (contoh[k] ??= (() => { const d = TEMPLATE.find((t) => t.kunci === k)?.buat({ nama: 'Nama Usaha' }); return { ...d, bagian: d.bagian.slice(0, 3) }; })());
	const produkContoh = ['Produk pertama', 'Produk kedua', 'Produk ketiga', 'Produk keempat'].map((nama, i) => ({ id: i + 1, nama, hargaJual: 75000 + i * 20000, stok: 12, foto: '' }));
	const font = $derived(urlFont([...data.pages.map((p) => p.dok.tema), ...(buat ? TEMA.map((t) => t.tema) : [])].flatMap((t) => [t.font, t.fontJudul])));
	const angka = (/** @type {number | null} */ n) => (n == null ? '–' : n.toLocaleString('id-ID'));
	const konversi = (/** @type {any} */ p) => (p.lihat ? `${Math.min(100, (p.kontak / p.lihat) * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%` : '–');
	async function salin(/** @type {any} */ p) { try { await navigator.clipboard.writeText(`${data.asal}/w/lp/${p.pageSlug}`); disalin = p.id; setTimeout(() => (disalin = 0), 1800); } catch { /* izin ditolak */ } }
	const tunggu = () => { sibuk = true; return async (/** @type {any} */ { update }) => { await update({ reset: false }); sibuk = false; hapus = null; }; };
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') { buat = false; hapus = null; } }} />

<svelte:head>{#if font}<link rel="stylesheet" href={font} />{/if}</svelte:head>

<PageLayout title="Landing Page" subtitle="Halaman promosi untuk iklan, katalog, acara, dan lainnya" badge="Ecommerce" slug={unit.slug} {unit}>
	<div slot="actions"><button type="button" class="utama" onclick={() => (buat = true)}><Plus size={16} />Buat halaman</button></div>

	{#if form?.error && !buat}<p class="galat" role="alert">{form.error}</p>{/if}

	{#if data.pages.length}
		<div class="kisi">
			{#each data.pages as p (p.id)}
				<article>
					<div class="gbr"><span inert><Halaman dok={p.dok} k={{ contoh: true, produk: produkContoh }} /></span><a class="lapis" href="/ecommerce/{unit.slug}/landing-page/{p.id}/edit" aria-label="Edit {p.title}"></a></div>
					<div class="info">
						<div class="nama"><h2>{p.title}</h2><span class="cap" class:terbit={p.isActive}>{p.isActive ? (p.adaDraf ? 'Terbit, ada draf' : 'Terbit') : 'Draf'}</span></div>
						<button type="button" class="alamat" onclick={() => salin(p)} title="Salin tautan"><Link size={13} />{disalin === p.id ? 'Tautan disalin' : `/w/lp/${p.pageSlug}`}</button>
						<dl><div><dt>Kunjungan</dt><dd>{angka(p.lihat)}</dd></div><div><dt>Kontak masuk</dt><dd>{angka(p.kontak)}</dd></div><div><dt>Konversi</dt><dd>{konversi(p)}</dd></div></dl>
						<div class="aksi">
							<a class="utama" href="/ecommerce/{unit.slug}/landing-page/{p.id}/edit"><Pencil size={14} />Edit</a>
							<a class="biasa" href="/w/lp/{p.pageSlug}{p.isActive ? '' : '?pratinjau=1'}" target="_blank" rel="noopener"><Eye size={15} />Lihat</a>
							<form method="POST" action="?/toggle" use:enhance={tunggu}><input type="hidden" name="page_id" value={p.id} /><button class="biasa" disabled={sibuk}>{p.isActive ? 'Sembunyikan' : 'Terbitkan'}</button></form>
							<form method="POST" action="?/gandakan" use:enhance={tunggu}><input type="hidden" name="page_id" value={p.id} /><button class="ik" disabled={sibuk} aria-label="Gandakan {p.title}" title="Gandakan"><Copy size={15} /></button></form>
							<button type="button" class="ik" aria-label="Hapus {p.title}" title="Hapus" onclick={() => (hapus = p)}><Trash size={15} /></button>
						</div>
					</div>
				</article>
			{/each}
		</div>
	{:else}
		<div class="hampa"><h2>Belum ada halaman</h2><p>Pilih template, ganti isinya, lalu pasang tautannya di iklan atau bio.</p><button type="button" class="utama" onclick={() => (buat = true)}><Plus size={16} />Buat halaman pertama</button></div>
	{/if}
</PageLayout>

{#if hapus}
	<div class="latar" role="presentation" onclick={(e) => e.target === e.currentTarget && (hapus = null)}>
		<div class="jendela kecil" role="dialog" aria-modal="true" aria-label="Hapus halaman">
			<h2>Hapus "{hapus.title}"?</h2><p>Halaman{hapus.kontak ? ` beserta ${angka(hapus.kontak)} kontak yang masuk lewat halaman ini` : ''} akan dihapus permanen. Kalau hanya ingin menutupnya, pakai Sembunyikan.</p>
			<div class="aksi kanan"><button type="button" class="biasa" onclick={() => (hapus = null)}>Batal</button><form method="POST" action="?/delete" use:enhance={tunggu}><input type="hidden" name="page_id" value={hapus.id} /><button class="utama bahaya" disabled={sibuk}>Hapus permanen</button></form></div>
		</div>
	</div>
{/if}

{#if buat}
	<div class="latar" role="presentation" onclick={(e) => e.target === e.currentTarget && (buat = false)}>
		<form class="jendela" role="dialog" aria-modal="true" aria-label="Buat halaman" method="POST" action="?/create" use:enhance={tunggu}>
			<header><h2>Pilih template</h2><button type="button" class="ik" aria-label="Tutup" onclick={() => (buat = false)}><X size={18} /></button></header>
			<div class="saring">{#each guna as g (g)}<button type="button" class:aktif={saring === g} aria-pressed={saring === g} onclick={() => (saring = g)}>{g}</button>{/each}</div>
			<div class="pilihan">
				{#each tampil as t (t.kunci)}
					<label class:aktif={dipilih === t.kunci}><input type="radio" name="template" value={t.kunci} bind:group={dipilih} />
						<span class="gbr" inert>{#if t.kunci === 'kosong'}<i><Plus size={26} /></i>{:else}<span><Halaman dok={dokContoh(t.kunci)} k={{ contoh: true, produk: produkContoh, toko: 'contoh' }} /></span>{/if}</span>
						<b>{t.nama}</b><small>{t.jelas}</small></label>
				{/each}
			</div>
			<footer>{#if form?.error}<p class="galat" role="alert">{form.error}</p>{/if}<input name="title" aria-label="Nama halaman" placeholder="Nama halaman, mis. Promo Akhir Tahun" maxlength="120" required bind:value={judul} /><button class="utama" disabled={sibuk || !judul.trim()}>{sibuk ? 'Membuat…' : 'Buat dan edit'}</button></footer>
		</form>
	</div>
{/if}

<style>
	.kisi { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(330px, 100%), 1fr)); gap: 20px; margin-top: 18px; } article { background: #fff; border: 1px solid #e0e3de; border-radius: 14px; overflow: hidden; }
	.gbr { display: block; height: 190px; overflow: hidden; position: relative; background: #f3f4f1; border-bottom: 1px solid #e6e8e4; container-type: inline-size; } .gbr > span { display: block; position: absolute; top: 0; left: 0; width: 1200px; transform-origin: 0 0; transform: scale(calc(100cqw / 1200px)); pointer-events: none; }
	.lapis { position: absolute; inset: 0; }
	.info { padding: 16px; display: grid; gap: 12px; color: #1b1f1d; } .nama { display: flex; justify-content: space-between; gap: 10px; align-items: flex-start; } h2 { font-size: 15.5px; font-weight: 700; line-height: 1.35; } .cap { font-size: 12px; font-weight: 600; padding: 3px 9px; border-radius: 99px; background: #eff1ed; color: #59615c; white-space: nowrap; } .cap.terbit { background: #e3f0e8; color: #1d5a38; }
	.alamat { display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: #59615c; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .alamat:hover { color: #1b1f1d; }
	dl { display: grid; grid-template-columns: repeat(3, 1fr); margin: 0; } dt { font-size: 12px; color: #6c746f; } dd { margin: 0; font-size: 17px; font-weight: 700; font-variant-numeric: tabular-nums; }
	.aksi { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; } .aksi.kanan { justify-content: flex-end; } .utama, .biasa { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 38px; padding: 0 14px; border-radius: 9px; font-size: 13px; font-weight: 600; white-space: nowrap; } .utama { background: #1d4d40; color: #fff; } .utama:hover { background: #163c32; } .bahaya { background: #a3301f; } .bahaya:hover { background: #862616; } .biasa { border: 1px solid #d9dcd7; background: #fff; color: #1b1f1d; } .biasa:hover, .ik:hover { background: #f3f5f1; } button:disabled { opacity: .45; } .ik { width: 36px; height: 38px; display: grid; place-items: center; border-radius: 9px; color: #59615c; }
	:is(a, button, input):focus-visible { outline: 2px solid #2f6fed; outline-offset: 2px; }
	.hampa { text-align: center; padding: 80px 20px; color: #59615c; display: grid; justify-items: center; gap: 8px; } .hampa h2 { font-size: 18px; } .hampa .utama { margin-top: 12px; } .galat { color: #96281b; font-size: 13px; font-weight: 600; }
	:global(.dark) article, :global(.dark) .jendela { background: #161c22; border-color: #2a323a; } :global(.dark) :is(.info, .jendela, h2, .hampa h2) { color: #eef1f3; } :global(.dark) :is(.alamat, dt, small, .hampa, .jendela p) { color: #a3adb5; } :global(.dark) .biasa { background: transparent; border-color: #3a444d; color: #eef1f3; } :global(.dark) :is(.biasa, .ik):hover { background: #232b33; } :global(.dark) footer input { background: #1f262d; border-color: #3a444d; color: #eef1f3; }
	.latar { position: fixed; inset: 0; z-index: 500; background: rgb(20 24 22/.55); display: grid; place-items: center; padding: 16px; } .jendela { width: min(1060px, 100%); height: min(780px, 94dvh); background: #fff; color: #1b1f1d; border-radius: 16px; display: flex; flex-direction: column; overflow: hidden; } .jendela.kecil { width: min(440px, 100%); height: auto; padding: 22px; gap: 14px; font-size: 14px; line-height: 1.55; }
	header { display: flex; justify-content: space-between; align-items: center; padding: 16px 20px 8px; } header h2 { font-size: 18px; } .saring { display: flex; gap: 6px; padding: 4px 20px 14px; overflow-x: auto; flex: none; } .saring button { padding: 7px 13px; border-radius: 99px; font-size: 13px; font-weight: 600; color: #59615c; white-space: nowrap; border: 1px solid #dfe2dd; } .saring .aktif { background: #1b1f1d; color: #fff; border-color: #1b1f1d; } :global(.dark) .saring .aktif { background: #eef1f3; color: #161c22; }
	.pilihan { flex: 1; overflow: auto; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(280px, 100%), 1fr)); gap: 18px; padding: 4px 20px 20px; align-content: start; } .pilihan label { display: grid; gap: 4px; cursor: pointer; font-size: 14px; align-content: start; } .pilihan input { position: absolute; opacity: 0; } .pilihan .gbr { border: 1px solid #dfe2dd; border-radius: 12px; height: 210px; margin-bottom: 6px; } .pilihan .aktif .gbr, .pilihan label:focus-within .gbr { border-color: #1d4d40; box-shadow: 0 0 0 2px #1d4d40; } .gbr i { position: absolute; inset: 0; display: grid; place-items: center; color: #8a918c; } small { color: #59615c; font-size: 12.5px; line-height: 1.45; }
	footer { display: flex; gap: 10px; padding: 14px 20px; border-top: 1px solid #e0e3de; align-items: center; flex-wrap: wrap; } footer input { flex: 1; min-width: 200px; border: 1px solid #d0d4ce; border-radius: 9px; padding: 11px 14px; font-size: 14px; } footer .utama { min-height: 44px; padding: 0 20px; } :global(.dark) :is(footer, .gbr) { border-color: #2a323a; }
</style>
