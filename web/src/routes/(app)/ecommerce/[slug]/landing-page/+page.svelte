<script>
	import { enhance } from '$app/forms';
	import PageLayout from '$lib/components/PageLayout.svelte';
	import Halaman from '$lib/landing/Halaman.svelte';
	import { skala } from '$lib/landing/skala.js';
	import { fontDipakai, urlFont } from '$lib/landing/alat.js';
	import Plus from 'lucide-svelte/icons/plus';
	import Pencil from 'lucide-svelte/icons/pencil';
	import Eye from 'lucide-svelte/icons/eye';
	import Copy from 'lucide-svelte/icons/copy';
	import Link from 'lucide-svelte/icons/link';
	import Grafik from 'lucide-svelte/icons/chart-column';
	import Trash from 'lucide-svelte/icons/trash-2';

	let { data, form } = $props();
	const unit = $derived(data.unit);
	let buat = $state(false);
	let sibuk = $state(false);
	let disalin = $state(0);
	let hapus = $state(/** @type {any} */ (null));

	const produkContoh = ['Produk pertama', 'Produk kedua', 'Produk ketiga', 'Produk keempat'].map((nama, i) => ({ id: i + 1, nama, hargaJual: 75000 + i * 20000, stok: 12, foto: '' }));
	const font = $derived(urlFont(data.pages.flatMap((p) => fontDipakai(p.dok))));
	const angka = (/** @type {number | null} */ n) => (n == null ? '–' : n.toLocaleString('id-ID'));
	const konversi = (/** @type {any} */ p) => (p.lihat ? `${Math.min(100, (p.kontak / p.lihat) * 100).toLocaleString('id-ID', { maximumFractionDigits: 1 })}%` : '–');
	async function salin(/** @type {any} */ p) { try { await navigator.clipboard.writeText(`${data.asal}/w/lp/${p.pageSlug}`); disalin = p.id; setTimeout(() => (disalin = 0), 1800); } catch { /* izin ditolak */ } }
	const tunggu = () => { sibuk = true; return async (/** @type {any} */ { update }) => { await update({ reset: false }); sibuk = false; hapus = null; }; };
</script>

<svelte:window onkeydown={(e) => { if (e.key === 'Escape') hapus = null; }} />

