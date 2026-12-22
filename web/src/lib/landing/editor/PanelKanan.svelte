<script>
	/** Pengaturan untuk yang sedang dipilih: section, kolom, atau elemen. */
	import Bidang from './Bidang.svelte';
	import { BISA_HP, ELEMEN } from '../model.js';
	import { GAYA, GAYA_BAGIAN, GAYA_KOLOM, GERAK, GERAK_BAGIAN, KUNCI_GERAK, SKEMA, SUSUNAN } from './skema.js';

	/** @type {{ ed: import('./keadaan.svelte.js').Editor }} */
	let { ed } = $props();
	const t = $derived(ed.terpilih);
	const tab = $derived(t?.jenis === 'e' ? 'Isi' : 'Gaya');
	let pilihanTab = $state('');
	const tabKini = $derived(t?.jenis === 'e' ? pilihanTab || tab : 'Gaya');

	const gaya = (/** @type {any} */ simpul, /** @type {string} */ k, /** @type {any} */ v) => { ed.aturGaya(simpul, k, v); if (KUNCI_GERAK.has(k)) ed.coba?.(simpul.id); };
	/** Efek per kata hanya untuk judul dan teks; kilau hanya untuk tombol. */
	const gerakUntuk = (/** @type {string} */ j) => Object.entries(GERAK).map(([n, d]) => /** @type {[string, any[]]} */ ([n, d.map((x) => (x.jenis === 'efek' ? { ...x, teks: ['judul', 'teks'].includes(j) } : x.k === 'ulang' && j !== 'tombol' ? { ...x, pilihan: x.pilihan.filter((/** @type {string[]} */ p) => p[0] !== 'kilau') } : x))]));
	const FOTO = ['gambar', 'galeri', 'slider', 'kartu'];
	const kelompokElemen = $derived.by(() => {
		if (!t?.e) return [];
		const j = t.e.jenis;
		const bertulisan = !['gambar', 'video', 'pemisah', 'jarak', 'galeri', 'peta', 'hitung', 'produk', 'slider', 'banding', 'logo'].includes(j);
		return Object.entries(GAYA).filter(([n]) => n !== 'Foto' || FOTO.includes(j)).map(([n, d]) => /** @type {[string, any[]]} */ ([n, n === 'Teks' && !bertulisan ? d.filter((x) => x.k === 'rata') : n === 'Foto' && j !== 'gambar' ? d.filter((x) => x.k !== 'bentuk') : d]));
	});
	const PERAN = [['', 'Bagian halaman'], ['popup', 'Popup'], ['bilah', 'Bilah menempel di bawah']];
	const sama = (/** @type {number[]} */ a) => t && a.length === t.b.kolom.length && a.every((l, i) => l === t.b.kolom[i].lebar);
</script>

