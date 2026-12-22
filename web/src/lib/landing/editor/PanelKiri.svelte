<script>
	/** Panel kiri: tambah blok/elemen, lapisan, tema, dan pengaturan halaman. */
	import Bidang from './Bidang.svelte';
	import ChevronDown from 'lucide-svelte/icons/chevron-down';
	import Eye from 'lucide-svelte/icons/eye-off';
	import Halaman from '../Halaman.svelte';
	import { IKON_UI } from './ikonUi.js';
	import { B, BLOK } from '../blok.js';
	import { ELEMEN, halaman } from '../model.js';
	import { FONT, teksPolos } from '../alat.js';
	import { TEMA } from '../tema.js';
	import { SUSUNAN } from './skema.js';

	/** @type {{ ed: import('./keadaan.svelte.js').Editor, tab: string, asal: string, mulaiSeret: (ev: PointerEvent, apa: any) => void, sesudah: () => void, sisipDi: number | null }} */
	let { ed, tab, asal, mulaiSeret, sesudah, sisipDi } = $props();
	const grup = Object.entries(Object.groupBy(Object.entries(ELEMEN), ([, d]) => d.grup));
	const grupBlok = Object.entries(Object.groupBy(BLOK, (b) => b.grup));
	let terbuka = $state(/** @type {Record<string, boolean>} */ ({}));
	let alamatBaru = $state(ed.alamat);
	let pesanAlamat = $state('');
	const contohBlok = Object.fromEntries(BLOK.map((b) => [b.kunci, /** @type {any} */ (B)[b.kunci]({})]));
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
	<h3>Susunan kosong</h3>
	<div class="susun">{#each SUSUNAN as s (s.join())}<button type="button" aria-label="Section {s.length} kolom" onclick={ketuk(() => ed.tambahSusunan(s, sisipDi ?? undefined))}><span>{#each s as l, i (i)}<i style="flex:{l}"></i>{/each}</span></button>{/each}</div>
	{#each grupBlok as [n, isi] (n)}
		<h3>{n}</h3>
		<div class="blok">{#each isi || [] as b (b.kunci)}<button type="button" onpointerdown={(ev) => mulaiSeret(ev, { blok: b.kunci, nama: b.nama })} onclick={ketuk(() => ed.tambahBlok(b.kunci, sisipDi ?? undefined))}>
			<span class="mini" aria-hidden="true" inert><span><Halaman dok={{ ...halaman([contohBlok[b.kunci]]), tema: ed.dok.tema }} k={{ contoh: true, produk: ed.produk }} /></span></span>{b.nama}</button>{/each}</div>
	{/each}
{:else if tab === 'elemen'}
	<p class="bantu">Seret ke halaman, atau klik untuk menaruhnya setelah yang sedang dipilih.</p>
	{#each grup as [n, isi] (n)}
		<h3>{n}</h3>
		<div class="elemen">{#each isi || [] as [k, d] (k)}{@const I = IKON_UI[d.ikon]}<button type="button" onpointerdown={(ev) => mulaiSeret(ev, { elemen: k, nama: d.label })} onclick={ketuk(() => ed.tambahElemen(k))}><I size={19} strokeWidth={1.7} />{d.label}</button>{/each}</div>
	{/each}
{:else if tab === 'lapisan'}
	{#if !ed.dok.bagian.length}<p class="bantu">Halaman masih kosong.</p>{/if}
	<ol class="lapis">
		{#each ed.dok.bagian as b, i (b.id)}
			<li>
				<div class="brs" class:aktif={ed.pilih?.id === b.id}><button type="button" class="buka" aria-label="Buka isi" aria-expanded={!!terbuka[b.id]} onclick={() => (terbuka[b.id] = !terbuka[b.id])}><ChevronDown size={14} style="transform:rotate({terbuka[b.id] ? 0 : -90}deg)" /></button><button type="button" class="nm" onclick={() => ed.pilihId(b.id)}>{b.nama || teksPolos(b.kolom.flatMap((/** @type {any} */ k) => k.isi).find((/** @type {any} */ e) => e.jenis === 'judul')?.data.html).slice(0, 30) || `Section ${i + 1}`}</button>{#if b.gaya.sembunyi}<Eye size={13} />{/if}
					<button type="button" class="nk" disabled={i === 0} aria-label="Naikkan" onclick={() => ed.geser(b.id, -1)}>↑</button><button type="button" class="nk" disabled={i === ed.dok.bagian.length - 1} aria-label="Turunkan" onclick={() => ed.geser(b.id, 1)}>↓</button></div>
				{#if terbuka[b.id]}{#each b.kolom as k, j (k.id)}<div class="brs d1" class:aktif={ed.pilih?.id === k.id}><button type="button" class="nm" onclick={() => ed.pilihId(k.id)}>Kolom {j + 1}</button></div>
					{#each k.isi as e (e.id)}{@const I = IKON_UI[ELEMEN[e.jenis].ikon]}<div class="brs d2" class:aktif={ed.pilih?.id === e.id}><button type="button" class="nm" onclick={() => ed.pilihId(e.id)}><I size={14} />{namaElemen(e)}</button></div>{/each}{/each}{/if}
			</li>
		{/each}
	</ol>
{:else if tab === 'tema'}
	<h3>Tema siap pakai</h3>
	<div class="tema">{#each TEMA as t (t.nama)}<button type="button" style="background:{t.tema.latar};color:{t.tema.teks};font-family:'{t.tema.fontJudul}'" onclick={() => ed.ubah(() => { ed.dok.tema = { ...t.tema }; })}><b>{t.nama}</b><span>{#each ['utama', 'aksen', 'lembut'] as w (w)}<i style="background:{t.tema[w]}"></i>{/each}</span></button>{/each}</div>
	<h3>Warna</h3>
	<div class="isi">{#each [['utama', 'Utama (tombol)'], ['aksen', 'Aksen'], ['teks', 'Teks'], ['latar', 'Latar'], ['lembut', 'Latar lembut']] as [k, n] (k)}<Bidang f={{ jenis: 'warna', label: n, heks: true }} nilai={ed.dok.tema[k]} ubah={set('tema', k)} />{/each}</div>
	<h3>Huruf</h3>
	<div class="isi">{#each [['fontJudul', 'Huruf judul'], ['font', 'Huruf teks']] as [k, n] (k)}<Bidang f={{ jenis: 'pilih', label: n, pilihan: Object.keys(FONT).map((x) => [x, x]) }} nilai={ed.dok.tema[k]} ubah={set('tema', k)} />{/each}
		<Bidang f={{ jenis: 'geser', label: 'Lengkung sudut', min: 0, maks: 40 }} nilai={ed.dok.tema.sudut} ubah={(v) => set('tema', 'sudut')(v ?? 0)} /></div>
{:else}
	<h3>Alamat halaman</h3>
	<form class="isi" onsubmit={(e) => { e.preventDefault(); gantiAlamat(); }}><Bidang f={{ jenis: 'teks', label: `${asal}/w/lp/` }} nilai={alamatBaru} ubah={(v) => (alamatBaru = v)} />
		{#if alamatBaru !== ed.alamat}<button class="tbl" type="submit">Simpan alamat</button>{#if ed.aktif}<small>Tautan lama tidak akan bisa dibuka lagi. Perbarui juga di iklanmu.</small>{/if}{/if}{#if pesanAlamat}<small role="status">{pesanAlamat}</small>{/if}</form>
	<h3>WhatsApp</h3>
	<div class="isi"><Bidang f={{ jenis: 'teks', label: 'Nomor WhatsApp usaha', contoh: '0812…', bantu: 'Dipakai semua tombol WhatsApp yang nomornya kosong.' }} nilai={ed.dok.wa.nomor} ubah={set('wa', 'nomor')} /><Bidang f={{ jenis: 'panjang', label: 'Pesan awal' }} nilai={ed.dok.wa.pesan} ubah={set('wa', 'pesan')} /><Bidang f={{ jenis: 'saklar', label: 'Tombol melayang di pojok' }} nilai={ed.dok.wa.mengambang} ubah={(v) => ed.ubah(() => { ed.dok.wa.mengambang = v; })} /></div>
	<h3>Tampilan di Google dan WhatsApp</h3>
	<div class="isi"><Bidang f={{ jenis: 'teks', label: 'Judul', contoh: ed.judul }} nilai={ed.dok.seo.judul} ubah={set('seo', 'judul')} /><Bidang f={{ jenis: 'panjang', label: 'Deskripsi', bantu: `${(ed.dok.seo.deskripsi || '').length}/160 huruf` }} nilai={ed.dok.seo.deskripsi} ubah={set('seo', 'deskripsi')} /><Bidang f={{ jenis: 'gambar', label: 'Gambar saat dibagikan' }} nilai={ed.dok.seo.gambar} ubah={set('seo', 'gambar')} /></div>
	<h3>Pelacak iklan</h3>
	<div class="isi"><Bidang f={{ jenis: 'teks', label: 'Meta Pixel ID', contoh: '123456789012345' }} nilai={ed.dok.lacak.meta} ubah={set('lacak', 'meta')} /><Bidang f={{ jenis: 'teks', label: 'Google (GA4 atau Ads)', contoh: 'G-XXXX atau AW-XXXX/label' }} nilai={ed.dok.lacak.google} ubah={set('lacak', 'google')} /><Bidang f={{ jenis: 'teks', label: 'TikTok Pixel ID', contoh: 'CXXXXXXXXXXXXXXXXXXX' }} nilai={ed.dok.lacak.tiktok} ubah={set('lacak', 'tiktok')} />
		<small>Kunjungan, klik WhatsApp, dan formulir terkirim dilaporkan otomatis. ID yang formatnya salah tidak disimpan.</small></div>
{/if}

<style>
	h3 { font-size: 13px; font-weight: 700; margin: 20px 0 10px; } .bantu + h3 { margin-top: 14px; } .bantu { font-size: 12.5px; color: #59615c; line-height: 1.5; } small { font-size: 12px; color: #6c746f; line-height: 1.5; }
	button:focus-visible { outline: 2px solid #2f6fed; outline-offset: 1px; }
	.susun { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; } .susun button { border: 1px solid #d9dcd7; border-radius: 8px; padding: 6px; height: 36px; } .susun button:hover { border-color: #1b1f1d; } .susun span { display: flex; gap: 3px; height: 100%; } .susun i { background: #c6cdc6; border-radius: 3px; }
	.blok { display: grid; gap: 10px; } .blok button { display: grid; gap: 6px; text-align: left; font-size: 12.5px; font-weight: 600; } .mini { display: block; height: 118px; overflow: hidden; border: 1px solid #dfe2dd; border-radius: 10px; background: #fff; position: relative; } .mini > span { display: block; width: 1100px; transform: scale(.246); transform-origin: 0 0; pointer-events: none; } .blok button:hover .mini { border-color: #2f6fed; box-shadow: 0 0 0 1px #2f6fed; }
	.elemen { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; } .elemen button { display: grid; justify-items: center; align-content: center; gap: 7px; min-height: 74px; padding: 8px 4px; border: 1px solid #e3e5e1; border-radius: 10px; font-size: 11.5px; font-weight: 600; background: #fff; text-align: center; line-height: 1.25; } .elemen button:hover { border-color: #2f6fed; color: #1d4fb8; }
	.lapis { display: grid; gap: 2px; margin: 0; padding: 0; list-style: none; } .brs { display: flex; align-items: center; border-radius: 8px; font-size: 13px; padding-right: 4px; } .brs:hover { background: #f1f3ef; } .brs.aktif { background: #e5edfd; } .buka { width: 28px; height: 34px; display: grid; place-items: center; } .nm { flex: 1; min-width: 0; display: flex; align-items: center; gap: 7px; text-align: left; padding: 8px 6px 8px 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-weight: 600; } .d1 { padding-left: 28px; } .d1 .nm { color: #59615c; font-weight: 500; } .d2 { padding-left: 42px; } .d2 .nm { font-weight: 500; } .nk { width: 24px; height: 28px; color: #59615c; border-radius: 6px; } .nk:disabled { opacity: .25; } .nk:hover:enabled { background: #dfe3dd; }
	.tema { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .tema button { display: grid; gap: 10px; padding: 12px; border: 1px solid #dfe2dd; border-radius: 10px; text-align: left; font-size: 15px; } .tema button:hover { box-shadow: 0 0 0 2px #2f6fed; } .tema span { display: flex; gap: 4px; } .tema i { width: 18px; height: 18px; border-radius: 50%; border: 1px solid rgb(0 0 0/.1); }
	.isi { display: grid; gap: 14px; } .tbl { justify-self: start; background: #1b1f1d; color: #fff; padding: 8px 14px; border-radius: 8px; font-size: 13px; font-weight: 600; }
</style>