<svelte:head>{#if font}<link rel="stylesheet" href={font} />{/if}</svelte:head>

<PageLayout title="Landing Page" subtitle="Halaman promosi untuk iklan, katalog, acara, dan lainnya" badge="Ecommerce" slug={unit.slug} {unit}>
	<div slot="actions" class="atas-aksi"><a class="biasa" href="/ecommerce/{unit.slug}/analisis"><Grafik size={16} />Analisis</a><button type="button" class="utama" onclick={() => (buat = true)}><Plus size={16} />Buat halaman</button></div>

	{#if form?.error && !buat}<p class="galat" role="alert">{form.error}</p>{/if}

	{#if data.pages.length}
		<div class="kisi">
			{#each data.pages as p (p.id)}
				<article>
					<div class="gbr" use:skala><span inert><Halaman dok={p.dok} k={{ contoh: true, produk: produkContoh }} /></span><a class="lapis" href="/ecommerce/{unit.slug}/landing-page/{p.id}/edit" aria-label="Edit {p.title}"></a></div>
					<div class="info">
						<div class="nama"><h2>{p.title}</h2><span class="cap" class:terbit={p.isActive}>{p.isActive ? (p.adaDraf ? 'Terbit, ada draf' : 'Terbit') : 'Draf'}</span></div>
						<button type="button" class="alamat" onclick={() => salin(p)} title="Salin tautan"><Link size={13} />{disalin === p.id ? 'Tautan disalin' : `/w/lp/${p.pageSlug}`}</button>
						<dl><div><dt>Kunjungan</dt><dd>{angka(p.lihat)}</dd></div><div><dt>Kontak masuk</dt><dd>{angka(p.kontak)}</dd></div><div><dt>Konversi</dt><dd>{konversi(p)}</dd></div></dl>
						<div class="aksi">
							<a class="utama" href="/ecommerce/{unit.slug}/landing-page/{p.id}/edit"><Pencil size={14} />Edit</a>
							<a class="biasa" href="/w/lp/{p.pageSlug}{p.isActive ? '' : '?pratinjau=1'}" target="_blank" rel="noopener"><Eye size={15} />Lihat</a>
							<a class="ik" href="/ecommerce/{unit.slug}/analisis?halaman={p.id}" aria-label="Analisis {p.title}" title="Analisis"><Grafik size={15} /></a>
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
	{#await import('$lib/landing/PilihTemplate.svelte')}
		<div class="latar" role="status"><p class="tunggu">Menyiapkan template…</p></div>
	{:then { default: PilihTemplate }}<PilihTemplate galat={form?.error || ''} tutup={() => (buat = false)} />
	{:catch}<div class="latar"><div class="jendela kecil" role="alertdialog" aria-label="Gagal memuat"><p>Daftar template gagal dimuat. Periksa koneksi lalu coba lagi.</p><div class="aksi kanan"><button type="button" class="utama" onclick={() => (buat = false)}>Tutup</button></div></div></div>
	{/await}
{/if}

<style>
	.atas-aksi { display: flex; gap: 8px; flex-wrap: wrap; }
	.kisi { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(330px, 100%), 1fr)); gap: 20px; margin-top: 18px; } article { background: #fff; border: 1px solid #e0e3de; border-radius: 14px; overflow: hidden; }
	.gbr { display: block; height: 190px; overflow: hidden; position: relative; background: #f3f4f1; border-bottom: 1px solid #e6e8e4; } .gbr > span { display: block; position: absolute; top: 0; left: 0; width: 1200px; transform-origin: 0 0; transform: scale(var(--skala, .28)); pointer-events: none; }
	.lapis { position: absolute; inset: 0; }
	.info { padding: 16px; display: grid; gap: 12px; color: #1b1f1d; } .nama { display: flex; justify-content: space-between; gap: 10px; align-items: flex-start; } h2 { font-size: 15.5px; font-weight: 700; line-height: 1.35; } .cap { font-size: 12px; font-weight: 600; padding: 3px 9px; border-radius: 99px; background: #eff1ed; color: #59615c; white-space: nowrap; } .cap.terbit { background: #e3f0e8; color: #1d5a38; }
	.alamat { display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: #59615c; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .alamat:hover { color: #1b1f1d; }
	dl { display: grid; grid-template-columns: repeat(3, 1fr); margin: 0; } dt { font-size: 12px; color: #6c746f; } dd { margin: 0; font-size: 17px; font-weight: 700; font-variant-numeric: tabular-nums; }
	.aksi { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; } .aksi.kanan { justify-content: flex-end; } .utama, .biasa { display: inline-flex; align-items: center; justify-content: center; gap: 7px; min-height: 38px; padding: 0 14px; border-radius: 9px; font-size: 13px; font-weight: 600; white-space: nowrap; } .utama { background: #1d4d40; color: #fff; } .utama:hover { background: #163c32; } .bahaya { background: #a3301f; } .bahaya:hover { background: #862616; } .biasa { border: 1px solid #d9dcd7; background: #fff; color: #1b1f1d; } .biasa:hover, .ik:hover { background: #f3f5f1; } button:disabled { opacity: .45; } .ik { width: 36px; height: 38px; display: grid; place-items: center; border-radius: 9px; color: #59615c; }
	:is(a, button):focus-visible { outline: 2px solid #2f6fed; outline-offset: 2px; }
	.hampa { text-align: center; padding: 80px 20px; color: #59615c; display: grid; justify-items: center; gap: 8px; } .hampa h2 { font-size: 18px; } .hampa .utama { margin-top: 12px; } .galat { color: #96281b; font-size: 13px; font-weight: 600; }
	:global(.dark) article, :global(.dark) .jendela { background: #161c22; border-color: #2a323a; } :global(.dark) :is(.info, .jendela, h2, .hampa h2) { color: #eef1f3; } :global(.dark) :is(.alamat, dt, .hampa, .jendela p) { color: #a3adb5; } :global(.dark) .biasa { background: transparent; border-color: #3a444d; color: #eef1f3; } :global(.dark) :is(.biasa, .ik):hover { background: #232b33; }
	.latar { position: fixed; inset: 0; z-index: 500; background: rgb(20 24 22/.55); display: grid; place-items: center; padding: 16px; } .jendela { background: #fff; color: #1b1f1d; border-radius: 16px; display: flex; flex-direction: column; overflow: hidden; } .jendela.kecil { width: min(440px, 100%); height: auto; padding: 22px; gap: 14px; font-size: 14px; line-height: 1.55; }
	.tunggu { color: #fff; font-weight: 600; } :global(.dark) .gbr { border-color: #2a323a; }
</style>
