<script>
	/** Panel kiri: tambah blok/elemen, lapisan, tema, dan pengaturan halaman. */
	import Bidang from './Bidang.svelte';
	import ChevronDown from 'lucide-svelte/icons/chevron-down';
	import Eye from 'lucide-svelte/icons/eye-off';
	import Halaman from '../Halaman.svelte';
	import PanelAnimasi from './PanelAnimasi.svelte';
	import PanelAsisten from './PanelAsisten.svelte';
	import { IKON_UI } from './ikonUi.js';
	import { B, BLOK } from '../blok.js';
	import { ELEMEN, halaman, salinBaru } from '../model.js';
	import { teksPolos } from '../alat.js';
	import { TEMA } from '../tema.js';
	import { SUSUNAN } from './skema.js';

	/** @type {{ ed: import('./keadaan.svelte.js').Editor, tab: string, asal: string, mulaiSeret: (ev: PointerEvent, apa: any) => void, sesudah: () => void, sisipDi: number | null, putar: () => void, baru?: boolean }} */
	let { ed, tab, asal, mulaiSeret, sesudah, sisipDi, putar, baru = false } = $props();
	const grup = Object.entries(Object.groupBy(Object.entries(ELEMEN), ([, d]) => d.grup));
	const GRUP = ['Semua', ...new Set(BLOK.map((b) => b.grup))];
	let terbuka = $state(/** @type {Record<string, boolean>} */ ({}));
	let alamatBaru = $state(ed.alamat);
	let pesanAlamat = $state('');
	let kelompok = $state('Semua');
	let carian = $state('');
	let pesanBlok = $state('');
	let diseret = '';
	$effect(() => { ed.muatBlok().then((h) => { if (!h.success) pesanBlok = h.pesan; }); });
	const tampil = $derived(BLOK.filter((b) => (kelompok === 'Semua' || b.grup === kelompok) && (!carian.trim() || `${b.nama} ${b.grup}`.toLowerCase().includes(carian.trim().toLowerCase()))));
	/** Gambar kecil blok baru dibuat saat hampir terlihat; puluhan halaman mini sekaligus terlalu berat. */
	let terlihat = $state(/** @type {Record<string, boolean>} */ ({}));
	const pantau = (/** @type {HTMLElement} */ el, /** @type {string} */ k) => {
		if (terlihat[k]) return;
		const o = new IntersectionObserver((d) => { if (d.some((x) => x.isIntersecting)) { terlihat[k] = true; o.disconnect(); } }, { rootMargin: '300px' });
		o.observe(el);
		return { destroy: () => o.disconnect() };
	};
	/** @type {Record<string, any>} */
	const simpananContoh = {};
	const contohBlok = (/** @type {string} */ k) => (simpananContoh[k] ??= /** @type {any} */ (B)[k]({}));
	const namaElemen = (/** @type {any} */ e) => teksPolos(e.data.html || e.data.teks || e.data.judul || e.data.nama || '').slice(0, 30) || ELEMEN[e.jenis].label;
	const set = (/** @type {'tema' | 'seo' | 'lacak' | 'wa'} */ kel, /** @type {string} */ k) => (/** @type {any} */ v) => ed.ubah(() => { ed.dok[kel][k] = v ?? ''; }, `${kel}.${k}`);
	const ketuk = (/** @type {() => void} */ f) => () => { f(); sesudah(); };
	async function gantiAlamat() {
		pesanAlamat = '';
		const h = await ed.simpan('draf', { alamat: alamatBaru });
		pesanAlamat = h.success ? 'Alamat tersimpan.' : h.pesan;
		if (h.success) alamatBaru = h.pageSlug;
	}
</script>

