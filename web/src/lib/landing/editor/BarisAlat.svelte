<script>
	/** Bilah cepat di atas kanvas: pengaturan yang paling sering dipakai untuk yang sedang dipilih. */
	import Bold from 'lucide-svelte/icons/bold';
	import Left from 'lucide-svelte/icons/align-left';
	import Center from 'lucide-svelte/icons/align-center';
	import Right from 'lucide-svelte/icons/align-right';
	import Upper from 'lucide-svelte/icons/case-upper';
	import Image from 'lucide-svelte/icons/image';
	import Brush from 'lucide-svelte/icons/paintbrush';
	import Minus from 'lucide-svelte/icons/minus';
	import Plus from 'lucide-svelte/icons/plus';
	import { FONT, WARNA_TEMA } from '../alat.js';
	import { ELEMEN } from '../model.js';

	/** @type {{ ed: import('./keadaan.svelte.js').Editor, pilihGambar: (f: (v: any) => void) => void, ukuranAsli: () => number }} */
	let { ed, pilihGambar, ukuranAsli } = $props();
	const t = $derived(ed.terpilih);
	const s = $derived(t ? t.larik[t.i] : null);
	const j = $derived(t?.e?.jenis);
	const bertulisan = $derived(['judul', 'teks', 'tombol', 'lencana', 'daftar', 'kutipan', 'statistik', 'kotak', 'testimoni', 'faq', 'daftarHarga', 'berjalan', 'linimasa', 'menu'].includes(j || ''));
	const RATA = /** @type {[string, any, string][]} */ ([['left', Left, 'Rata kiri'], ['center', Center, 'Rata tengah'], ['right', Right, 'Rata kanan']]);
	let palet = $state('');
	const nilai = (/** @type {string} */ k) => s?.gaya[ed.kunciGaya(k)] ?? s?.gaya[k];
	/** Di HP judul besar mengecil otomatis, jadi tanpa nilai khusus yang dipakai adalah ukuran yang sedang terlihat. */
	const ukuran = $derived(bertulisan ? s?.gaya[ed.kunciGaya('ukuran')] : 0);
	const besarkan = (/** @type {number} */ d) => { const u = Math.round((ukuran || ukuranAsli()) + d); ed.aturGaya(s, 'ukuran', Math.min(160, Math.max(10, u))); };
	const warnaNyata = (/** @type {string} */ v) => (/^#/.test(v || '') ? v : ed.dok.tema[v] || 'transparent');
	$effect(() => { void ed.pilih; palet = ''; });
</script>

{#snippet warna(/** @type {string} */ k, /** @type {string} */ label)}
	<div class="wr"><button type="button" class="cat" title={label} aria-label={label} aria-expanded={palet === k} onclick={() => (palet = palet === k ? '' : k)}><span>{k === 'latar' ? 'Latar' : 'A'}</span><i style="background:{warnaNyata(s.gaya[k])}"></i></button>
		{#if palet === k}<div class="palet"><button type="button" class="kosong" aria-label="Tanpa warna" onclick={() => { ed.aturGaya(s, k, undefined); palet = ''; }}></button>{#each WARNA_TEMA as w (w)}<button type="button" aria-label="Warna {w}" style="background:{ed.dok.tema[w]}" onclick={() => { ed.aturGaya(s, k, w); palet = ''; }}></button>{/each}<input type="color" aria-label="Warna lain" value={/^#/.test(s.gaya[k] || '') ? s.gaya[k].slice(0, 7) : '#ffffff'} oninput={(e) => ed.aturGaya(s, k, e.currentTarget.value)} /></div>{/if}</div>
{/snippet}

<div class="alat" role="toolbar" aria-label="Alat cepat">
	{#if !t || !s}<p>Pilih bagian halaman untuk mengubahnya. Klik kanan untuk pilihan lain.</p>
	{:else}
		{#if ed.hp}<span class="hp">Khusus HP</span>{/if}
		<b>{t.jenis === 'e' ? ELEMEN[t.e.jenis].label : t.jenis === 'k' ? 'Kolom' : 'Section'}</b><hr />
		{#if t.jenis === 'e' && bertulisan}
			<select aria-label="Huruf" value={s.gaya.font || ''} onchange={(e) => ed.aturGaya(s, 'font', e.currentTarget.value)}><option value="">Huruf tema</option>{#each Object.keys(FONT) as f (f)}<option value={f}>{f}</option>{/each}</select>
			<div class="langkah"><button type="button" aria-label="Kecilkan huruf" onclick={() => besarkan(-2)}><Minus size={14} /></button><input aria-label="Ukuran huruf" inputmode="numeric" value={ukuran || ukuranAsli()} onchange={(e) => { const v = Number(e.currentTarget.value); if (v) ed.aturGaya(s, 'ukuran', Math.min(160, Math.max(10, v))); }} /><button type="button" aria-label="Besarkan huruf" onclick={() => besarkan(2)}><Plus size={14} /></button></div>
			{@render warna('warna', 'Warna teks')}
			<button type="button" class="t" class:aktif={s.gaya.tebal >= 700} title="Tebal" aria-label="Tebal" onclick={() => ed.aturGaya(s, 'tebal', s.gaya.tebal >= 700 ? 400 : 700)}><Bold size={16} /></button>
			<button type="button" class="t" class:aktif={s.gaya.besar} title="Kapital semua" aria-label="Kapital semua" onclick={() => ed.aturGaya(s, 'besar', !s.gaya.besar)}><Upper size={18} /></button>
		{/if}
		{#if t.jenis !== 'b'}
			{#each RATA as [v, I, n] (v)}<button type="button" class="t" class:aktif={nilai('rata') === v} title={n} aria-label={n} onclick={() => ed.aturGaya(s, 'rata', nilai('rata') === v ? undefined : v)}><I size={16} /></button>{/each}
		{/if}
		{#if j === 'tombol'}<hr /><select aria-label="Gaya tombol" value={t.e.data.varian} onchange={(e) => { const v = e.currentTarget.value, x = t.e; ed.ubah(() => { x.data.varian = v; }); }}><option value="isi">Utama</option><option value="aksen">Aksen</option><option value="garis">Garis</option><option value="tautan">Teks</option></select>{/if}
		{#if j === 'gambar'}<hr /><button type="button" class="t lebar" onclick={() => { const x = t.e; pilihGambar((v) => ed.ubahIsi(x, () => { x.data.src = v; })); }}><Image size={16} />Ganti foto</button>
			<select aria-label="Potongan foto" value={s.gaya.bentuk || ''} onchange={(e) => ed.aturGaya(s, 'bentuk', e.currentTarget.value)}><option value="">Biasa</option><option value="lingkar">Lingkaran</option><option value="gumpal">Gumpalan</option><option value="kubah">Kubah</option><option value="daun">Daun</option><option value="miring">Miring</option></select>{/if}
		{#if t.jenis !== 'e' || !['gambar', 'video', 'jarak', 'pemisah'].includes(j || '')}{@render warna('latar', 'Warna latar')}{/if}
		{#if t.jenis !== 'e'}<button type="button" class="t lebar" onclick={() => pilihGambar((v) => ed.ubah(() => { s.gaya.gambar = v; if (s.gaya.gelap == null) { s.gaya.gelap = 45; if (t.jenis === 'b' && !s.gaya.teks) s.gaya.teks = '#ffffff'; } }))}><Image size={16} />Foto latar</button>{/if}
		<hr /><button type="button" class="t lebar" aria-label="Salin gaya" title="Salin gaya (Ctrl+Alt+C), tempel dengan Ctrl+Alt+V" onclick={() => ed.salinGaya()}><Brush size={15} />{#if !ed.hp}Salin gaya{/if}</button>
	{/if}
</div>

<style>
	.alat { display: flex; align-items: center; gap: 4px; min-height: 46px; padding: 0 12px; background: #fff; border-bottom: 1px solid #e0e3de; font-size: 13px; flex-wrap: wrap; position: relative; z-index: 8; } p { color: #6c746f; font-size: 12.5px; } b { white-space: nowrap; } hr { width: 1px; height: 22px; border: 0; background: #e0e3de; margin: 0 7px; }
	select, .langkah { height: 32px; border: 1px solid #dfe2dd; border-radius: 8px; background: #fff; font-size: 13px; } select { padding: 0 8px; max-width: 150px; } .langkah { display: flex; align-items: center; } .langkah button { width: 28px; height: 30px; display: grid; place-items: center; } .langkah input { width: 34px; text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; background: transparent; }
	.t { min-width: 32px; height: 32px; display: inline-flex; align-items: center; justify-content: center; gap: 7px; border-radius: 8px; } .t:hover, .langkah button:hover { background: #eff1ed; } .t.aktif { background: #e4e8e3; } .lebar { padding: 0 10px; font-weight: 600; }
	.wr { position: relative; } .cat { height: 32px; padding: 0 9px; border-radius: 8px; display: grid; justify-items: center; align-content: center; gap: 2px; font-weight: 700; line-height: 1; } .cat:hover { background: #eff1ed; } .cat i { width: 100%; min-width: 18px; height: 5px; border-radius: 2px; border: 1px solid rgb(0 0 0/.18); }
	.palet { position: absolute; top: 38px; left: 0; z-index: 20; display: flex; gap: 7px; padding: 10px; background: #fff; border-radius: 11px; box-shadow: 0 10px 30px rgb(0 0 0/.2); } .palet > * { width: 28px; height: 28px; border-radius: 8px; border: 1px solid rgb(0 0 0/.17); padding: 0; flex: none; } .palet input { background: conic-gradient(#d9534f, #e8b339, #4f9d69, #3f7fbf, #8a5fb0, #d9534f); cursor: pointer; } .palet input::-webkit-color-swatch-wrapper { opacity: 0; } .kosong { background: linear-gradient(to top right, #fff 46%, #c2412f 47%, #c2412f 53%, #fff 54%); }
	.hp { background: #e5edfd; color: #1d4fb8; font-weight: 700; font-size: 11.5px; padding: 4px 8px; border-radius: 6px; margin-right: 4px; white-space: nowrap; } :is(button, select, input):focus-visible { outline: 2px solid #2f6fed; outline-offset: 1px; }
	@media (max-width: 900px) { .alat { flex-wrap: nowrap; overflow-x: auto; } .alat:has(.palet) { overflow: visible; } .alat > :global(*) { flex: none; } }
</style>