{#snippet susunan(/** @type {number[]} */ s)}<span class="gbr">{#each s as l, i (i)}<i style="flex:{l}"></i>{/each}</span>{/snippet}
{#snippet kelompok(/** @type {string} */ nama, /** @type {any[]} */ isi, /** @type {any} */ simpul, /** @type {boolean} */ buka)}
	<details open={buka}><summary>{nama}</summary><div class="isi">{#each isi as f (f.k)}{@const khusus = ed.hp && BISA_HP.includes(f.k)}{#if !f.bila || f.bila(simpul.gaya, simpul.jenis)}<Bidang {f} hp={khusus} asal={khusus ? (f.k === 'ukuran' && simpul.gaya.ukuran > 26 ? Math.max(25, Math.round(simpul.gaya.ukuran * 0.64)) : simpul.gaya[f.k]) : undefined} nilai={simpul.gaya[ed.kunciGaya(f.k)]} ubah={(v) => gaya(simpul, f.k, v)} />{/if}{/each}</div></details>
{/snippet}

{#if !t}
	<div class="hampa"><b>Belum ada yang dipilih</b><p>Klik bagian mana saja di halaman untuk mengubahnya. Klik teks yang sudah terpilih sekali lagi untuk mengetik langsung.</p></div>
{:else}
	{#if ed.hp}<p class="mode">Mode HP: ukuran, jarak, dan perataan yang diubah di sini hanya berlaku di HP.</p>{/if}
	<header><h2>{t.jenis === 'e' ? ELEMEN[t.e.jenis].label : t.jenis === 'k' ? 'Kolom' : t.b.nama || 'Section'}</h2>
		{#if t.jenis !== 'b'}<button type="button" onclick={() => ed.pilihId(t.jenis === 'e' ? t.k.id : t.b.id)}>{t.jenis === 'e' ? 'Pilih kolomnya' : 'Pilih section-nya'}</button>{/if}</header>
	{#if t.jenis === 'e'}
		<div class="tab" role="tablist">{#each ['Isi', 'Gaya', 'Gerak'] as n (n)}<button type="button" role="tab" aria-selected={tabKini === n} class:aktif={tabKini === n} onclick={() => (pilihanTab = n)}>{n}</button>{/each}</div>
		{#key t.e.id}
			{#if tabKini === 'Isi'}
				<div class="isi luar">
					{#if ['judul', 'teks'].includes(t.e.jenis)}<p class="bantu">Klik dua kali teksnya di halaman untuk mengetik. Tebal, miring, dan tautan ada di bilah yang muncul.</p>{/if}
					{#each SKEMA[t.e.jenis] as f (f.k)}{#if !f.bila || f.bila(t.e.data)}<Bidang {f} nilai={t.e.data[f.k]} ubah={(v) => { const e = t.e; ed.ubahIsi(e, () => { e.data[f.k] = v; }, `${e.id}.${f.k}`); }} />{/if}{/each}
				</div>
			{:else if tabKini === 'Gerak'}{#each gerakUntuk(t.e.jenis) as [n, isi], i (n)}{@render kelompok(n, isi, t.e, i < 1 || isi.some((f) => f.jenis === 'pilih' && t.e.gaya[f.k]))}{/each}
			{:else}{#each kelompokElemen as [n, isi], i (n)}{@render kelompok(n, isi, t.e, i < 2)}{/each}{/if}
		{/key}
	{:else if t.jenis === 'k'}
		{#key t.k.id}
			<div class="isi luar">
				{#if ed.hp}<Bidang f={{ jenis: 'geser', label: 'Lebar kolom (dari 12)', min: 1, maks: 12, kosong: true, bantu: 'Isi 6 supaya dua kolom berdampingan di HP.' }} hp asal={12} nilai={t.k.lebarHp} ubah={(v) => { const k = t.k; ed.ubah(() => { if (v) k.lebarHp = Math.min(12, Math.max(1, v)); else delete k.lebarHp; }, `${k.id}.lh`); }} />
				{:else}<Bidang f={{ jenis: 'geser', label: 'Lebar kolom (dari 12)', min: 1, maks: 12 }} nilai={t.k.lebar} ubah={(v) => { const k = t.k; if (v) ed.ubah(() => { k.lebar = Math.min(12, Math.max(1, v)); }, `${k.id}.l`); }} />{/if}
				<Bidang f={{ jenis: 'saklar', label: 'Susun isi menyamping' }} nilai={t.k.gaya.baris} ubah={(v) => gaya(t.k, 'baris', v || undefined)} />
				<Bidang f={GAYA.Teks.find((x) => x.k === 'rata')} hp={ed.hp} nilai={t.k.gaya[ed.kunciGaya('rata')]} ubah={(v) => gaya(t.k, 'rata', v)} />
				<Bidang f={GAYA.Teks.find((x) => x.k === 'warna')} nilai={t.k.gaya.warna} ubah={(v) => gaya(t.k, 'warna', v)} />
			</div>
			{#each Object.entries(GAYA_KOLOM) as [n, isi], i (n)}{@render kelompok(n, isi, t.k, i < 1)}{/each}
			{#each gerakUntuk('') as [n, isi] (n)}{@render kelompok(n === 'Kursor' ? 'Gerak: kursor' : `Gerak: ${n.toLowerCase()}`, isi, t.k, false)}{/each}
		{/key}
	{:else}
		{#key t.b.id}
			<div class="isi luar">
				<div><span class="l">Susunan kolom</span><div class="susun">{#each SUSUNAN as s (s.join())}<button type="button" class:aktif={sama(s)} aria-label="{s.length} kolom" onclick={() => ed.susun(t.b, s)}>{@render susunan(s)}</button>{/each}</div></div>
				<Bidang f={{ jenis: 'teks', label: 'Nama section', contoh: 'Hanya terlihat olehmu' }} nilai={t.b.nama} ubah={(v) => { const b = t.b; ed.ubah(() => { b.nama = v; }, `${b.id}.n`); }} />
				<Bidang f={{ jenis: 'teks', label: 'Nama tautan', contoh: 'mis. harga', bantu: 'Dipakai tombol dan menu untuk melompat ke sini.' }} nilai={t.b.jangkar} ubah={(v) => { const b = t.b; ed.ubah(() => { b.jangkar = v.toLowerCase().replace(/[^\w-]+/g, '-'); }, `${b.id}.j`); }} />
			</div>
			<details open={!!(t.b.peran || t.b.mulai || t.b.sampai)}><summary>Peran dan jadwal</summary><div class="isi">
				<Bidang f={{ jenis: 'pilih', label: 'Dipakai sebagai', pilihan: PERAN }} nilai={t.b.peran || ''} ubah={(v) => { const b = t.b; ed.ubah(() => { if (v) b.peran = v; else delete b.peran; if (v === 'popup') { b.popup ??= { pemicu: 'waktu', tunda: 8 }; if (!b.jangkar) b.jangkar = 'popup'; } }); }} />
				{#if t.b.peran === 'popup'}
					<Bidang f={{ jenis: 'pilih', label: 'Muncul saat', pilihan: [['waktu', 'Setelah beberapa detik'], ['keluar', 'Pengunjung mau pergi'], ['klik', 'Tombol diklik']], bantu: `Tombol mana pun bisa membukanya: pilih "Pindah ke section" lalu #${t.b.jangkar || 'nama tautan'}.` }} nilai={t.b.popup?.pemicu || 'klik'} ubah={(v) => { const b = t.b; ed.ubah(() => { b.popup = { tunda: 8, ...b.popup, pemicu: v }; }); }} />
					{#if t.b.popup?.pemicu === 'waktu'}<Bidang f={{ jenis: 'geser', label: 'Setelah (detik)', min: 1, maks: 60 }} nilai={t.b.popup.tunda} ubah={(v) => { const b = t.b; ed.ubah(() => { b.popup.tunda = v ?? 5; }, `${b.id}.tunda`); }} />{/if}
				{/if}
				<Bidang f={{ jenis: 'waktu', label: 'Mulai tayang (WIB)' }} nilai={t.b.mulai} ubah={(v) => { const b = t.b; ed.ubah(() => { if (v) b.mulai = v; else delete b.mulai; }, `${b.id}.m`); }} />
				<Bidang f={{ jenis: 'waktu', label: 'Selesai tayang (WIB)', bantu: 'Di luar jadwal, section ini hilang sendiri dari halaman.' }} nilai={t.b.sampai} ubah={(v) => { const b = t.b; ed.ubah(() => { if (v) b.sampai = v; else delete b.sampai; }, `${b.id}.s`); }} />
			</div></details>
			{#each Object.entries(GAYA_BAGIAN) as [n, isi], i (n)}{@render kelompok(n, isi, t.b, i < 2)}{/each}
			{@render kelompok('Gerak', GERAK_BAGIAN, t.b, false)}
		{/key}
	{/if}
{/if}

<style>
	.hampa { padding: 40px 24px; text-align: center; color: #59615c; font-size: 13px; line-height: 1.6; } .hampa b { color: #1b1f1d; font-size: 14px; } .hampa p { margin-top: 6px; }
	header { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 16px 18px 12px; } h2 { font-size: 15px; font-weight: 700; } header button { font-size: 12px; font-weight: 600; color: #59615c; text-decoration: underline; text-underline-offset: 3px; }
	.mode { font-size: 12px; line-height: 1.45; background: #e5edfd; color: #1d4fb8; padding: 9px 18px; font-weight: 600; }
	.tab { display: flex; padding: 0 18px; border-bottom: 1px solid #e6e8e4; gap: 20px; } .tab button { padding: 8px 0 10px; font-size: 13px; font-weight: 600; color: #6c746f; border-bottom: 2px solid transparent; margin-bottom: -1px; } .tab .aktif { color: #1b1f1d; border-color: #1b1f1d; }
	.isi { display: grid; gap: 16px; padding: 4px 18px 18px; } .isi.luar { padding-top: 16px; } .bantu { font-size: 12.5px; color: #59615c; line-height: 1.5; background: #f6f7f4; padding: 10px 12px; border-radius: 9px; }
	details { border-top: 1px solid #e6e8e4; } summary { padding: 13px 18px; font-size: 13px; font-weight: 700; cursor: pointer; }
	.l { font-weight: 600; color: #4d5551; font-size: 12.5px; } .susun { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 6px; } .susun button { border: 1px solid #d9dcd7; border-radius: 8px; padding: 6px; height: 36px; } .susun .aktif { border-color: #1b1f1d; box-shadow: inset 0 0 0 1px #1b1f1d; } .gbr { display: flex; gap: 3px; height: 100%; } .gbr i { background: #c6cdc6; border-radius: 3px; }
</style>