{#if tab === 'blok'}
	<p class="bantu">{sisipDi != null ? 'Pilih blok untuk ditaruh di tempat yang kamu tandai.' : 'Klik untuk menambah, atau seret ke halaman.'}</p>
	<input class="cari" type="search" aria-label="Cari blok" placeholder="Cari blok, mis. harga" bind:value={carian} />
	<div class="saring">{#each GRUP as g (g)}<button type="button" class:aktif={kelompok === g} aria-pressed={kelompok === g} onclick={() => (kelompok = g)}>{g}</button>{/each}<button type="button" class:aktif={kelompok === 'Blok saya'} aria-pressed={kelompok === 'Blok saya'} onclick={() => (kelompok = 'Blok saya')}>Blok saya</button></div>
	{#if kelompok === 'Semua' && !carian}<h3>Susunan kosong</h3>
	<div class="susun">{#each SUSUNAN as s (s.join())}<button type="button" aria-label="Section {s.length} kolom" onclick={ketuk(() => ed.tambahSusunan(s, sisipDi ?? undefined))}><span>{#each s as l, i (i)}<i style="flex:{l}"></i>{/each}</span></button>{/each}</div>
	{/if}
	{#if kelompok === 'Blok saya'}
		<div class="blok">{#each ed.blokSaya as b (b.id)}<div class="punya"><button type="button" onclick={ketuk(() => ed.sisipBagian(salinBaru($state.snapshot(b.isi)), sisipDi ?? undefined))}><span class="mini" aria-hidden="true" inert><span><Halaman dok={{ ...halaman([b.isi]), tema: ed.dok.tema }} k={{ contoh: true, produk: ed.produk }} /></span></span>{b.nama}</button><button type="button" class="hps" aria-label="Hapus blok {b.nama}" onclick={async () => { const h = await ed.hapusBlok(b.id); pesanBlok = h.success ? '' : h.pesan; }}>Hapus</button></div>{:else}<p class="bantu">{pesanBlok || 'Belum ada. Klik kanan sebuah section di halaman, lalu pilih "Simpan section ke Blok saya".'}</p>{/each}</div>
	{:else}
		<h3>{carian ? `${tampil.length} blok` : 'Blok siap pakai'}</h3>
		<div class="blok">{#each tampil as b (b.kunci)}<button type="button" use:pantau={b.kunci} onpointerdown={(/** @type {PointerEvent} */ ev) => mulaiSeret(ev, { blok: b.kunci, nama: b.nama })} onclick={ketuk(() => ed.tambahBlok(b.kunci, sisipDi ?? undefined))}>
			<span class="mini" aria-hidden="true" inert>{#if terlihat[b.kunci]}<span><Halaman dok={{ ...halaman([contohBlok(b.kunci)]), tema: ed.dok.tema }} k={{ contoh: true, produk: ed.produk }} /></span>{/if}</span>{b.nama}</button>{/each}</div>
	{/if}
{:else if tab === 'elemen'}
	<p class="bantu">Seret ke halaman, atau klik untuk menaruhnya setelah yang sedang dipilih.</p>
	{#each grup as [n, isi] (n)}
		<h3>{n}</h3>
		<div class="elemen">{#each isi || [] as [k, d] (k)}{@const I = IKON_UI[d.ikon]}<button type="button" onpointerdown={(ev) => mulaiSeret(ev, { elemen: k, nama: d.label })} onclick={ketuk(() => ed.tambahElemen(k))}><I size={19} strokeWidth={1.7} />{d.label}</button>{/each}</div>
	{/each}
{:else if tab === 'lapisan'}
	{#if !ed.dok.bagian.length}<p class="bantu">Halaman masih kosong.</p>{/if}
	<p class="bantu">Seret baris untuk memindahkan.</p>
	<ol class="lapis">
		{#each ed.dok.bagian as b, i (b.id)}
			<li>
				<div class="brs" draggable="true" role="group" ondragstart={(e) => { diseret = b.id; e.dataTransfer?.setData('text/plain', diseret); }} ondragover={(e) => e.preventDefault()} ondrop={(e) => { e.preventDefault(); ed.pindahKe(diseret, b.id); }} class:aktif={ed.pilih?.id === b.id}><button type="button" class="buka" aria-label="Buka isi" aria-expanded={!!terbuka[b.id]} onclick={() => (terbuka[b.id] = !terbuka[b.id])}><ChevronDown size={14} style="transform:rotate({terbuka[b.id] ? 0 : -90}deg)" /></button><button type="button" class="nm" onclick={() => ed.pilihId(b.id)}>{b.peran === 'popup' ? 'Popup: ' : b.peran === 'bilah' ? 'Bilah: ' : ''}{b.nama || teksPolos(b.kolom.flatMap((/** @type {any} */ k) => k.isi).find((/** @type {any} */ e) => e.jenis === 'judul')?.data.html).slice(0, 30) || `Section ${i + 1}`}</button>{#if b.gaya.sembunyi}<Eye size={13} />{/if}
					<button type="button" class="nk" disabled={i === 0} aria-label="Naikkan" onclick={() => ed.geser(b.id, -1)}>↑</button><button type="button" class="nk" disabled={i === ed.dok.bagian.length - 1} aria-label="Turunkan" onclick={() => ed.geser(b.id, 1)}>↓</button></div>
				{#if terbuka[b.id]}{#each b.kolom as k, j (k.id)}<div class="brs d1" role="group" ondragover={(e) => e.preventDefault()} ondrop={(e) => { e.preventDefault(); ed.pindahKe(diseret, k.id); }} class:aktif={ed.pilih?.id === k.id}><button type="button" class="nm" onclick={() => ed.pilihId(k.id)}>Kolom {j + 1}</button></div>
					{#each k.isi as e (e.id)}{@const I = IKON_UI[ELEMEN[e.jenis].ikon]}<div class="brs d2" draggable="true" role="group" ondragstart={(ev) => { diseret = e.id; ev.dataTransfer?.setData('text/plain', diseret); }} ondragover={(ev) => ev.preventDefault()} ondrop={(ev) => { ev.preventDefault(); ed.pindahKe(diseret, e.id); }} class:aktif={ed.pilih?.id === e.id}><button type="button" class="nm" onclick={() => ed.pilihId(e.id)}><I size={14} />{namaElemen(e)}</button></div>{/each}{/each}{/if}
			</li>
		{/each}
	</ol>
{:else if tab === 'asisten'}<PanelAsisten {ed} {putar} {baru} />
{:else if tab === 'animasi'}<PanelAnimasi {ed} {putar} />
{:else if tab === 'tema'}
	<h3>Tema siap pakai</h3>
	<div class="tema">{#each TEMA as t (t.nama)}<button type="button" style="background:{t.tema.latar};color:{t.tema.teks};font-family:'{t.tema.fontJudul}'" onclick={() => ed.ubah(() => { ed.dok.tema = { ...t.tema }; })}><b>{t.nama}</b><span>{#each ['utama', 'aksen', 'lembut'] as w (w)}<i style="background:{t.tema[w]}"></i>{/each}</span></button>{/each}</div>
	<h3>Warna</h3>
	<div class="isi">{#each [['utama', 'Utama (tombol)'], ['aksen', 'Aksen'], ['teks', 'Teks'], ['latar', 'Latar'], ['lembut', 'Latar lembut']] as [k, n] (k)}<Bidang f={{ jenis: 'warna', label: n, heks: true }} nilai={ed.dok.tema[k]} ubah={set('tema', k)} />{/each}</div>
	<h3>Huruf</h3>
	<div class="isi">{#each [['fontJudul', 'Huruf judul'], ['font', 'Huruf teks']] as [k, n] (k)}<Bidang f={{ jenis: 'huruf', label: n }} nilai={ed.dok.tema[k]} ubah={(v) => set('tema', k)(v || 'Manrope')} />{/each}
		<Bidang f={{ jenis: 'geser', label: 'Lengkung sudut', min: 0, maks: 40 }} nilai={ed.dok.tema.sudut} ubah={(v) => set('tema', 'sudut')(v ?? 0)} /></div>
{:else}
	<h3>Alamat halaman</h3>
	<form class="isi" onsubmit={(e) => { e.preventDefault(); gantiAlamat(); }}><Bidang f={{ jenis: 'teks', label: `${asal}/w/lp/` }} nilai={alamatBaru} ubah={(v) => (alamatBaru = v)} />
		{#if alamatBaru !== ed.alamat}<button class="tbl" type="submit">Simpan alamat</button>{#if ed.aktif}<small>Tautan lama tidak akan bisa dibuka lagi. Perbarui juga di iklanmu.</small>{/if}{/if}{#if pesanAlamat}<small role="status">{pesanAlamat}</small>{/if}</form>
	<h3>WhatsApp</h3>
	<div class="isi"><Bidang f={{ jenis: 'teks', label: 'Nomor WhatsApp usaha', contoh: '0812…', bantu: 'Dipakai semua tombol WhatsApp yang nomornya kosong.' }} nilai={ed.dok.wa.nomor} ubah={set('wa', 'nomor')} /><Bidang f={{ jenis: 'panjang', label: 'Pesan awal' }} nilai={ed.dok.wa.pesan} ubah={set('wa', 'pesan')} /><Bidang f={{ jenis: 'saklar', label: 'Tombol melayang di pojok' }} nilai={ed.dok.wa.mengambang} ubah={(v) => ed.ubah(() => { ed.dok.wa.mengambang = v; })} /><Bidang f={{ jenis: 'saklar', label: 'Kode pelacak di akhir pesan' }} nilai={ed.dok.wa.kode} ubah={(v) => ed.ubah(() => { ed.dok.wa.kode = v; })} />
		<small>Pesan pengunjung diakhiri kode pendek, misalnya "Kode: K7F3QX". Masukkan kode itu di menu Analisis saat terjual, supaya terlihat iklan mana yang menghasilkan.</small></div>
	<h3>Tampilan di Google dan WhatsApp</h3>
	<div class="isi"><Bidang f={{ jenis: 'teks', label: 'Judul', contoh: ed.judul }} nilai={ed.dok.seo.judul} ubah={set('seo', 'judul')} /><Bidang f={{ jenis: 'panjang', label: 'Deskripsi', bantu: `${(ed.dok.seo.deskripsi || '').length}/160 huruf` }} nilai={ed.dok.seo.deskripsi} ubah={set('seo', 'deskripsi')} /><Bidang f={{ jenis: 'gambar', label: 'Gambar saat dibagikan' }} nilai={ed.dok.seo.gambar} ubah={set('seo', 'gambar')} /></div>
	<h3>Pelacak iklan</h3>
	<div class="isi"><Bidang f={{ jenis: 'teks', label: 'Meta Pixel ID', contoh: '123456789012345' }} nilai={ed.dok.lacak.meta} ubah={set('lacak', 'meta')} /><Bidang f={{ jenis: 'teks', label: 'Google (GA4 atau Ads)', contoh: 'G-XXXX atau AW-XXXX/label' }} nilai={ed.dok.lacak.google} ubah={set('lacak', 'google')} /><Bidang f={{ jenis: 'teks', label: 'TikTok Pixel ID', contoh: 'CXXXXXXXXXXXXXXXXXXX' }} nilai={ed.dok.lacak.tiktok} ubah={set('lacak', 'tiktok')} />
		<small>Kunjungan, klik WhatsApp, dan formulir terkirim dilaporkan otomatis. ID yang formatnya salah tidak disimpan.</small></div>
{/if}

<style>
	h3 { font-size: 13px; font-weight: 700; margin: 20px 0 10px; } .bantu + h3 { margin-top: 14px; } .bantu { font-size: 12.5px; color: #59615c; line-height: 1.5; } small { font-size: 12px; color: #6c746f; line-height: 1.5; }
	button:focus-visible { outline: 2px solid #2f6fed; outline-offset: 1px; }
	.cari { width: 100%; border: 1px solid #d9dcd7; border-radius: 9px; padding: 9px 12px; font-size: 13px; margin-top: 12px; } .saring { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 10px; } .saring button { padding: 5px 10px; border-radius: 99px; border: 1px solid #dfe2dd; font-size: 12px; font-weight: 600; color: #59615c; } .saring .aktif { background: #1b1f1d; border-color: #1b1f1d; color: #fff; } .punya { position: relative; } .punya .hps { position: absolute; right: 0; bottom: 0; font-size: 12px; color: #96281b; text-decoration: underline; }
	.susun { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; } .susun button { border: 1px solid #d9dcd7; border-radius: 8px; padding: 6px; height: 36px; } .susun button:hover { border-color: #1b1f1d; } .susun span { display: flex; gap: 3px; height: 100%; } .susun i { background: #c6cdc6; border-radius: 3px; }
	.blok { display: grid; gap: 10px; } .blok button { display: grid; gap: 6px; text-align: left; font-size: 12.5px; font-weight: 600; } .mini { display: block; height: 150px; overflow: hidden; border: 1px solid #dfe2dd; border-radius: 10px; background: #fff; position: relative; } .mini > span { display: block; width: 1100px; transform: scale(.246); transform-origin: 0 0; pointer-events: none; } .blok button:hover .mini { border-color: #2f6fed; box-shadow: 0 0 0 1px #2f6fed; }
	.elemen { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; } .elemen button { display: grid; justify-items: center; align-content: center; gap: 7px; min-height: 74px; padding: 8px 4px; border: 1px solid #e3e5e1; border-radius: 10px; font-size: 11.5px; font-weight: 600; background: #fff; text-align: center; line-height: 1.25; } .elemen button:hover { border-color: #2f6fed; color: #1d4fb8; }
	.lapis { display: grid; gap: 2px; margin: 0; padding: 0; list-style: none; } .brs { display: flex; align-items: center; border-radius: 8px; font-size: 13px; padding-right: 4px; } .brs:hover { background: #f1f3ef; } .brs.aktif { background: #e5edfd; } .buka { width: 28px; height: 34px; display: grid; place-items: center; } .nm { flex: 1; min-width: 0; display: flex; align-items: center; gap: 7px; text-align: left; padding: 8px 6px 8px 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 600; } .d1 { padding-left: 28px; } .d1 .nm { color: #59615c; font-weight: 500; } .d2 { padding-left: 42px; } .d2 .nm { font-weight: 500; } .nk { width: 24px; height: 28px; color: #59615c; border-radius: 6px; } .nk:disabled { opacity: .25; } .nk:hover:enabled { background: #dfe3dd; }
	.tema { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .tema button { display: grid; gap: 10px; padding: 12px; border: 1px solid #dfe2dd; border-radius: 10px; text-align: left; font-size: 15px; } .tema button:hover { box-shadow: 0 0 0 2px #2f6fed; } .tema span { display: flex; gap: 4px; } .tema i { width: 18px; height: 18px; border-radius: 50%; border: 1px solid rgb(0 0 0/.1); }
	.isi { display: grid; gap: 14px; } .tbl { justify-self: start; background: #1b1f1d; color: #fff; padding: 8px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; }
</style>
